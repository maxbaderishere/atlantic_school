**Дано** Нужны 3 кирки, на складе 8. Отправь в чат `BUY` при нехватке, `EXACT` при равенстве или число лишних кирок при избытке.

**Результат** В чате число `5`. Попробуй также запасы 3 и 2.

:::hint
В последней ветке уже известно, что запас больше заказа.
:::

:::hint
```python
stock = 8
need = 3
if stock < need:
    mc.message("BUY")
elif stock == need:
    mc.message("EXACT")
else:
    mc.message(stock - need)
```
:::
