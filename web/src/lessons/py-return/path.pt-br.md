**Dados** Em `"..X.X."` o ponto indica uma placa inteira e X uma rachadura. `crack(path)` devolve o índice da primeira rachadura ou −1 se não houver nenhuma.

**Resultado** Envie ao chat os resultados para `"..X.X."` e `"...."`. Espere `2` e `-1` nessa ordem.

:::hint
Devolva o índice assim que achar X. Coloque `return -1` depois do laço para não parar na primeira placa intacta.
:::

:::hint
```python
def crack(path):
    for i in range(len(path)):
        if path[i] == "X":
            return i
    return -1


mc.message(crack("..X.X."))
mc.message(crack("...."))
```
:::
