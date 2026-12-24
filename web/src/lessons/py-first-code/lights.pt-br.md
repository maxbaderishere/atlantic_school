**Dados**

O semáforo fica em (0, 0, −5). Coloque a lã vermelha `"red_wool"` e troque pela verde `"lime_wool"` na mesma execução.

**Resultado**

No fim aparece apenas um bloco verde. O vermelho pode sumir tão rápido que você nem o vê.

:::hint
Escreva dois comandos `mc.place` com os mesmos números. Só o material muda.
:::

:::hint
```python
mc.place(0, 0, -5, "red_wool")
mc.place(0, 0, -5, "lime_wool")
```
:::
