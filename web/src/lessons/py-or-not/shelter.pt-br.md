**Dados** Está chovendo, `weather = "rain"`. Com chuva ou neve (`"snow"`), procure um teto.

**Resultado** No chat, `ROOF` para chuva ou neve e `SKY` nos demais casos. Espere `ROOF`.

:::hint
Compare o tempo com cada palavra separadamente.
:::

:::hint
```python
weather = "rain"
if (weather == "rain" or
        weather == "snow"):
    mc.message("ROOF")
else:
    mc.message("SKY")
```
:::
