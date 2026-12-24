Na caverna basta uma fonte de luz. `or` dá `True` quando pelo menos uma condição é verdadeira, inclusive se as duas forem. `not` troca `True` por `False` e vice-versa.

```python
lantern = False
torch = True
dark = not (lantern or torch)
mc.message(dark)
```

A tocha está acesa, então os parênteses dão `True`. Depois do `not`, a resposta para “Está escuro?” é `False`. Mude `torch` para `False` e preveja o resultado.

Para comparar com duas palavras, escreva os dois testes completos, como `b == "ice" or b == "snow"`. Uma palavra não vazia sozinha conta como verdadeira.
