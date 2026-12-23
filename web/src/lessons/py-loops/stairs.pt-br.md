A torre só cresce para cima. A escada sobe **e** anda para o lado. Crie um segundo laço que faça ao lado seis degraus de tábuas `"oak_planks"`, começando em X = 1.

Desenhe os três primeiros degraus em papel quadriculado. Quais são o X e o Y de cada um?

:::hint
Em cada passo, o X é um a mais que o número da repetição: `i + 1`.
:::

:::hint
```python
for i in range(6):
    mc.place(0, i, -4, "stone")

for i in range(6):
    mc.place(i + 1, i, -4, "oak_planks")
```
:::
