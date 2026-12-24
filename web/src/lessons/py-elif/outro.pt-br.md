Este elevador deveria mandar cargas acima de 20 kg para H. Por que ele erra?

```python
mass = 25
if mass > 10:
    mc.message("M")
elif mass > 20:
    mc.message("H")
else:
    mc.message("L")
```

A primeira condição também aceita 25 kg. Inverta os dois testes com suas mensagens e experimente 10, 20 e 21 kg.
