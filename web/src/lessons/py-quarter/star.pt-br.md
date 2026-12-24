**Dados** Monte um letreiro luminoso a partir de X = 0 em Z = −15. Linhas de cima para baixo, `"..*.."`, `".***."`, `"*****"`, `".*.*."`, `"*...*"`. O topo fica em Y = 6 e a base em Y = 2. Cada asterisco vale `glowstone` e cada ponto vale `blue_wool`.

**Resultado** A função `row(y, text)` desenha uma linha e `sign(rows)` chama essa função para cada linha. A estrela tem uma ponta em cima e duas embaixo. São 13 posições acesas.

:::hint
O índice da linha aumenta para baixo e Y cresce para cima. Subtraia o índice de 6.
:::

:::hint
```python
def row(y, text):
    for x in range(len(text)):
        b = "blue_wool"
        if text[x] == "*":
            b = "glowstone"
        mc.place(x, y, -15, b)


def sign(rows):
    for i in range(len(rows)):
        row(6 - i, rows[i])


sign([
    "..*..",
    ".***.",
    "*****",
    ".*.*.",
    "*...*",
])
```
:::
