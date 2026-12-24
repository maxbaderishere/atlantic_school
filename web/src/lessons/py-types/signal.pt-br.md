**Dados**

O bilhete diz `note = "3"`. Em (0, 1, −4), mostre `"glowstone"` pela metade desse tempo em segundos e depois `"blue_wool"` pelo mesmo período.

**Resultado**

Após 1.5 segundo a luz muda para azul. Depois de mais 1.5 segundo o programa termina.

:::hint
Converta o texto em número e divida por dois com `/`. Chame `mc.wait` após cada bloco.
:::

:::hint
```python
note = "3"
half = int(note) / 2
mc.place(0, 1, -4, "glowstone")
mc.wait(half)
mc.place(0, 1, -4, "blue_wool")
mc.wait(half)
```
:::
