**Dados** Três viagens trouxeram 3, 6 e 9 caixas ao porto. O depósito está vazio.

**Resultado** Mostre no chat o total de caixas **após cada** viagem. São três mensagens, 3, 9 e 18.

:::hint
Coloque `mc.message` dentro do laço, logo após a soma.
:::

:::hint
```python
load = 0
for cargo in range(3, 10, 3):
    load += cargo
    mc.message(load)
```
:::
