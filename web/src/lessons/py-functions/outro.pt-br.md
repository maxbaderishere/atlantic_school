Uma função pode receber uma lista inteira. Quais blocos vão ficar lado a lado?

```python
def row(z, blocks):
    for i in range(len(blocks)):
        mc.place(i, 0, z, blocks[i])


row(2, ["stone", "glass"])
```

Qualquer que seja o tamanho da lista, o índice `i` também serve como coordenada X. A função `row` recebe dois argumentos mesmo que a lista tenha dez itens.

Para peças grandes use `mc.fill` com as coordenadas de dois cantos e o material. No fim da chamada, `mode="hollow"` deixa apenas a casca. O material `"air"` abre uma passagem.
