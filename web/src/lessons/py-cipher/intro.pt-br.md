Todos no servidor veem o chat. Há dois mil anos, Júlio César tinha o mesmo problema e criou uma cifra: trocar cada letra pela que fica **três posições à frente**. A → D, B → E.

O computador guarda letras como números, então é fácil deslocar:

```python
print(ord("A"))
print(ord("B"))
print(chr(67))
```

- `ord` transforma a letra em número.
- `chr` transforma o número em letra.

Cifre no papel a palavra `CAT` com deslocamento 3. Usamos letras maiúsculas sem acento: são 26, com números em sequência.
