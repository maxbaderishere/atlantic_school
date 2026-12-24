Cifre `"ZOMBIE"`. O Z virou um símbolo estranho: não há letras depois dele. Precisamos voltar ao começo, como o relógio depois das 23.

Use números de 0 a 25: `n = ord(letter) - 65`. Some o deslocamento e pegue o resto da divisão por 26. Para conferir: `"ZOMBIE"` com deslocamento 3 dá `CRPELH`.

:::hint
A ordem é: tirar 65, somar o deslocamento, usar `% 26`, devolver os 65 e só então `chr`.
:::

:::hint
```python
word = "ZOMBIE"
shift = 3
secret = ""
for letter in word:
    n = ord(letter) - 65
    n = (n + shift) % 26
    secret += chr(n + 65)
mc.message(secret)
```
:::
