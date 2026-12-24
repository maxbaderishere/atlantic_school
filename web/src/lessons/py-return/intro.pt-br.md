Uma torta custa três moedas. Vinte moedas bastam para quatro tortas? Veja para onde vai o resultado de `cost(4)`.

```python
def cost(n):
    return n * 3


price = cost(4)
mc.message(20 - price)
```

`return` encerra a chamada e devolve um valor no lugar dela. Aqui, `price` recebe 12 e o chat mostra 8 de troco.

`print` mostra a resposta no console. Se trocar `return n * 3` por `print(n * 3)`, a função vai devolver `None`, que indica ausência de resultado. Não dá para subtrair esse valor de 20.
