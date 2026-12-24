**Dados** Contador da bilheteria.

```python
tickets = "5"
for n in range(tickets):
    mc.message(n + 1)
```

**Resultado** Corrija o tipo para enviar cinco números separados de 1 a 5 ao chat.

:::hint
`range` espera um inteiro. Altere o argumento na chamada.
:::

:::hint
```python
tickets = "5"
for n in range(int(tickets)):
    mc.message(n + 1)
```
:::
