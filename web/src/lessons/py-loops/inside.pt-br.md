Adicione a mensagem “Pronto!” no fim do programa. Primeiro, deixe quatro espaços antes dela e execute. Quantas mensagens chegaram?

Tire os espaços para a mensagem aparecer **uma vez só**, com a escada já pronta.

:::hint
Uma linha sem recuo fica depois do laço. O Python só chega nela quando termina todas as repetições.
:::

:::hint
```python
for i in range(6):
    mc.place(0, i, -4, "stone")

for i in range(6):
    mc.place(i + 1, i, -4, "oak_planks")
mc.message("Pronto!")
```
:::
