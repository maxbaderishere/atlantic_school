`mc.fill` preenche a região entre cantos opostos. Passe dois endereços X, Y, Z e um material. Os cantos entram na conta. Dentro dos parênteses você pode dividir um comando em várias linhas.

```python
x = 3
z = -5
width = 4
mc.fill(
    x, 0, z,
    x + width - 1, 0, z, "glass"
)
```

A fileira vai de X = 3 a X = 6. Para mudar a profundidade, desloque Z do segundo canto. Para mudar a altura, desloque Y. A grama fica em Y = −1 e construímos sobre ela a partir de Y = 0.

Use variáveis para as medidas. Assim você pode deslocar uma construção mudando as coordenadas de um canto.
