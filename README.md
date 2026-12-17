<p align="center"><img src="logo/ashline_logo_dark_transparent.png" alt="Project: Ashline" width="520"></p>

# Project: Ashline

Taktyczna, turowa strzelanka z elementami RPG i survivalu w postapokaliptycznym świecie. Gracz prowadzi drużynę przez spopielone pustkowia, płaci punktami akcji (AP) za ruch i strzał, korzysta z osłon i zbiera łup.

Pierwsza postać: **The Wasteland Ranger** (kryptonim *Ranger*) – grywalny bohater i lider drużyny.

## Demo

Grywalne demo mapy (posterunek B-14) działa w przeglądarce: [game/index.html](game/index.html).

- izometryczna mapa 34×34 z 4 obrotami kamery (każdy obiekt ma 4 widoki: NW, NE, SW, SE),
- ruch po siatce (A*) z kosztem w punktach akcji,
- osłony, przykucnięcie i celowanie,
- łup do zebrania i ekwipunek.

## Struktura

| Katalog | Zawartość |
|---|---|
| `game/` | demo: `index.html`, `game.js`, `assets/` (tekstury, rekwizyty, pozy Rangera) |
| `logo/` | logo w wersji jasnej i ciemnej, z tłem i przezroczyste |
| `sprites_wyciete/` | sprite'y wycięte z arkuszy koncepcyjnych |
| `tools/` | skrypty Pythona do wycinania sprite'ów (klucz magenta), nazywania i tekstur |

## Uruchomienie lokalnie

```
python3 -m http.server
```
i otwórz http://localhost:8000/game/
