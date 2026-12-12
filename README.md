# Golf-Confessions

A 3D mini-golf party game for two players, Tom and Annemarie. Players take turns on 3, 6 or 9 themed holes, and the golf ball is always your partner's head. After every hole you answer a confession question: the worse you played, the darker the question. Random chaos makes it extra hard.

## Start

```bash
npm install
npm run dev        # development, opens at http://localhost:5173
npm run build      # production build in dist/
npm run preview    # test the production build locally
```

You need Node 18 or 20 or newer.

## Controls

Click **anywhere** and drag backwards, then let go to shoot. The ball goes the opposite way of your drag, like a slingshot. Power depends on how far you drag, not on where you click. `Esc` or a right-click cancels the shot.

## The holes

There are 9 holes, each with its own world. With 3 or 6 holes you get a random selection, always ending in hell.

| # | Hole | World | Obstacles |
|---|---|---|---|
| 1 | La Corrida | Spain (bullring) | sliding blocks, bumpers |
| 2 | De Chinese Muur | China | gate that opens and closes, spinning cross, pond |
| 3 | Wall Street | Money (falling dollar bills) | pinball bumpers, boost pad, slider |
| 4 | De Molen der Waanzin | Holland | windmill, canal |
| 5 | De Firewall | AI security | 3 moving firewalls, teleport portal, data lava |
| 6 | De Vloek van de Farao | Egypt | spinning cross, sand traps, sliding gate, Nile |
| 7 | Maanlanding | The Moon (slippery) | 3-blade spinner, asteroid bumpers, portal |
| 8 | Tropisch Drama | Hawaii | lagoons, boost pad, surfboard slider |
| 9 | Hel op Aarde | Hell | lava pools, 2 spinners, slider |

Landing in water or lava costs a penalty stroke and puts the ball back. The maximum per hole is par + 5 strokes; going over it scores max + 1.

## Chaos (normal / total madness / off)

- **Inverted controls** (only when Tom plays): the arrow shows where the ball will really go.
- **Faas**: on roughly 1 in 3 shots, if you wait longer than 3 seconds, a countdown starts. When it runs out, Faas walks in and hits your ball to the worst spot he can find.
- **Alien abduction**: a UFO beams up the ball mid-roll and drops it somewhere else.
- **Wind**: a gust pushes the ball sideways for one shot.
- **Ice**: the course is extra slippery for one shot.
- **Drunk camera**: the camera sways for one shot.
- **Earthquake**: the screen shakes and the ball gets shoved.
- **Shy hole**: the hole runs away when the ball gets close (at most once per hole).

## Adding photos

Put images in `public/heads/<name>/<state>.png`. `.jpg`, `.jpeg` and `.webp` also work. The names are `tom`, `annemarie` and `faas`:

```
public/heads/tom/ready.png        ready to be hit
public/heads/tom/hit.png          just hit
public/heads/tom/far.png          far from the hole
public/heads/tom/medium.png       medium distance
public/heads/tom/close.png        close to the hole
public/heads/annemarie/...        (the same five files)
public/heads/faas/ready.png       Faas's head (only ready is needed)
```

Photos are automatically cropped to a circle (centred). Any image that is missing is replaced by a placeholder.

## Changing the questions

`src/data/questions.json` holds 4 levels:

| Level | When |
|---|---|
| 1 Onschuldig (innocent) | par or better |
| 2 Ongemakkelijk (awkward) | 1 over par |
| 3 Duister (dark) | 2–3 over par |
| 4 Hel op aarde (hell on earth) | 4+ over par, or the maximum reached |

## Dev shortcuts (only in `npm run dev`)

- `#hole=5`: play hole 5 directly (`&chaos=insane` for more chaos)
- `#hole=1&force=faas`: trigger an event right away (`faas`, `ufo`, `quake`, `shy`, `wind`, `ice`, `drunk`, `inverted`)
- `#confess=4`: show a level-4 confession
- `#victory=9`: show the victory screen for 9 holes
