**Dados** Estrada com dois erros de cálculo. Use `print(x, x // 3)` dentro do laço para investigar.

```python
for x in range(1, 10):
    mc.place(x, -1, -4, "bricks")
    if x // 3 == 0:
        mc.place(
            x, 0, -4, "glowstone"
        )
```

**Resultado** Em Z = −4, coloque `bricks` em Y = −1 de X = 0 a 9. Em Y = 0, coloque `glowstone` só em X = 0, 3, 6 e 9.

:::hint
Confira o início do intervalo. Para verificar os múltiplos, use o resto da divisão.
:::

:::hint
```python
for x in range(10):
    print(x, x % 3)
    mc.place(x, -1, -4, "bricks")
    if x % 3 == 0:
        mc.place(
            x, 0, -4, "glowstone",
        )
```
:::
