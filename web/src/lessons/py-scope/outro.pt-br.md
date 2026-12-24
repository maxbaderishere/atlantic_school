Ao chegar a `return`, a função termina e entrega o valor ao ponto da chamada. Um parâmetro pode ter um **valor padrão**. Assim você pode omitir esse argumento.

```python
def price(n, cost=2):
    total = n * cost
    return total


print(price(4))
print(price(4, cost=5))
```

No console aparecem 8 e 20. Na primeira chamada `cost` vale 2 e na segunda recebe 5. O nome `total` fica dentro da função. Fora dela você pode guardar o resultado com `coins = price(3)`.

Escreva os parâmetros obrigatórios antes dos opcionais. Se pular um argumento no meio, passe o seguinte pelo nome.
