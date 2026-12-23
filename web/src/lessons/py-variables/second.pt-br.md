O valor de uma variável pode mudar durante o programa:

- `x = x + 3` — pegue x, some 3 e guarde de volta.

Coloque uma segunda lanterna três cubos adiante. Os comandos dela são os mesmos, logo abaixo dos primeiros.

:::hint
Primeiro mude o x. Depois repita os três comandos `place`.
:::

:::hint
```python
x = 2
wood = "birch_log"
mc.place(x, 0, -4, wood)
mc.place(x, 1, -4, wood)
mc.place(x, 2, -4, "glowstone")

x = x + 3
mc.place(x, 0, -4, wood)
mc.place(x, 1, -4, wood)
mc.place(x, 2, -4, "glowstone")
```
:::
