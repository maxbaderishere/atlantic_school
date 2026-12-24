**Dados**

Transporte 41 caixas num carrinho que leva até 8 por viagem. Uma viagem incompleta também conta.

**Resultado**

Envie ao chat só o mínimo de viagens, `6`. Teste com 40 caixas, quando bastam 5.

:::hint
Para arredondar para cima, some a capacidade menos um à quantidade de caixas e use divisão inteira.
:::

:::hint
```python
boxes = 41
capacity = 8
n = boxes + capacity - 1
mc.message(n // capacity)
```
:::
