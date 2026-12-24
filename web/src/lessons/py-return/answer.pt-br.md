**Dados** Leia o bloco em (3, 0, −8) com `mc.get_block`. Escreva `is_treasure(block)` para reconhecer como tesouro só `gold_block`, `diamond_block` e `emerald_block`.

**Resultado** Use o resultado da função para dizer no chat se encontrou tesouro. Teste ouro e uma posição vazia. As respostas devem ser opostas.

:::hint
Monte uma lista de nomes e devolva o teste `block in treasures`.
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
    mc.message("YES")
else:
    mc.message("NO")
```
:::
