**Dados**

O operador tem `left = "red_wool"` e `right = "blue_wool"`. Troque os valores antes de colocar os blocos.

**Resultado**

Em (−2, 0, −6) há lã azul e em (2, 0, −6), vermelha.

:::hint
Guarde o valor antigo de `left` em `temp`. Passe esse valor a `right` no fim da troca.
:::

:::hint
```python
left = "red_wool"
right = "blue_wool"
temp = left
left = right
right = temp
mc.place(-2, 0, -6, left)
mc.place(2, 0, -6, right)
```
:::
