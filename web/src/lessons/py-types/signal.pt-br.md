O bilhete diz `note = "3"`. Parece um número, mas é texto. A lâmpada deve ficar acesa metade desse tempo e azul a outra metade.

Transforme o texto em número com `int(note)`. Divida por dois e faça o sinal no ponto (0, 1, −4): pedra luminosa, pausa `mc.wait(...)`, lã azul `"blue_wool"`.

:::hint
Aqui usamos a barra simples: `3 / 2` é 1.5 segundo. O sinal `//` jogaria a metade fora.
:::

:::hint
```python
note = "3"
half = int(note) / 2
mc.place(0, 1, -4, "glowstone")
mc.wait(half)
mc.place(0, 1, -4, "blue_wool")
mc.wait(half)
mc.message("Sinal enviado")
```
:::
