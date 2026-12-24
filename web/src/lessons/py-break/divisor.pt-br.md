**Dados** Divida 21 jogadores em equipes iguais. Cada equipe tem de 2 a 10 jogadores.

**Resultado** Comece em 2 e ache o primeiro tamanho que divide 21 sem resto. Envie um número `3` ao chat e saia do laço.

:::hint
Quando `21 % size == 0`, use `break` depois da mensagem.
:::

:::hint
```python
for size in range(2, 11):
    if 21 % size == 0:
        mc.message(size)
        break
```
:::
