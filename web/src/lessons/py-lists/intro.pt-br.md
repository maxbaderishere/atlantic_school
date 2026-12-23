Três cores, três variáveis? E se forem vinte? Guarde todas em uma **lista**. Ela fica entre colchetes, com vírgulas entre os valores:

```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
]
print(colors[0])
print(len(colors))
for color in colors:
    print(color)
```

Tudo o que você sabe sobre strings vale aqui: números a partir do zero, `len`, `in`, fatias e o laço `for`.

Há uma diferença: a lista pode **mudar**. O comando `colors[0] = "stone"` troca a primeira cor.
