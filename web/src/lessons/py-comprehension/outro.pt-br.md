A compreensão também aceita uma condição. Qual é o resultado?

```python
nums = range(10)
even = [
    n for n in nums if n % 2 == 0
]
print(even)
```

Qual é a diferença entre `sorted(heights)` e `heights.sort()`? O segundo muda a própria lista e não devolve nada. Qual é melhor se você ainda precisa da ordem antiga?

★ Faça as montanhas da maior para a menor: `sorted(heights, reverse=True)`.
