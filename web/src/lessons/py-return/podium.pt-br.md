**Dados** Pontos por rodada `[6, 9, 4, 9, 2]`. Escreva `best(scores)` para uma lista não vazia. A função devolve o índice da maior pontuação. No empate, vence quem a alcançou primeiro.

**Resultado** Envie o índice e os pontos em duas mensagens no chat, `1` e `9`. Ponha `gold_block` em (índice, 0, −10).

:::hint
Comece com o índice 0 na liderança. Só troque de líder se a pontuação for maior. Devolva o índice ao final do laço.
:::

:::hint
```python
def best(scores):
    win = 0
    for i in range(1, len(scores)):
        if scores[i] > scores[win]:
            win = i
    return win


points = [6, 9, 4, 9, 2]
idx = best(points)
mc.message(idx)
mc.message(points[idx])
mc.place(idx, 0, -10, "gold_block")
```
:::
