# Sístole

[![Written in Blood](https://awesome-blood.com/badges/written-in-blood.svg)](https://awesome-blood.com/)

[English](README.md) · [Português](README.pt-BR.md) · **Español**

Un juego de navegador en el que pilotas una nanonave por la arteria hasta el corazón. La corriente se acelera con cada latido, y el disparo hecho justo en el latido daña el doble a los coágulos.

**[Juega ahora](https://felipebossolani.github.io/sistole/)**

[![El juego en acción: la nave recarga y rompe un coágulo](docs/gameplay.gif)](https://felipebossolani.github.io/sistole/media/gameplay-es.mp4)

Haz clic para ver el vídeo de 30 segundos, con sonido.

- **Río del Día:** un río sin fin por fecha UTC, igual para todos. Añade `?seed=LOQUESEA` a la URL para jugar o compartir otro.
- **Campaña:** 20 fases, de los capilares al corazón.
- Portugués, inglés y español. Teclado y pantalla táctil. Se puede jugar sin sonido.

## Controles

| Acción | Teclas |
|---|---|
| Esquivar | ← → o A D |
| Acelerar / frenar | ↑ ↓ o W S |
| Disparar | Espacio (pulsa en el latido o mantén) |
| Pausar / silenciar | P o Esc / M |

## Cómo ejecutarlo

Necesitas [Blood](https://github.com/anomalyco/blood) **0.0.28** (fijado en `engine/package.blood`), Clang 16+ y `wasm-ld`. Si no están en el `PATH`, define `BLOOD`, `BLOOD_CC` y `BLOOD_WASM_LD`.

```sh
sh scripts/build.sh                      # genera web/game.wasm y muestra su tamaño
python3 -m http.server 8000 -d web       # luego abre http://localhost:8000
```

## Cómo probarlo

```sh
(cd engine && blood test --release)      # reglas, generador, verificador y piloto automático
node --test tests/*.test.mjs             # WASM, idiomas y página; requiere Node 22+ y Chrome
node tests/support/screenshots.mjs DIR   # juega solo y guarda capturas de pantalla
```

## Cómo está hecho

- `engine/`: toda la simulación, en Blood. Solo enteros, paso fijo de 60 Hz, ningún import. Todos los valores de ajuste están en `engine/rules.blood`.
- `web/`: JavaScript puro para entrada, canvas, audio y textos. El motor solo envía números; los textos están en `web/i18n/`.
- Los dos modos usan el mismo `generate_section(seed, index, difficulty)`. Un verificador comprueba, en miles de secciones, que se puede cruzar con oxígeno de sobra, y un piloto automático supera las 20 fases.

Más: [reglas](docs/reglas.md) · [decisiones, en inglés](docs/decisions.md)

## Créditos

Creado por Felipe Bossolani: [X](https://x.com/felipebossolani) · [GitHub](https://github.com/felipebossolani)

Inspirado en River Raid, de Carol Shaw (1982). Sin afiliación con Activision. Código, arte, sonido y textos originales.

## Licencia

[MIT](LICENSE). Los elementos de terceros están en [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
