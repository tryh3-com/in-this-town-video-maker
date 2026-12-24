# Third-party software

The code, characters, town, props, music and sound effects in this repository are original and MIT licensed.
The music and effects are synthesised in code for every video.

Included in this repository:

- Fredoka font, SIL Open Font License 1.1 (`skills/in-this-town-video/fonts/OFL.txt`)

Downloaded to your computer by `town.py setup`, each under its own license:

- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) voice model and the `kokoro` package, Apache 2.0; `misaki`, MIT
- [three.js](https://github.com/mrdoob/three.js), MIT; Playwright Core, Apache 2.0
- PyTorch, BSD-3-Clause; Transformers, Apache 2.0; NumPy, BSD-3-Clause; spaCy and `en_core_web_sm`, MIT
- `phonemizer-fork`, GPL 3.0 or later, and eSpeak NG (through `espeakng-loader`), GPL 3.0 or later. `misaki` uses them for
  words that are not in its dictionary. They matter if you redistribute an installed copy, for example as a Docker image.

You install FFmpeg, Node.js and a browser yourself; setup downloads Chromium's headless shell only when no browser is found.
