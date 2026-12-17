# Wasteland Ranger – chód w 8 kierunkach

- `ranger_walk_<DIR>.png` – pas 8 klatek chodu (każda klatka 395×500 px, przezroczyste tło, stopy na wspólnej linii u dołu klatki, postać wyśrodkowana).
- Kierunki: S, SW, W, NW, N, NE, E, SE.
- `walk_raw/` – oryginalne arkusze z ChatGPT (2 rzędy × 4 klatki, tło #FF00FF).
- Wycięte skryptem: `powershell -File tools\cut_walk.ps1 assets\ranger\walk_raw assets\ranger`
