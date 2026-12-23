O detector responde “0” tanto para terra quanto para lugar vazio. Faça três respostas diferentes:

- vazio (`"air"`): “Coloque um minério”;
- não é minério: “Isso não é minério”;
- minério: construa a coluna e escreva os pontos.

Cada execução manda só uma mensagem. Experimente colocar um `if` dentro do `else`.

:::hint
Primeiro pergunte se está vazio. No `else`, pergunte se há pontos. Os comandos da segunda condição ficam com oito espaços.
:::

:::hint
```python
mc.fill(6, 0, -4, 6, 9, -4, "air")
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0

if ore == "air":
    mc.message("Coloque um minério")
else:
    if points == 0:
        mc.message("Não é minério")
    else:
        mc.message(points)
        mc.fill(
            6, 0, -4,
            6, points - 1, -4,
            "gold_block",
        )
```
:::
