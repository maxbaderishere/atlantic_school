**Dados** Comece com 18 unidades. Cada sinal gasta 4. Mostre a carga antes do sinal enquanto for positiva.

**Resultado** Use `range` para enviar um número por vez ao chat na ordem 18, 14, 10, 6 e 2.

:::hint
Use um passo negativo e o limite inferior 0.
:::

:::hint
```python
for charge in range(18, 0, -4):
    mc.message(charge)
```
:::
