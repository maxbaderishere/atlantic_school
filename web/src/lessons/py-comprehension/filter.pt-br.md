**Dados** Alturas `[2, 8, 3, 6, 1, 5]`. Aceite alturas a partir de 5.

**Resultado** Filtre a lista com uma compreensão. Envie ao chat duas mensagens, a quantidade `3` e a soma `19`.

:::hint
Após o `for`, use `if n >= 5`.
:::

:::hint
```python
a = [2, 8, 3, 6, 1, 5]
high = [n for n in a if n >= 5]
mc.message(len(high))
mc.message(sum(high))
```
:::
