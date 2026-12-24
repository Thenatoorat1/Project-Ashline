<p align="center"><img src="logo/ashline_logo_dark_transparent.png" alt="Project: Ashline" width="520"></p>

# Project: Ashline

Taktyczna, turowa strzelanka z elementami RPG i survivalu w postapokaliptycznym świecie. Gracz prowadzi drużynę przez spopielone pustkowia, płaci punktami akcji (AP) za ruch i strzał, korzysta z osłon i zbiera łup.

Pierwsza postać: **The Wasteland Ranger** (kryptonim *Ranger*) – grywalny bohater i lider drużyny.

## Demo

Grywalne demo mapy (posterunek B-14) działa w przeglądarce: [game/index.html](game/index.html).

- izometryczna mapa 34×34 na **siatce heksagonalnej** (heksy flat-top, w obrocie o 90° widoczne jako pointy-top) z 4 obrotami kamery (każdy obiekt ma 4 widoki: NW, NE, SW, SE),
- ruch po heksach (A*, 1 AP za heks, ×1,5 w przykucu) z obrysem zasięgu AP,
- osłony, przykucnięcie i celowanie,
- łup do zebrania i ekwipunek,
- **render WebGL2** (`game/render-gl.js`) z oświetleniem per piksel: ambient + ciepłe słońce (cienie słońca wypalone w kawałkach terenu) + do 16 świateł lokalnych (ognisko z migotaniem, lampa naftowa, reflektory, okno przyczepy); normalne sprite'ów wyliczane w locie z jasności grafiki; post-proces: poświata (bloom), dryfująca mgła/kurz rozświetlana przez światła, gradient słońca, winieta, ziarno,
- 4 pory dnia (klawisz **T**: złota godzina, dzień, zmierzch, noc), **L** włącza/wyłącza światło dynamiczne; w ustawieniach licznik FPS, a gdy gra spada poniżej ~40 FPS, sama obniża rozdzielczość renderu (`?noauto` to wyłącza).
- dźwięk: 3 utwory ambientowe w tle (płynne przejścia), kroki, efekty, szum wiatru/ognia/generatora/radia zależny od odległości; głośności w menu ustawień. API do walki gotowe w `game/audio.js` (`AUD.shot`, `AUD.hit`, `AUD.reload`, `AUD.voice`). Muzyka i efekty wygenerowane AI (Magnific), pliki w `game/assets/audio/`.

### Rynek w Nowym Sączu (prototyp)

`game/index.html?map=rynek` – mapa 80×80 kafli (2 m/kafel) zbudowana z danych OpenStreetMap: ulice, obrysy budynków, ratusz i płyta Rynku, strefy (Rynek, starówka, ulice, zieleń, obrzeża). Kamienice i ratusz to na razie proceduralne, zniszczone bryły (`game/bld.js`), docelowo sprite'y AI na podstawie zdjęć. Konwerter: `python3 tools/osm_to_map.py data/osm/rynek_nowy_sacz.geojson game/maps/rynek.json`. Portal z posterunku na Rynek jest **zamknięty**, dopóki gracz nie zdobędzie przedmiotu zadaniowego „Kryształ z mapą Nowego Sącza” (niebieski kryształ owinięty w mapę, leży na posterunku; ikona `game/assets/items/crystal_map.webp`, sprite'y `game/assets/props/crystal_map_<NW|NE|SW|SE>.webp`, wygenerowane w Magnific, oryginały 2880 px w `/ashline/quest/crystal_map/`). Między mapami przenosi **portal** (niebieski słup światła): na posterunku B-14 prowadzi na Rynek, na Rynku z powrotem. Dane © współtwórcy OpenStreetMap (ODbL), patrz [NOTICE-OSM.md](NOTICE-OSM.md).

## Wrogowie (v0.8.0)

Na mapie „Posterunek B-14" stoją trzej bandyci: **Raider Lookout** (strzelec z dystansu), **Raider Gunner** (seria 3 strzałów) i **Raider Psycho** (walka wręcz). Grafiki wygenerowane w Adobe Firefly (GPT Image), 8 kierunków, ciąć je `tools/enemies.py` → `game/assets/enemies/`. Klik na wroga w trybie celowania (1) = strzał (5 AP); „Koniec tury" uruchamia turę wrogów (ruch, strzał, dźwięki `AUD.*`).

## v0.9.0: czwarty wróg i animacje strzelania
- **Raider Scavenger** – bandyta-mag w stylu Hexblade (fioletowe runy, relikwiowe ostrze); strzela magicznym pociskiem (fioletowy tracer, dźwięk syntezowany `AUD.shot('hex')`).
- Ranger ma 3 bronie (klawisz **X** zmienia: karabin snajperski / pistolet / strzelba – inny zasięg, AP, obrażenia i dźwięk) oraz animacje strzału w 8 kierunkach: stojąc i kucając (za osłoną kuca automatycznie) – `game/assets/ranger/shoot_<broń>_<stand|crouch>_<DIR>.webp`, cięte `python3 tools/enemies.py <arkusz> shoot_<broń>_<poza> game/assets/ranger`. Strzelba kucając używa na razie pozy karabinu.

## v0.16.0: pioruny w burzy (zapowiedziany heks, obrażenia obszarowe), kałuże, śnieg na ziemi i propsach, trwałe ślady, liście, mgła

## v0.15.0: pogoda (deszcz, burza, mgła, burza piaskowa, śnieg, wichura) wpływa na ruch, zasięg i celność; klawisz N

## v0.14.0: animacje wrogów (strzał, trafienie, śmierć, cios)
Gunner, Psycho i Scavenger mają animacje w 8 kierunkach: **strzał/czar** (stojąc, a przy osłonie kucając – Gunner, Scavenger), **cios maczugą** (Psycho), **obrywanie** (po trafieniu, który nie zabija) i **śmierć** (6 klatek, zamiast obrotu sprite'a; Lookout nadal pada obrotem). Ranger ma obrywanie (gdy stoi) i śmierć po porażce. Arkusze (rzędy S,SW,W,NW,N,NE,E,SE × N klatek) tnie `python3 tools/anim.py <arkusz.png> <katalog> <prefiks> <kolumny> [stand|crouch] [feet]` → `<prefiks>_<DIR>.webp` + wpis w `game/assets/enemies/anims.js`; pliki doczytują się w tle.

### v0.17.0
- **Psycho dostał strzelbę**: z dystansu do 3 heksów strzela (animacja stojąc/z kucania przy osłonie), a gdy stoi przy Rangerze, nadal bije maczugą.
- **Nowy chód Rangera w kucaniu** (8 kierunków × 8 klatek, `ranger_crouchwalk_<DIR>.webp`) zastępuje stary `crouch_<DIR>.webp` (zostaje jako zapasowy do czasu doczytania).

## Struktura

| Katalog | Zawartość |
|---|---|
| `game/` | demo: `index.html`, `game.js`, `assets/` (tekstury, rekwizyty, pozy Rangera) |
| `logo/` | logo w wersji jasnej i ciemnej, z tłem i przezroczyste |
| `sprites_wyciete/` | sprite'y wycięte z arkuszy koncepcyjnych |
| `tools/` | skrypty Pythona do wycinania sprite'ów (klucz magenta), nazywania i tekstur; `sr_build.py` + `upscale.py` – powiększanie ×2 sieci Real-ESRGAN (ONNX, bez GPU) |

## Uruchomienie lokalnie

```
python3 -m http.server
```
i otwórz http://localhost:8000/game/

## Ostrość grafiki

Rekwizyty i tekstury terenu są przeskalowane ×2 siecią Real-ESRGAN (`realesr-general-x4v3`):

```
python3 tools/sr_build.py realesr-general-x4v3.pth sr.onnx      # jednorazowo: .pth -> ONNX
python3 tools/upscale.py sr.onnx 2 sprite game/assets/props/*.webp
python3 tools/upscale.py sr.onnx 2 tile   game/assets/tex_*.webp  # tekstury bez szwów
```

Teren nie jest już cache'owany w rozdzielczości 1×: miękkie maski warstw są w buforze, a tekstury próbkowane są wprost w rozdzielczości ekranu (z DPR), więc przy zoomie zostają ostre. Nowe sprite'y najlepiej generować od razu w wysokiej rozdzielczości (jeden obiekt na obraz).

## v0.10.2: chód wrogów
Wrogowie mają 8-kierunkowe cykle chodu (Firefly, 4K): `game/assets/enemies/<typ>_walk_<DIR>.webp` – poziomy pasek 7–8 klatek; cięte `python3 tools/walk.py <arkuszA> <arkuszB> <typ>` (A: S,SW,W,NW; B: N,NE,E,SE), metadane w `WALKM` w game.js. Surowe arkusze: `ashline/enemies/raw/walk_*.png`.
