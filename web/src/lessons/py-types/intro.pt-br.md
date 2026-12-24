`input()` espera uma resposta no console. Digite 4 e pressione Enter. Tente prever as duas linhas de saída.

```python
answer = input()
print(answer + "1")
print(int(answer) + 1)
```

Você verá 41 e depois 5. A resposta de `input` sempre é texto (`str`). Com duas strings, `+` une os textos. Com números, faz uma soma.

- `int("4")` dá o inteiro 4.
- `float("4.5")` dá um número decimal. Use ponto na entrada.
- `str(4)` dá a string `"4"`, que você pode juntar a um rótulo.

`mc.message` manda a resposta ao chat do jogo. Depois da verificação, mude a entrada e confira se a resposta muda também.
