Em `range(start, stop, step)`, o primeiro número entra no percurso e o limite `stop` fica de fora. Sem `step`, o passo vale 1. Sem `start`, a contagem começa em zero.

```python
for x in range(2, 9, 3):
    print(x)
```

Aparecem 2, 5 e 8. O próximo número, 11, passaria de 9. Use um passo negativo para voltar. Por exemplo, `range(6, 2, -2)` dá 6 e 4. Um passo igual a zero causa erro.

Cada tarefa tem seu percurso. Antes de executar, anote o primeiro e o último valor.
