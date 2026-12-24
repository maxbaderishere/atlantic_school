Uma pessoa pagou e ficou sem moedas. Ela deve perder o ingresso? Guarde a resposta para “havia dinheiro suficiente?” antes do pagamento.

```python
coins = 7
fee = 6
can_pay = coins >= fee
coins = 0
mc.message(can_pay)
```

`can_pay` continua `True`. O Python comparou os números uma vez na atribuição. Para saber se dá para pagar de novo, compare de novo.

Dê nomes curtos aos testes, como `has_key` ou `is_open`. Assim, até uma regra complexa fica fácil de ler.
