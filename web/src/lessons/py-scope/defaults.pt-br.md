Em geral a lanterna tem altura 3, mas às vezes queremos outra. Um parâmetro pode ter um valor **padrão**: `def lamp(x, height=3)`. Se a chamada não disser o número, vale o três.

Faça isso com `height` e `light`. A luz padrão é `"glowstone"`. Construa três lanternas:

- a comum em X = 0;
- com altura 6 em X = 4;
- com altura comum e luz `"sea_lantern"` em X = 8.

:::hint
Para pular a altura, diga o nome do parâmetro: `lamp(8, light="sea_lantern")`. Você já fez isso com `mode="hollow"`.
:::

:::hint
```python
def lamp(
    x, height=3, light="glowstone"
):
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(x, height, -4, light)


lamp(0)
lamp(4, 6)
lamp(8, light="sea_lantern")
```
:::
