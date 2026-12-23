As regras do jogo:

1. No chão há nove peças, com números de 1 a 9. O número da peça é o X dela.
2. O programa pensa em um número.
3. O jogador fica em cima de uma peça. O programa responde “maior”, “menor” ou “acertou!”.
4. São cinco tentativas.

Em programas comuns, a resposta é digitada no teclado. Temos um jeito mais divertido: o programa olha **onde o jogador está**.

`mc.get_player_pos()` devolve um X com ponto, como 4.62. A parte inteira, `int(4.62)`, é o número da peça.
