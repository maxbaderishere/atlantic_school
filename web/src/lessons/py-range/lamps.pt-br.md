Coloque pedras luminosas ao longo da estrada em X = 0, 3, 6, 9 e 12, Z = −4. Use só um laço, sem multiplicar.

:::hint
O passo é 3. Para a lâmpada do 12 aparecer, o fim precisa ser **maior** que 12.
:::

:::hint
```python
for x in range(0, 13, 3):
    mc.place(x, 0, -4, "glowstone")
```
:::
