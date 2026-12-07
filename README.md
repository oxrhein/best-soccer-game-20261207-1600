# SALTWIND ROVERS — 7-Match Harbour Cup: 11v11, 4 formations, rain, extra time &amp; penalties

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/oxrhein/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/oxrhein/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete, original 2D soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600). Saltwind Rovers, a seaside club with one tide left, must win seven cup ties — through rain, extra time and penalty shoot-outs — to lift the Harbour Cup.

## The story

The lighthouse watches over Saltwind Park, and the Rovers have seven ties between them and the trophy. Tidepool United first, then the Dockers, the Harbour Lights, Gullwing City, North Pier, Stormbreak — and Anchor Town waiting at the end of it all. Win, and the town sings. Lose, and the cup run ends on the tide.

## The game

- **A full 11v11 match** — pitch with marked areas, two goals, two teams, a ball, a scoreboard and a clock. 90 minutes, played in about two and a half real minutes, with half-time, a full-time whistle and a stats table.
- **7-match Harbour Cup** — seven fictional harbour clubs in a fixed ladder (Tidepool United, Dockers FC, Harbour Lights, Gullwing City, North Pier Rovers, Stormbreak Athletic, Anchor Town), plus a friendly mode for a single match.
- **4 formations** — 4-4-2, 4-3-3, 3-5-2 and 5-3-2, each with its own shape on the pitch; the away side varies its shape by round too.
- **Passing, pressing and shooting that reward shaping a move** — the AI carrier picks passes to open team-mates, shoots when the lane is there, and dribbles away from pressure; defenders press in pairs and cut the lane to goal; the goalkeeper guards his line and comes for close balls.
- **Stamina** — sprinting drains it, jogging restores it; a tired player runs at 82% and tackles worse. Tired legs show a stamina bar.
- **Weather** — rain makes the ball slide further and players turn heavier, with rain streaks across the pitch; dry grass is fast.
- **Extra time and penalties** — a drawn cup tie goes to 30 minutes of extra time, then a five-kick shoot-out with a mouse aim and a swinging power bar, sudden death included.
- **A crowd that reacts** — the stands murmur through the match, jump when the ball crosses the line, and the synthesised cheer swells on a goal; the lighthouse and the masts stand beyond the far stand.
- **Match statistics** — shots, on-target, passes and possession, live in the strip under the pitch and in full at full-time, with a goal log.
- **Synthesised sound, no audio files** — whistle, boot-on-ball thumps, crowd murmur and goal cheers, all made with WebAudio.

## Controls

| Action | How |
| --- | --- |
| Move | WASD / arrow keys |
| Pass | Space, J, or left-click toward a team-mate |
| Shoot | K, X, or right-click (aim with the mouse) |
| Sprint | Shift (drains stamina) |
| Tackle | Space / J while defending, near the carrier |
| Pause / mute | P / M |
| Menu | 1 toggle Cup/Friendly, 2 cycle formation, 3 toggle rain, Enter kick off |
| Penalties | Move the mouse to aim, click to shoot |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network: plain HTML, CSS and JavaScript. The entrypoint `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
