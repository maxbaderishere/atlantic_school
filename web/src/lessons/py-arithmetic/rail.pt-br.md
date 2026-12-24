**Dados**

Digite `8` em `input()` para o número de vagões. Cada um tem 4 lugares. Três lugares no trem estão ocupados.

**Resultado**

Envie ao chat só os lugares livres, `29`. Para `2` vagões sobram `5`.

:::hint
Converta a entrada com `int`. Desconte três lugares da capacidade total.
:::

:::hint
```python
cars = int(input())
mc.message(cars * 4 - 3)
```
:::
