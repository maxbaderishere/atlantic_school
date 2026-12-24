**Dados** Há 18 maçãs para 4 jogadores. Primeiro verifique se há jogadores. Depois veja se dá para dividir todas por igual.

**Resultado** No chat, `NONE` sem jogadores, `FAIR` na divisão exata ou o número de maçãs que sobram. Espere `2`.

:::hint
Calcule o resto só com um número positivo de jogadores. Não se divide por zero.
:::

:::hint
```python
n = 4
if n > 0:
    rest = 18 % n
    if rest == 0:
        mc.message("FAIR")
    else:
        mc.message(rest)
else:
    mc.message("NONE")
```
:::
