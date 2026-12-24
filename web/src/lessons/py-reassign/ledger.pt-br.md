**Dados**

Você levou 12 tochas, deixou 5 na caverna e encontrou 2. Atualize uma variável.

**Resultado**

Envie ao chat o total após cada mudança. Primeiro `7`, depois `9`.

:::hint
Chame `mc.message` entre a subtração e a soma e outra vez no final.
:::

:::hint
```python
torches = 12
torches = torches - 5
mc.message(torches)
torches = torches + 2
mc.message(torches)
```
:::
