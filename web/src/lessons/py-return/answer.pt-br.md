Uma função pode responder `True` ou `False`. Escreva `is_treasure(block)`: tesouro é ouro, diamante ou esmeralda.

Teste com o bloco que você colocar com a mão no ponto (3, 0, −8). A condição vira uma frase: `if is_treasure(block):`.

:::hint
Ponha os nomes em uma lista e devolva a resposta da pergunta: `return block in treasures`. Não precisa de `if`.
:::

:::hint
```python
def is_treasure(block):
    treasures = [
        "gold_block",
        "diamond_block",
        "emerald_block",
    ]
    return block in treasures


block = mc.get_block(3, 0, -8)
if is_treasure(block):
    mc.message("Tesouro!")
else:
    mc.message("Bloco comum")
```
:::
