**Дано**

Поставь два фонаря на X = 2 и 5 при Z = −4. У каждого снизу два блока `"birch_log"` и сверху `"glowstone"`.

**Результат**

Две одинаковые башенки по три блока, между ними две свободные позиции. Обе используют одни и те же имена материалов.

:::hint
Сохрани два адреса в `left` и `right`, материалы в `wood` и `lamp`.
:::

:::hint
```python
left = 2
right = 5
wood = "birch_log"
lamp = "glowstone"
mc.place(left, 0, -4, wood)
mc.place(left, 1, -4, wood)
mc.place(left, 2, -4, lamp)
mc.place(right, 0, -4, wood)
mc.place(right, 1, -4, wood)
mc.place(right, 2, -4, lamp)
```
:::
