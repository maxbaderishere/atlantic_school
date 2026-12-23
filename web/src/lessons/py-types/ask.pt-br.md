Agora quem está no teclado escolhe a altura da torre. O comando `input` escreve a pergunta no console e espera você digitar a resposta e apertar Enter:

```python
answer = input("Altura: ")
print(answer * 2)
```

Execute e responda `4`. Por que deu 44, e não 8? A resposta do `input` é sempre texto, mesmo quando só tem algarismos.

Transforme a resposta em número e construa com `"bricks"` uma torre dessa altura no ponto (3, 0, −4).

:::hint
O número sai assim: `int(answer)`. O tijolo de cima fica um abaixo: a contagem começa do zero.
:::

:::hint
```python
answer = input("Altura: ")
top = int(answer) - 1
mc.fill(
    3, 0, -4,
    3, top, -4, "bricks",
)
```
:::
