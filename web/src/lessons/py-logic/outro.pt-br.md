`mc.get_xp()` devolve seu nível de experiência. `mc.get_block` lê um bloco do mundo. Compare os valores como números e textos comuns.

```python
level = mc.get_xp()
tile = mc.get_block(0, 0, -5)
print(level, tile)
```

Se faltar nível para testar, execute `mc.add_xp(5)` uma vez em separado. Você ganhará cinco níveis. Para desfazer o ajuste, execute `mc.add_xp(-5)` uma vez em separado depois do teste. Retire esses comandos da solução.
