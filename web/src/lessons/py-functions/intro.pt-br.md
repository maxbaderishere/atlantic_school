Para colocar blocos parecidos em lugares diferentes, descreva a ação uma vez e passe os valores em cada chamada.

```python
def mark(x, block):
    mc.place(x, 0, 3, block)


mark(2, "glass")
mark(6, "bricks")
```

`x` e `block` no cabeçalho são **parâmetros**. Os valores passados na chamada são **argumentos**. Na primeira chamada, `x` recebe 2 e `block` recebe a string `"glass"`. Na segunda os dois valores mudam.

Passe tantos valores quantos parâmetros foram definidos. A ordem importa. Use aspas para o nome do bloco e escreva a variável sem aspas.
