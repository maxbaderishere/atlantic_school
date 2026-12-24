**Dados** Contagem de números pares de 1 a 12.

```python
for n in range(1, 13):
    count = 0
    if n % 2 == 0:
        count += 1
mc.message(count)
```

**Resultado** Ache onde a contagem se perde. O chat deve receber um número `6`.

:::hint
Use `print` no início de cada passo para ver quanto sobrou da soma.
:::

:::hint
```python
count = 0
for n in range(1, 13):
    if n % 2 == 0:
        count += 1
mc.message(count)
```
:::
