# Testing

```
npm run typecheck      strict TypeScript for the game and the tests
npm run lint           ESLint for scripts, tests and tools
npm run test:unit      Vitest: 58 unit and integration tests, about two seconds
npm test               all of the above, a production build, and the gameplay tests in a real browser
```
`npm test` runs `tests/run-all.mjs`. Useful options: `--quick` leaves out the full playthroughs, `--only=name` runs one gameplay test, `--ending=D --who=amelia` chooses a playthrough.

## What is tested
| Level | File | What |
| --- | --- | --- |
| Unit | `tests/unit/puzzles.test.ts` | every puzzle has exactly the intended answer and refuses wrong ones; all 32,768 mirror settings are tried; attempts, hints and saving |
| Unit | `tests/unit/world-state.test.ts` | the condition language used by all story data |
| Unit | `tests/unit/state.test.ts` | inventory, journal, evidence board, objectives, save migration, protagonist names and voices, mouth shapes |
| Integration | `tests/integration/content.test.ts` | dialogue graph without dead ends, no hardcoded protagonist, every flag a condition uses is set somewhere, rooms and landmarks, a baked light file for every room, a file behind every sound, a recording for every line in both voices, pictures, endings, both languages of the guide |
| Gameplay | `tests/gameplay/screens.mjs` | every screen opens and closes; settings persist; saves of both protagonists; no fake buttons |
| Gameplay | `tests/gameplay/protagonists.mjs` | choice, body, mirror, names, voices, saves and loading for Alex and Amelia |
| Gameplay | `tests/gameplay/world.mjs` | every room loads, is lit, has a floor under its landmarks, stays inside the frame budget; memory returns after a tour |
| Gameplay | `tests/gameplay/layout.mjs` | every menu page and every puzzle in six window sizes; each button inside the window and not covered |
| Gameplay | `tests/gameplay/pointer.mjs` | the mouse is captured when a game starts and after every menu, puzzle, document and conversation; with the browser's real pointer lock |
| Gameplay | `tests/gameplay/playthrough.mjs` | the whole game from *New game* to the credits |

## The playthrough
`tests/helpers/bot.mjs` is a player made of real input events: it holds W, moves the mouse, presses E, clicks buttons and drags blueprint pieces. It reads the game state to know where things are and what the right answer is, but it never sets anything. It also gives wrong answers on purpose (a wrong key, a wrong floor, a wrong order, a wrong turn) to see them refused.

```
node tests/gameplay/playthrough.mjs --who=alex --ending=A
node tests/gameplay/playthrough.mjs --who=amelia --ending=D --optional
```
Screenshots, a save per chapter and `report.json` go to `tests/out/<who>-<ending>/`.

## The desktop program
```
"The 13th Floor.exe" --windowed --debug-hooks --remote-debugging-port=9333
node tests/gameplay/pointer.mjs --cdp=9333
```
The first line starts the packaged program with the same read-only window into the game that the browser tests use; the second runs the mouse checks in it. `REPORT.md` says how the Windows package was checked on Linux.

## Frame rates
`node tools/benchmark/run.mjs --gpu` opens the game's Benchmark screen in a visible browser and writes what it measured to `tests/out/benchmark/`. The same screen is in the main menu.

## Limits
- The test machine has no graphics card. Chromium draws in software, so frame rates measured there say nothing about a real computer. Draw calls, triangles and memory do carry over and are reported instead.
- Headless Chromium moves a captured pointer back after every event, which cancels all looking. All tests except `pointer.mjs` therefore refuse the capture and use the game's free-look fallback.
- The Windows package is assembled on Linux and was started under Wine, not on Windows.
- The Store package itself has not been made or tested here. The two scripts of the Store kit were run under Wine with stand-ins for Microsoft's tools, which shows that they call them correctly, not that the Store accepts the result.
- On a machine without a graphics card the waiting limits are three times as long as normal. `T13_SLOW=1` sets them back.
