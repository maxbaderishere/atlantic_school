**Dados**

Duas funções `left()` e `right()` enviam `L` e `R` ao chat. A rota é `"LRRL"`.

**Resultado**

Percorra as letras e chame a função certa para cada uma. Quatro mensagens no chat, `L`, `R`, `R`, `L`.

:::hint
Dentro do laço escolha a chamada com `if` e `else`.
:::

:::hint
```python
def left():
    mc.message("L")


def right():
    mc.message("R")


for turn in "LRRL":
    if turn == "L":
        left()
    else:
        right()
```
:::
