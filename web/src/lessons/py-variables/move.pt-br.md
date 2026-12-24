**Dados**

Uma lanterna tem `x = 2`. Dois blocos de `"oak_log"` ficam em Y = 0 e 1 e `"glowstone"` em Y = 2. Z sempre vale −4. Use uma variável para o X dos três blocos e mude seu valor para 6.

**Resultado**

A nova lanterna fica inteira em X = 6. O programa não remove os blocos antigos.

:::hint
O primeiro argumento dos três comandos é `x`. Escreva o número 6 uma vez só.
:::

:::hint
```python
x = 6
mc.place(x, 0, -4, "oak_log")
mc.place(x, 1, -4, "oak_log")
mc.place(x, 2, -4, "glowstone")
```
:::
