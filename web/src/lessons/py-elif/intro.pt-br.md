Na liga há três categorias. Sete ou mais vitórias valem A, de quatro a seis valem B e as demais valem C.

```python
wins = 8
if wins >= 7:
    mc.message("A")
elif wins >= 4:
    mc.message("B")
else:
    mc.message("C")
```

Leia `elif` como “senão, se”. Com oito vitórias, as duas condições são verdadeiras, mas só a primeira vale. Alinhe `elif` com `if`. Você pode usar vários `elif`. O `else` cobre o restante.
