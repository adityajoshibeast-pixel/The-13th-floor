# Progress
Done, failed, fixed, open. Newest first within each part.

## Done
- [x] Windows installer and portable folder, assembled on Linux, started and used under Wine
- [x] Both full playthroughs on the final build; endings A, B, C and D reached
- [x] Desktop shell: own origin, no network, saves, full screen, quit, single instance
- [x] Main menu, character selection, *How to play* (English and Hinglish), settings, saves, benchmark, credits
- [x] Seven chapters, 15 main puzzles, 5 optional puzzles, 4 endings, 50 pieces of evidence, evidence board, journal, map, graded hints
- [x] Eight residents with dialogue, recorded voices, mouth shapes, gestures and walking; two complete protagonists
- [x] 31 rooms in 36 versions, streaming, portals, moving building, historical versions, anomalies, repeating corridor, returning staircase
- [x] Baked light, reflection probes, live mirrors with a late reflection, torch with shadow, rain, post-processing, four presets, adaptive resolution
- [x] 119 sound effects, 21 room tones, 12 music cues, room acoustics
- [x] Accessibility: reduced motion, reduced scares, no flashing lights, subtitles in four sizes, rebindable keys, high contrast for things that can be used
- [x] 54 unit and integration tests, 6 gameplay test programs

## Failures found by testing, and their fixes
| Found by | Failure | Fix |
| --- | --- | --- |
| Desktop shell with real mouse events | the mouse was not captured after loading | captured with the click, asked for again when refused |
| Adding up decoded sound | sound was never released, 1.2 GB over a whole game | limit per kind, oldest first |
| Counting compiled shaders | 109 of 171 programs were compiled while drawing | one shader per material, background compilation |
| Room tour, twice | textures grew with every visit | sign atlases and bone textures belong to their room and people |
| Playthrough as Amelia | button of an optional puzzle covered in a small window | layout, and a test for all screens in six sizes |
| Screenshots of Amelia | black arms in first person | vertex colours copied |
| Playthrough | stair door blocked the landing | opens the other way |
| Brute force over the mirror puzzle | 513 solutions | two mirrors moved, one solution |
| Playthrough | lift lost its reflections after 14 rooms | reflections in use are never dropped |
| Playthrough | saving during an autosave was refused | saves wait for each other |
| Playthrough | Daniel's door locked in chapter 3 | story locks open with their chapter |
| Screenshots | black dots along edges with multisampling | centroid interpolation |
| Integration test | flags that nothing ever set, sounds without a file | removed or added |

## Open
- [ ] Start it on a real Windows computer and measure the frame rate (Benchmark in the main menu)
- [ ] Let a few people play it who know nothing about it, and adjust hints and puzzle difficulty
- [ ] A signing certificate, so that Windows does not warn about an unknown publisher
- [x] Microsoft Store package made on Windows with the Store kit on 26 December 2026. Submission Validator: 0 failures, 0 warnings. Submitted for certification the same day
- [ ] Next update: the licence texts at the end of `CREDITS.md` belong into the shipped program too
- [ ] Controller support (optional in the brief)
- [ ] Hindi subtitles
