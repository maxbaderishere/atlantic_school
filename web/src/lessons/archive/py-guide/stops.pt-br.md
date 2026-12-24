O roteiro pode ficar em uma lista. Cada parada é uma **tupla**: vários valores entre parênteses. Parece uma lista, mas não dá para mudar.

```python
stops = [
    (6, 8, "Ponte"),
    (6, 14, "Torre"),
]
for x, z, text in stops:
    print(x, z, text)
```

Faça um roteiro com três paradas. Em cada uma, o guia chega, fala sobre o lugar e espera dois segundos. No fim, ele se despede e some.

:::hint
O laço tem três comandos: `move_to` com `wait=True`, mensagem e pausa. A despedida e o `remove` vêm depois do laço.
:::

:::hint
```python
stops = [
    (6, 8, "A ponte velha"),
    (6, 14, "A torre"),
    (0, 14, "O mercado"),
]
guide = mc.spawn_entity(
    0, 0, 8, "villager", "Guia",
)
for x, z, text in stops:
    guide.move_to(
        x, 0, z, wait=True,
    )
    mc.message(text)
    mc.wait(2)
mc.message("Até logo!")
guide.remove()
```
:::
