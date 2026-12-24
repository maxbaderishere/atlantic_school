**Dados**

Digite `137` segundos em `input()`. Quantos minutos completos e quantos segundos restam? Use duas mensagens.

**Resultado**

No chat aparecem `2` e depois `17`. Para `60` saem `1` e `0`.

:::hint
Converta a entrada com `int`. O divisor é 60 nas duas operações.
:::

:::hint
```python
time = int(input())
mc.message(time // 60)
mc.message(time % 60)
```
:::
