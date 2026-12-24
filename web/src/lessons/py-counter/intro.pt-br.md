Uma equipe consegue dois lingotes a mais a cada dia. Para contar os dias, some 1. Para saber a produção total, some a quantidade de cada lote.

```python
days = 0
total = 0
for batch in range(2, 7, 2):
    days += 1
    total += batch
    print(days, total)
```

`total += batch` equivale a `total = total + batch`. A soma parte de 0 e passa por 2, 6 e 12. Defina o valor inicial **antes** do laço. Se fizer isso dentro dele, a soma vai zerar a cada passo.

Nas tarefas com minérios, crie primeiro a amostra do enunciado. `mc.get_block(x, y, z)` devolve o nome do bloco na posição. O exemplo inicial mostra uma possível amostra.
