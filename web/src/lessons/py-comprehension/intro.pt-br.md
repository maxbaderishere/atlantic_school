O Python já tem ajudantes prontos para listas de números:

```python
heights = [5, 2, 7, 1, 4]
print(max(heights), min(heights))
print(sum(heights))
print(sorted(heights))
print([h * 2 for h in heights])
```

A última linha é uma **compreensão de lista**. Leia a partir do meio: “para cada `h` de `heights`, pegue `h * 2`”. Nasce uma lista nova, e a antiga continua igual.

Dá para fazer o mesmo com lista vazia, `for` e `append`. Quantas linhas seriam?
