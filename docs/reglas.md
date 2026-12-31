# Reglas

[English](rules.md) · [Português](regras.md) · **Español**

## Qué hace el original

Resumen del material sobre River Raid, con nuestras palabras.

- Subes por un río visto desde arriba. Está dividido en secciones, y cada una termina en un puente.
- La palanca esquiva, acelera y frena. Mantener el botón sigue disparando.
- El combustible baja a ritmo constante a cualquier velocidad. Pasar despacio sobre un depósito da más, y los depósitos escasean río arriba. Suena una alarma por debajo de un cuarto de tanque.
- Chocar con la orilla o un enemigo, o quedarse sin combustible, cuesta un avión. Se vuelve a la última sección cuyo puente sigue en pie.
- Puntos: barco 30, helicóptero 60, depósito 80, avión 100, puente 500. Un avión extra cada 10.000 puntos, hasta nueve en reserva.
- Consejos de Carol Shaw: aprende el río, prioriza el siguiente depósito cuando estés lejos y dispara al depósito a mitad de la recarga para llevarte combustible y puntos.
- El río salía de un algoritmo, no de mapas guardados. Así cupo en 4 KB.

Fuentes leídas: el manual del Atari 2600 (páginas [77](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=77) y [78](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=78)) y la [Wikipedia](https://en.wikipedia.org/wiki/River_Raid).

No leídas, porque los sitios respondieron 403: [arcade-history](https://www.arcade-history.com/game/50872/), [el hilo de AtariAge sobre el final](https://forums.atariage.com/topic/86120-river-raid-ending/) y [el código comentado del 2600](https://juanitogan.itch.io/river-raid-squadron/devlog/800979/my-commented-2600-source-code-released). Nada de esto depende de ellas, y no se copió código, tablas, sprites ni mapa.

## Qué hace Sístole

| River Raid | Sístole |
|---|---|
| Río y orillas | Arteria y paredes |
| Isla | Bifurcación |
| Puente | Coágulo, 500 puntos |
| Depósito | Glóbulo rojo gigante, 80 puntos |
| Barco | Bacteria, 30 puntos |
| Helicóptero | Virus, 60 puntos |
| Avión | Parásito, 100 puntos |

### El pulso

- Cada latido tiene una sístole, cuando la corriente se acelera, y una diástole, cuando afloja. La velocidad media casi no depende de las lpm: un corazón más rápido da más sacudidas, no más velocidad.
- Unas pinzas se cierran sobre la nave cuando llega el latido. Mientras están fijas y blancas, el disparo hace el doble de daño al coágulo. La ventana es un tercio del ciclo.
- Pulsar dispara más rápido que mantener, así que seguir el ritmo compensa.

### Oxígeno

- El tanque lleno dura 30 segundos a cualquier velocidad.
- Frenando sobre un glóbulo rojo se puede llenar un tanque vacío; a toda velocidad da cerca de un tercio.
- Los glóbulos por sección bajan de cuatro a uno según sube la dificultad.

### Justicia

- Toda sección empieza y termina en el mismo portal, así que dos cualesquiera encajan.
- Una prueba recorre cada sección con las reglas del propio juego. Si llegas con un 44 % de oxígeno, tiene que ser posible salir con al menos lo mismo. Si todas las secciones pasan, el río sin fin siempre tiene salida. Las semillas son ilimitadas, así que se comprueba en miles de secciones, no se demuestra para todas.
- La prueba cubre paredes, llegada al coágulo y oxígeno, a 60 y a 150 lpm. De los enemigos se encarga un piloto automático que supera las 20 fases en el motor real.
