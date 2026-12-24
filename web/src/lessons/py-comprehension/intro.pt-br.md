Em listas de números, `min` e `max` encontram os extremos, `sum` calcula a soma e `sorted` devolve uma cópia ordenada.

```python
a = [4, 1, 3]
print(sorted(a))
b = [n * 2 for n in a if n > 1]
print(b)
```

A primeira saída é `[1, 3, 4]`. A lista `a` manteve a ordem original. Na segunda linha, você verá `[8, 6]`.

Leia a **compreensão de lista** a partir do `for`. Para cada `n` de `a`, teste a condição após `if` e guarde o valor `n * 2`. A condição é opcional.

Para construir de uma vez, passe a `mc.place_many` uma lista de blocos. Cada bloco também é uma lista `[x, y, z, material]`.
