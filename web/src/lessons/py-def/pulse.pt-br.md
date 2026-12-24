**Dados**

Defina um pulso `flash()` em (5, 2, −4). Ponha `"glowstone"`, espere com `mc.wait(0.5)`, troque por `"blue_wool"` e espere outra vez.

**Resultado**

Três pulsos em uma execução. A lã azul fica no fim.

:::hint
Chame a função em um laço de três repetições.
:::

:::hint
```python
def flash():
    mc.place(5, 2, -4, "glowstone")
    mc.wait(0.5)
    mc.place(5, 2, -4, "blue_wool")
    mc.wait(0.5)


for i in range(3):
    flash()
```
:::
