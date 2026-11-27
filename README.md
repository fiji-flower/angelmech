# AngelMech // An Ordinary Tuesday

**Disc 01 · Build 0.001 · NACREVOID Interactive / Petal Lucent**

An ordinary evening with Fiji. The player can walk the coastal alley, visit Sticky Ghost Arcade, spend time in its listening lounge, look out over the ocean, or turn a small collectible over to see who made it.

## Play locally

Extract the entire ZIP into one folder and open `index.html` in a desktop browser. Choose **New Game**. The disc runs from local files and includes its own renderer, graphics and audio code. Keep the files in their relative locations.

For testing on a local web origin, open a terminal in the extracted folder and run `python -m http.server 8000 --bind 127.0.0.1`. Then open `http://127.0.0.1:8000/`. The browser keeps a separate memory card for each origin. Opening the file in a ZIP viewer or a cloud preview can prevent the scripts and artwork from loading.

## Controls

| Action | Input |
| --- | --- |
| Walk forward or backward | W / S, up / down arrows or mouse wheel |
| Strafe | A / D or left / right arrows |
| Look around Fiji | Drag on the world, or use [ and ] |
| Recenter behind Fiji | R |
| Use the nearby interaction | E or Enter |
| Cycle overlapping interactions | Q or the › beside the prompt |
| Open inventory, journal, field map | I, J, M |
| Return or pause | Esc |
| Inspect a collectible | Drag to turn, arrows to rotate, wheel or + / − to zoom, R to reset |
| Touch controls | Hold the on-screen arrows, drag the scene, tap a nearby action |

The HUD portrait identifies Fiji. The map arrow shows her position and the current viewing direction. The signal at the arcade is the player's record of this visit. Fiji recognizes the latch.

## The memory card

The game saves movement, credit balance, inventory, observations, cup choice, personal writing and the Tide Tuner record. **Load Memory** resumes the latest card. **Pause → Save Memory** writes it immediately. **New Game** asks before replacing it. Compatible saves from the earlier walking prototype import automatically. A browser that blocks local storage can hold the card for the current tab session. Clearing browser data removes its saved card.

Sound begins when the player enables **Settings → Audio output**. The master, tape music, ambience and chime controls operate independently. Settings also include 320, 480 and 720 render lines, 4:3 framing, CRT scanlines, camera sensitivity and reduced motion.

## Things to try

Walk forward along the alley until the arcade chimes. At its awning choose **Turn right & enter** or **Keep walking**. The photo in Fiji’s inventory comes from Coonglove & Glass. The photograph clipped to the arcade cabinet is a different object with its own history.

The ghost, cabinet and clipped photograph can be examined in any order. The journal connects the three observations. Visit the second cup after they connect. Both cup choices leave the rest of the arcade open. The journal accepts an interpretation and personal writing.

Fiji starts with 127 fictional credits. The Halo-Tape Player costs 55 credits and the Moté Mini Charm costs 18. Both can be inspected before acquisition and again from the inventory. The physical charm is a product concept. The rainbow raccoon's tideglass token is free.

## Editable source

| File | What it controls |
| --- | --- |
| `index.html`, `disc.css` | Title, HUD, dialogue, panels, touch layout, credits and share metadata |
| `data/disc.js` | Room bounds, passages, interaction anchors, journal entries, dialogue, canon status and display prices |
| `engine.js` | Mesh primitives, texture patterns, material lighting, WebGL renderer and software triangle fallback |
| `models.js` | Fiji's mesh and walk cycle, the ghost, raccoon, teacup and inspectable collectibles |
| `environments.js` | The alley, arcade floor, merch room, listening lounge and ocean rooftop |
| `explorer.js` | Movement, collisions, camera, proximity, doorway animation and scene changes |
| `interface.js`, `fieldmap.js` | Evidence, possessions, interpretation, map layers, Tide Tuner and controls |
| `memory.js`, `sound.js` | Card format and migration, preferences and local audio synthesis |
| `assets/ui/`, `assets/share.jpg` | Artist-supplied imagery prepared for display, model thumbnails and the 1200 × 630 social card |
| `docs/WORLD.md`, `docs/TESTING.md` | Canon and open questions, editing examples, playtest coverage and limitations |

## GitHub Pages when you choose to release

1. Extract the ZIP. Put its **contents** in the intended repository folder with `index.html` at the top. The downloadable ZIP itself is for distribution.
2. Find **Settings → Pages**, choose **Deploy from a branch**, and select the branch and **/(root)** when the game files are at its root. Save the choice.
3. When you have a final public game URL, set both `og:image` and `twitter:image` in `index.html` to the full public URL ending in `/assets/share.jpg`. Project sites normally include the repository name in that URL.
4. Open the resulting site and test a new visit and a memory reload on that origin. The local build runs independently of that publication step.

[GitHub Pages publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

