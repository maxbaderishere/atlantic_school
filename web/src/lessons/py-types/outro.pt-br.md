`mc.place(x, y, z, material)` coloca um bloco. Y = 0 é o nível do chão. Para uma fileira, passe as duas pontas a `mc.fill`. As duas contam.

```python
mc.fill(2, 0, 3, 2, 2, 3, "glass")
```

A coluna ocupa três alturas, 0, 1 e 2. Uma coordenada decimal cai na posição inteira imediatamente abaixo ou igual a ela. Por exemplo, −1.2 cai em −2.

`mc.wait(0.5)` pausa o programa por meio segundo.
