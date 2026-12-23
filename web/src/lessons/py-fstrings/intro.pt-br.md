Colar textos com `+` e `str()` é cansativo. Coloque a letra `f` antes das aspas e escreva variáveis, e até contas, dentro das chaves:

```python
name = "Max"
gold = 7
print(f"{name}: {gold * 2}")
print(f"{3.14159:.2f}")
print(f"{gold:03}")
```

Depois dos dois-pontos vem o jeito de mostrar o número:

- `:.2f` mostra duas casas depois do ponto;
- `:03` mostra pelo menos três algarismos, com zeros na frente.

Preveja as três linhas. O que acontece sem a letra `f`?
