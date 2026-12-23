Troque a grama do acampamento por tábuas de carvalho `"oak_planks"`. A grama fica em Y = −1.

Um canto do piso é `x, -1, z`. Qual é o canto oposto?

:::hint
Some `last` aos dois números do canto: `x + last` e `z + last`. A altura não muda.
:::

:::hint
```python
x = -10
z = -14
size = 7
last = size - 1
mc.message("Camp!")
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks",
)
```
:::
