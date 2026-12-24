O modo `mode="hollow"` deixa a casca externa e põe ar no interior. A caixa tem piso e teto.

```python
mc.fill(
    0, 0, 2, 4, 4, 6,
    "glass", mode="hollow"
)
mc.place(2, 1, 6, "air")
```

O último comando abre uma janela. Para uma abertura maior use `mc.fill` com o material `"air"`. Abra a passagem depois de construir a parede.
