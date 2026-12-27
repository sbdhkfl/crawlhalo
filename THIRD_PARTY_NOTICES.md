# Third-party notices

CrawlHalo's own code and content are licensed under [`LICENSE`](LICENSE). The following third-party components are included in or required by the project under their own licenses.

## qrcode-generator

Bundled into `public/js/vendor/qrcode.min.js` (rebuilt from `scripts/qr-entry.js` with esbuild).

```
MIT License

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fonts

Self-hosted in `public/assets/fonts/` under the SIL Open Font License 1.1. Copyright notices and the full license text are in [`public/assets/fonts/OFL.txt`](public/assets/fonts/OFL.txt).

- **Instrument Serif** — The Instrument Serif Project Authors
- **JetBrains Mono** — The JetBrains Mono Project Authors
- **Manrope** — The Manrope Project Authors

## Development tooling (not redistributed with the site)

- **wrangler**, **esbuild**, **qrcode-generator** (npm) — used as dev/build dependencies under their respective licenses. See `package-lock.json` and each package's `LICENSE`.
