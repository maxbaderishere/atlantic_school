Faça árvores diferentes: a copa é um material sorteado da lista, e o tronco tem altura de 3 a 6.

E esconda uma maravilha: mais ou menos **uma em cada dez** tem a copa de ouro. O teste da sorte é `random.random() < 0.1`.

:::hint
Dê mais dois parâmetros à função: `tree(x, z, height, crown)`. Sorteie os valores no laço, antes da chamada. Limpe até uma altura maior.
:::

:::hint
```python
import random

CROWNS = [
    "moss_block",
    "lime_wool",
    "orange_wool",
]


def tree(x, z, height, crown):
    mc.fill(
        x - 1, height, z - 1,
        x + 1, height + 2, z + 1,
        crown,
    )
    mc.fill(
        x, 0, z,
        x, height, z, "oak_log",
    )


mc.fill(
    -21, 0, -41,
    21, 9, -19, "air",
)
for i in range(15):
    x = random.randint(-20, 20)
    z = random.randint(-40, -20)
    height = random.randint(3, 6)
    crown = random.choice(CROWNS)
    if random.random() < 0.1:
        crown = "gold_block"
    tree(x, z, height, crown)
```
:::
