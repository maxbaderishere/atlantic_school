**Dados** Duas fileiras com dois assentos cada. A numeração começa em 1. O código vale `10 * row + seat`.

**Resultado** Use laços aninhados para enviar um código por vez ao chat na ordem 11, 12, 21 e 22.

:::hint
O laço externo escolhe a fileira.
:::

:::hint
```python
for row in range(1, 3):
    for seat in range(1, 3):
        mc.message(10 * row + seat)
```
:::
