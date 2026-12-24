**Dados**

Escolha um canto, por exemplo X = 6, Z = −14, e tamanho 7 ou 9. Em X e Z crescentes faça um quadrado de `"oak_planks"` em Y = −1. Sobre ele faça uma caixa oca de `"spruce_planks"` entre Y = 0 e 3, de mesmo comprimento e largura.

**Resultado**

No centro da parede de maior Z, abra uma entrada com `"air"` em Y = 0 e 1. Coloque `"campfire"` no chão três passos à frente da entrada em Z crescente. Ao mudar o canto e o tamanho, mantenha a fogueira alinhada com a entrada.

:::hint
Use `size` para o tamanho e `size - 1` para o último deslocamento. Entrada e fogueira ficam no mesmo X. Calcule cada posição a partir do canto.
:::

:::hint
```python
x = 6
z = -14
size = 7
last = size - 1
door = x + size // 2
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks",
)
mc.fill(
    x, 0, z,
    x + last, 3, z + last,
    "spruce_planks", mode="hollow",
)
mc.fill(
    door, 0, z + last,
    door, 1, z + last,
    "air",
)
mc.place(
    door, 0, z + last + 3,
    "campfire",
)
```
:::
