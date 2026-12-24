**Dados** Coloque qualquer bloco em (3, 0, −4) com a mão. Leia o bloco com `mc.get_block`.

**Resultado** O chat mostra o nome do bloco. Para pedra, `stone`. Se a posição estiver vazia, `air`.

:::hint
Guarde o resultado numa variável e passe a variável sem aspas para `mc.message`.
:::

:::hint
```python
key = mc.get_block(3, 0, -4)
mc.message(key)
```
:::
