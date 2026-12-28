# In This Town Video Maker

**One idea in, a finished "In this town, ..." 3D short out. Free, on your own computer.**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

Made by [tryh3.com](https://tryh3.com). Nothing to install: [use it online](https://tryh3.com/generator/in-this-town-video-maker) (paid).

<p align="center">
  <img src="media/everybody-carries-a-fish.gif" width="230" alt="In this town, everybody carries a fish: blocky 3D townspeople on a street">
  <img src="media/nobody-talks-loudly.gif" width="230" alt="In this town, nobody is allowed to talk loudly">
  <img src="media/everyone-sleeps-at-noon.gif" width="230" alt="In this town, everyone falls asleep at noon, told by a robot">
</p>
<p align="center"><sub>Made with this engine. The previews are silent; watch the full films with sound:
<a href="https://cdn.tryh3.com/examples/in-this-town-video-maker/fish-1779681fbdf48e25.mp4">fish</a> ·
<a href="https://cdn.tryh3.com/examples/in-this-town-video-maker/whisper-b2a53d1b09179abb.mp4">whisper</a> ·
<a href="https://cdn.tryh3.com/examples/in-this-town-video-maker/sleep-de2ff64ce16de463.mp4">noon</a></sub></p>

Type a town rule in Claude Code, Codex, Cursor or another coding agent. The agent writes the story, and this engine
narrates it, films it in a small 3D town and saves a 1080x1920 MP4 for TikTok, Reels or Shorts.

- **Really free.** The voice, the 3D, the music and the captions all run on your computer. No account, API key or watermark.
  (Your coding agent may need its own plan.)
- **No Blender and no game studio.** Everything is drawn with three.js in a headless browser.
- **Original art.** The town, 5 townspeople, 4 heroes, 31 props and the music are made in code. No ripped game assets.
- **Look before you film.** A preview shows one picture per shot, so mistakes cost seconds, not a render.
- **Same story, same film.** A story is one small JSON file. Change a line and film it again.

## Install

**Claude Code**

```
/plugin marketplace add tryh3-com/in-this-town-video-maker
/plugin install in-this-town-video@in-this-town-video-maker
```

**Codex, Cursor, Gemini CLI and other agents**

```
npx skills add tryh3-com/in-this-town-video-maker
```

Then ask:

> Make an In This Town video: in this town, every time you lie, it rains.

> Give me three In This Town ideas about school.

> Make a 60-second In This Town video from my script: ...

You need [Node.js](https://nodejs.org) 20 or newer, [FFmpeg](https://ffmpeg.org/download.html), and
[uv](https://docs.astral.sh/uv/) or Python 3.10 to 3.12. The first run downloads about 1.1 GB into `~/.in-this-town-video`;
delete that folder to uninstall. A graphics card is strongly recommended.

Tested on macOS with Apple silicon. Windows and Linux are supported in the code but not tested yet: please open an issue
if something breaks.

## Without an agent

```
git clone https://github.com/tryh3-com/in-this-town-video-maker
cd in-this-town-video-maker/skills/in-this-town-video
python3 town.py setup
python3 town.py check   examples/fish.json
python3 town.py preview examples/fish.json -o fish-preview.jpg
python3 town.py make    examples/fish.json -o fish.mp4
```

A story is a list of shots, each with the words spoken and the picture:

```json
{"say": "Even grandma sleeps with one.", "set": "room", "time": "night", "cam": "close", "who": "grandma", "move": "sleep", "prop": "fish"}
```

[SKILL.md](skills/in-this-town-video/SKILL.md) lists every place, camera, move and prop, and the story shape that works.

## Without installing anything

The same engine runs in the browser at
[TryH3's In This Town video maker](https://tryh3.com/generator/in-this-town-video-maker). It writes the script and films it
on our servers. That version is paid; this repository is free.

## How it works

```mermaid
flowchart LR
  A[Your idea] --> B[Agent writes story.json]
  B --> C[Kokoro voice with word times]
  C --> D[three.js films each shot]
  C --> E[Music and effects]
  D --> F[FFmpeg: 1080x1920 MP4]
  E --> F
```

The narrator gives a time for every word, so cuts and captions land on the words. The voice is
[Kokoro](https://huggingface.co/hexgrad/Kokoro-82M).

## FAQ

**Can I post and monetise the videos?** This project puts no limits on what you make. Platforms have their own rules, and
the voice is synthetic, so use their AI label.

**Which languages?** English narration only, for now.

**Can it use my face, or a famous character?** No. The cast is fixed, but you can draw your own in code: see the end of
[SKILL.md](skills/in-this-town-video/SKILL.md).

**Is this a Roblox tool?** No. It makes blocky 3D cartoons with its own characters. It is not affiliated with or endorsed
by Roblox, or by the creators of the "In this town" trend.

## Contributing

New props, moves, places and languages are welcome. Run `python3 -m unittest discover tests` and attach a preview picture
of a story that uses your change.

## License

[MIT](LICENSE). Third-party parts are listed in [THIRD_PARTY.md](THIRD_PARTY.md). Made by [tryh3.com](https://tryh3.com).
