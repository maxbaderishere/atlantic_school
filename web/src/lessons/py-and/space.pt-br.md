**Dados** A torre de `bricks` começa em (2, 0, −8) e tem altura 6. Aceite alturas de 3 a 8 e apenas a base vazia. Deixe essa posição livre antes de executar.

**Resultado** Se for permitido, construa a torre. Caso contrário, envie `STOP`. Para concluir, leia a base e erga os seis blocos de tijolos.

:::hint
Leia a base com `mc.get_block`. O último bloco fica uma unidade abaixo da altura.
:::

:::hint
```python
h = 6
base = mc.get_block(2, 0, -8)
if 3 <= h <= 8 and base == "air":
    mc.fill(
        2, 0, -8, 2, h - 1, -8,
        "bricks",
    )
else:
    mc.message("STOP")
```
:::
