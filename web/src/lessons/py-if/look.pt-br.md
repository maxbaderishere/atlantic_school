Execute o programa: surge um portão fechado. Agora coloque **com a mão** um bloco qualquer no ponto (3, 0, −4), em frente ao portão.

No fim do programa, leia esse bloco na variável `key` e mande a variável para o chat. Troque o bloco e execute de novo.

:::hint
Não sabe onde fica o ponto? Use `mc.place(3, 0, -4, "stone")`, encontre a pedra e apague o comando.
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
key = mc.get_block(3, 0, -4)
mc.message(key)
```
:::
