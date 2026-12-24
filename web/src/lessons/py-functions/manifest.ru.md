**Дано**

`report(label, stock)` получает название склада и список размеров партий. Передай `"A"` с `[3, 2, 6]` и `"B"` с `[8, 5]`.

**Результат**

В чате два итога `A=11` и `B=13`.

:::hint
Внутри f-строки используй `sum(stock)`.
:::

:::hint
```python
def report(label, stock):
    total = sum(stock)
    mc.message(f"{label}={total}")


report("A", [3, 2, 6])
report("B", [8, 5])
```
:::
