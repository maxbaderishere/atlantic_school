**Dados**

O farol tem base de `"stone"` em (4, 0, −6), `"glass"` logo acima e `"glowstone"` no topo. Envie o endereço no chat.

**Resultado**

Uma torre de três blocos e a mensagem `X=4 Z=-6`.

:::hint
Mantenha X e Z iguais. A luz fica na altura 2. Copie o espaço entre as coordenadas na mensagem.
:::

:::hint
```python
mc.place(4, 0, -6, "stone")
mc.place(4, 1, -6, "glass")
mc.place(4, 2, -6, "glowstone")
mc.message("X=4 Z=-6")
```
:::
