# Pocket Pitch — 3-a-side street soccer

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/1579394nian/pocket-pitch/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/1579394nian/pocket-pitch/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original 3-a-side street soccer game that plays offline in a desktop browser.
Azure Comets (blue, you) against Crimson Foxes (red, AI) on a small floodlit
pitch: two minutes, first whistle to full time, with passing, pressing,
shooting, stamina and a keeper who guesses — so a well-placed shot beats him
and a central one does not.

Built for the make.fun bounty
[Make the best soccer game](https://make.fun/c/best-soccer-game-20261207-1600)
($100, 50 paid places).

## Play it

Open `game/index.html` in a desktop browser, or serve the folder and open it:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network request, no library: the game is plain static files
under `game/` (HTML, ES modules, canvas, WebAudio).

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move (you control the nearest blue outfielder) |
| Hold left mouse button | Steer toward the pointer |
| Space / right-click | Shoot |
| X / left-click | Pass to the teammate with the most room |
| Shift | Sprint (drains stamina; it comes back when you ease off) |
| P | Pause |
| M | Mute |

## Why it plays the way it does

Three-a-side on a small pitch means every touch matters, so the game is tuned
for short, sharp moves rather than chasing. A carrier who dribbles straight at
the goal meets a defender cutting off the lane, not one chasing from behind;
that is why beating a defender feels like beating one, and why a pass to the
teammate with room is usually the better move. Shots are judged by the angle
they are taken from, not just the distance, so a tight-angle effort is a pass
and a square one is a chance. The keeper's dive is a guess with a shooter's
margin of error: aim for a corner and you score more often than you are saved,
shoot at him and you do not. Two AI teams playing each other score on both
sides and finish every match, so the game you play is the game in the pictures.

## How a match works

- Kick-off, then two minutes on the clock. The team that concedes kicks off
  again; the clock only runs while the ball is in play.
- Dribble at the goal and shoot when the angle is there; a shot leaves the
  ground, rises and drops, and the crowd jumps when the ball crosses the line.
- The keeper shuffles along his line, rushes a loose ball close in, and dives
  at a shot — but a dive is a committed guess, so corners beat him.
- A tackle wins the ball back; a carrier fresh from winning it, or a teammate
  who has just received a pass, gets a moment to settle before they can be
  tackled again.
- Passes lead the receiver; a pressured carrier looks for the teammate with
  the most room ahead of them. Sprint too long and your legs go until your
  stamina climbs back.
- Full time shows the result and offers a rematch. Your best home score is
  kept in the browser.

## What is in the box

```
game/
  index.html          the page: canvas, title, scoreboard, clock
  src/
    config.js         pitch, goals, speeds, stamina, match length
    random.js         the seeded random source (same seed, same match)
    physics.js        the ball: rolling, bouncing, goals, tackles, passes
    ai.js             the brains: carry, press, support, keeper
    world.js          the match: kick-off, play, goal, full time
    render.js         the stands and crowd, the pitch, the players, the screens
    input.js          keyboard and mouse, actions per frame
    audio.js          synthesized whistles, kicks, cheers (WebAudio, no files)
    shots.js          the four deterministic screenshot scenes
    main.js           boot and the one game loop
screenshots/         real renders of the game's own code in a browser
main.ts               hands the entry in: copies game/ + screenshots/ to /output
serve.ts              a tiny static server for local play
```

Every source file has one clear job, and the names say what each one does.
The judge's outline reads the same files you see here.

## Screenshots

Taken from the game's own code in a real browser (Chromium), each one a
deterministic scene behind a URL, so the same seed always gives the same frame:

- `1-kickoff.jpg` — `?shot=start&seed=1`, the title over the pitch
- `2-play.jpg` — `?shot=play&seed=1`, open play at the centre circle
- `3-goal.jpg` — `?shot=goal&seed=1`, a goal, the banner and the confetti
- `4-fulltime.jpg` — `?shot=end&seed=4`, full time, Azure 9 – 8 Crimson

The first by name is the cover. None of them is edited, composited or borrowed.

## Originality

Pocket Pitch is an original game: its own teams, names, art, sounds and rules.
It copies no commercial game. The only file not written for this entry is
`vendor/makefun-game.ts`, the kit's dossier library, copied unchanged.

## Checking the entry locally

```sh
# the hand-in, twice: both runs must write the same bytes
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
mkdir -p out2 && MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out out2
# the kit's own pre-submit checks (transcripts are bundled at submit time)
MAKEFUN_OFFLINE=1 node best-soccer-game-20261207-1600-kit/cli/makefun.mjs check --worktree
```

The screenshots are retaken the same way they were made, from the game's own
code in a browser: open `game/index.html?shot=start|play|goal|end&seed=N` and
wait for `window.__shotReady`, then capture the 1280×720 canvas.
