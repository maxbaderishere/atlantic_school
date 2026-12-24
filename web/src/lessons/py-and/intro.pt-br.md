O forno exige minério e carvão. Com `and`, o resultado é `True` só quando os dois testes são verdadeiros.

```python
ore = 4
coal = 1
if ore > 0 and coal > 0:
    mc.message("SMELT")
else:
    mc.message("STOP")
```

Preveja o resultado com 4 e 1. Troque o carvão por zero. Se o lado esquerdo de `and` já der `False`, o Python nem testa o lado direito.

Para limites, use `x >= 1 and x < 4` ou a versão curta `1 <= x < 4`. O intervalo inclui 1 e exclui 4.
