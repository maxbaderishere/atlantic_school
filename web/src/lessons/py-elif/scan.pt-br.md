**Dados** Leia o bloco em (3, 0, −4) com `mc.get_block`. `coal_ore` vale 1 ponto, `iron_ore` vale 3, `diamond_ore` vale 10 e outros blocos valem 0. Para a verificação, ponha minério de ferro à mão.

**Resultado** Envie os pontos ao chat. Para ferro, espere `3`.

:::hint
Use `if` e dois `elif` para os três tipos. Atribua zero no `else`.
:::

:::hint
```python
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0
mc.message(points)
```
:::
