**Dados**

O comando `mc.set_time(0)` marca 06:00. Cada hora vale 1000 ticks.

**Resultado**

Mude o horário e mostre as horas no chat a cada duas horas durante um dia. Exemplo `06:00`, `08:00`… Após 22:00 vem 00:00. Restaure com `mc.reset_time()`.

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
