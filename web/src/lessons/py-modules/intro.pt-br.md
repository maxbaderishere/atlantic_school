O programa cresce, e fica difícil achar as coisas. Podemos levar as funções para outro arquivo. Esse arquivo se chama **módulo**.

Arquivo `builder.py`:

```python
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")
```

Arquivo `main.py`:

```python
import builder

builder.lamp(0)
```

- `import builder` traz o arquivo. O nome vai sem `.py`.
- `builder.lamp` quer dizer “pegue `lamp` de `builder`”.
- “Executar” sempre começa por `main.py`.

No seu módulo, você mesmo precisa importar o `mc`, por isso a primeira linha. No `main.py`, o editor faz isso.
