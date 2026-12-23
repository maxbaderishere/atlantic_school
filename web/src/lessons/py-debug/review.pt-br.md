A estrada funciona. Agora deixe o programa claro para outra pessoa:

- coloque o tamanho e o passo nas variáveis `length` e `step`;
- tire o `print` que ajudou na busca;
- escreva um comentário. Ele começa com `#`, e o Python não executa essa parte.

O resultado no mundo deve continuar **exatamente igual**.

:::hint
Um bom comentário responde “para quê”, e não “o quê”. O comando já está ali para ser lido.
:::

:::hint
```python
length = 10
step = 3

# para não se perder à noite
for x in range(length):
    mc.place(x, -1, -4, "bricks")
    if x % step == 0:
        mc.place(
            x, 0, -4, "glowstone",
        )
```
:::
