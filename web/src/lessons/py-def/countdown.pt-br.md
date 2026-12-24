**Dados**

`start()` conta de 3 até 1 em um laço e escreve `GO`. Dê a largada para duas equipes.

**Resultado**

O chat mostra duas vezes as quatro linhas `3`, `2`, `1`, `GO`.

:::hint
O corpo do laço dentro da função tem oito espaços de recuo. Use quatro para `GO`.
:::

:::hint
```python
def start():
    for i in range(3, 0, -1):
        mc.message(i)
    mc.message("GO")


start()
start()
```
:::
