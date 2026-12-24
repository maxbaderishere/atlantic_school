**Dados**

Coloque duas lanternas em X = 2 e 5 com Z = −4. Cada uma tem dois blocos de `"birch_log"` e `"glowstone"` no topo.

**Resultado**

Duas torres iguais de três blocos, separadas por duas casas. Use as mesmas variáveis de material para as duas.

:::hint
Guarde os endereços em `left` e `right` e os materiais em `wood` e `lamp`.
:::

:::hint
```python
left = 2
right = 5
wood = "birch_log"
lamp = "glowstone"
mc.place(left, 0, -4, wood)
mc.place(left, 1, -4, wood)
mc.place(left, 2, -4, lamp)
mc.place(right, 0, -4, wood)
mc.place(right, 1, -4, wood)
mc.place(right, 2, -4, lamp)
```
:::
