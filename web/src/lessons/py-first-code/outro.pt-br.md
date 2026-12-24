`mc.place` coloca um bloco em uma posição. Passe primeiro três números X, Y, Z e depois o nome do material entre aspas. Separe os valores com vírgulas.

```python
mc.place(1, 0, -2, "glass")
mc.place(1, 1, -2, "bricks")
```

X e Z marcam o lugar no terreno. O sinal de menos leva para o lado das coordenadas negativas. Y define a altura. Em Y = 0 o bloco fica sobre a grama. Em Y = 1 fica um bloco acima.

Aqui o vidro fica embaixo e os tijolos em cima. Ao escrever duas vezes na mesma posição, fica o último material.
