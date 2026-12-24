O museu aceita ingresso ou cartão de visitante. Até os visitantes precisam esperar a abertura.

```python
paid = False
vip = True
open_now = False
ok = (paid or vip) and open_now
mc.message(ok)
```

Sem parênteses, a ordem é `not`, depois `and`, depois `or`. Agrupe as alternativas com parênteses. Aqui, tanto quem tem ingresso quanto quem tem cartão precisa de `open_now`.

Tire os parênteses e mude `paid` para `True`. Por que o ingresso agora libera o museu fechado?
