// A tiny Chrome DevTools client and static server, so browser tests need no dependencies.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = fileURLToPath(new URL('../../web/', import.meta.url));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png',
};

export const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export async function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      const file = join(WEB, path.endsWith('/') ? `${path}index.html` : path);
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export async function launch() {
  const profile = await mkdtemp(join(tmpdir(), 'sistole-chrome-'));
  const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    chrome.stderr.on('data', (chunk) => {
      log += chunk;
      const match = log.match(/ws:\/\/\S+/);
      if (match) resolve(match[0]);
    });
    chrome.on('exit', () => reject(new Error(`Chrome exited: ${log}`)));
  });
  const socket = new WebSocket(endpoint);
  await new Promise((resolve) => { socket.onopen = resolve; });
  const pending = new Map();
  const listeners = new Set();
  let nextId = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else {
      for (const listener of listeners) listener(message);
    }
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

  async function openPage({ width, height, mobile = false, reducedMotion = false, onNewDocument }) {
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cdp = (method, params) => send(method, params, sessionId);
    const errors = [];
    listeners.add(({ method, params, sessionId: from }) => {
      if (from !== sessionId) return;
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map((a) => a.description ?? a.value).join(' '));
    });
    await cdp('Page.enable');
    await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (mobile) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }] });
    if (onNewDocument) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: onNewDocument });

    const page = {
      errors,
      cdp,
      async run(fn, ...args) {
        const { result, exceptionDetails } = await cdp('Runtime.evaluate', {
          expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
        });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      async until(fn, timeout = 10000, ...args) {
        const deadline = Date.now() + timeout;
        while (Date.now() < deadline) {
          if (await page.run(fn, ...args)) return;
          await sleep(50);
        }
        throw new Error(`timed out waiting for ${fn}`);
      },
      async goto(url) {
        await cdp('Page.navigate', { url });
        await page.until(() => document.querySelector('#daily-sub')?.textContent || document.querySelector('[data-screen="error"]')?.hidden === false);
      },
      click: (selector) => page.run((s) => document.querySelector(s).click(), selector),
      view: () => page.run(() => document.querySelector('#app').dataset.view),
      key: (type, code) => cdp('Input.dispatchKeyEvent', {
        type, code, key: code === 'Space' ? ' ' : code,
        ...(code === 'Space' && { windowsVirtualKeyCode: 32, text: type === 'keyDown' ? ' ' : undefined }),
      }),
      async screenshot() {
        const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
        return Buffer.from(data, 'base64');
      },
      close: () => send('Target.disposeBrowserContext', { browserContextId }),
    };
    return page;
  }

  return {
    openPage,
    async close() {
      const exited = new Promise((resolve) => { chrome.on('exit', resolve); });
      await send('Browser.close').catch(() => {});
      await exited;
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
