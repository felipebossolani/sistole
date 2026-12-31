# Regras

[English](rules.md) · **Português** · [Español](reglas.md)

## O que o original faz

Resumo do material sobre River Raid, com nossas palavras.

- Você sobe um rio visto de cima. Ele é dividido em seções, e cada uma termina numa ponte.
- O manche desvia, acelera e freia. Segurar o botão mantém o tiro.
- O combustível cai em ritmo constante, seja qual for a velocidade. Passar devagar sobre o depósito rende mais, e os depósitos rareiam rio acima. Um alarme toca abaixo de um quarto do tanque.
- Bater na margem ou num inimigo, ou ficar sem combustível, custa um jato. Você volta na última seção cuja ponte ainda está de pé.
- Pontos: navio 30, helicóptero 60, depósito 80, jato 100, ponte 500. Um jato extra a cada 10.000 pontos, com até nove de reserva.
- Dicas de Carol Shaw: aprenda o rio, priorize o próximo depósito quando estiver longe e atire no depósito no meio do abastecimento para ganhar combustível e pontos.
- O rio saía de um algoritmo, não de mapas guardados. Foi assim que coube em 4 KB.

Fontes lidas: o manual do Atari 2600 (páginas [77](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=77) e [78](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=78)) e a [Wikipedia](https://en.wikipedia.org/wiki/River_Raid).

Não lidas, porque os sites responderam 403: [arcade-history](https://www.arcade-history.com/game/50872/), [o tópico do AtariAge sobre o final](https://forums.atariage.com/topic/86120-river-raid-ending/) e [o código comentado do 2600](https://juanitogan.itch.io/river-raid-squadron/devlog/800979/my-commented-2600-source-code-released). Nada aqui depende delas, e nenhum código, tabela, sprite ou mapa foi copiado.

## O que o Sístole faz

| River Raid | Sístole |
|---|---|
| Rio e margens | Artéria e paredes |
| Ilha | Bifurcação |
| Ponte | Coágulo, 500 pontos |
| Depósito | Hemácia gigante, 80 pontos |
| Navio | Bactéria, 30 pontos |
| Helicóptero | Vírus, 60 pontos |
| Jato | Parasita, 100 pontos |

### O pulso

- Cada batida tem uma sístole, quando a corrente acelera, e uma diástole, quando alivia. A velocidade média quase não depende dos bpm: coração mais rápido dá mais solavanco, não mais velocidade.
- Garras se fecham em volta da nave quando a batida chega. Enquanto estão travadas e brancas, o tiro causa dano dobrado no coágulo. A janela é um terço do ciclo.
- Tocar atira mais rápido do que segurar, então vale a pena acompanhar o ritmo.

### Oxigênio

- O tanque cheio dura 30 segundos em qualquer velocidade.
- Freando sobre a hemácia dá para encher um tanque vazio; na velocidade máxima, ela rende cerca de um terço.
- As hemácias por seção vão de quatro a uma conforme a dificuldade sobe.

### Justiça

- Toda seção começa e termina no mesmo portal, então quaisquer duas se encaixam.
- Um teste percorre cada seção com as regras do próprio jogo. Chegando com 44% de oxigênio, tem que dar para sair com pelo menos o mesmo. Se toda seção passa, o rio sem fim sempre tem saída. As seeds são ilimitadas, então isso é conferido em milhares de seções, não provado para todas.
- O teste cobre paredes, aproximação do coágulo e oxigênio, a 60 e a 150 bpm. Os inimigos ficam por conta de um piloto automático que vence as 20 fases no motor real.
