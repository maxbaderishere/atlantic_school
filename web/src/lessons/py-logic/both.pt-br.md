Agora a fechadura é mais exigente: nível 5 ou mais **e** um bloco de ouro no ponto (3, 0, −4).

Faça uma tabela com quatro casos: com ou sem nível, com ou sem chave. Em quantos o portão abre? Confira.

:::hint
Junte as duas condições com `and`. Cada uma é escrita inteira, com o próprio sinal de comparação.
:::

:::hint
```python
mc.fill(
    0, 0, -8,
    6, 3, -8, "stone_bricks",
)
mc.fill(
    3, 0, -8,
    3, 1, -8, "oak_planks",
)
level = mc.get_xp()
key = mc.get_block(3, 0, -4)
good_key = key == "gold_block"
if level >= 5 and good_key:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("Pode passar!")
else:
    mc.message("Fechado")
```
:::
