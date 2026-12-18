# Doctor Doom — Reign of Ash

Play through twenty memories sealed inside Doom’s mask, or explore the Ashlands and fight the Tempest Regent at the Black Throne.

**[Latest GitHub Release](https://github.com/Sahilpreetsinghvirdi/Doctor-Doom/releases/latest)** · [Download the game](https://github.com/Sahilpreetsinghvirdi/Doctor-Doom/releases/latest/download/Doctor-Doom.html) · [Animated GLB](https://github.com/Sahilpreetsinghvirdi/Doctor-Doom/releases/latest/download/Doctor-Doom.glb)

Open **Doctor-Doom.html** in a browser with WebGL 2 and hardware acceleration. Choose **Story Mode → Begin story** for the campaign, or **Open World** for the original adventure. The game includes its art, sound, character and fonts. The separate GLB is for use in 3D tools. If your browser blocks local pages, run the project from a local server using the steps below.

## The Last Testament · v0.3.0

![Chapter selection and comic reading guide for God Emperor Doom](docs/story.jpg)

Doom addresses his goddaughter in a record hidden inside his mask. Relive 81 objectives across five acts. The story adapts major events from the main comics continuity through *One World Under Doom* and its aftermath. The chapter screen lists issues to read alongside each memory.

| Act | Chapters | Story |
| --- | --- | --- |
| I · Son of Latveria | 01–04 | Follow Werner into the snow, power the university experiment, forge the mask and take the castle. |
| II · Beyond the Earth | 05–08 | Operate the time platform, steal the Power Cosmic, escape Camelot and face the first Battleworld. |
| III · Debts of Blood | 09–12 | Experience a world under mind control, descend to Cynthia’s prison and learn the history of the two Valerias. |
| IV · The Last Universe | 13–16 | Open the vibranium vault, navigate the incursions, rule Battleworld and take up the Iron Man mantle. |
| V · What Remains | 17–20 | Face the Antlion crisis, end the long night, rule Earth and make Doom’s final bargain. |

The campaign is a condensed fan interpretation. You stay in Doom’s armor and revisit the same Ashlands landscape as it changes with each memory. The encounters, narration and enemies are original. Other comics characters appear in the writing. The story uses a fixed ending.

**Follow the gold diamond.** Hold **T** to recall the current line and objective. Hold **G** at a relic until the bar fills. At a time dial, tap **G** as the moving line crosses the gold band three times. A spell prompt requires a successful cast within five metres.

**In flight**, use **Space** to take off and **Z** or **X** to rise or descend. The first ring starts the clock. Return to it to retry a course. During defenses, stay within ten metres and press **E** to reflect shots aimed at the light. Kill the attackers before integrity falls to zero. Bosses can summon reinforcements, drain life or call down strikes. Leave the warning circle or use Aegis.

**Checkpoints** save automatically at each new objective. Use **Pause → Retry checkpoint** to restart the objective, or **Pause → Chapters** to replay a completed chapter. The campaign keeps your furthest checkpoint and has its own save, separate from Open World.

![The ruined causeway viewed from the starting ridge](docs/ridge.jpg)

## The Ashlands

Follow a wet stone causeway past the ruined arches, fly through the Crown of Cinders or climb the processional road to the cathedral. High graphics quality adds multisampling to the depth fog, light shafts, glow and shadows. Use Medium or Low if movement feels slow.

[Objective view](docs/tracker.jpg) · [Power wheel](docs/powers.jpg) · [Flight screenshot](docs/flight.jpg) · [Combat screenshot](docs/combat.jpg)

## Playing

The PC layout is the default. The only permanent instrument is the compass and its health arc. Hold **T** for the objective, distance and current health, or **Tab** for powers. Press **H** to hide the HUD.

The compass rotates with the camera and zooms out when you fly. The green arc tracks health. Damage leaves a short amber trail, and a blue arc shows the remaining duration of Aegis. Red dots mark nearby enemies. Gold and mint diamonds show objectives and relics. Press **M** to see the whole valley.

In Open World, go toward the gold diamond, destroy the sentinels, and get within ten metres of the seal. Each green relic restores your health and increases damage by 9%. Flight keeps you above the molten ground. If you lose your bearings, open the world map. After the boss falls you can explore freely.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Hold Tab | Slow time and open the power wheel. Point or use arrow keys, then release Tab to cast. Press Esc to cancel |
| Mouse or arrow keys | Look around. Click to capture the pointer or drag to turn |
| Hold right mouse or C | Focus aim over Doom’s shoulder |
| Mouse wheel | Zoom the camera |
| Left mouse or J | Fire Gauntlet Arc. Hold to repeat. Bolts chain to nearby targets |
| Q | Rift Step moves you 15 metres and burns enemies at both ends |
| E | Latverian Aegis reflects incoming shots for four seconds |
| R | Doomfall calls a meteor onto the target or the ground ahead |
| F | Soul Harvest damages nearby enemies and restores health |
| Space | Toggle flight |
| Z or X | Rise or descend during flight |
| Shift | Sprint or accelerate in flight |
| Hold T | Reveal objective, distance, health and current story narration |
| G | Hold to interact with story objects or tap to synchronize time dials |
| M | World map |
| V or H | Reverse the camera or hide the interface |
| Esc or P | Pause, change options or save and exit |

To use a touchscreen, enable **Settings → On-screen touch controls**. Use the left stick and drag the scene to turn. Tap the segmented wheel and choose a power, or use the dedicated flight and fire buttons. Tap the minimap for the full map. Landscape orientation gives you more room.

Choose **Pause → Return to the ridge** to return to the starting overlook while keeping seals and relics.

**Settings → Import GLB** equips a local binary glTF 2.0 character up to 96 MB for the current session. Use a Y-up model facing +Z, with embedded buffers and textures. In-place animations named Idle, Walk, Run, Hover and Cast work best. A static model glides in its existing pose. **Restore** switches back to Doom with his simulated cloak.

Checkpoints are stored in this browser. The hosted and offline editions have separate saves. Defeated seals, relics, location and victory persist. Active enemies reset on reload. To restart Open World, choose **Settings → Start new journey** from the title screen.

## Development

Use Node.js 22.12 or newer and npm. Browser checks use Chromium. If it is installed outside the usual Linux paths, set `CHROME_PATH` to the browser executable.

```sh
npm ci
npm run dev
```

| Command | Result |
| --- | --- |
| `npm test` | Checks a rendered frame, menus, keyboard and touch controls, death, saves, combat, all seven relics and victory. Also completes all 81 campaign objectives, tests chapter replay, failures and save isolation. Tests place Doom near ground encounters. Flight routes use movement controls. |
| `npm run build` | Builds the hosted edition in `dist/` |
| `npm run preview` | Serves that production build locally |
| `npm run release` | Builds the hosted game and prepares the standalone HTML and GLB release assets in `dist/`. Verifies the model file and checks both game modes with the browser offline after serving the HTML. |
| `npm run model` | Exports the character to `downloads/Doctor-Doom.glb`, then checks dimensions and animation clips by loading the export |

## Assets and scope

The playable world spans roughly 680 metres across, with an original layout, weather, fortress ruins and boss encounter. The project uses the supplied Doctor Doom reference images for the title art, portrait and armor. It is a fan prototype. No film footage, other movie characters or movie audio is included.

The character is a local model with 18,208 triangles and a hierarchy of articulated armor sections. The GLB includes Idle, Gauntlet Arc, Hover and Stride. The cape moves procedurally in the game and is static in the GLB. Meshy did not expose an export format for the separately generated character.

The [asset list](ASSETS.md) credits the Poly Haven surface maps and 3D scans. The storm panorama was generated for this project. The standalone release embeds license notices for Three.js and the Barlow, Barlow Condensed and Cinzel fonts.
