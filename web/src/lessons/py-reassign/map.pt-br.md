**Dados**

As coordenadas `x = 7`, `z = -3` foram lidas na ordem inversa. Troque os valores em uma linha. Coloque `"diamond_block"` no chão.

**Resultado**

O bloco de diamante aparece em (−3, 0, 7). Informe o novo X e o novo Z no chat em duas mensagens.

:::hint
À direita de `=`, escreva os nomes na ordem inversa, mantendo o sinal de cada número.
:::

:::hint
```python
x = 7
z = -3
x, z = z, x
mc.place(x, 0, z, "diamond_block")
mc.message(x)
mc.message(z)
```
:::
