Monte o jogo completo: cinco tentativas, com quatro segundos cada. Acertou, ganha um diamante e o jogo termina. Acabaram as tentativas, o programa revela o número.

Qual comando sai do laço antes da hora? E qual caminho do laço acontece quando ninguém sai?

:::hint
A vitória é o `break`; a derrota é o `else` do laço `for`. Foi assim na lição “Pare, magma!”.
:::

:::hint
```python
import random


def read_tile():
    pos = mc.get_player_pos()
    return int(pos[0])


for x in range(1, 10):
    if x % 2 == 0:
        color = "white_concrete"
    else:
        color = "blue_concrete"
    mc.place(x, -1, 6, color)

secret = random.randint(1, 9)
for n in range(1, 6):
    mc.message(f"Tentativa {n}")
    mc.wait(4)
    guess = read_tile()
    if guess == secret:
        mc.message("Acertou!")
        mc.give("diamond")
        break
    if secret > guess:
        mc.message("O meu é maior")
    else:
        mc.message("O meu é menor")
else:
    mc.message(f"Era o {secret}")
```
:::
