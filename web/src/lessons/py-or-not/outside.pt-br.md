**Dados** Digite X inteiro. O mapa vai de −4 a 4 inclusive. Para a verificação, digite `5`.

**Resultado** Se a pessoa saiu do mapa, envie `OUT` ao chat, senão `IN`. Para 5, espere `OUT`. Para −4, `IN`.

:::hint
É possível sair tanto pela esquerda quanto pela direita.
:::

:::hint
```python
x = int(input())
if x < -4 or x > 4:
    mc.message("OUT")
else:
    mc.message("IN")
```
:::
