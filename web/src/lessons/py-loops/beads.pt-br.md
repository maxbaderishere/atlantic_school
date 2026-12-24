**Dados** Cinco blocos de `snow_block`. O primeiro fica em (0, 0, −18). Deixe um espaço de um bloco entre vizinhos.

**Resultado** Use um laço para colocar neve apenas em X = 0, 2, 4, 6 e 8, com Y = 0 e Z = −18.

:::hint
Por quanto você deve multiplicar 0, 1, 2, 3 e 4 para obter os números pares?
:::

:::hint
```python
for i in range(5):
    x = i * 2
    mc.place(
        x, 0, -18, "snow_block"
    )
```
:::
