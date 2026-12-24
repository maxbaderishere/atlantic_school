Para percorrer os lugares de um salão, escolha uma fileira e depois passe por cada assento. Em cada nova fileira, volte ao primeiro assento.

```python
for row in range(2):
    for seat in range(3):
        print(row, seat)
```

O laço interno recomeça a cada passo do externo. Os primeiros pares serão (0, 0), (0, 1), (0, 2). Depois vêm (1, 0), (1, 1), (1, 2). São 2 × 3 pares.

Use quatro espaços antes do segundo `for` e oito antes dos comandos dele. Para o piso, varie X e Z. Para uma parede, X e Y.
