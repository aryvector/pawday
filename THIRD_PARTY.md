# Third-party code and fonts

## QR Code generator library (static/qr.mjs)

- Source: https://github.com/nayuki/QR-Code-generator, `typescript-javascript/qrcodegen.ts`, commit `9a217d4`.
- Changes: converted to JavaScript with Node's TypeScript transform, ES module exports and `qrSvgPath` added at the end.
- Licence: MIT.

```
Copyright (c) Project Nayuki. (MIT License)
https://www.nayuki.io/page/qr-code-generator-library

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:
- The above copyright notice and this permission notice shall be included in
  all copies or substantial portions of the Software.
- The Software is provided "as is", without warranty of any kind, express or
  implied, including but not limited to the warranties of merchantability,
  fitness for a particular purpose and noninfringement. In no event shall the
  authors or copyright holders be liable for any claim, damages or other
  liability, whether in an action of contract, tort or otherwise, arising from,
  out of or in connection with the Software or the use or other dealings in the
  Software.
```

## Fonts (static/fonts/)

All from the Google Fonts repository, https://github.com/google/fonts, commit `ba5b6e5`, licensed under the
SIL Open Font License 1.1 (full text next to each font: `static/fonts/OFL-<font>.txt`).
Each file is subset to Latin, Latin Extended, punctuation, arrows and common symbols, and converted to woff2 with
fontTools (`pyftsubset --layout-features=* --flavor=woff2`). Variable fonts keep their weight range.

| file | source file | weights |
|---|---|---|
| `jetbrains-mono.woff2` | `ofl/jetbrainsmono/JetBrainsMono[wght].ttf` | 100-800 |
| `nunito.woff2` | `ofl/nunito/Nunito[wght].ttf` | 200-1000 |
| `gaegu-400.woff2` | `ofl/gaegu/Gaegu-Regular.ttf` | 400 |
| `gaegu-700.woff2` | `ofl/gaegu/Gaegu-Bold.ttf` | 700 |
| `fredoka.woff2` | `ofl/fredoka/Fredoka[wdth,wght].ttf` | 300-700 |
| `yusei-magic.woff2` | `ofl/yuseimagic/YuseiMagic-Regular.ttf` | 400 |
| `londrina-solid.woff2` | `ofl/londrinasolid/LondrinaSolid-Black.ttf` | 900 |

Two more, for the koma theme, subset the same way:

- `departure-mono.woff2`: Departure Mono, MIT (`static/fonts/MIT-departuremono.txt`).
- `koma-hand-<size>.woff2`: Koma Hand, made from Short Stack (Sorkin Type Co) by cutting its letters into pixels, one
  file per size. SIL Open Font License 1.1 (`static/fonts/OFL-komahand.txt`).

## Pictures of the koma theme (static/koma/)

These drawings belong to their artists and are **not** covered by this repository's licence. They were reduced to a few
blues and to a low resolution, and the people were cut from their ground; nothing was repainted. An artist who wants a
picture removed only has to open an issue. The hearts, stars, the strip and the glow were made for pawday.

| file | what | artist | source |
|---|---|---|---|
| `books.png` | Juufuutei Raden | momi_chan | danbooru 12357019 |
| `wave.png` | Juufuutei Raden, evening clothes | momi_chan | danbooru 12295699 |
| `cardigan.png` | woman in a cardigan | nerozero | danbooru 11057109 |
| `coffee.png` | Makima with coffee | solraka | danbooru 12024813 |
| `dogs.png` | Makima with two dogs | maenoo | danbooru 5212785 |
| `office.png` | office woman, original | tomatoketchup96 | danbooru 12056901 |
| `hill.png`, in `slots.png` | hill over the city | monorisu | danbooru 4038778 |
| `corner.png`, in `slots.png` | corner shop | arsenixc, vvcephei | danbooru 3149993 |
| `train.png`, in `slots.png` | night train | hankachi_(okayama012) | danbooru 4894620 |
| `comet.png`, `wall.png`, in `slots.png` | roof with a comet | whdd | danbooru 2698050 |
| in `slots.png` | cafe | arsenixc | danbooru 4998008 |
| in `slots.png` | rooftop | arsenixc, vvcephei | danbooru 2510256 |
| in `slots.png` | street | arsenixc | danbooru 2497539 |
