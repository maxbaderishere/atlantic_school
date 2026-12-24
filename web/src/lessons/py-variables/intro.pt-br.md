Uma **variável** associa um nome a um valor. Leia `x = 4` como “atribua o número 4 à variável x”. Você pode usar o nome várias vezes.

```python
x = 4
tile = "glass"
mc.place(x, 0, -3, tile)
mc.message(tile)
```

O chat mostra `glass`. Se você escrever `mc.message("tile")`, vai aparecer a própria palavra `tile`. Escreva os números do endereço X, Y, Z sem aspas. Y = 0 é o nível do chão.

Escolha nomes claros com letras, números e `_`. Não comece com um número. `wall` e `Wall` são nomes diferentes. Atribua um valor antes de ler a variável.
