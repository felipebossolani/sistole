# Sístole

[![Written in Blood](https://awesome-blood.com/badges/written-in-blood.svg)](https://awesome-blood.com/)

[English](README.md) · **Português** · [Español](README.es.md)

Um jogo de navegador em que você pilota uma nanonave pela artéria até o coração. A corrente dispara a cada batida, e o tiro dado na batida machuca o coágulo em dobro.

**[Jogue agora](https://felipebossolani.github.io/sistole/)**

[![Jogo em ação: a nave abastece e rompe um coágulo](docs/gameplay.gif)](https://felipebossolani.github.io/sistole/media/gameplay-pt.mp4)

Clique para ver o vídeo de 30 segundos, com som.

- **Rio do Dia:** um rio sem fim por data UTC, igual para todo mundo. Ponha `?seed=QUALQUER` na URL para jogar ou compartilhar outro.
- **Campanha:** 20 fases, dos capilares ao coração.
- Português, inglês e espanhol. Teclado e toque. Dá para jogar sem som.

## Controles

| Ação | Teclas |
|---|---|
| Desviar | ← → ou A D |
| Acelerar / frear | ↑ ↓ ou W S |
| Atirar | Espaço (toque na batida ou segure) |
| Pausar / silenciar | P ou Esc / M |

## Como rodar

Você precisa do [Blood](https://github.com/anomalyco/blood) **0.0.28** (fixado em `engine/package.blood`), do Clang 16+ e do `wasm-ld`. Se não estiverem no `PATH`, defina `BLOOD`, `BLOOD_CC` e `BLOOD_WASM_LD`.

```sh
sh scripts/build.sh                      # gera web/game.wasm e mostra o tamanho
python3 -m http.server 8000 -d web       # depois abra http://localhost:8000
```

## Como testar

```sh
(cd engine && blood test --release)      # regras, gerador, solucionador e piloto automático
node --test tests/*.test.mjs             # WASM, idiomas e página; pede Node 22+ e Chrome
node tests/support/screenshots.mjs DIR   # joga sozinho e salva capturas de tela
```

## Como foi feito

- `engine/`: a simulação inteira, em Blood. Só inteiros, passo fixo de 60 Hz, nenhum import. Todos os valores de ajuste estão em `engine/rules.blood`.
- `web/`: JavaScript puro para entrada, canvas, áudio e textos. O motor só envia números; os textos ficam em `web/i18n/`.
- Os dois modos usam o mesmo `generate_section(seed, index, difficulty)`. Um solucionador confere, em milhares de seções, se dá para atravessar com folga de oxigênio, e um piloto automático vence as 20 fases.

Mais: [regras](docs/regras.md) · [decisões, em inglês](docs/decisions.md)

## Créditos

Criado por Felipe Bossolani: [X](https://x.com/felipebossolani) · [GitHub](https://github.com/felipebossolani)

Inspirado em River Raid, de Carol Shaw (1982). Sem afiliação com a Activision. Código, arte, som e textos originais.

## Licença

[MIT](LICENSE). Os itens de terceiros estão em [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
