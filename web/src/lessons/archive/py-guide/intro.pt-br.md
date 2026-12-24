O comando `spawn_entity` cria uma criatura e a **devolve**. Guardamos em uma variável para controlar depois:

```python
guide = mc.spawn_entity(
    0, 0, 8, "villager", "Guia",
)
guide.glow()
mc.wait(3)
guide.remove()
```

`guide` é um **objeto**: um valor que tem os próprios comandos, os métodos. Você já conhece alguns: `word.upper()`, `blocks.append(...)`. A criatura tem outros:

- `move_to(x, y, z)`: vá até lá;
- `set_name("…")`: mude de nome;
- `freeze()`: fique parado;
- `position()`: onde você está?
- `remove()`: desapareça.
