`break` encerra o laço na hora. `continue` pula os comandos restantes apenas nesse passo. Tente prever a saída.

```python
for x in range(6):
    if x == 1:
        continue
    if x == 4:
        break
    print(x)
else:
    print("OK")
```

Você verá 0, 2 e 3. O `else` alinhado ao `for` só executa quando o laço termina **sem** `break`. Experimente trocar 4 por 9.

Nas tarefas de estrada, prepare os blocos no próprio programa. Coloque `air` acima da estrada antes de começar e leia o piso com `mc.get_block`.
