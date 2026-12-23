Execute o programa: aparece uma lanterna. Faça uma alameda com quatro lanternas em X = 0, 3, 6 e 9.

Não mude a função. Chame a função dentro de um laço.

:::hint
Os números das repetições são 0, 1, 2, 3. Por quanto multiplicar `i` para ter 0, 3, 6, 9? No Python, a multiplicação é o asterisco `*`.
:::

:::hint
```python
def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


for i in range(4):
    lamp(i * 3)
```
:::
