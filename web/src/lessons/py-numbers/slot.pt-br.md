**Dados**

As fileiras começam em 0. Cada uma tem 9 casas numeradas de 0 a 8. As caixas ocupam as casas em ordem a partir da caixa 0. Localize a caixa 32.

**Resultado**

Envie em duas mensagens a fileira e a posição dentro dela. No chat aparecem `3` e depois `5`.

:::hint
O quociente conta as fileiras completas antes da caixa. O resto dá a posição dentro da fileira.
:::

:::hint
```python
box = 32
mc.message(box // 9)
mc.message(box % 9)
```
:::
