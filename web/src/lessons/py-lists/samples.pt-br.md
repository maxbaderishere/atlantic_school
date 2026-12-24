**Dados** Resistências `[3, 9, 5, 8, 7]`. Aceite valores a partir de 7.

**Resultado** Monte uma lista dos valores aceitos com `append`. Envie ao chat o tamanho da lista e o primeiro valor aceito em duas mensagens, 3 e 9.

:::hint
Crie uma lista vazia `good = []` antes do laço.
:::

:::hint
```python
tests = [3, 9, 5, 8, 7]
good = []
for value in tests:
    if value >= 7:
        good.append(value)
mc.message(len(good))
mc.message(good[0])
```
:::
