Um número sozinho no chat não explica nada. Queremos: “Meu nível: 7”. Tente assim:

```python
mc.message("Meu nível: " + level)
```

Leia o erro no console. Quais são os dois tipos que o Python não quis somar? Transforme o número em texto com `str(level)`.

:::hint
`TypeError` quer dizer “tipo errado”. Coloque só o número dentro de `str(...)`: o texto já é texto.
:::

:::hint
```python
level = mc.get_xp()
text = "Meu nível: "
mc.message(text + str(level))
```
:::
