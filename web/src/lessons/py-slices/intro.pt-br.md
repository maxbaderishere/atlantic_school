A fatia `s[a:b]` vai do índice a até antes de b. O limite vazio indica a extremidade da string. O terceiro número é o passo. Com passo −1 e sem limites, a leitura vai do fim ao começo.

Experimente na rota. A fatia `[1:4]` produz BCD e `[::2]`, ACE. A rota original continua intacta.

```python
route = "ABCDE"
print(route[1:4])
print(route[::2])
print(route[::-1])
```

Cada desafio é um programa independente. Você pode criar um arquivo para cada um e executar o arquivo aberto. Use `mc.message(...)` para responder no chat.
