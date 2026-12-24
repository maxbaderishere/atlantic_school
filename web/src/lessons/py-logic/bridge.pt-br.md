**Dados** Digite o número inteiro da placa. São seguras as placas de 1 a 4 e de 7 a 10, incluindo os limites. Para a verificação, digite `5`.

**Resultado** Envie `SAFE` ou `DANGER` ao chat. Para 5, espere `DANGER`. Para 7, `SAFE`.

:::hint
Junte dois intervalos com `or`.
:::

:::hint
```python
x = int(input())
if 1 <= x <= 4 or 7 <= x <= 10:
    mc.message("SAFE")
else:
    mc.message("DANGER")
```
:::
