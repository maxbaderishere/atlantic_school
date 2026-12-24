`mc.fill` recebe X, Y, Z de cada ponta e o material. Ele preenche todo o intervalo, incluindo as pontas.

```python
mc.fill(2, 0, 1, 4, 0, 1, "stone")
```

Há três pedras em X = 2, 3, 4. Para uma fileira de tamanho `n` a partir de `start`, a última posição é `start + n - 1`. Para um bloco use `mc.place(x, y, z, material)`.
