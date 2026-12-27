# Report
What was built, what was really measured, and what is still weak. Numbers come from the files in `tests/out`; nothing here is estimated unless it says so.

## In one paragraph
The game is complete from the main menu to the credits, for both protagonists, with four endings. A test player made of real key presses and mouse movement finished it from *New game* to the credits as Amelia (all optional puzzles, ending D) and as Alex (ending A), and reached endings B and C from a save of the last chapter. The Windows program and its installer were assembled on Linux and started under Wine. **They have not been started on a real Windows computer, and no frame rate has been measured on a real graphics card.** The brief was cut off in the middle of puzzle P01; everything after that point is original work (see DECISIONS.md).

## Contents
| | |
| --- | --- |
| Chapters, main puzzles, optional puzzles, endings | 7, 15, 5, 4 |
| Rooms, room versions, landmarks | 31, 36, 68 |
| Residents to talk to | 8, plus Alex or Amelia |
| Spoken lines | 441 recordings, about 30 minutes; the sentences with a name in them exist for both protagonists |
| Pieces of evidence | 50 |
| Sound | 119 effects in 181 files, 21 room tones, 12 music cues |
| Pictures | 166, made for this game by the scripts in `tools/assets`, except one parquet scan and the character textures (see `public/assets/CREDITS.md`) |
| Program | 121 TypeScript files, strict mode, 1.4 MB (436 KB compressed) |
| Build | 953 files, 133 MB |

## Test results
Machine: 2 processor cores, 8 GB, **no graphics card** (Chromium draws in software), Linux.

| Test | Result |
| --- | --- |
| Strict TypeScript, game and tests | passed |
| ESLint, scripts, tests and tools | passed |
| Unit and integration, 54 tests | passed |
| Every screen: opens, closes, no button without a function, settings and saves persist | passed |
| Layout: 168 screens in six window sizes from 960 x 540 to 1920 x 1080, every button can be reached | passed |
| Mouse capture with the real pointer lock: start, menus, puzzles, documents, conversations (19 checks) | passed in the browser, in the desktop shell on Linux, and in the installed Windows program under Wine |
| Protagonists: choice, body, hands, torch, mirror, delayed mirror, name, voice, pronoun, saves (25 checks) | passed |
| World: 36 room versions loaded, lit, with floors, inside the budget, memory stable | passed, 36 of 36 |
| Whole game as Amelia, all 20 puzzles, 50 of 50 evidence, ending D | finished, 36 minutes, no page errors, no missing voice line |
| Whole game as Alex, 15 puzzles, ending A | finished, 33 minutes, no page errors, no missing voice line |
| Ending B and ending C from the last chapter | both reached, credits shown |

The test player reads the game's state to know where things are and what the right answers are, and it acts only through the keyboard and the mouse. It also gives wrong answers on purpose. No debug command unlocks, solves or skips anything in a playthrough.

## Work per frame
These numbers do not depend on the graphics card. Medium preset, eight directions per room.

| Room | Draw calls | Triangles |
| --- | ---: | ---: |
| apt1204@present | 124 | 261,099 |
| lobby@merged | 107 | 302,255 |
| alt1204@altered | 107 | 267,655 |
| mail@present | 102 | 276,741 |
| lobby@present | 96 | 293,967 |
| lobby@y1983 | 84 | 229,001 |
| lift@present | 83 | 16,155 |
| spine@present | 81 | 43,623 |
| Average of 36 | 64 | 137,192 |
| Highest while playing, Low preset, mirrors included | 211 | 604,653 |

Budget: 420 draw calls, 900,000 triangles.

**Memory.** After one tour through the building the lobby holds 315 textures and 190 geometries, after a second tour 316 and 193. Before the last round of fixes every visit left about 20 MB behind.

**Shaders.** From the start to the character selection 88 programs are compiled, 19 of them while a picture is drawn; a tour through twelve more rooms adds 16, none of them while a picture is drawn. Before the fix it was 171 with 109 while drawing.

**Frame rate.** Not known for real hardware. In software the Benchmark screen shows 5 to 8 frames a second on Low at 960 x 540, which says nothing about a graphics card. `node tools/benchmark/run.mjs --gpu` or *Benchmark* in the main menu measures a real one.

## How the light was made
`tools/bake/baker.c`, a gathering ray tracer written for this game. Triangles go into a bounding volume hierarchy; lamps are sampled directly with soft shadows; indirect light is gathered in four passes of 36, 49, 49 and 196 rays per point, so light bounces four times. Lamps that a story event can switch off are baked separately from the others. The result per room is a lightmap for large surfaces, light per vertex for furniture, and a small volume of ambient light and direction for people, doors and hands. 36 files, 38 MB. The sky, the torch, screens and flickering lamps are the only light computed while playing.

## Windows package
| File | Size | |
| --- | ---: | --- |
| `The 13th Floor Setup.exe` | 210 MB | installs for one user, 420 MB on disk |
| `The 13th Floor Portable.zip` | 264 MB | unpack and start |

What was checked: the archive inside the program holds every file of the tested build; name, icon and version of the executable; the installer runs silently under Wine 10, puts identical files into the user's own folder and creates the shortcuts; the installed program shows the menu, starts a game, captures and frees the mouse in menus, puzzles, documents and conversations (19 checks), saves, quits, starts again and continues the saved game with sound running. Wine 10 lacks one Windows function that Chromium 156 insists on (`IsWindowArranged`). For the check, a copy of the executable was pointed to a similar function; the delivered file is untouched. The same shell and build also run in Electron for Linux, where sounds, voices, saving across restarts, full screen, quitting and the network block were checked.

## Pictures from the game
Rendered by the game itself at 1280 x 720, preset High, without the interface.

| ![The street, Friday evening](docs/screens/street.jpg) | ![The lobby and the reception desk](docs/screens/lobby.jpg) | ![Floor 12](docs/screens/corridor12.jpg) |
| --- | --- | --- |
| The street, Friday evening | The lobby and the reception desk | Floor 12 |
| ![Apartment 1204, home](docs/screens/apartment.jpg) | ![Floor 13, the first visit](docs/screens/corridor13.jpg) | ![The other Apartment 1204](docs/screens/alternate.jpg) |
| Apartment 1204, home | Floor 13, the first visit | The other Apartment 1204 |
| ![The workshop in the basement](docs/screens/workshop.jpg) | ![Arthur Bell, still in 1983](docs/screens/arthur.jpg) | ![The staircase that returns to itself](docs/screens/stairs.jpg) |
| The workshop in the basement | Arthur Bell, still in 1983 | The staircase that returns to itself |
| ![The mirror room](docs/screens/mirrors.jpg) | ![Clara Bennett, behind the wall](docs/screens/clara.jpg) | ![The first room that was brought back](docs/screens/nursery.jpg) |
| The mirror room | Clara Bennett, behind the wall | The first room that was brought back |
| ![The reconstruction chamber](docs/screens/chamber.jpg) | ![The roof and an unfinished city](docs/screens/roof.jpg) | ![The final floor](docs/screens/final.jpg) |
| The reconstruction chamber | The roof and an unfinished city | The final floor |

## Known limits
- **No real hardware.** Frame rates, heat, fan noise, driver quirks and the feel of the mouse on a real computer are unknown.
- **Nobody has played it blind.** The test player knows the answers. Whether hints come at the right time, and whether a puzzle is too hard or too easy, only people can tell.
- **Unsigned.** Windows will warn about an unknown publisher.
- **English only** for speech and subtitles. The guide exists in English and Hinglish.
- **Mouse and keyboard only.** The brief lists a controller as optional; it was left out.

## Remaining weaknesses
- The people come from a free library made for research. They are believable at conversation distance and in this light, not next to a current studio production. Hair and cloth do not move on their own.
- The voices are synthetic. Most lines work; the most emotional ones stay a little flat. Mouth shapes follow the sounds but not the expression.
- Surfaces are 512 to 1024 pixels. Very close up, wood and stone become soft, and on the outside wall the pattern can be seen to repeat.
- Only the nearest mirror shows a live reflection. The standing mirrors in the mirror room show a blurred picture of the room.
- Rooms are streamed. If a door is opened before the next room is ready, it opens a moment later.
