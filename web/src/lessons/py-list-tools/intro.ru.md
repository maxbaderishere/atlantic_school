```python
line = "stone glass"
items = line.split()
items.insert(0, "sand")
print(items.pop(0))
print(" + ".join(items))
```

`split()` делит строку по пробелам. `insert(0, x)` ставит значение в начало списка. `pop(0)` извлекает первый элемент и возвращает его. Поэтому в консоли будут `sand` и `stone + glass`. Метод `join` соединяет строки указанным разделителем.

`items.remove(x)` убирает первое вхождение значения. Если такого нет, получишь ошибку. Проверь `if x in items` перед удалением.
