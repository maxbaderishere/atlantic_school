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

Use expressões entre chaves. O formato `:.0%` multiplica a fração por 100 e acrescenta o sinal de porcentagem. Para o relógio, separe minutos inteiros e segundos restantes.

```python
won = 3
print(f"{won / 4:.0%}")
```

Cada desafio é um programa independente. Você pode criar um arquivo para cada um e executar o arquivo aberto. Use `mc.message(...)` para responder no chat.
