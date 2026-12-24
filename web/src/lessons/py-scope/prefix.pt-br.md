**Dados**

O código comum `prefix = "MC"` está fora da função. Em `station(n)` leia esse código e junte o número. Chame com 4 e 11.

**Resultado**

O chat mostra `MC4` e depois `MC11`.

:::hint
Leia o texto externo sem atribuir um valor dentro da função. Converta o número com `str`.
:::

:::hint
```python
prefix = "MC"


def station(n):
    mc.message(prefix + str(n))


station(4)
station(11)
```
:::
