# Research behind the levels

Read on 2026-12-18, mostly from the abstracts on PubMed. Studies give directions and orders of magnitude. The exact XP numbers are choices made for the game, in `js/config.js` (`TUNING`).

| # | What the study found | In the app |
|---|---|---|
| 1 | More weekly sets build more muscle and strength, but each extra set gives less. Counting a helping muscle as half a set fits the data best. 67 studies, 2,058 people. [Pelland 2026](https://pubmed.ncbi.nlm.nih.gov/41343037/) | `growth.weekly`, `xp.secondaryShare` |
| 2 | In one session, no clear extra benefit beyond about 11 sets per muscle for size and 2 direct sets for strength. The authors ask for caution. [Remmert 2026](https://pubmed.ncbi.nlm.nih.gov/43155272/) | `xp.softCapSets`, `strength.fullSets` |
| 3 | 72, 136 and 192 minutes of cardio a week raised fitness by 4.2%, 6.0% and 8.2%. Inactive women after menopause, 6 months. [Church 2007](https://pubmed.ncbi.nlm.nih.gov/17507344/) | `growth.cardio` (power fitted on these 3 points) |
| 4 | Sets closer to failure build more muscle. For strength it hardly matters. [Robinson 2024](https://pubmed.ncbi.nlm.nih.gov/38970765/) | `growth.reps.spare`: stopping 2 reps before failure still gives a full set |
| 5 | After a 10-week break, size and strength came back faster than they were first built. 10 + 10 weeks with the break in between ended like 20 weeks in a row. [Halonen 2024](https://pubmed.ncbi.nlm.nih.gov/39364857/). Another study found no faster return after 20 weeks off: [Psilander 2019](https://pubmed.ncbi.nlm.nih.gov/30991013/) | `growth.regain` |
| 6 | Heavy and light sets to failure build the same muscle size. Heavy sets build more strength. 28 studies, 747 people. [Lopez 2021](https://pubmed.ncbi.nlm.nih.gov/33433148/) | `size` in the categories, `growth.reps`, `strength.load` |
| 7 | Strength rises fast, then flattens. About 30-50% in year 1 and 50-60% after 6 years with one short session a week (14,690 people): [Steele 2023](https://pubmed.ncbi.nlm.nih.gov/35591809/). Powerlifters: about 7.5-12.5% in year 1, up to 20% after 10 years: [Latella 2024](https://pubmed.ncbi.nlm.nih.gov/38060089/) | `curves.muscle` (the app is less harsh than reality, so that levels never stop) |
| 8 | Losses grow with the length of the break: [Bosquet 2013](https://pubmed.ncbi.nlm.nih.gov/23347054/). Trained endurance athletes lost 7% of their VO2max in 3 weeks and 16% in 8 weeks, then it stayed stable: [Coyle 1984](https://pubmed.ncbi.nlm.nih.gov/6511559/) | `decay.holdDays`, `decay.perDay`, `decay.floor`, `decay.cardio` |
| 9 | One session a week, with the same weights, keeps strength and size for up to 32 weeks in young adults: [Spiering 2021](https://pubmed.ncbi.nlm.nih.gov/33629972/), [Bickel 2011](https://pubmed.ncbi.nlm.nih.gov/21131862/) | `decay`: the same number of days for every plan. 7 days is stricter than these studies, by choice: it makes a missed week count |
| 10 | 10 weeks of full squats grew the adductors by 6.2%. 17 men. [Kubo 2019](https://pubmed.ncbi.nlm.nih.gov/31230110/) | squats in `js/exercises.js` |
| 11 | With the same number of sets, 2-4 reps grew the thigh by 4.1% and 8-12 reps by 10.4%. Squat strength rose by 30.0% and 16.8%. 19 trained men, 8 weeks. [Schoenfeld 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5131226) | `growth.reps.floor`: a set of 3 is worth half a set of 10 |
| 12 | 7 sets of 3 and 3 sets of 10 built the same biceps size, and the heavy sets more bench strength. 17 trained men, 8 weeks. [Schoenfeld 2014](https://pubmed.ncbi.nlm.nih.gov/24714538/) | `growth.reps`: 35 and 30 XP |
| 13 | Loads above 80% of the one-rep max build the most strength; all loads build muscle. 178 and 119 studies. [Currier 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10579494/) | `strength.load` |

The one-rep max is estimated with the Epley formula: weight x (1 + reps / 30). It is less exact above 10 to 15 reps.

Not used yet: interval training raises VO2max slightly more than steady cardio ([Milanovic 2015](https://pubmed.ncbi.nlm.nih.gov/26243014/)). The app does not record intensity.

## Bosses, cards and player level (checked by simulation, not by studies)

These numbers come from invented lifters trained by the real engine: 11 plan and habit combinations, 1 or 2 years each.

- Player level: 5 workouts a week for 2 years reaches level 34 (`curves.player`).
- Bosses: one goal a week, taken from the last results. One notch harder after a win, two easier after a loss. The player wins about three out of four.
- Cards: a fixed bonus on the next workout only, 2 to 4% of the player XP in a year. They never change muscle levels.
- Smolov Jr and 5/3/1 start from 90% of the one-rep max, so the estimate can be a little wrong without harm.
