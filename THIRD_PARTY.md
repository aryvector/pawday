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
