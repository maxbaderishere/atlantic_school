**Dados**

`platform()` faz um quadrado de `"iron_block"` de (1, 0, 1) a (3, 0, 3). `core()` coloca `"diamond_block"` acima do centro.

**Resultado**

Uma chamada de `launch()` constrói a base e o núcleo e escreve `ONLINE` no chat.

:::hint
Chame as duas funções dentro de `launch` usando os nomes com parênteses. Defina as três antes de iniciar.
:::

:::hint
```python
def platform():
    mc.fill(
        1, 0, 1, 3, 0, 3,
        "iron_block"
    )


def core():
    block = "diamond_block"
    mc.place(2, 1, 2, block)


def launch():
    platform()
    core()
    mc.message("ONLINE")


launch()
```
:::
