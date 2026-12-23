O programa pensa em um número de 1 a 9 e compara com a sua peça. São três respostas: “Acertou!”, “Meu número é maior”, “Meu número é menor”.

Para testar, mostre o número secreto no console. Depois apague essa linha para não espiar.

:::hint
`secret = random.randint(1, 9)`. Depois `if`, `elif` e `else`: igual, maior, menor.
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
mc.message("Escolha a peça")
mc.wait(4)
guess = read_tile()
if guess == secret:
    mc.message("Acertou!")
elif secret > guess:
    mc.message("O meu é maior")
else:
    mc.message("O meu é menor")
```
:::
