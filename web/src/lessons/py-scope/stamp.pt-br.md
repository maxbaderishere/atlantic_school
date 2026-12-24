**Dados**

`stamp(item, n=1, zone="A")` devolve um rótulo no formato `A-1-ore`. Rotule um `ore` para a zona C e cinco `logs` para a zona padrão.

**Resultado**

No chat aparecem `C-1-ore` e `A-5-logs`.

:::hint
Na primeira chamada omita a quantidade passando `zone="C"`. Devolva uma f-string.
:::

:::hint
```python
def stamp(item, n=1, zone="A"):
    return f"{zone}-{n}-{item}"


mc.message(stamp("ore", zone="C"))
mc.message(stamp("logs", 5))
```
:::
