# pixel-brawl verification

Run at: 2026-12-21T22:11:02.766Z
Result: 38/38 passed

- PASS zip has index.html at its root
- PASS zip within CrazyGames limits (<=1500 files, <=250 MB) — 27 files, 1.7 MB
- PASS SDK runs in local mode
- PASS title screen in English — A 2.5D pixel brawl at the dusk harbor /  / Play Arcade / Lv 2
- PASS online play is hidden
- PASS initial download before gameplay start <= 20 MB — {"atMs":1741,"gameBytes":1736547,"sdkBytes":30101,"gameRequests":26}
- PASS tutorial shown in fight 1
- PASS tutorial can be skipped
- PASS gameplay stop when the fight ends
- PASS fight 1 won on autopilot — Fight 1 won after 1 tries
- PASS midgame: SDK reported adStarted
- PASS midgame: UI blocked during ad
- PASS midgame: game paused during ad
- PASS midgame: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS midgame: UI unblocked after ad
- PASS fight 2 starts after the midgame ad
- PASS arcade ladder can be cleared (6 fights)
- PASS happytime on ladder clear
- PASS midgame at most once within 3 minutes — 1 midgame ads
- PASS no 404s (run A)
- PASS no page errors (run A)
- PASS fight 1 lost with an idle player — Defeated
- PASS rewarded: SDK reported adStarted
- PASS rewarded: UI blocked during ad
- PASS rewarded: game paused during ad
- PASS rewarded: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS rewarded: UI unblocked after ad
- PASS rewarded continue restarts the fight
- PASS second loss offers no second rewarded ad
- PASS no 404s (run B)
- PASS no page errors (run B)
- PASS SDK event order: loading start, loading stop, gameplay start, gameplay stop — game loading start, game loading stop, gameplay start, gameplay stop, midgame ad, gameplay start, gameplay stop, gameplay stop, rewarded ad, gameplay start, gameplay stop, gameplay stop, gameplay start, gameplay stop, gameplay stop, gameplay start, gameplay stop, gameplay start, gameplay stop, gameplay start, gameplay stop, gameplay start, happytime, gameplay stop
- PASS muteAudio=true: game stays silent
- PASS 800x450: Play Arcade and Free Battle inside the frame
- PASS 800x450 title: all text >= 11px — 12px span.cg-lock "Lv 2"
- PASS 800x450 fight: all text >= 11px — 11.04px span.hud-seat "P1"
- PASS 800x450 result: buttons inside the frame
- PASS 800x450 result: all text >= 11px — 11.04px span.hud-seat "P1"

Blocked external requests: 0
Page errors: 0
Console errors: 3
  - %cHTML5 SDK background-color: #6842FF; border-radius: 3px; padding: 0px 4px; color: white; gameplayStart() call throttled, delay 1000
  - %cHTML5 SDK background-color: #6842FF; border-radius: 3px; padding: 0px 4px; color: white; gameplayStart() call throttled, delay 1000
  - %cHTML5 SDK background-color: #6842FF; border-radius: 3px; padding: 0px 4px; color: white; gameplayStart() call throttled, delay 1000

## Initial download

`{"atMs":1741,"gameBytes":1736547,"sdkBytes":30101,"gameRequests":26}`

## SDK events (run A)

- 0.4s game loading start
- 0.5s game loading stop
- 1.7s gameplay start
- 6.4s gameplay stop
- 6.8s midgame ad
- 11.8s gameplay start
- 11.8s gameplay stop
- 17.0s gameplay stop
- 43.5s rewarded ad
- 48.5s gameplay start
- 48.5s gameplay stop
- 53.1s gameplay stop
- 80.1s gameplay start
- 80.1s gameplay stop
- 84.0s gameplay stop
- 111.8s gameplay start
- 113.3s gameplay stop
- 113.6s gameplay start
- 115.2s gameplay stop
- 115.7s gameplay start
- 117.3s gameplay stop
- 117.5s gameplay start
- 119.1s happytime
- 119.1s gameplay stop
