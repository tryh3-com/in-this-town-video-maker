---
name: in-this-town-video
description: Make a narrated vertical 3D cartoon that opens with "In this town, ..." (the blocky-town "huss huss huss" story shorts) from one idea, rendered free on the user's own computer. Use when the user asks for an In This Town video, a huss huss huss video, a town-rule story, or a blocky 3D story short for TikTok, Reels or Shorts. You write the story file; the included engine does the voice, 3D scenes, captions, music and MP4.
---

# In This Town video

You are the writer and director. You write one JSON file; `town.py` narrates it, films it in a small 3D town and
saves a 1080x1920 MP4. Nothing is uploaded and there is no account or API key.

Commands below start in this skill's folder: `${CLAUDE_SKILL_DIR}` in Claude Code, otherwise the folder of this file.
Use `python` or `py` where `python3` does not exist. Keep the user's stories and videos in the user's own folder, not here.

## 1. Set up (once)

`python3 town.py setup` installs the narrator and the renderer into `~/.in-this-town-video` (about 1.1 GB, a few minutes,
mostly downloading). Tell the user the size first and wait for their OK. It needs Node.js 20+, FFmpeg, and either
[uv](https://docs.astral.sh/uv/) or Python 3.10 to 3.12; it says what is missing. If `make` says to run setup, do that.

## 2. Agree on the idea

One absurd town rule is enough. If the user has no idea, offer three rules, one line each. Ask only what matters:
length (15, 30 or 60 seconds; default 30) and who tells the story. Keep the user's own words, names and jokes.

## 3. Write the story

Read one file in `examples/` first, then write `<name>.json`:

```json
{
  "title": "Walking is illegal",
  "seconds": 15,
  "hero": "dad",
  "voice": "am_michael",
  "captions": "white",
  "shots": [
    {"say": "In this town, walking is illegal.", "set": "town", "cam": "wide", "who": "crowd", "move": "jump", "face": "laugh"},
    {"say": "The whole street froze.", "set": "street", "cam": "wide", "who": "hero", "move": "scared", "face": "shock",
     "with": "crowd", "withMove": "point", "withFace": "shock", "hit": true}
  ]
}
```

A shot is the exact words spoken while it is on screen, plus the picture. The `say` texts in order are the whole narration.

| Length | Shots | Spoken words |
| --- | --- | --- |
| 15 | 7 to 13 | 32 to 48 |
| 30 | 13 to 22 | 72 to 104 |
| 60 | 24 to 40 | 150 to 212 |

**Story shape**

1. Shot 1: "In this town, <the rule>."
2. Two or three townspeople living by it, each more absurd than the last.
3. "Except me." and why the hero cannot follow the rule.
4. The hero breaks it in public. Everything stops: `"hit": true` on exactly this shot. The music cuts and the narrator pants "huss, huss, huss".
5. A turn nobody expects that changes the rule or the town.
6. A short last line that turns the first one around.

**Style.** English only (the narrator reads nothing else). First person, deadpan, very short sentences, a new shot every
1.5 to 2 seconds. A sentence may run over several shots: end the earlier ones with a comma. Specific beats general:
"My teacher grades with a fish" is funny, "everyone loves fish" is not. Friendly for everyone: no real people or brands.

**The picture must show what is being said.** Only these values exist:

- `set`: town, street, sidewalk, lawn, driveway, plaza, stage, room, school, shop. `town` is a wide view down the street: use it for shot 1, and at most once more. room, school and shop are indoors.
- `time`: day, night, sunset, rain
- `cam`: wide, medium, close, low, high, orbit
- `who`: hero, crowd, mayor, mailman, grandma, teacher, officer. The hero is the narrator.
- `move`: idle, walk, run, jump, wave, clap, groove, hands, disco, twist, spin, worm, laugh, point, cry, slump, scared, sneak, clumsy, fall, sit, sleep, hold, show, eat, work, look, float, fists
- `face`: happy, laugh, sad, shock, fierce, smirk
- `with`: none, or a second character from the `who` list, with `withMove` and `withFace`
- `prop`, held by `who`: none, book, phone, burger, cheese, pizza, banana, fish, egg, soap, cup, umbrella, broom, balloon, gift, clock, money, coin, guitar, ball, trophy, crown, star, heart, bulb, key, box, plant, duck, cat, mask, pillow
- `giant`: true shows a huge copy of the prop behind them (not together with a sign)
- `sign`: up to 28 plain characters on a wooden board, at most two in a film
- `fx`: none, confetti (once at most)

You may leave out: time day, cam medium, face happy, with none, prop none, fx none, giant false, hit false, sign null.
If the story needs something that is not in a list, use the closest prop or show it through movement, or change the joke.
Change `set`, `cam` or `time` from shot to shot.
To make a prop easy to see use `hold`, `eat` or `idle` (in front of the chest). `show` lifts it to the edge of the picture, and an
umbrella hides the face in `look`. Rain is always dark, like night.

- `hero`: boy (red tracksuit), girl (purple hoodie), dad (grey shirt and tie), robot (small and blue)
- `voice`: af_heart (warm), af_bella (lively), both female; am_puck (upbeat), am_michael (calm), both male
- `captions`: yellow, white

Show the user the narration as plain lines and let them change words. Go on when they agree, or at once if they said you decide.

## 4. Check and look

1. `python3 town.py check <name>.json` until it prints OK. Fix every `FIX` line; fix `NOTE` lines unless the user wants it that way.
2. `python3 town.py preview <name>.json -o <name>-preview.jpg` makes one still per shot, left to right, top to bottom.
   Open the picture yourself. Does each still show its line? Is the hero easy to find? Are neighbouring shots different?
   Fix the story and preview again. (The word on a still is only the one spoken at that instant.)

## 5. Film and deliver

`python3 town.py make <name>.json -o <name>.mp4`, run in the background if your tool has a time limit. It prints the
file, its length and a poster image. On a weak computer add `--parts 1`.
Give the user the path and offer a caption with 3 to 5 hashtags. Remind them to switch on the platform's label for
AI-generated content, because the voice is synthetic.

## When something fails

- "Run setup first": run `python3 town.py setup`; it is also needed after some updates.
- "Scene did not load" or a browser error: set `CHROMIUM_PATH` to an installed Chrome, or try another `GL` value
  (`metal`, `d3d11`, `vulkan`, `gl`, `swiftshader`). `swiftshader` works without a graphics card but is very slow.
- The film is a second or two longer or shorter than planned: normal. Cut or add a few words if it matters.
- The computer cannot run it at all: tell the user why. The same engine runs online, paid, at https://tryh3.com/generator/in-this-town-video-maker.

## Add your own props, moves or characters

Add the word to `vocab.json`, then draw it: a prop in `engine/props.js`, a move in `setPose` in `engine/cast.js`, a hero in
`HEROES` or a townsperson in `COSTUMES` in the same file. Copy the nearest existing one. Everything is plain three.js
shapes in code, with no model files. Preview a story that uses it. An update of the skill can overwrite these files, so work in a fork.
