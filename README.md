# VOLTT

A workout tracker with levels, quests, skills and weekly rogue-like runs. It is a web app: no build step, works offline. The data is on the phone. With the optional account, a copy is kept online.

## Change the game

| What | Where |
|---|---|
| XP, level curves, decay, schemes, ranks, quests, cards (`perks`), bosses, programs, skills | `js/config.js` |
| Hidden category of each exercise | last column in `js/exercises.js` |
| One exercise only | `TUNING.exercises` in `js/config.js` |
| Studies behind the level numbers | `RESEARCH.md` |
| The 21 muscles, their groups and the color scale of the levels | `js/config.js` (`PARTS`, `TIERS`) |
| Ready-made workouts and splits, types of workout and their colors | `js/config.js` (`STARTER_...`, `KINDS`) |
| The four levels (Noob, Intermediate, Pro, Hacker): years and usual lifts | `js/config.js` (`EXPERIENCE`) |
| The version of each ready-made split for each level | `js/levels.js` |
| Skill tree: the order of the body weight exercises and the goal that opens the next one | `TREE` in `js/config.js` (when it is offered: `offer`) |
| Find a plan: goals of each split, level and goals of each fixed program | `SPLIT_GOALS` in `js/config.js`, `level` and `goals` in `js/programs.js` |

To try values inside the app: Settings, tap the version number 7 times, then open **Tuning lab**. Exercise pages then also show the hidden category.

Levels are never stored. They are recalculated from the recorded sets, so a new algorithm also applies to the past.

## Files

- `js/engine.js`: all calculations, no screen code
- `js/tree.js`: the logic of the skill tree
- `js/app.js`: screens and actions
- `js/dev.js`: the Dev tab. It plays the animations and simulates events on a copy of the data. Hide it with `APP.dev` in `js/config.js`.
- `js/store.js`: saving and backups
- `js/account.js`: the optional account (Firebase project `volt-8949e`, email and password) and the online copy. Only the owner of an account can read it, by the Firestore rules. The key in this file is public by design
- `firestore.rules`: who can read and write what online. Firebase does not read this file: after a change, paste it in Firestore > Rules
- `js/body.js`: the body, one shape per muscle, for a man and a woman. Colors of the app: `THEMES` in `js/config.js`
- `js/intro.js`: the first-launch poster and its two animations. Goals and suggested splits: `GOALS` in `js/config.js`
- `js/cutscene.js`, `js/art.js`: animations and icons
- `js/bossworlds.js`: the sceneries of the war cry (burning city, foundry, jungle, battlefield).
- `js/bossfight.js`: the entrance of a boss, played by the FIGHT button. A boss without drawings is fought without an entrance. Its pictures are in `img/boss`, cut from the drawings in `art/source` by `art/build.py`. Its sounds: `js/sfx.js`
- `sw.js`: offline use. Add new files to its list.
- `art/source` stays on the Mac (see `.gitignore`)

## Test

    /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/engine.test.js
    /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/account.test.js

## Online

GitHub Pages shows the `main` branch at https://nasser4real.github.io/ironvolt/. Each push updates it.

## Run on this Mac

    python3 -m http.server 8123 --bind 127.0.0.1

Then open http://localhost:8123
