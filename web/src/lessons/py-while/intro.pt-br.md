O `while` repete comandos enquanto a condição for verdadeira. Um elevador suporta 10 blocos. Como muda a carga ao colocar três por vez?

```python
load = 0
while load + 3 <= 10:
    load += 3
    print(load)
```

O console mostra 3, 6 e 9. O quarto lote não cabe. O teste vem **antes** de cada passo, por isso pode haver zero repetições.

`load += 3` aumenta o número e `load -= 3` diminui. Sem mudança, a condição pode ficar verdadeira para sempre. Se travar, clique em **Parar** e veja o que leva o laço ao fim.
