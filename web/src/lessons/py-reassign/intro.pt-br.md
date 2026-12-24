O carrinho tinha 6 blocos. Um foi descarregado. Tente prever a saída.

```python
load = 6
ticket = load
load = load - 1
print(ticket, load)
```

O Python calcula primeiro a parte da direita. Pega o valor antigo de `load`, subtrai 1 e guarda 5 no mesmo nome. Isso é uma **reatribuição**. Em `ticket` continua o 6.

`+` soma e `-` subtrai. Faça duas colunas no papel e anote os valores das variáveis em cada linha. Envie o resultado ao jogo com `mc.message(load)`.
