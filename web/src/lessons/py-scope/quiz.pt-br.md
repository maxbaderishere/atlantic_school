Responda sem executar o código. Confira as respostas na dica e marque a tarefa como concluída.

1. Onde o parâmetro `x` está disponível?
2. Uma função pode ler um nome externo?
3. Como devolver um valor para fora?
4. Em `def f(a, b=2)`, quanto vale `b` para `f(5)`?
5. `f(5, 9)` altera o padrão `b=2`?
6. Por que `def f(x=1, y):` não serve?

:::hint
1. Na chamada da sua função. Os parâmetros são locais.
2. Sim, quando não há um nome local correspondente.
3. `return` devolve o resultado ao ponto da chamada.
4. 2. O segundo argumento foi omitido.
5. Não. O 9 vale para essa chamada.
6. Nessa lista o parâmetro obrigatório `y` deve vir antes do opcional `x`.
:::
