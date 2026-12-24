**Dados** Uma torre em X = 0 e Z = −4. A primeira pedra `stone` fica em Y = 0.

**Resultado** Com um laço, empilhe seis pedras. A última ficará em Y = 5.

:::hint
O número da repetição vai de 0 a 5. Use esse valor como altura em `mc.place`.
:::

:::hint
```python
for i in range(6):
    mc.place(0, i, -4, "stone")
```
:::
