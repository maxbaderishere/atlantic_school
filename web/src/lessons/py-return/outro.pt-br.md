Uma função que devolve `True` ou `False` é um predicado. Dê a ela o nome de uma pergunta. Por exemplo, `is_even` significa “o número é par?”.

```python
def is_even(n):
    return n % 2 == 0


if is_even(14):
    mc.message("OK")
```

A comparação já dá um resultado lógico. Você pode devolvê-lo diretamente. Antes de montar o `if`, teste `print(is_even(3))` e `print(is_even(4))` no console.
