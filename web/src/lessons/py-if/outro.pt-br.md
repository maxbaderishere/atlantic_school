`mc.get_block(x, y, z)` devolve o nome do bloco na posição. Uma posição vazia tem nome `"air"`.

```python
tile = mc.get_block(1, 0, -5)
if tile == "stone":
    mc.message("STONE")
```

O programa lê a posição no mundo. Coloque o bloco ali antes de executar. Para testar o outro resultado, troque o bloco e execute de novo.
