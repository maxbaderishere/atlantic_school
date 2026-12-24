**Dados**

Um toldo de `"white_wool"` 5 × 3 em Y = 3 parte de (1, 3, 6) em X e Z crescentes. Troque a fileira central paralela a X por `"blue_wool"`.

**Resultado**

Duas faixas brancas de 5 blocos e uma azul entre elas.

:::hint
Faça o segundo `mc.fill` em Z = 7. Ele substitui parte do primeiro retângulo.
:::

:::hint
```python
z = 6
mid = z + 1
mc.fill(
    1, 3, z, 5, 3, z + 2,
    "white_wool"
)
mc.fill(
    1, 3, mid, 5, 3, mid,
    "blue_wool"
)
```
:::
