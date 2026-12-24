**Dados** Monte uma sala oca de `deepslate_bricks` de (−12, 0, −16) a (−6, 3, −10) com `mode="hollow"`. Use `mc.get_block` para ler a chave esquerda em (−12, 0, −4) e a direita em (−6, 0, −4). A esquerda exige `gold_block` e a direita `emerald_block`.

**Resultado** Com duas chaves certas, abra passagem com ar de (−9, 0, −10) a (−9, 1, −10). Diga no chat por extenso se abriu, se uma chave serve ou se ambas falharam. Posições vazias devem dar recusa.

:::hint
Guarde as duas comparações. Teste as duas juntas e só depois pelo menos uma.
:::

:::hint
```python
mc.fill(
    -12, 0, -16,
    -6, 3, -10,
    "deepslate_bricks",
    mode="hollow",
)
left = mc.get_block(-12, 0, -4)
right = mc.get_block(-6, 0, -4)
left_ok = left == "gold_block"
right_ok = right == "emerald_block"
if left_ok and right_ok:
    mc.fill(
        -9, 0, -10,
        -9, 1, -10, "air",
    )
    mc.message("OPEN")
elif left_ok or right_ok:
    mc.message("ONE")
else:
    mc.message("CLOSED")
```
:::
