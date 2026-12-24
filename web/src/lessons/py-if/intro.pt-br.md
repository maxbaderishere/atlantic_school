Na caminhada, só dividimos o pão quando sobra. A condição depois de `if` dá `True` ou `False`.

```python
bread = 3
if bread > 1:
    mc.message("SHARE")
else:
    mc.message("KEEP")
```

Só um ramo será executado. Se houver mais de um pão, o chat mostrará `SHARE`. Caso contrário, o `else` mostrará `KEEP`. Após cada linha com dois-pontos, recue os comandos quatro espaços. Se não houver ação para `False`, pode omitir o `else`.

Cada tarefa é independente. O exemplo inicial mostra um muro com uma porta de tábuas.
