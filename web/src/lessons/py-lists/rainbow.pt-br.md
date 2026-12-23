Faça uma lista com quatro cores: vermelho `"red_wool"`, amarelo `"yellow_wool"`, verde `"lime_wool"` e azul `"blue_wool"`.

Construa uma coluna em X = 0, Z = −4, com a primeira cor embaixo. Depois acrescente uma quinta cor à lista. O laço precisa mudar?

:::hint
O número da cor é a própria altura: `for y in range(len(colors))`, e o bloco é `colors[y]`.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for y in range(len(colors)):
    mc.place(0, y, -4, colors[y])
```
:::
