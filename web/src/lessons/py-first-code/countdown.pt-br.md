**Dados**

Faltam três segundos para a largada. Faça uma contagem regressiva sem pausas.

**Resultado**

O chat recebe três mensagens separadas, `3`, `2` e `1`, nessa ordem.

:::hint
Cada chamada de `mc.message` envia uma mensagem nova. Números podem ficar sem aspas.
:::

:::hint
```python
mc.message(3)
mc.message(2)
mc.message(1)
```
:::
