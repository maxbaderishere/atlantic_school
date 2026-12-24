**Dados** Cidade `"North"`, peso 8. Para North, drones levam até 5 kg e trens levam mais. Outras cidades recebem tudo por avião.

**Resultado** Envie `DRONE`, `TRAIN` ou `PLANE` ao chat. Espere `TRAIN`.

:::hint
A pergunta externa é sobre a cidade e a interna sobre o peso.
:::

:::hint
```python
city = "North"
kg = 8
if city == "North":
    if kg <= 5:
        mc.message("DRONE")
    else:
        mc.message("TRAIN")
else:
    mc.message("PLANE")
```
:::
