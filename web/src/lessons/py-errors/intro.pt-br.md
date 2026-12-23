Um erro para o programa. Mas às vezes já sabemos o que pode dar errado e queremos dizer ao Python o que fazer.

```python
try:
    height = int("cinco")
    print("não chega aqui")
except ValueError:
    height = 1
print(height)
```

- Dentro do `try` fica o que pode quebrar.
- `except ValueError` diz o que fazer se acontecer **esse** erro.
- Se não houver erro, o caminho do `except` é pulado.

Você já viu o nome do erro: ele aparece na última linha da mensagem vermelha.
