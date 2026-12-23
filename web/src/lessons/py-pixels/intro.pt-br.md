Olhe o programa da lição. Reconhece quem é? Cada texto é uma linha de pixels, e a lista mantém as linhas juntas.

```python
picture = [
    "#.#",
    ".#.",
]
print(picture[0])
print(picture[0][2])
```

O primeiro número escolhe a **linha**; o segundo, o **símbolo** dentro dela.

Há uma armadilha. A linha de número 0 é a **de cima**, mas no Minecraft Y = 0 é embaixo. Sem pensar nisso, o quadro fica de ponta-cabeça.
