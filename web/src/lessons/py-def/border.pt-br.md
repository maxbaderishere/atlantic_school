**Dados**

Defina `line()` para escrever `===`. Chame antes e depois da mensagem `BASE`.

**Resultado**

Três linhas no chat em ordem, `===`, `BASE`, `===`.

:::hint
Envie o texto central fora da função.
:::

:::hint
```python
def line():
    mc.message("===")


line()
mc.message("BASE")
line()
```
:::
