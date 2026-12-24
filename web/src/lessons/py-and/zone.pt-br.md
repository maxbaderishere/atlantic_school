**Dados** Digite X inteiro. Para a verificação, use `5`. No corredor de 3 a 7 inclusive, ponha `glowstone` em (X, 0, −5). Fora dele, ponha `red_wool` em (0, 0, −5).

**Resultado** Pedra luminosa em (5, 0, −5). Com entrada 8, espere lã vermelha.

:::hint
Os limites 3 e 7 precisam passar nos dois testes.
:::

:::hint
```python
x = int(input())
if x >= 3 and x <= 7:
    mc.place(x, 0, -5, "glowstone")
else:
    mc.place(0, 0, -5, "red_wool")
```
:::
