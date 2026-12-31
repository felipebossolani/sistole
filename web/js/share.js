import { currentLang, number, plural, t } from './i18n.js';

// Letters, digits, '-' and '_' only, so a seed is always safe to show and to put in a link.
export function cleanSeed(text) {
  return /^[A-Za-z0-9_-]{1,16}$/.test(text ?? '') ? text.toUpperCase() : null;
}

export const todaySeed = (now = new Date()) => now.toISOString().slice(0, 10).replaceAll('-', '');

export function shareLink(seed) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('seed', seed);
  url.searchParams.set('lang', currentLang());
  return url.href;
}

export function shareText({ seed, score, clots }) {
  return [
    t('share.title', { seed }),
    plural('share.score', clots, { score: number(score), clots: number(clots) }),
    t('share.by'),
  ].join('\n');
}

// Returns the message to show, or '' when the system share sheet took over.
export async function share(result) {
  const text = shareText(result);
  const url = shareLink(result.seed);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text, url });
      return '';
    } catch (error) {
      if (error.name === 'AbortError') return '';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return t('share.copied');
  } catch {
    return `${t('share.failed')} ${url}`;
  }
}
