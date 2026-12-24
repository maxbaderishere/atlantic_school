**Dados** Digite o comprimento inteiro da corda em metros. Cada rolo tem 4 metros. `rolls(n)` devolve o menor número de rolos inteiros. Para zero ou um número negativo, devolve 0 de imediato. Para a verificação, digite `5`.

**Resultado** Envie ao chat o número de rolos. Para 5, espere `2`. Para 4, `1`. Para −1, `0`.

:::hint
Depois de `return 0` só restam comprimentos positivos. Se houver resto, será preciso mais um rolo.
:::

:::hint
```python
def rolls(n):
    if n <= 0:
        return 0
    if n % 4 == 0:
        return n // 4
    return n // 4 + 1


length = int(input())
mc.message(rolls(length))
```
:::
