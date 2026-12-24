**Dados** Seu melhor salto foi de 4 blocos. A nova tentativa chegou a 6. Atualize o recorde só se o salto for maior.

**Resultado** Mostre no chat o recorde final, `6`. Se o salto for de 3, deve ficar `4`.

:::hint
Recue a atualização e deixe a mensagem sem recuo. Assim você verá o resultado mesmo sem bater o recorde.
:::

:::hint
```python
best = 4
jump = 6
if jump > best:
    best = jump
mc.message(best)
```
:::
