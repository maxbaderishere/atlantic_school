**Dados** Conte de 5 a 1. `mc.wait(1)` faz uma pausa de um segundo. Para o clarão, chame `mc.spawn_particle(0, 1, -4, "flame", 50)`.

**Resultado** Envie um número por segundo ao chat. Depois do 1, diga “Fogo!” e mostre o clarão.

:::hint
Diminua de 1 em 1 até o limite 0. Deixe o aviso de lançamento e as partículas fora do laço.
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
