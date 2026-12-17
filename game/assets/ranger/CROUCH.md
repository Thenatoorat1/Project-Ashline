# Chód w kucaniu (Ranger)

`crouch_<DIR>.webp` — DIR: E, SE, S, SW, W, NW, N, NE (jak `WDIRS` w game.js, nazwy jak `walk_<DIR>.webp`).

- jeden plik = jeden kierunek, 8 klatek w poziomie (pełny cykl kroku),
- plik 1672×234, klatka 209×234, przezroczyste tło (różowy nalot na krawędziach usunięty przy konwersji do WebP),
- stopy na dolnej krawędzi klatki, postać wyśrodkowana w poziomie (wspólna oś we wszystkich kierunkach),
- źródło: arkusze 2×4 z ChatGPT, wycięte `tools/cut_walk.ps1` (prefix `ranger_crouch`) i zmniejszone o połowę.
