**Дано**

`name = "iron_ore"`

**Результат**

Если встречается `_ore`, сообщи ORE, иначе OTHER. В чат отправь `ORE`.

:::hint
Используй `in` внутри условия.
:::

:::hint
```python
name = "iron_ore"
if "_ore" in name:
    mc.message("ORE")
else:
    mc.message("OTHER")
```
:::
