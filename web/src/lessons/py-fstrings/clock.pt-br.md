Faça um dia inteiro passar e mostre a hora no relógio: `06:00`, `08:00`…

No jogo, o dia começa às seis da manhã. `mc.set_time(0)` é 6:00, e cada hora soma 1000. Vá de 2 em 2 horas, de 0 até 22. No fim, volte ao normal com `mc.reset_time()`.

:::hint
A hora no relógio é `hour + 6`. Depois das 23, volta ao zero, então use o resto: `(hour + 6) % 24`. Dois algarismos: `:02`.
:::

:::hint
```python
for hour in range(0, 24, 2):
    mc.set_time(hour * 1000)
    clock = (hour + 6) % 24
    mc.message(f"{clock:02}:00")
    mc.wait(1)
mc.reset_time()
```
:::
