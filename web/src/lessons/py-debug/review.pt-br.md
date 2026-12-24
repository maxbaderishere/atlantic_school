**Dados** A iluminação funciona. Guarde o comprimento e o passo em `length` e `step`, retire o `print` de depuração e explique a finalidade da luz em um comentário com `#`.

```python
for i in range(10):
    print(i)
    mc.place(i, -1, -4, "bricks")
    if i % 3 == 0:
        mc.place(
            i, 0, -4, "glowstone"
        )
```

**Resultado** Mantenha as dez peças e as quatro luzes nos mesmos lugares. Conte as luzes e envie um único total `4` ao chat.

:::hint
Aumente o contador apenas no ramo que coloca a luz.
:::

:::hint
```python
length = 10
step = 3
lights = 0
# Guide walkers at night
for x in range(length):
    mc.place(x, -1, -4, "bricks")
    if x % step == 0:
        mc.place(
            x, 0, -4, "glowstone"
        )
        lights += 1
mc.message(lights)
```
:::
