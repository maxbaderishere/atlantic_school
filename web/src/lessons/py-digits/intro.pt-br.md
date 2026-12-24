O vagonete tem um número positivo. Para ler **da direita para a esquerda**, pegue o resto da divisão por 10. A parte inteira da divisão por 10 guarda os outros algarismos.

```python
n = 402
while n > 0:
    digit = n % 10
    print(digit)
    n = n // 10
```

O console mostra 2, 0 e 4. O valor de `n` passa de 402 a 40, 4 e 0. O zero no meio também conta. Se o próprio número for 0, o laço não executa. Às vezes esse caso pede uma condição à parte.

Em cada tarefa, defina o número no código e trabalhe sem convertê-lo em texto.
