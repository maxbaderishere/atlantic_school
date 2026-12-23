Como fazer um círculo se todos os blocos são quadrados? Lembre o que é um círculo: todos os pontos que ficam **a uma distância de até um raio** do centro.

A raiz quadrada calcula a distância. Se você andar 3 blocos para o lado e 4 para a frente, em linha reta são 5:

```python
import math

print(math.sqrt(25))
print(math.sqrt(3 * 3 + 4 * 4))
print(math.pi)
```

O plano: percorrer todos os blocos de um quadrado, calcular a distância de cada um até o centro e colocar só os que não passam do raio.
