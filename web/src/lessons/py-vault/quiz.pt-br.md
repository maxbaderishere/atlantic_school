Responda sem executar o código. Confira as respostas comentadas na dica.

1. O que fica em `ok = 3 < 5`?
2. `ok` de `ok = n > 0` muda quando `n` muda?
3. Como escrever “as duas chaves servem”?
4. Como testar exatamente uma chave certa?
5. Por que não aceitar `a or b` primeiro se o par ganha o prêmio?
6. Quantas combinações há com duas respostas de sim ou não?

:::hint
1. `True`, o resultado do teste.
2. Não. Repita a comparação para atualizar o resultado.
3. `left_ok and right_ok` exige dois valores verdadeiros.
4. `left_ok != right_ok`, os valores devem ser diferentes.
5. Dois acertos também entram nesse ramo e perdem o prêmio.
6. Quatro. Duas opções por resposta dão `2 * 2`.
:::
