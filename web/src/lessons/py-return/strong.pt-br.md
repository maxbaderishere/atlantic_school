**Dados** Alturas dos pilares `[3, 7, 4, 2, 5]`. A função `fits(h)` devolve verdadeiro para alturas de 3 a 5 inclusive.

**Resultado** Percorra a lista. Em cada posição i, ponha em (i, 0, −6) `lime_wool` se a altura servir ou `red_wool` nos demais casos. O verde-limão ficará em X = 0, 2, 4.

:::hint
Em `fits` compare a altura com os dois limites. No laço, passe o valor do elemento à função e use o índice como coordenada.
:::

:::hint
```python
def fits(h):
    return 3 <= h <= 5


heights = [3, 7, 4, 2, 5]
for i in range(len(heights)):
    if fits(heights[i]):
        color = "lime_wool"
    else:
        color = "red_wool"
    mc.place(i, 0, -6, color)
```
:::
