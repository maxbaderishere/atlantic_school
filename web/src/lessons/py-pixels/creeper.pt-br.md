Construa o quadro em Z = −12: o ponto `.` é lã verde `"lime_wool"` e o símbolo `#` é lã preta `"black_wool"`.

O laço de fora percorre as linhas; o de dentro, os símbolos. Calcule a altura de cada linha: a linha 0 fica em Y = 7 e a linha 7, em Y = 0.

:::hint
`y = len(picture) - 1 - row`. Confira com a linha 0: 8 − 1 − 0 = 7.
:::

:::hint
```python
picture = [
    "........",
    "........",
    ".##..##.",
    ".##..##.",
    "...##...",
    "..####..",
    "..####..",
    "..#..#..",
]
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "#":
            block = "black_wool"
        else:
            block = "lime_wool"
        mc.place(x, y, -12, block)
```
:::
