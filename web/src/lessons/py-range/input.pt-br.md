**Dados** Digite no console a quantidade de pares, de 1 a 9. Use 5 na verificação. Os números são pares a partir de 2.

**Resultado** Use um laço para enviar ao chat um número por par. Para 5, saem 2, 4, 6, 8 e 10. Teste também 3 → 2, 4 e 6.

:::hint
Dobre a quantidade de pares e some 1 para o limite. Converta a resposta de `input` em `int`.
:::

:::hint
```python
pairs = int(input())
end = 2 * pairs + 1
for gate in range(2, end, 2):
    mc.message(gate)
```
:::
