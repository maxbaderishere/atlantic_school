**Dados** Dois retângulos medem 3 por 5 e 4 por 7. A função `area(w, h)` deve devolver a quantidade de ladrilhos para um retângulo.

**Resultado** Some os resultados das duas chamadas e envie o pedido total `43` ao chat.

:::hint
A área é o produto dos lados. Use `mc.message` fora da função para somar as respostas antes do envio.
:::

:::hint
```python
def area(w, h):
    return w * h


total = area(3, 5) + area(4, 7)
mc.message(total)
```
:::
