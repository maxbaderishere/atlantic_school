Escreva o desenho como uma lista de textos de mesmo tamanho, começando por cima. Cada símbolo representa uma posição.

```python
picture = ["..#", "##."]
print(picture[0])
print(picture[1][2])
```

O primeiro índice escolhe a linha e o segundo escolhe o símbolo. A saída será `..#` e um ponto.

As linhas vão de cima para baixo, mas a altura no Minecraft cresce de baixo para cima. Para um desenho começando no chão, use `y = len(picture) - 1 - row`. O índice do símbolo vira X e Z fica fixo. Para enviar o desenho de uma vez, passe uma lista de registros `[x, y, z, material]` a `mc.place_many`.
