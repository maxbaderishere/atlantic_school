**Dados**

Escreva `badge(name)`. A função põe `@` antes do nome e o envia ao chat. Passe `"Sky"` e `"Rio"`.

**Resultado**

Duas mensagens em ordem, `@Sky` e `@Rio`.

:::hint
Dentro da função junte a string `"@"` e a variável `name`.
:::

:::hint
```python
def badge(name):
    mc.message("@" + name)


badge("Sky")
badge("Rio")
```
:::
