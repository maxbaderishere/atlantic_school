Билет есть? Только тогда стоит искать место в театре. `True` означает «да», `False` означает «нет».

```python
ticket = True
seat = 7
if ticket:
    if seat <= 5:
        mc.message("FRONT")
    else:
        mc.message("BACK")
else:
    mc.message("TICKET?")
```

При билете на место 7 увидишь `BACK`. При `ticket = False` получишь `TICKET?`, даже если место первое.

У внешнего `if` отступ 0, у внутреннего 4 пробела, у его команд 8. Каждое `else` выравнивай со своим `if`.
