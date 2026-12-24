**Дано** Город `"North"`, вес 8. В North грузы до 5 кг включительно везёт дрон, остальные поезд. В другие города летит самолёт.

**Результат** В чат идёт `DRONE`, `TRAIN` или `PLANE`. Жди `TRAIN`.

:::hint
Внешний вопрос про город. Внутренний про вес.
:::

:::hint
```python
city = "North"
kg = 8
if city == "North":
    if kg <= 5:
        mc.message("DRONE")
    else:
        mc.message("TRAIN")
else:
    mc.message("PLANE")
```
:::
