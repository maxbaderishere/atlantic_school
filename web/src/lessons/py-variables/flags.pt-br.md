**Dados**

Há um tronco `"oak_log"` em X = −4 e outro em 4. Acima do primeiro fica `"red_wool"` e acima do segundo, `"blue_wool"`. Escreva Z = 2 uma única vez.

**Resultado**

As duas bandeiras ficam no chão com lã na altura 1.

:::hint
Crie a variável `z`. Nas quatro chamadas de `mc.place`, altere só X, Y e o material.
:::

:::hint
```python
z = 2
mc.place(-4, 0, z, "oak_log")
mc.place(-4, 1, z, "red_wool")
mc.place(4, 0, z, "oak_log")
mc.place(4, 1, z, "blue_wool")
```
:::
