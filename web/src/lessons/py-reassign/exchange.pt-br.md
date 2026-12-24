Suponha que `a = 1` e `b = 2`. Depois de `a = b`, ambas valem 2. Fazer `b = a` em seguida não recupera o 1. Guarde esse valor antes.

```python
a = 1
b = 2
temp = a
a = b
b = temp
print(a, b)
```

O Python também troca os valores em uma linha com `a, b = b, a`. Primeiro guarda os dois valores à direita e depois os atribui aos nomes da esquerda na ordem indicada.
