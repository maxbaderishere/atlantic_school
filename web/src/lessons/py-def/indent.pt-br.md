**Dados**

`alert()` é chamada duas vezes. Ela escreve `SOS` e `END`. Mova `END` para fora da função para aparecer uma vez só.

**Resultado**

Três mensagens, `SOS`, `SOS`, `END`.

:::hint
Tire o recuo da linha final e coloque-a depois das duas chamadas.
:::

:::hint
```python
def alert():
    mc.message("SOS")


alert()
alert()
mc.message("END")
```
:::
