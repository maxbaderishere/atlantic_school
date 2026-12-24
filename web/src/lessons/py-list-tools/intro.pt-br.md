```python
line = "stone glass"
items = line.split()
items.insert(0, "sand")
print(items.pop(0))
print(" + ".join(items))
```

`split()` divide o texto nos espaços. `insert(0, x)` coloca o valor no começo. `pop(0)` retira e devolve o primeiro item. Por isso, o console mostra `sand` e `stone + glass`. O método `join` junta textos com o separador indicado.

`items.remove(x)` remove a primeira ocorrência do valor. Se não houver nenhuma, ocorrerá um erro. Confira `if x in items` antes de remover.
