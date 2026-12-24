**Dados**

A função `sign()` coloca `"stone"` em (2, 0, 6) e `"glowstone"` logo acima.

**Resultado**

Após a chamada há um sinal luminoso de dois blocos no chão.

:::hint
Defina a função com dois `mc.place` e escreva `sign()` sem recuo abaixo.
:::

:::hint
```python
def sign():
    mc.place(2, 0, 6, "stone")
    mc.place(2, 1, 6, "glowstone")


sign()
```
:::
