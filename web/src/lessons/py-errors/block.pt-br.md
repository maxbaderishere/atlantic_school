Há um erro de digitação no nome:

```python
mc.place(0, 0, -4, "stome")
```

Execute e descubra como o erro se chama. Agora capture: se o bloco não existir, o programa coloca uma pedra comum e avisa no chat.

Os erros do Minecraft ficam em `mc.errors`.

:::hint
O caminho é `except mc.errors.UnknownBlockError:`. Não conserte a palavra: queremos ver o programa lidar com ela.
:::

:::hint
```python
block = "stome"
try:
    mc.place(0, 0, -4, block)
except mc.errors.UnknownBlockError:
    mc.message(f"Não há {block}")
    mc.place(0, 0, -4, "stone")
```
:::
