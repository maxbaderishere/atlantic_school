**Dados**

`name = "iron_ore"`

**Resultado**

Se encontrar `_ore`, indique ORE. Caso contrário, OTHER. Envie `ORE` no chat.

:::hint
Use `in` dentro da condição.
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
