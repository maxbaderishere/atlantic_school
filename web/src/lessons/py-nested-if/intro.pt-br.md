Tem ingresso? Só vale procurar o assento no teatro se tiver. `True` significa “sim” e `False` significa “não”.

```python
ticket = True
seat = 7
if ticket:
    if seat <= 5:
        mc.message("FRONT")
    else:
        mc.message("BACK")
else:
    mc.message("TICKET?")
```

Para o assento 7 com ingresso, o resultado é `BACK`. Com `ticket = False` será `TICKET?`, mesmo no primeiro assento.

O `if` externo começa na primeira coluna. O interno tem recuo de quatro espaços e seus comandos têm oito. Alinhe cada `else` com o `if` correspondente.
