**Dados** A lâmpada está apagada, `on = False`. Atualize o valor como se apertasse o interruptor uma vez.

**Resultado** Envie o novo estado ao chat. Espere `True`. Se começar com a lâmpada acesa, espere `False`.

:::hint
À direita de `=`, use o valor antigo com `not`.
:::

:::hint
```python
on = False
on = not on
mc.message(on)
```
:::
