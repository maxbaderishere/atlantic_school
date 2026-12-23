Crie um aldeão `"villager"` no ponto (0, 0, 8) e faça-o brilhar. Depois de dois segundos, troque o nome dele pelo seu; depois de mais dois, remova.

Por que `remove` aparece no fim dos nossos programas? Execute duas vezes sem essa linha e veja. O botão “Limpar terreno” tira o aldeão que sobrar.

:::hint
Todos os comandos vão para `guide` com um ponto: `guide.glow()`, `guide.set_name(...)`, `guide.remove()`.
:::

:::hint
```python
guide = mc.spawn_entity(
    0, 0, 8, "villager", "Guia",
)
guide.glow()
mc.wait(2)
guide.set_name("Max")
mc.wait(2)
guide.remove()
```
:::
