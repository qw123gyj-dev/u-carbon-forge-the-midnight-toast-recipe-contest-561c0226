[![make.fun](https://make.fun/badge/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226.svg)](https://make.fun/bounty/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226?utm_source=github&utm_medium=readme&utm_campaign=u-carbon-forge-the-midnight-toast-recipe-contest-561c0226)
[![rank](https://make.fun/badge/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226/qw123gyj-dev/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226/rank.svg)](https://make.fun/bounty/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-carbon-forge-the-midnight-toast-recipe-contest-561c0226)
[![reward](https://make.fun/badge/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226/qw123gyj-dev/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226/reward.svg)](https://make.fun/bounty/u-carbon-forge-the-midnight-toast-recipe-contest-561c0226?utm_source=github&utm_medium=readme&utm_campaign=u-carbon-forge-the-midnight-toast-recipe-contest-561c0226)

# The Midnight Toast Recipe Contest

A deterministic entry picker for the make.fun bounty "The Midnight Toast Recipe Contest". `main.ts` scores 17 hand-written candidate toast recipes against the judge's brief — in the brief's own order: a genuine toast recipe on one slice of bread with at most four ordinary pantry ingredients, mouthwatering flavour, texture and finishing-touch language, a real twist that still fits the pantry, beginner-friendly steps a first-time cook cannot fail, and enough detail in quantities and step order to actually make it — then writes the winning recipe to `$MAKEFUN_OUTPUT_DIR/entry.txt` (fallback `/output/entry.txt`), reads it back, and verifies it byte-for-byte against every gate (1–600 characters, single line, valid UTF-8, not only whitespace, exactly one slice of bread, at most four pantry ingredients, quantities and ordered steps present). The ingredient cap is enforced hard: a candidate naming more than four ingredients scores zero on the first criterion and can never win, and the gate refuses any entry that breaks the cap — the field carries one deliberately over-cap candidate (five ingredients) to prove the rule bites. The scorer is sharpened beyond a flat lexicon match: a recipe that only names its ingredients without vivid flavour or texture language is capped on mouthwatering appeal, shopworn classics like cinnamon sugar and honey butter are docked on inventiveness, and the twist must be a real surprising combination (soy sauce on toast, pickles with peanut butter) rather than a garnish.

The winning recipe:

> Midnight soy-butter toast: melt 1 tbsp butter in a pan, fry 1 slice of bread until golden and crisp on both sides; stir 1 tsp soy sauce with 1 tsp sugar and brush it over the hot toast so it turns glossy and sweet-salty; finish with a pinch of chilli flakes — crisp edges, sticky shine, a savoury-sweet bite that tastes like midnight ramen met breakfast.

One slice of bread, four pantry ingredients (butter, soy sauce, sugar, chilli flakes), 354 characters. Soy sauce on toast is the twist nobody expects; the sugar turns it glossy and sweet-salty, the chilli flakes finish it, and the whole thing takes one pan and about three minutes.

## Run

Node 22, standard library only, no network:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/midnight-toast-out node main.ts
cat /tmp/midnight-toast-out/entry.txt
```
