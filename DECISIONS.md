# Decisions
Choices made while building, and why. The brief asked for autonomous decisions to be written down here.

## Scope
1. **The brief ended in the middle of Puzzle P01.** The uploaded file was cut off at exactly 40,000 bytes (38,927 characters), in the middle of a word. Everything before that point was followed. Puzzles P02 to P15, the five optional puzzles, the test list and the definition of done were designed here, consistent with the story, the chapter outline and the numbers the brief does give (7 chapters, 15 + 5 puzzles, 8 residents, at least 25 locations, 4 endings, 2 protagonists).
2. **Two extra requests were added:** a *How to play* section in the main menu that explains everything including hints and all endings (English and Hinglish), and credits with Aditya Joshi first, Claude Opus 5.6 second and paperandpixel as the studio.
3. **Extra modules.** The required file tree exists. These files were added because they carry one clear job each: `Kit` and `Props` (rooms described as code), `Fixtures`, `Layout`, `PortalSystem`, `Context`, `StoryDirector`, `NPCDirector`, `AnomalyDirector`, `Screens`, `Signs`, `Guide`, `Credits`, `MapUI`.

## World
4. **Rooms are code, not scene files.** Each room is built by a function of (version, story flags). The same function feeds the light baker, the collision system, the interaction list, the map and the landmarks, so these can never disagree.
5. **Impossible space without tricks on the player.** The lift never moves: the building is streamed around it. Doors can be linked to other doors by translating a whole room. The staircase and the repeating corridor fold the player back by an exact multiple of a repeating unit, behind geometry that is identical on both sides.
6. **Light is baked** by a small path tracer in `tools/bake` (C, multi-bounce, with a separate group for switchable lamps), stored per room as lightmap, vertex light and a probe volume for moving things. That is what makes it look good on integrated graphics: at run time there is one shadowed torch and no other dynamic light.
7. **Doors on the lift landing** belong to the landing, not to the cabin, and are brass wherever it is still 1983.

## Technology
8. **three.js r188, Vite, strict TypeScript.** No game framework, no physics engine: capsule against oriented boxes is enough for a walking game and costs almost nothing.
9. **WebP textures instead of KTX2.** All textures are 512 to 1024 pixels and were generated here. WebP keeps the download at about a third, decodes off the main thread, and is scaled down for the Low preset. Measured texture memory stays inside the budget of each preset, so the transcoder and its 0.5 MB were left out.
10. **Contact shadows are baked.** They are part of the baked light on every preset; High and Ultra add a light half-resolution ambient occlusion pass for people and moving things. Anti-aliasing is multisampling from Medium upwards (with SMAA on High and Ultra) and FXAA on Low, with centroid interpolation for lightmaps so that no light leaks at edges. There is no temporal anti-aliasing, because it smears in the dark.
11. **Mirrors** are planar reflections of the nearest visible mirror only; everything else uses a box-projected reflection probe per room.
12. **Saves** go to IndexedDB with a localStorage copy, one autosave and three slots, each with the protagonist's portrait, chapter, play time, date and completion.
13. **Desktop: Electron.** It ships its own browser engine, so the game looks and sounds the same everywhere. The shell serves the build from its own origin, cannot reach the internet, grants no permissions except pointer lock and full screen, and exposes only *quit* and *full screen* to the page.
14. **Installer for one user** without administrator rights. The application is not signed; a certificate costs money and must belong to the author.

## Sound and voices
15. **Voices** were generated offline with Kokoro-82M, one voice per person and two for the protagonists. Intercoms, telephone, tapes and the chamber are treated in the recording. Mouth shapes come from the phoneme lengths the model reports. Lines that contain the protagonist's name exist twice, all others once.
16. **Score.** Twelve cues grow out of the five notes the lift plays (G E C D, low G). The same five notes are the answer to an optional puzzle.
17. **Effects** are layered from CC0 recordings and synthesis, normalised to a common loudness, and placed in a room reverb that depends on where you stand.

## Horror
18. **Dread, not shock.** No gore, no combat, no chase. Scares are rare, slow and explained by the story. *Reduced scares*, *Reduced motion* and *Flashing lights off* change none of the puzzles.
19. **Nothing personal is used.** The game never reads files, names, camera, microphone, location or browsing data.

## Tests
20. **Free look in headless tests.** Headless Chromium moves a locked pointer back to the middle after every event, which cancels all looking. The tests refuse the pointer lock, so the game uses its own free-look fallback, driven by the same real mouse events. Everything else is real key presses and clicks.
21. **Frame rates from the test machine are not hardware frame rates.** It has no graphics card and draws in software. The report gives work per frame (draw calls, triangles, memory), which does carry over, and says so.

## Found by testing and changed
22. The mirror puzzle had a shortcut through two mirrors that a brute-force test over all 32,768 settings found. Two mirrors were moved by 15 centimetres; exactly one setting works now.
23. The lift cabin lost its reflections after about fourteen rooms, because the oldest reflection was thrown away while still in use. Reflections in use are now kept.
24. A manual save during an autosave was refused. Saves now wait for each other.
25. Small things lying on a large table could not be selected. Small targets now win over the furniture they lie on.
26. Daniel's door stayed locked in chapter 3 if he had walked home in chapter 1.
27. Amelia's arms were black in first person. Her model stores vertex colours and the headless copy of the body had left them out. All vertex data is copied now.
28. Every visit to a room left its sign textures and the bone textures of its people behind: about 20 megabytes per visit to the lobby. Both now belong to their owner and go with it. A test tours the building twice and compares memory.
29. In a window of 960 by 540 the button of an optional puzzle was covered by the puzzle itself. A new test opens every screen in six window sizes and checks that each button can be reached by the mouse.
30. **Shaders are compiled before anything is shown.** A counter of compiled programs showed 171 between the start and the character selection (with a change to Medium on the way), 109 of them while a picture was being drawn, which on Windows means stutter. Materials now keep one shader for life (a dark stand-in replaces a missing reflection, and lamps stay counted while reflections are captured), rooms and people are compiled and uploaded in the background before a door opens on them, and finished programs are kept. The same path now compiles 88, only 19 of them while drawing, and a tour through twelve further rooms adds 16, none of them while drawing.
31. The stair door opened onto a narrow landing and left a gap one hand wider than the player. It now opens into the corridor. A tool measured every open door in the building; this was the only one.
32. The bathroom mirror could be used from the side, where no reflection is seen. The player now takes a small step in front of it.
33. **The mouse was not captured after loading.** Browsers only hand it over within a few seconds of a click, and loading takes longer, so on a real computer the pointer would have stayed visible and stopped at the edge of the screen. The bot could not notice, because headless tests run without the capture. It is now taken with the click on *Play* or *Load*, and asked for again on the next key if it was refused. A test uses the real capture, in the browser and in the desktop program.
34. Decoded sound was never let go. Over a whole game that adds up to 1.2 GB, on a laptop with 8 GB. What was used longest ago is now released; about 230 MB is the most it keeps.
35. Pictures of rooms and people are released from main memory once they are on the graphics card, up to 570 MB over a whole game on Medium and higher.
36. **Clues are now checked from where a person stands.** The test player knows every answer, so it could not notice that three clues were wrong: leaving the lift, 1204 is on the left and not on the right, the workshop is on the right and the archive on the left, and the three clocks on Level B3 read 6, 12, 12 from left to right while the terminal wanted 12-12-6. Texts, one spoken line and the clocks are corrected, and `tests/unit/clues.test.ts` works out left and right from the building itself.
37. The dead lamps in the staircase could not be seen, only counted as gaps. They are grey glass now. The six pieces of the plan carry the letters that the last hint talks about.
38. **Microsoft Store as a GDK game, without Xbox services.** Store policy keeps the EXE route for products that are not games. The package (MSIXVC) can only be made by Microsoft's `makepkg` on Windows, so `tools/package-store.mjs` puts together a folder with the game, its `MicrosoftGame.config` and two scripts that do the rest on the author's PC. `MSAAppId` and `TitleId` stay out of the configuration: without Xbox services they would show every player a sign-in error.
