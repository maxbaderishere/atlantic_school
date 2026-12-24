Leia a última linha do erro e localize o número da linha indicada no editor.

- `SyntaxError` significa que o Python não conseguiu interpretar o código. Confira parênteses, aspas e dois-pontos, inclusive na linha anterior.
- `NameError` indica um nome desconhecido. Compare a grafia com o nome da variável na atribuição.
- `TypeError` pode surgir ao somar um número e um texto.

E se o programa funciona, mas o resultado é outro? Use `print` dentro do laço para ver os valores.

```python
for x in range(3):
    print(x, x % 2)
```

O console mostra os pares (0, 0), (1, 1), (2, 0). Procure o primeiro passo em que o resultado diverge da previsão. Cada tarefa traz um programa para revisar.
