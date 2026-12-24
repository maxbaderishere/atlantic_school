**Dados** Há 3 caixas de 6 kg no barco. O limite é 18 kg.

**Resultado** Envie duas respostas ao chat, na ordem. O peso ultrapassa o limite? Está dentro do limite? O resultado será `False` e depois `True`.

:::hint
Guarde primeiro o peso total. Só a segunda pergunta aceita a igualdade.
:::

:::hint
```python
weight = 3 * 6
mc.message(weight > 18)
mc.message(weight <= 18)
```
:::
