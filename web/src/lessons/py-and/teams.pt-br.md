**Dados** A liga aceita equipes de tamanho par, de 4 a 10 pessoas inclusive. Inscreveram-se 8 jogadores.

**Resultado** Envie ao chat se a equipe será aceita. Para 8, espere `True`. Para 7 e 12, `False`.

:::hint
Ligue o intervalo ao teste do resto usando `and`.
:::

:::hint
```python
n = 8
mc.message(4 <= n <= 10 and
           n % 2 == 0)
```
:::
