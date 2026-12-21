# Pixel Brawl — CrazyGames listing

送審用的英文 listing 內容與送審包說明。上傳由尊上手動進行。

| Field | Value |
|------|------|
| Game name | Pixel Brawl |
| Upload | `pixel-brawl-crazygames.zip` (27 files, 1.7 MB unpacked, 1.5 MB zipped). Initial download before the first gameplay start: 1.68 MB (game 1695.8 KB in 26 requests + SDK 29.4 KB), see `test/initial-download.png` |
| Engine | HTML5 (Vite + TypeScript, Canvas 2D). Not Unity, so it also runs on iOS |
| Category | Fighting |
| Tags | fighting, arcade, pixel-art, beat-em-up, 2-player, mobile, singleplayer |
| Orientation | Both. Landscape fills the screen; on portrait phones the arena sits in the top half and the joystick and buttons in the bottom half |
| Devices | Desktop (keyboard or mouse), mobile and tablet (on-screen joystick and buttons, 56 px or larger, short vibration on heavy hits where the browser supports it) |
| Languages | English (default and fallback), Traditional Chinese (picked from the browser language) |
| Ads | CrazyGames SDK only. Midgame: when the player presses "Next fight", at most once every 3 minutes. Rewarded: "Continue (watch ad)" after a lost arcade fight, once per run, never offered twice in a row. `happytime` on clearing the arcade ladder |
| Saving | CrazyGames SDK Data module, localStorage fallback. No login of any kind |
| Covers | `covers/cover-1920x1080.png`, `covers/cover-800x1200.png`, `covers/cover-800x800.png` |
| Age rating | PEGI 12 target: cartoon pixel fighters, no blood, no gore, no text chat |

## Short description

Pick a pixel fighter and punch through a six-fight arcade ladder of duels, a 2v2 and a four-way finale.

## Description

Pixel Brawl is a fast side-view brawler with chunky pixel art. Choose one of six original fighters, each with a different style: Rockfist Bram hits hard and moves slow, Windbell Suzu is quick and light, Echo Eko fights from range, Ironarm Gunda grabs through guards, Gear Tink lays traps and Sprout Pell heals.

Arcade mode is a six-fight ladder that gets harder as you climb: two easy duels, a normal duel, a 2v2 with a CPU partner, a hard duel and a four-way survival finale. Lose a fight and you can continue once per run.

Every fight earns XP. Level up to unlock new fighters, win with a fighter to unlock their extra specials, and come back each day for a new daily goal and to keep your streak going. Your best ladder result is saved for every fighter.

Every day also brings a Daily Challenge: one fixed rival, stage and twist, the same for everyone that day. Heavy hits (every hit deals 1.5x damage), full meter (everyone starts with full MP) or last stand (you start at half HP). The first win of the day pays a 120 XP bonus.

Free Battle lets you set up any match yourself: 1v1, 2v2 or four-way survival, any stage and any CPU difficulty, or two players on one keyboard.

The first fight starts with short tips you can skip at any time.

## Controls

| Action | Keyboard (player 1) | Touch |
|------|------|------|
| Move | WASD or arrow keys | Left joystick |
| Attack | J | Attack button |
| Jump | K | Jump button |
| Guard | L | Guard button |
| Special | Hold guard, tap a direction, then attack | Hold guard, push the joystick, then attack |
| Pause | Esc or the pause button | Pause button |

## Retention design

| What | Why |
|------|------|
| Six-fight arcade ladder with rising difficulty and a different format every few fights | A run is six full fights; changing formats (duel → 2v2 → four-way) keeps the session going toward the 10-minute playtime target |
| One tap from the title into the first fight, with skippable in-game tips | New players reach real gameplay within one click, aiming at the 80% "played one minute" conversion target |
| XP and levels unlock fighters at levels 2, 3, 5 and 7 | A clear next goal after each run gives a reason to start another one |
| Extra specials unlock after 2 and 5 wins with that fighter | Rewards sticking with a fighter and gives depth beyond the first session |
| Daily goal (3 wins, 8 specials, or reach fight 4) worth 150 XP, plus a day streak | A reason to come back the next day, aimed at the 10–15% day-one retention target |
| Daily Challenge: one fixed rival, stage and rule per day (heavy hits, full meter or last stand), 120 XP for the first win of the day, unlimited retries | A short, different fight every day that takes one tap from the title; the rule changes how the fight plays, so it does not feel like a repeat of the ladder |
| Every result screen shows the next unlock and how far away it is ("Next unlock: Echo Eko at Lv 2 (90 XP to go)") | Players see the goal at the moment they decide whether to play again |
| "Play again" on every result screen, including after a loss and after the challenge | Starting the next run is one tap; a loss does not end on a dead end |
| Portrait play on phones | Many mobile players hold the phone upright; asking them to rotate loses some of them before the first fight |
| Best ladder result per fighter | Players can see their record and try to beat it with each fighter |
| One ad-funded continue per run | A loss near the end does not throw away the whole run, while ads stay rare enough not to push players away |

## Why HTML5 and not the Unity build

| | HTML5 (this build) | Unity WebGL prototype |
|------|------|------|
| Initial download | 1.68 MB | about 3.95 MB |
| Time to play on a 4G phone | a few seconds | about 19–20 s before it can be played |
| iOS on CrazyGames | runs | Unity games are off on iOS by default |
| State | full game with tests | prototype |

## Online play

Online play needs a login to the game's own lobby, which CrazyGames does not allow, so the CrazyGames build hides it. Invite-a-friend online play is not in this build yet.

## Package contents

| Path | What |
|------|------|
| `pixel-brawl-crazygames.zip` | Upload file, built by `build.sh` |
| `covers/` | Three cover images, made by `make_covers.py` from the game's own title art |
| `test/result.md` | CrazyGames SDK checks in local mode (`test/verify.mjs`) |
| `test/browsers.md` | Chrome and Edge at 1440×810 (Chrome also plays the daily challenge), a 390×844 portrait phone and an 844×390 landscape phone (`test/browsers.mjs`) |
| `test/initial-download.png` | Initial download measurement (`test/download.mjs`) |

Run from the repo root:

```bash
bash crazygames/pixel-brawl/build.sh
node crazygames/pixel-brawl/test/verify.mjs
node crazygames/pixel-brawl/test/browsers.mjs
node crazygames/pixel-brawl/test/download.mjs
python crazygames/pixel-brawl/make_covers.py
```
