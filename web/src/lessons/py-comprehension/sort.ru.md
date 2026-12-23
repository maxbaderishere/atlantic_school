Стартовая программа строит гряду гор. Позади неё, на Z = −8, построй те же горы, но **от низкой к высокой**.

Самую высокую отметь: напиши её высоту в чат.

:::hint
Положи новый список в переменную: `ordered = sorted(heights)`. Дальше тот же цикл, только с `ordered` и другим Z.
:::

:::hint
```python
heights = [5, 2, 7, 1, 4]
for x in range(len(heights)):
    top = heights[x] - 1
    mc.fill(
        x, 0, -4,
        x, top, -4, "stone",
    )

ordered = sorted(heights)
for x in range(len(ordered)):
    top = ordered[x] - 1
    mc.fill(
        x, 0, -8,
        x, top, -8, "bricks",
    )
mc.message(max(heights))
```
:::
