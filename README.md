# Doctor Doom — Reign of Ash

A private, single-player WebGL 2 game. Fly over a fractured city, bring down three seals in any order, and fight the Tempest Regent at the Black Throne.

**[Download the game archive](downloads/Doctor-Doom.zip)** · **[Animated character GLB](downloads/Doctor-Doom.glb)**

On GitHub, choose **Download raw file** on the archive page. Extract the ZIP, open `Doctor-Doom.html` in a current browser with WebGL 2 and hardware acceleration, and choose **Enter World**. All the game assets are included. If your browser blocks local pages, run the project from a local server using the steps below.

## Playing

Go toward the gold diamond, destroy the sentinels, and get within ten metres of the seal. Each green relic restores your health and increases damage by 9%. Flight keeps you above the molten ground. If you lose your bearings, open the world map. After the boss falls you can explore freely.

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse or arrow keys | Look around. Click to capture the pointer or drag to turn |
| Left mouse or J | Fire Gauntlet Arc. Hold to repeat. Bolts chain to nearby targets |
| Q | Rift Step moves you 15 metres and burns enemies at both ends |
| E | Latverian Aegis reflects incoming shots for four seconds |
| R | Doomfall calls a meteor onto the target or the ground ahead |
| F | Soul Harvest damages nearby enemies and restores health |
| Space | Toggle flight |
| Z or X | Rise or descend during flight |
| Shift | Sprint or accelerate in flight |
| M | World map |
| V or H | Reverse the camera or hide the interface |
| Esc or P | Pause, change options or save and exit |

On touchscreens, use the left stick and drag the scene to turn. Tap the power icons and the map or pause buttons. Landscape orientation gives you more room.

Checkpoints are stored in this browser. The hosted and offline editions have separate saves. Defeated seals, relics, location and victory persist. Active enemies reset on reload. To start over, choose **Settings → Start new journey** from the title screen.

## Development

Use Node.js 22.12 or newer and npm. Browser checks use Chromium. If it is installed outside the usual Linux paths, set `CHROME_PATH` to the browser executable.

```sh
npm ci
npm run dev
```

| Command | Result |
| --- | --- |
| `npm test` | Checks a rendered frame, menus, keyboard and touch controls, death, saves, combat, all seven relics and victory. The combat test sets up each arena directly. A separate flight test traverses the world with movement controls. |
| `npm run build` | Builds the hosted edition in `dist/` |
| `npm run preview` | Serves that production build locally |
| `npm run package` | Builds the hosted edition and a standalone HTML and ZIP in `dist/`, checks the archive bytes, and starts the game with the network offline after serving the HTML |
| `npm run model` | Exports the character to `downloads/Doctor-Doom.glb`, then checks dimensions and animation clips by loading the export |

## Assets and scope

The playable world spans roughly 680 metres across, with an original layout, weather, fortress ruins and boss encounter. The project uses the supplied Doctor Doom reference images for the title art, portrait and armor. It is a fan prototype. No film footage, other movie characters or movie audio is included.

The character is a local model with 16,928 triangles and a hierarchy of articulated armor sections. The GLB includes Idle, Gauntlet Arc, Hover and Stride. The cape moves procedurally in the game and is static in the GLB. Meshy did not expose an export format for the separately generated character.

The eclipse panorama was generated for this project. Surface maps are CC0 assets from Poly Haven, including [Castle Brick 01](https://polyhaven.com/a/castle_brick_01), [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Rocks Ground 09](https://polyhaven.com/a/rocks_ground_09) and [Dark Rock 02](https://polyhaven.com/a/dark_rock_02). Three.js and the Barlow, Barlow Condensed and Cinzel fonts are bundled with their license notices in the archive.
