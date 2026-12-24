**Dados** Faça duas faixas em Y = 0 com dois materiais. Cada faixa tem comprimento 4, com X de 0 a 3.

**Resultado** Em Z = −13, coloque `iron_block`. Em Z = −15, coloque `oak_planks`. Use um único laço para as duas faixas.

:::hint
Dentro do laço, use dois comandos com o mesmo X e valores diferentes de Z.
:::

:::hint
```python
iron = "iron_block"
wood = "oak_planks"
for x in range(4):
    mc.place(x, 0, -13, iron)
    mc.place(x, 0, -15, wood)
```
:::
