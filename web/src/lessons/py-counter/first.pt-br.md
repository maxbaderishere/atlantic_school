**Dados** As vagas vão de 0 a 11. Uma vaga está livre se o número for maior que 3 e divisível por 3.

**Resultado** Percorra todos os números. Envie ao chat uma mensagem com o número da **primeira** vaga livre. Resposta `6`.

:::hint
Use `first = -1` para indicar que ainda não achou nada. Guarde um número só enquanto o valor for −1.
:::

:::hint
```python
first = -1
for n in range(12):
    if n > 3 and n % 3 == 0:
        if first == -1:
            first = n
mc.message(first)
```
:::
