**Dados**

`report(label, stock)` recebe o nome do depósito e uma lista de quantidades por lote. Passe `"A"` com `[3, 2, 6]` e `"B"` com `[8, 5]`.

**Resultado**

Dois totais no chat, `A=11` e `B=13`.

:::hint
Use `sum(stock)` dentro de uma f-string.
:::

:::hint
```python
def report(label, stock):
    total = sum(stock)
    mc.message(f"{label}={total}")


report("A", [3, 2, 6])
report("B", [8, 5])
```
:::
