Lance um foguete: o chat mostra 5, 4, 3, 2, 1 com um segundo de pausa, depois “Fogo!” e chamas.

As chamas são partículas: `mc.spawn_particle(0, 1, -4, "flame", 50)`. Pode apagar o programa antigo.

:::hint
Contamos do 5 para trás até chegar ao 0: `range(5, 0, -1)`. O zero fica de fora.
:::

:::hint
```python
for n in range(5, 0, -1):
    mc.message(n)
    mc.wait(1)
mc.message("Fogo!")
mc.spawn_particle(
    0, 1, -4, "flame", 50,
)
```
:::
