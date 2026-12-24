**Dados** Leia (1, 0, −9) e (5, 0, −9) com `mc.get_block`. Para a verificação, deixe ambas vazias.

**Resultado** Envie `SYNC` ao chat apenas se as duas posições tiverem blocos iguais e não forem vazias. Caso contrário, `WAIT`. Para espaços vazios, espere `WAIT`.

:::hint
Dois valores `"air"` também são iguais. Exclua o ar com outro teste.
:::

:::hint
```python
a = mc.get_block(1, 0, -9)
b = mc.get_block(5, 0, -9)
if a == b and a != "air":
    mc.message("SYNC")
else:
    mc.message("WAIT")
```
:::
