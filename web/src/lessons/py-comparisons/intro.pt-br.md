O foguete precisa de pelo menos 10 unidades de combustível. Oito bastam? A comparação dá um valor lógico, `True` (sim) ou `False` (não). Em Python, essas palavras começam com maiúscula e ficam sem aspas.

```python
fuel = 8
ready = fuel >= 10
print(ready)
mc.place(0, 0, -4, "stone")
```

O sinal `=` guarda a resposta. O console vai mostrar `False` e uma pedra vai aparecer no mundo. Troque 8 por 10 e teste o limite.

- `==` significa “igual” e `!=` significa “diferente”.
- `<` e `>` testam “menor” e “maior”.
- `<=` e `>=` incluem a igualdade.

Em cada desafio, envie o resultado com `mc.message`. Você pode escrever cada programa separadamente.
