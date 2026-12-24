**Dados** Há 24 biscoitos. Veja se cada pessoa recebe pelo menos 3. Por enquanto há 0 convidados. Com zero, responda negativamente.

**Resultado** Faça duas verificações seguidas, para 0 e 8 convidados. O chat deve mostrar `False` e `True` sem erro de divisão por zero.

:::hint
Teste o número de pessoas à esquerda de `and` e faça a divisão à direita.
:::

:::hint
```python
n = 0
ok = n > 0 and 24 // n >= 3
mc.message(ok)
n = 8
mc.message(n > 0 and 24 // n >= 3)
```
:::
