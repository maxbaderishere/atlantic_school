Faça uma barra de carregamento, como nos jogos:

`[###.......] 30%`

São dez passos, com meio segundo de pausa. A multiplicação repete o símbolo: `"#" * 3` é `"###"`.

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
