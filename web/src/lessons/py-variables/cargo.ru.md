**Дано**

Вес груза `weight = 14`. Скопируй значение в `tag`.

**Результат**

Покажи в консоли `kg=14`, а в чате только число с бирки.

:::hint
В `print` раздели подпись и `tag` с помощью `sep`. Переменной `tag` присвой значение `weight`.
:::

:::hint
```python
weight = 14
tag = weight
print("kg", tag, sep="=")
mc.message(tag)
```
:::
