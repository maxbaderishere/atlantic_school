O laço `for` sabe de antemão quantas vezes vai repetir. O `while` não sabe: ele funciona **enquanto** a condição for verdade.

```python
steps = 0
while steps < 3:
    mc.message(steps)
    steps += 1
```

Antes de cada repetição, o Python pergunta: “Ainda é `steps < 3`?” Quando a resposta é “não”, o laço termina.

**Cuidado.** Se você esquecer `steps += 1`, a resposta será sempre “sim” e o programa nunca vai acabar. Sem pânico: clique no **Parar** vermelho.
