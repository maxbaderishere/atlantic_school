**Dados**

Há 8 maçãs à esquerda e 3 à direita. Passe 4 da esquerda para a direita. Guarde a quantidade transferida uma vez.

**Resultado**

Mostre no chat os dois novos totais e a soma em três mensagens. A sequência é `4`, `7`, `11`.

:::hint
Subtraia `move` de `left` e some a `right`. Confira se a soma se manteve.
:::

:::hint
```python
left = 8
right = 3
move = 4
left = left - move
right = right + move
mc.message(left)
mc.message(right)
mc.message(left + right)
```
:::
