Agora cada achado tem um valor: ouro, 5 pontos; diamante, 10. Calcule a soma `score`.

Faça a conta no papel antes: quanto deve dar?

:::hint
São dois caminhos: `if` para o ouro e `elif` para o diamante. Em cada um, `score` cresce com o próprio valor.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

score = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        score += 5
    elif block == "diamond_block":
        score += 10
mc.message("Pontos: " + str(score))
```
:::
