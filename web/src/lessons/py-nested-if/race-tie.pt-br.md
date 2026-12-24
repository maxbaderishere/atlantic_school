**Dados** A e B têm 8 pontos cada. Em caso de empate, vence o menor tempo. A fez 17 segundos e B fez 16.

**Resultado** No chat, `WIN-A` ou `WIN-B` para quem vence por pontos ou tempo. Em empate total, `TIE`. Espere `WIN-B`.

:::hint
Compare os tempos apenas no ramo do empate em pontos.
:::

:::hint
```python
a = 8
b = 8
ta = 17
tb = 16
if a == b:
    if ta < tb:
        mc.message("WIN-A")
    elif tb < ta:
        mc.message("WIN-B")
    else:
        mc.message("TIE")
elif a > b:
    mc.message("WIN-A")
else:
    mc.message("WIN-B")
```
:::
