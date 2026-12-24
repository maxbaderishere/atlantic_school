**Dados** Digite um número inteiro. O tesouro tem duas pistas, o número é par e divisível por 5. Guarde os testes separados. Para a verificação, digite `5`.

**Resultado** Envie ao chat `BOTH` para dois acertos, `ONE` para um ou `ZERO` para nenhum. Para 5, espere `ONE`. Para 10, `BOTH`. Para 3, `ZERO`.

:::hint
Teste o par com `and` antes de verificar se pelo menos uma pista vale.
:::

:::hint
```python
n = int(input())
even = n % 2 == 0
five = n % 5 == 0
if even and five:
    mc.message("BOTH")
elif even or five:
    mc.message("ONE")
else:
    mc.message("ZERO")
```
:::
