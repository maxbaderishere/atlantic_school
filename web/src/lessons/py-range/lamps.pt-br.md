**Dados** Cinco blocos de `glowstone` ao longo da pista em Z = −4. Escolha a altura de 0 a 5.

**Resultado** Distribua uma luz em cada X igual a 0, 3, 6, 9 e 12. Use o passo de `range`.

:::hint
O passo é a diferença entre dois valores vizinhos de X. Para incluir 12, pare depois dele.
:::

:::hint
```python
for x in range(0, 13, 3):
    mc.place(x, 0, -4, "glowstone")
```
:::
