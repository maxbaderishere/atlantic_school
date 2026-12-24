**Dados** Ponha dois blocos de `stone` em (2, 0, −8) e (12, 0, −8). Escreva `middle(a, b)` para devolver a coordenada X do meio. Se der fração, arredonde para baixo.

**Resultado** Ponha um único `gold_block` em (7, 0, −8). Use o resultado da função como X.

:::hint
Some as duas coordenadas entre parênteses e use divisão inteira por 2.
:::

:::hint
```python
def middle(a, b):
    return (a + b) // 2


left = 2
right = 12
center = middle(left, right)
mc.place(left, 0, -8, "stone")
mc.place(right, 0, -8, "stone")
mc.place(
    center, 0, -8, "gold_block"
)
```
:::
