**Dados** Há um arco (`bow = True`) e 2 flechas. Basta para jogar se forem necessários um arco e pelo menos 3 flechas?

**Resultado** Envie `False` ao chat. Com três flechas e arco, espere `True`.

:::hint
A variável `bow` já tem um valor lógico.
:::

:::hint
```python
bow = True
arrows = 2
mc.message(bow and arrows >= 3)
```
:::
