# Development

three.js + Vite + TypeScript, no UI framework. [DESIGN.md](DESIGN.md) says what the book is, [3D-notes.md](3D-notes.md)
how the stall around it is rebuilt and baked, [SOUND.md](SOUND.md) how every effect was judged. The words are in
`tools/lines.mjs`.

| File | What it holds |
| --- | --- |
| `src/main.ts` | start-up, turning pages, fingers and keys, the loop, the end card |
| `src/book.ts` | the paper: a bending page, two stacks, the cover, and where a thing on a turning page is (`Frame`) |
| `src/stage.ts` | one spread: cards, props, people, and the words a scene is written with (`say`, `walk`, `tag`, `shot` …) |
| `src/scenes1.ts`, `src/scenes2.ts` | pages 0–6 and 7–12 |
| `src/co.ts` | scenes are generators: `yield seconds`, `yield () => done`, `yield s.say('p1a', P)` |
| `src/actor.ts`, `src/models.ts` | the bending bodies, faces, arms, moods · the packed models |
| `src/look.ts` | every drawn material (gouache, ink outline, card, liquids) and the reading lamp's shadow |
| `src/stall.ts` | the photographed stall: baked light A (reading lamp) and B (red lamps), the butcher |
| `src/camera.ts` | a shot names the box that must be seen; the camera finds the distance for any screen |
| `src/ui.ts`, `src/style.css` | balloons, the paper line, tags, buttons |
| `src/sound.ts`, `src/fx.ts`, `src/letters.ts`, `src/art.ts` | sound · crumbs, steam, confetti · 3D lettering · pictures |
| `src/warm.ts` | draws every kind of material once behind the loading bar, so nothing is compiled during the story |

## Making things again

| What | How |
| --- | --- |
| Models | `node tools/sculpt.mjs [name …]` sculpts them from distance fields (`tools/sdf.mjs`) → `public/m/book.pig`; look at them in `/tools/look.html` with `npm run dev` |
| Painted cards and page grounds | paintings in `art/masters`, cut out by `node tools/cards.mjs [name …]` → `public/art`, `src/cards.json` |
| Voices | `node tools/voices.mjs try/record/mix` (ElevenLabs v4, Taiwanese library voices, cast in `tools/cast.json`; needs a key and spends credits). `tools/voice-check.py` transcribes every clip |
| Music | `tools/music.py` asks a local ACE-Step 1.5 server; `tools/loops.py` cuts the takes picked in `tools/loops.json` into loops |
| Effects | `tools/sounds.py` cuts CC0 recordings from Freesound; sources in `public/audio/s/SOURCES.md` |
| Typefaces | `tools/fonts.sh` after any change of words: it cuts the fonts down to the characters in use and rebuilds the 3D letters |
| The stall | `docs/3D-notes.md` |

## Things to know
- **Everything rides the paper.** An `Item` stands on the left or right page. Its hinge follows the page, and it is pressed
  flat when there is no room, so people really are squashed when you turn. `s.leave` is what a scene does at that moment.
- **Colours are painted values**: the renderer writes linear sRGB without tone mapping, and only the stall goes through a
  film curve in its own shader.
- **The camera moves back, never the balloon.** A balloon stays where it appeared; `Eye.fit` makes room before it opens.
- **v4 voices** like to say short lines twice, and Taiwanese ones slip into Cantonese. Whisper hears the first, not the
  second; every clip was listened to.
- **iPhone Safari**: sound starts on the first tap and the context is rebuilt if a tab switch killed it; the canvas is
  sized from its own box, not the window.
- A lost WebGL context reloads the page. A failed download is tried three times, then a button appears.

## Deploy
Push to `main`: `.github/workflows/deploy.yml` runs the check, builds, and puts `dist` on GitHub Pages. The site lives in
a subfolder, so all paths are relative; only `public/404.html` spells out `/blue-ribbon-pig/`.
