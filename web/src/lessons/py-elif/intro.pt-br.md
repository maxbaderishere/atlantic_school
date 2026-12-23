Quando há mais de duas respostas, usamos `elif` entre o `if` e o `else`. É uma abreviação de “senão, se”:

```python
level = mc.get_xp()
if level >= 10:
    mc.message("Mestre")
elif level >= 5:
    mc.message("Construtor")
else:
    mc.message("Iniciante")
```

O Python vai de cima para baixo e para na **primeira** condição verdadeira. As outras ele nem olha.

Seu nível é 12. A primeira e a segunda condição são verdadeiras. Quantas mensagens chegam? E se trocarmos as duas de lugar?
