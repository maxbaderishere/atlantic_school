Um laço pode lembrar coisas. Para isso, criamos a variável **antes** do laço e mudamos **dentro** dele:

```python
total = 0
for n in range(1, 5):
    total += n
    print(n, total)
mc.message(total)
```

Escrever `total += n` é a forma curta de `total = total + n`.

Preencha a tabela: quanto valem `n` e `total` em cada repetição? E o que acontece se a linha `total = 0` for para dentro do laço?
