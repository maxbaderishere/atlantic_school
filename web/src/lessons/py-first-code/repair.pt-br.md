**Dados**

Alguém deixou a linha `mc.place(3, 0, -4, "stone)`. Encontre o sinal que falta. Coloque `"gold_block"` logo acima da pedra.

**Resultado**

Há uma pedra em (3, 0, −4) com ouro em cima.

:::hint
Feche as aspas antes do parêntese. No comando do ouro, altere a altura Y.
:::

:::hint
```python
mc.place(3, 0, -4, "stone")
mc.place(3, 1, -4, "gold_block")
```
:::
