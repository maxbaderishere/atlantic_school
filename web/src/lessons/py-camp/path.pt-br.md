**Dados**

Comece em (2, −1, 6). O caminho de `"gravel"` de comprimento 8 vai em Z decrescente.

**Resultado**

O último cascalho fica em Z = −1, todo o caminho no nível da grama.

:::hint
Subtraia de Z o número de passos, que é o comprimento menos um.
:::

:::hint
```python
z = 6
n = 8
end = z - (n - 1)
mc.fill(
    2, -1, z, 2, -1, end, "gravel"
)
```
:::
