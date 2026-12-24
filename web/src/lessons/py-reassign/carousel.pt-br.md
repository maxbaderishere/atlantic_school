**Dados**

Os carrinhos `a`, `b`, `c` levam 12, 23 e 34 blocos. A carga do primeiro vai para o segundo, a do segundo para o terceiro e a do terceiro para o primeiro.

**Resultado**

Mostre no chat as novas cargas na ordem dos carrinhos em três mensagens. Espere `34`, `12`, `23`.

:::hint
À esquerda escreva `a, b, c`. À direita comece pelo carrinho que entrega a carga ao primeiro.
:::

:::hint
```python
a, b, c = 12, 23, 34
a, b, c = c, a, b
mc.message(a)
mc.message(b)
mc.message(c)
```
:::
