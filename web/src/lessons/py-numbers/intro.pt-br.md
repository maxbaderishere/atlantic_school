Há 19 tochas numa caixa. Cada pacote leva 4. Quantos pacotes completos dá para montar e quantas tochas sobram?

```python
n = 19
print(n // 4)
print(n % 4)
```

`//` dá o quociente arredondado para baixo, aqui 4. `%` dá o resto, aqui 3. Confira no papel. A conta `4 * 4 + 3` devolve 19.

Com divisor positivo, o resto vai de zero até uma unidade abaixo do divisor. O resto da divisão de um número par por 2 é zero.
