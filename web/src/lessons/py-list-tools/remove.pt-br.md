**Dados** Bilhetes `"A B A C"`.

**Resultado** Separe o texto. Remova o primeiro `A` com `remove`. Envie ao chat uma mensagem `B A C`.

:::hint
Junte o restante com um espaço.
:::

:::hint
```python
tickets = "A B A C".split()
tickets.remove("A")
mc.message(" ".join(tickets))
```
:::
