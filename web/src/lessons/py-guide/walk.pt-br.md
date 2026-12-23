O guia deve andar até o ponto (6, 0, 8) e só lá dizer “Chegamos!”. O caminho precisa estar plano e livre.

`move_to(6, 0, 8, wait=True)` espera ele chegar. Tente primeiro **sem** `wait=True`. Quando a mensagem aparece?

:::hint
Se aparecer `NoPathError`, há um bloco no caminho ou um buraco no chão. O destino é o ar logo acima da terra, Y = 0.
:::

:::hint
```python
guide = mc.spawn_entity(
    0, 0, 8, "villager", "Guia",
)
guide.move_to(6, 0, 8, wait=True)
mc.message("Chegamos!")
mc.wait(2)
guide.remove()
```
:::
