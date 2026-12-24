**Dados** Vagonetes numerados de 1 a 15. Só há cartas nos de número múltiplo de quatro.

**Resultado** Percorra os números com um laço. Envie em uma mensagem no chat a quantidade de vagonetes com cartas, ou seja, 3.

:::hint
Some 1 só quando `n % 4 == 0`.
:::

:::hint
```python
count = 0
for n in range(1, 16):
    if n % 4 == 0:
        count += 1
mc.message(count)
```
:::
