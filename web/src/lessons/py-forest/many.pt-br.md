Plante 15 árvores. Antes, limpe o lugar: encha de ar tudo de (−21, 0, −41) até (21, 6, −19).

Para que serve a limpeza? Execute uma vez sem ela e compare.

:::hint
Para repetir 15 vezes: `for i in range(15)`. Sorteie os números **dentro** do laço, senão todas nascem no mesmo ponto.
:::

:::hint
```python
import random


def tree(x, z):
    mc.fill(
        x - 1, 3, z - 1,
        x + 1, 5, z + 1,
        "moss_block",
    )
    mc.fill(
        x, 0, z,
        x, 3, z, "oak_log",
    )


mc.fill(
    -21, 0, -41,
    21, 6, -19, "air",
)
for i in range(15):
    x = random.randint(-20, 20)
    z = random.randint(-40, -20)
    tree(x, z)
```
:::
