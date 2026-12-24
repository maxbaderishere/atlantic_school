Com dois interruptores, teste as quatro combinações. Mude os dois valores e tente prever a mensagem.

```python
a = False
b = True
if a and b:
    mc.message("2")
elif a or b:
    mc.message("1")
else:
    mc.message("0")
```

O `or` também aceita dois interruptores ligados. Aqui ele só aparece depois que o par falhou. Por isso o segundo ramo detecta exatamente um interruptor ligado.
