**Dados** Campo de 16 × 16 em Y = 0. X de 0 a 15, Z de −32 a −17.

**Resultado** Prepare 256 blocos de `snow_block` em uma compreensão. Coloque todos com uma chamada a `mc.place_many`.

:::hint
Dois `for` seguidos na expressão funcionam como laços aninhados.
:::

:::hint
```python
blocks = [
    [x, 0, z, "snow_block"]
    for x in range(16)
    for z in range(-32, -16)
]
print(len(blocks))
mc.place_many(blocks)
```
:::
