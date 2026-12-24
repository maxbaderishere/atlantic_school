**Дано** Очередь `"Leo Lia Tom"`.

**Результат** Перенеси первого в конец дважды. Отправь в чат одну строку `Tom Leo Lia`.

:::hint
`pop(0)` вернёт имя для `append`.
:::

:::hint
```python
team = "Leo Lia Tom".split()
for i in range(2):
    team.append(team.pop(0))
mc.message(" ".join(team))
```
:::
