**Dados** O elevador deve descer de 9 a 3 de dois em dois.

```python
for y in range(9, 3, 2):
    mc.message(y)
```

**Resultado** Corrija o intervalo. O chat deve receber quatro mensagens, 9, 7, 5 e 3.

:::hint
Confira o sinal do passo e se o 3 entra no intervalo.
:::

:::hint
```python
for y in range(9, 2, -2):
    mc.message(y)
```
:::
