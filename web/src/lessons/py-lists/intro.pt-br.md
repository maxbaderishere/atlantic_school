Em uma **lista**, separe os valores com vírgulas. Os índices começam em 0. O índice −1 seleciona o último item.

```python
bag = ["stone", "glass"]
bag[0] = "bricks"
bag.append("sand")
print(bag[0], bag[-1])
print(len(bag))
```

A saída será `bricks sand` e 3. A atribuição troca um valor na própria posição e `append` acrescenta um novo no fim.

Para percorrer os valores, use `for item in bag`. Se precisar também do índice, use `for i in range(len(bag))` e acesse `bag[i]`. A fatia `bag[:2]` cria uma lista com os dois primeiros itens.
