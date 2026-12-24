**Dados** Digite uma altura de 1 a 10. Para verificar, use `5`.

**Resultado** Com `while`, coloque blocos de `oak_planks` a partir de (0, 0, −16), somando 1 a X e Y. Com 5, termine em (4, 4, −16). Com 3, em (2, 2, −16).

:::hint
Use `int(input())` como limite e comece em zero.
:::

:::hint
```python
height = int(input())
wood = "oak_planks"
i = 0
while i < height:
    mc.place(i, i, -16, wood)
    i += 1
```
:::
