**Dados** Desenho `["#..", ".#.", "..#"]`. Use `glowstone` para `#` e pule o ponto. Canto inferior esquerdo em (0, 0, −6).

**Resultado** Construa a diagonal por linhas. Da esquerda para a direita, as luzes ficam nas alturas 2, 1 e 0.

:::hint
A linha superior tem índice 0 e altura 2.
:::

:::hint
```python
art = ["#..", ".#.", "..#"]
lamp = "glowstone"
for row in range(3):
    y = 2 - row
    for x in range(3):
        if art[row][x] == "#":
            mc.place(x, y, -6, lamp)
```
:::
