**Dados**

Um poste de dois blocos de madeira com `"glowstone"` no topo. Guarde em `wood` o material, por exemplo `"birch_log"` ou `"spruce_planks"`. Escolha bétula ou pinheiro.

**Resultado**

Os dois blocos do poste são da madeira escolhida. Uma alteração troca o material dos dois.

:::hint
Passe `wood` sem aspas como último argumento nos dois comandos do poste.
:::

:::hint
```python
x = 6
wood = "birch_log"
mc.place(x, 0, -4, wood)
mc.place(x, 1, -4, wood)
mc.place(x, 2, -4, "glowstone")
```
:::
