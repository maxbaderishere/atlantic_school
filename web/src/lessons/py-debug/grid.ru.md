**Дано** Попытка выложить прямоугольник из `glass`.

```python
for x in range(3):
    for y in range(2):
        mc.place(x, 0, -8, "glass")
```

**Результат** Исправь координату. Закрой все шесть мест на X от 0 до 2, Y от 0 до 1, Z = −8.

:::hint
Какая переменная цикла не попадает в команду?
:::

:::hint
```python
for x in range(3):
    for y in range(2):
        mc.place(x, y, -8, "glass")
```
:::
