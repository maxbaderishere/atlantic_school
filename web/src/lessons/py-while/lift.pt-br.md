**Dados** O elevador sai do andar 8 e desce de dois em dois até zero.

**Resultado** Com `while`, envie ao chat o andar após cada viagem. Quatro mensagens, 6, 4, 2 e 0.

:::hint
Subtraia antes de enviar a mensagem, enquanto o andar for positivo.
:::

:::hint
```python
floor = 8
while floor > 0:
    floor -= 2
    mc.message(floor)
```
:::
