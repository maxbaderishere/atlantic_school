**Dados**

10 casas, `#` para a parte pronta e `.` para a vazia. Use `"#" * 3` para repetir três vezes.

**Resultado**

Mostre no chat 10 etapas de 10% com pausas de 0,5 s. Exemplo da terceira etapa `[###.......] 30%`.

:::hint
No passo `n` há `n` símbolos `#` e `10 - n` pontos. A porcentagem é `n * 10`, e a conta cabe dentro das chaves.
:::

:::hint
```python
for n in range(1, 11):
    bar = "#" * n + "." * (10 - n)
    mc.message(f"[{bar}] {n * 10}%")
    mc.wait(0.5)
```
:::
