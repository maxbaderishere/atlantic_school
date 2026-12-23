O comando `get_block` olha qual bloco está no endereço e **devolve** o nome dele. Dá para guardar o nome em uma variável e conferir depois:

```python
key = mc.get_block(3, 0, -4)

if key == "gold_block":
    mc.message("Certo!")
else:
    mc.message("Não serve")
```

- Um sinal `=` guarda o valor na variável.
- Dois sinais `==` perguntam: “São iguais?”
- Depois da condição e do `else` há dois-pontos, e os comandos de dentro têm quatro espaços.

Só um dos caminhos acontece. Qual deles, se não houver nada no lugar da chave?
