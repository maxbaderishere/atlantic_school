**Dados** Escreva `house(x, wall)`. Use `wall` em modo `hollow` de (x, 0, −27) até (x + 4, 3, −22). Faça o telhado do mesmo tamanho em Y = 4 com `dark_oak_planks`. Abra uma entrada de dois blocos de altura com ar no meio da parede em Z = −22.

**Resultado** A chamada `house(0, "bricks")` cria uma casa oca com telhado de 5 por 6 e entrada em X = 2. Teste se consegue entrar.

:::hint
Com `hollow`, a face de baixo vira o piso. Abra a entrada logo acima dele, em Y = 1 e 2.
:::

:::hint
```python
def house(x, wall):
    mc.fill(
        x, 0, -27,
        x + 4, 3, -22,
        wall, mode="hollow",
    )
    mc.fill(
        x, 4, -27,
        x + 4, 4, -22,
        "dark_oak_planks",
    )
    mc.fill(
        x + 2, 1, -22,
        x + 2, 2, -22, "air",
    )


house(0, "bricks")
```
:::
