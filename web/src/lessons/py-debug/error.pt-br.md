Copie este programa **do jeito que está**, com os erros:

```python
higth = 4
for y in range(height)
    mc.place(0, y, -4, "stone")
```

Execute. Conserte o que o Python apontar e execute de novo. O segundo erro só aparece depois do primeiro. Por quê?

:::hint
O primeiro erro está no fim da linha do `for`. O segundo está no nome: compare letra por letra nas duas linhas.
:::

:::hint
```python
height = 4
for y in range(height):
    mc.place(0, y, -4, "stone")
```
:::
