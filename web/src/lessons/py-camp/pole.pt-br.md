**Dados**

Faça em (5, 0, 4) um mastro de `"oak_log"` de altura 5. Coloque `"red_wool"` em cima.

**Resultado**

A madeira termina em Y = 4 e a bandeira fica em Y = 5.

:::hint
Guarde a altura em `h`. Coloque a lã com `mc.place`.
:::

:::hint
```python
h = 5
mc.fill(
    5, 0, 4, 5, h - 1, 4, "oak_log"
)
mc.place(5, h, 4, "red_wool")
```
:::
