**Dados** Na feira, os pedidos são de `[3, 7, 2, 5]` pães. Cada assadeira leva 6. Escreva `trays(n)` para calcular o número de assadeiras, incluindo a incompleta, e `bake(orders)` para reunir todos os pedidos em uma fornada.

**Resultado** A função `bake` envia ao chat o total de pães e o número de assadeiras, nessa ordem, `17` e `3`.

:::hint
Some primeiro os pedidos com `sum`. Conte a última porção incompleta só uma vez.
:::

:::hint
```python
def trays(n):
    full = n // 6
    if n % 6 == 0:
        return full
    return full + 1


def bake(orders):
    count = sum(orders)
    mc.message(count)
    mc.message(trays(count))


bake([3, 7, 2, 5])
```
:::
