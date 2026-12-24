**Dados**

Peça uma altura de 1 a 10 com `input()`. Digite `5`. A base da torre de `"bricks"` fica em (3, 0, −4).

**Resultado**

Construa a coluna com essa altura. Para 5 o topo fica em Y = 4 e para 8 em Y = 7.

:::hint
Converta a entrada em `int`. Subtraia um para a ponta superior de `mc.fill`, pois o primeiro bloco fica no zero.
:::

:::hint
```python
answer = input("Altura: ")
top = int(answer) - 1
mc.fill(
    3, 0, -4,
    3, top, -4, "bricks",
)
```
:::
