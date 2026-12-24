**Dados** Estações de 1 a 8. A estação 4 tem sinal vermelho.

**Resultado** Use `break` para parar antes do vermelho. Envie ao chat uma mensagem por estação visitada, 1, 2 e 3.

:::hint
Confira o número antes da mensagem.
:::

:::hint
```python
for station in range(1, 9):
    if station == 4:
        break
    mc.message(station)
```
:::
