**Dados** A temperatura é de 0 grau. Com zero ou menos, ponha `ice` em (2, 0, −6). Acima de zero, ponha `blue_wool`.

**Resultado** Gelo no ponto indicado. Teste também com +1 grau.

:::hint
Os dois ramos podem escolher o material. Use `mc.place` depois deles.
:::

:::hint
```python
temp = 0
if temp <= 0:
    block = "ice"
else:
    block = "blue_wool"
mc.place(2, 0, -6, block)
```
:::
