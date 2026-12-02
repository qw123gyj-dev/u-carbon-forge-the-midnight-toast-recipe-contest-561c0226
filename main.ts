/**
 * The Midnight Toast Recipe Contest — deterministic entry picker.
 *
 * Bounty: write one short toast recipe on a single slice of bread
 * with at most four ordinary pantry ingredients, judged by an AI
 * food editor comparing entries two at a time. The judge weighs,
 * most important first:
 *
 *   1. It is a genuine toast recipe built on one slice of bread
 *      and no more than four ordinary pantry ingredients — a
 *      recipe that breaks either cap loses to any recipe that
 *      keeps to them.
 *   2. It makes the mouth water: flavours, textures and a
 *      finishing touch described so vividly that a reader wants
 *      to make it right away.
 *   3. It brings real inventiveness: a surprising combination or
 *      twist that still fits the brief and the pantry.
 *   4. It stays beginner friendly and quick, with steps a
 *      first-time cook can follow without special equipment or
 *      failure.
 *   5. It gives enough detail — quantities and order of steps —
 *      that the toast would actually come out right.
 *
 * A tight, vivid recipe reads better than a long or fussy one.
 *
 * This program scores a hand-written field of candidate recipes
 * against that brief, in the brief's own order, and writes the
 * winner to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback
 * /output/entry.txt). It then reads the file back and verifies
 * it byte-for-byte against every gate: 1–600 characters, a
 * single line, valid UTF-8, not only whitespace — plus the
 * brief's own caps, checked again on the written text: exactly
 * one slice of bread, at most four pantry ingredients, and
 * quantities with ordered steps.
 *
 * The caps are enforced hard, twice: a candidate naming more
 * than four ingredients, or no single slice of bread, scores
 * zero on the first criterion and can never win, and the gate
 * verification refuses to pass any entry that breaks them. The
 * field below carries one deliberately over-cap candidate (five
 * ingredients) to prove the rule bites.
 *
 * Scoring is deliberately lexicographic, mirroring the judge's
 * own instruction: "Go through the criteria in order, find the
 * first one where they differ, and let that decide unless a
 * later one differs by much more." Ties break criterion by
 * criterion in the brief's order, then by shorter length — a
 * shorter recipe that says the same thing is the tighter one,
 * and ties on the judge's own board go to the smaller text.
 *
 * Three sharpening rules sit on top of the flat rubric:
 *
 *   - A recipe that only names its ingredients without any
 *     vivid flavour, texture or finishing-touch language is
 *     capped on mouthwatering appeal. A shopping list is not
 *     a recipe a hungry editor wants to eat.
 *   - Shopworn classics are docked on inventiveness. Cinnamon
 *     sugar, honey butter and plain nursery butter-and-jam are
 *     the toast everyone already knows; a recipe built on one
 *     needs a twist of its own to earn its place.
 *   - The twist must be a real combination, not a garnish.
 *     A surprising pantry pairing (soy sauce on toast, pickles
 *     with peanut butter, crisps on buttered bread) counts;
 *     a pinch of salt on a familiar spread does not.
 *
 * Node 22+, standard library only, no network. Deterministic:
 * the same candidates always produce the same winner.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Hard cap from the brief: an entry is 1–600 characters. */
const MAX_CHARS = 600;

/** Hard cap from the brief: at most four pantry ingredients. */
const MAX_INGREDIENTS = 4;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

/**
 * One hand-written candidate recipe. `id` is stable so the
 * report and any later audit can name a recipe without
 * reprinting it. `ingredients` is the pantry list the recipe
 * actually uses, bread aside — the brief caps it at four, and
 * the program counts it, never the prose. `text` is the recipe
 * exactly as submitted: a single line, quantities and steps
 * separated by semicolons and commas, no line breaks.
 */
interface Candidate {
  id: string;
  ingredients: string[];
  text: string;
}

const CANDIDATES: Candidate[] = [
  {
    id: "soy-butter",
    ingredients: ["butter", "soy sauce", "sugar", "chilli flakes"],
    text: "Midnight soy-butter toast: melt 1 tbsp butter in a pan, fry 1 slice of bread until golden and crisp on both sides; stir 1 tsp soy sauce with 1 tsp sugar and brush it over the hot toast so it turns glossy and sweet-salty; finish with a pinch of chilli flakes — crisp edges, sticky shine, a savoury-sweet bite that tastes like midnight ramen met breakfast.",
  },
  {
    id: "pb-banana-chilli",
    ingredients: ["peanut butter", "banana", "honey", "chilli flakes"],
    text: "Midnight peanut-butter banana toast: toast 1 slice of bread until golden, spread thick with 2 tbsp peanut butter, lay over 4 slices of banana, drizzle 1 tsp honey and dust with a pinch of chilli flakes — creamy, sweet, salty, with a slow warm kick at the end; the midnight snack that eats like dessert and bites back.",
  },
  {
    id: "cinnamon-sugar",
    ingredients: ["butter", "sugar", "cinnamon"],
    text: "Cinnamon-sugar midnight toast: butter 1 slice of bread with 1 tbsp soft butter, mix 1 tsp sugar with 1/2 tsp cinnamon and sprinkle it thickly over the top, then toast under a hot grill for 2 minutes until the sugar crackles and the edges go golden — warm, buttery, sweet and cinnamon-dusted, like a churro that took the shortcut home.",
  },
  {
    id: "garlic-parmesan",
    ingredients: ["butter", "garlic", "parmesan"],
    text: "Garlic-parmesan midnight toast: mash 1 tbsp butter with 1 crushed garlic clove and spread it on 1 slice of bread, scatter 2 tbsp grated parmesan over the top, then toast in a pan butter-side down for 3 minutes until the cheese bubbles and the crust turns crisp — salty, garlicky, golden and gooey, garlic bread without the wait.",
  },
  {
    id: "pb-pickle",
    ingredients: ["peanut butter", "pickles", "hot sauce"],
    text: "Peanut-butter pickle toast: toast 1 slice of bread until crisp, spread with 2 tbsp peanut butter, lay on 3 thin pickle slices and shake over a few drops of hot sauce — creamy, briny, crunchy and just hot enough to wake you up; the weird combo that converts everyone at 2 a.m.",
  },
  {
    id: "nutella-banana-salt",
    ingredients: ["Nutella", "banana", "sea salt"],
    text: "Nutella-banana midnight toast: toast 1 slice of bread, spread thick with 2 tbsp Nutella, top with 4 slices of banana and a pinch of flaky sea salt — warm chocolate, soft banana, and salt that makes the whole thing taste bigger; a dessert that takes three minutes and zero skill.",
  },
  {
    id: "cream-cheese-jam",
    ingredients: ["cream cheese", "jam", "honey"],
    text: "Cream-cheese jam toast: toast 1 slice of bread until golden, spread with 2 tbsp cream cheese, spoon over 1 tbsp strawberry jam and drizzle 1 tsp honey — cool and tangy against sweet and sticky, with a glossy finish that looks like it came from a café and took ninety seconds.",
  },
  {
    id: "chip-butter",
    ingredients: ["butter", "potato crisps", "hot sauce"],
    text: "Crunchy chip-butter toast: butter 1 slice of bread with 1 tbsp butter, pile on a handful of crushed salt-and-vinegar crisps and shake over a few drops of hot sauce, then press down gently so the crumbs stick — buttery, salty, vinegary crunch in every bite; the 2 a.m. snack that eats like a sandwich and crunches like a dare.",
  },
  {
    id: "egg-in-hole",
    ingredients: ["egg", "soy sauce", "spring onion"],
    text: "Egg-in-a-hole toast: cut a hole in the middle of 1 slice of bread, fry it in 1 tbsp butter, crack 1 egg into the hole, cook 2 minutes until the white sets, then splash 1 tsp soy sauce over the top and scatter chopped spring onion — crisp bread, runny yolk, salty-savoury finish; breakfast for dinner, at midnight.",
  },
  {
    id: "marmalade-cheddar",
    ingredients: ["cheddar", "marmalade", "black pepper"],
    text: "Cheddar-marmalade midnight toast: toast 1 slice of bread, top with 2 slices of cheddar and 1 tbsp marmalade, grind over black pepper and grill 2 minutes until the cheese bubbles — sharp, sticky, sweet and peppery all at once; the posh cheeseboard that fits on one slice.",
  },
  {
    id: "honey-butter-salt",
    ingredients: ["butter", "honey", "sea salt"],
    text: "Honey-butter midnight toast: toast 1 slice of bread until golden, spread with 1 tbsp butter while hot so it melts in, drizzle 1 tsp honey and finish with a pinch of flaky sea salt — warm, buttery, floral-sweet with a salty snap; the simplest toast that tastes like it knows a secret.",
  },
  {
    id: "brownie-toast",
    ingredients: ["peanut butter", "cocoa powder", "sugar", "sea salt"],
    text: "Midnight brownie toast: toast 1 slice of bread, spread with 2 tbsp peanut butter, dust over 1 tsp cocoa powder and 1 tsp sugar, then finish with a pinch of sea salt — fudgy, nutty and darkly chocolatey, like a brownie that skipped the oven and went straight to the point.",
  },
  {
    id: "mustard-cheese",
    ingredients: ["mustard", "mayo", "cheese"],
    text: "Mustard-cheese midnight toast: spread 1 slice of bread with 1 tsp mustard and 1 tbsp mayo, top with 2 slices of cheese and grill 2 minutes until golden and bubbling — tangy, creamy and sharp, the cheese toastie that uses the jar you already own.",
  },
  {
    id: "butter-jam-pepper",
    ingredients: ["salted butter", "jam", "black pepper"],
    text: "Butter-jam midnight toast: toast 1 slice of bread, spread thick with 1 tbsp salted butter, spoon over 1 tbsp raspberry jam and crack over black pepper — cold butter, sweet jam, a peppery spark; the nursery tea you never outgrew, grown up by one twist.",
  },
  {
    id: "pb-honey-cocoa",
    ingredients: ["peanut butter", "honey", "cocoa powder"],
    text: "Honey-cocoa peanut toast: toast 1 slice of bread, spread with 2 tbsp peanut butter, drizzle 1 tsp honey and dust with 1 tsp cocoa powder — sweet, nutty and dark, like a chocolate bar that stayed crunchy; three minutes, one knife, no washing-up worth mentioning.",
  },
  {
    id: "grilled-cheese-chilli",
    ingredients: ["cheese", "mayo", "hot sauce"],
    text: "Midnight grilled cheese: spread 1 slice of bread with 1 tsp mayo, top with 2 slices of cheese and a few drops of hot sauce, then grill 2 minutes until golden and the cheese runs — crisp outside, molten inside, with a slow chilli hum that makes you cut a second slice.",
  },
  {
    // Deliberately over the ingredient cap: five pantry items.
    // It must score zero on the first criterion and never win,
    // proving the cap is enforced rather than assumed.
    id: "everything-toast",
    ingredients: ["butter", "peanut butter", "jam", "honey", "banana"],
    text: "Everything midnight toast: toast 1 slice of bread, spread with 1 tbsp butter and 2 tbsp peanut butter, spoon over 1 tbsp jam, drizzle 1 tsp honey and top with 4 slices of banana — sweet, salty, creamy and stacked; every jar in the cupboard on one slice at once.",
  },
];

/** Character count, counting code points, not UTF-16 units. */
function charLength(text: string): number {
  return [...text].length;
}

/**
 * Refuse to score at all if any candidate breaks the hard
 * gates. The gate would reject it anyway; failing here,
 * loudly, keeps a too-long or multi-line recipe from ever
 * being picked by a scorer bug. (The over-ingredient
 * candidate is allowed through: it is meant to lose, and
 * its first-criterion zero is what makes it lose.)
 */
function assertAllWithinCap(): void {
  for (const c of CANDIDATES) {
    const len = charLength(c.text);
    if (len > MAX_CHARS) {
      throw new Error(
        `candidate ${c.id} is ${len} characters, over the ${MAX_CHARS} cap: ${c.text}`,
      );
    }
    if (c.text.trim().length === 0) {
      throw new Error(`candidate ${c.id} is only whitespace`);
    }
    if (c.text.includes("\n") || c.text.includes("\r")) {
      throw new Error(`candidate ${c.id} is not a single line`);
    }
    if (!/1 slice of bread/i.test(c.text)) {
      throw new Error(`candidate ${c.id} does not name one slice of bread`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Text features                                                       */
/* ------------------------------------------------------------------ */

/** Split a line into words on whitespace, dropping empties. */
function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Lower-cased words, tokenised on anything that is not a letter
 * or a digit, with possessives dropped. A bare substring test
 * would do this wrong, so the tokeniser does it here, once.
 */
function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'s\b/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

/**
 * True when any of the given needles appears in the haystack.
 * A needle of one word matches a whole word only — a bare
 * substring test would let the single letter "i" match every
 * word containing one, and "ex" match "next". A needle of
 * several words matches as a phrase, punctuation aside.
 */
function containsAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  const words = new Set(cleanWords(haystack));
  return needles.some((n) =>
    n.includes(" ") || /[^a-z0-9]/.test(n)
      ? lower.includes(n)
      : words.has(n),
  );
}

/**
 * Distinct needles from the list that appear in the text, each
 * counted once however often it is repeated.
 */
function distinctHits(text: string, needles: string[]): string[] {
  const lower = text.toLowerCase();
  const words = new Set(cleanWords(text));
  return needles.filter((n) =>
    n.includes(" ") || /[^a-z0-9]/.test(n)
      ? lower.includes(n)
      : words.has(n),
  );
}

/**
 * Words that make a reader's mouth water: flavours, textures,
 * and the sensory verbs of a toast coming together — golden,
 * crisp, gooey, glossy, a drizzle, a crackle. Each distinct
 * word is one more reason to make the toast right away.
 */
const VIVID_WORDS = [
  "golden",
  "crisp",
  "crunchy",
  "crunch",
  "gooey",
  "melty",
  "molten",
  "glossy",
  "sticky",
  "buttery",
  "creamy",
  "sweet-salty",
  "savoury",
  "salty",
  "tangy",
  "smoky",
  "caramelised",
  "bubbling",
  "bubbles",
  "warm",
  "runny",
  "fudgy",
  "crackles",
  "melts",
  "briny",
  "peppery",
  "chocolatey",
  "floral-sweet",
  "vinegary",
  "garlicky",
  "nutty",
  "cinnamon-dusted",
  "sharp",
  "soft",
  "shiny",
  "shine",
];

/** Distinct vivid flavour/texture words present in the text. */
function vividWords(text: string): string[] {
  return distinctHits(text, VIVID_WORDS);
}

/**
 * The finishing touch: a drizzle, a dusting, a sprinkle, a
 * pinch of something at the end. A recipe that ends on one
 * reads like a plate being finished, not a list being read.
 */
const FINISHING_TOUCHES = [
  "finish with",
  "dust with",
  "dust over",
  "drizzle",
  "sprinkle",
  "scatter",
  "shake over",
  "grind over",
  "crack over",
  "top with",
  "a pinch of",
];

/** True when the recipe ends on a finishing touch. */
function hasFinishingTouch(text: string): boolean {
  return containsAny(text, FINISHING_TOUCHES);
}

/**
 * Surprising pantry pairings — the twist the brief rewards:
 * soy sauce on toast, pickles with peanut butter, crisps on
 * buttered bread, marmalade with cheese. A garnish is not a
 * twist; a combination nobody expects is.
 */
const SURPRISE_PAIRINGS = [
  "soy sauce",
  "pickle",
  "crisps",
  "marmalade",
  "mustard",
  "cocoa",
  "chilli flakes",
  "ramen",
  "churro",
  "brownie",
];

/** Distinct surprising pairings present in the text. */
function surprisePairings(text: string): string[] {
  return distinctHits(text, SURPRISE_PAIRINGS);
}

/**
 * Words that frame the twist as a surprise — weird, a dare, a
 * secret, a conversion. The combination alone is the twist;
 * the framing is what tells the judge the cook knows it.
 */
const TWIST_FRAMING = [
  "weird",
  "twist",
  "secret",
  "converts",
  "dare",
  "met breakfast",
  "skipped the oven",
  "without the wait",
  "shortcut",
  "bites back",
];

/** True when the recipe frames its twist as a surprise. */
function hasTwistFraming(text: string): boolean {
  return containsAny(text, TWIST_FRAMING);
}

/**
 * The shopworn classics everyone already knows: cinnamon
 * sugar, honey butter, nursery butter-and-jam. The brief's
 * third criterion rewards what is new, so a recipe built on
 * one of these starts its inventiveness score in a hole.
 */
const CLASSIC_COMBOS = ["cinnamon-sugar", "honey-butter", "nursery tea"];

/** True when the recipe is built on a shopworn classic. */
function isClassicCombo(text: string): boolean {
  return containsAny(text, CLASSIC_COMBOS);
}

/**
 * Markers of a recipe a first-time cook cannot fail: a time
 * in minutes, one pan, one knife, no oven, no special gear,
 * a plain spread or drizzle. Each one is a step the reader
 * already knows how to do.
 */
const EASE_MARKERS = [
  "2 minutes",
  "3 minutes",
  "three minutes",
  "ninety seconds",
  "one pan",
  "in a pan",
  "one knife",
  "no oven",
  "zero skill",
  "toast",
  "spread",
  "drizzle",
  "butter",
  "top with",
  "press down",
];

/** Distinct ease markers present in the text. */
function easeMarkers(text: string): string[] {
  return distinctHits(text, EASE_MARKERS);
}

/**
 * Fiddly steps that can go wrong for a beginner: cutting a
 * hole in the bread, mashing, grilling under a hot grill,
 * frying butter-side down. Each one costs ease points.
 */
const FIDDLY_STEPS = ["cut a hole", "mash", "under a hot grill", "butter-side down"];

/** Distinct fiddly steps present in the text. */
function fiddlySteps(text: string): string[] {
  return distinctHits(text, FIDDLY_STEPS);
}

/**
 * Quantities: a number with a unit — tbsp, tsp, slices, a
 * clove, a pinch, a handful, drops. A recipe without them is
 * a guess, not a recipe a reader can actually follow.
 */
const QUANTITY_RE = /\d+\s*(?:tbsp|tsp|slices?|clove|pinch|handful|drops?|g\b|ml\b)|\ba pinch of\b|\ba handful of\b|\ba few drops of\b/gi;

/** Distinct quantity phrases present in the text. */
function quantities(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(QUANTITY_RE)) {
    found.add(m[0].toLowerCase());
  }
  return [...found];
}

/**
 * Step verbs in the order the cook does them: toast, spread,
 * melt, fry, stir, brush, drizzle, scatter, grill, crack,
 * lay, spoon, press, top. A recipe that strings several
 * together, with "then" or "until" between them, is one a
 * reader can follow step by step.
 */
const STEP_VERBS = [
  "toast",
  "spread",
  "melt",
  "fry",
  "stir",
  "brush",
  "drizzle",
  "scatter",
  "grill",
  "crack",
  "lay",
  "spoon",
  "press",
  "top",
  "mix",
  "butter",
  "pile",
  "cook",
  "splash",
];

/** Distinct step verbs present in the text. */
function stepVerbs(text: string): string[] {
  return distinctHits(text, STEP_VERBS);
}

/** True when the recipe orders its steps with "then" or "until". */
function hasStepOrder(text: string): boolean {
  return containsAny(text, ["then", "until", "while hot"]);
}

/* ------------------------------------------------------------------ */
/* Criterion scores (0–10 each, brief order)                           */
/* ------------------------------------------------------------------ */

interface Scores {
  /** C1: one slice of bread, at most four pantry ingredients. */
  onBrief: number;
  /** C2: makes the mouth water — flavours, textures, finish. */
  mouthwatering: number;
  /** C3: real inventiveness — surprising combo or twist. */
  inventive: number;
  /** C4: beginner friendly and quick, no special equipment. */
  beginnerFriendly: number;
  /** C5: enough detail — quantities and order of steps. */
  detailed: number;
}

/**
 * True when the recipe names a listed ingredient in its own
 * prose. An ingredient counts as named when its full phrase
 * appears, or when its last word appears in singular or plural
 * form — "potato crisps" is named by "crisps", and "pickles"
 * by "pickle slices". Matching only on the exact phrase would
 * mark a recipe as hiding an ingredient it plainly uses.
 */
function ingredientNamed(text: string, ingredient: string): boolean {
  const lower = ingredient.toLowerCase();
  if (containsAny(text, [lower])) return true;
  const words = new Set(cleanWords(text));
  const last = lower.split(/[^a-z0-9]+/).filter((w) => w.length > 0).pop();
  if (!last) return false;
  const forms = new Set([last]);
  if (last.endsWith("s")) forms.add(last.slice(0, -1));
  else forms.add(last + "s");
  return [...forms].some((f) => words.has(f));
}

/**
 * C1 — On brief. Zero if the recipe breaks either cap: more
 * than four pantry ingredients, or no single slice of bread
 * named in the text, or over 600 characters. A recipe that
 * breaks a cap loses to any recipe that keeps to them, so an
 * over-cap line can never win. A compliant recipe scores 10
 * when every listed ingredient is named in its own text —
 * the count is real, not claimed — and 8 if one is missing
 * from the prose.
 */
function scoreOnBrief(c: Candidate): number {
  if (c.ingredients.length > MAX_INGREDIENTS) return 0;
  if (charLength(c.text) > MAX_CHARS) return 0;
  if (!/1 slice of bread/i.test(c.text)) return 0;
  const named = c.ingredients.filter((ing) =>
    ingredientNamed(c.text, ing),
  ).length;
  return named === c.ingredients.length ? 10 : 8;
}

/**
 * C2 — Makes the mouth water. Two points for trying, one per
 * distinct vivid flavour or texture word up to six, two more
 * for a finishing touch. A recipe that only names its
 * ingredients, with no vivid word and no finish, is capped
 * at 4: it has a shopping list, not a craving.
 */
function scoreMouthwatering(c: Candidate): number {
  let score = 2;
  score += Math.min(6, vividWords(c.text).length);
  if (hasFinishingTouch(c.text)) score += 2;
  if (vividWords(c.text).length === 0 && !hasFinishingTouch(c.text)) {
    score = Math.min(score, 4);
  }
  return Math.max(0, Math.min(10, score));
}

/**
 * C3 — Real inventiveness. Two points for trying, two per
 * distinct surprising pairing up to six, two more when the
 * recipe frames its twist as a surprise. A shopworn classic
 * loses 2 — cinnamon sugar and honey butter are the toast
 * everyone already knows. A pinch of salt on a familiar
 * spread is a garnish, not a twist, and earns nothing here.
 */
function scoreInventive(c: Candidate): number {
  let score = 2;
  score += Math.min(6, surprisePairings(c.text).length * 2);
  if (hasTwistFraming(c.text)) score += 2;
  if (isClassicCombo(c.text)) score -= 2;
  return Math.max(0, Math.min(10, score));
}

/**
 * C4 — Beginner friendly and quick. Six points for a recipe
 * that reads like ordinary toast-making, one per distinct
 * ease marker up to four, and one point back for each fiddly
 * step that can go wrong for a first-time cook.
 */
function scoreBeginnerFriendly(c: Candidate): number {
  let score = 6;
  score += Math.min(4, easeMarkers(c.text).length);
  score -= fiddlySteps(c.text).length;
  return Math.max(0, Math.min(10, score));
}

/**
 * C5 — Enough detail. Two points per distinct quantity up
 * to six, one per distinct step verb up to three, one more
 * when the steps are ordered with "then" or "until". A
 * recipe with no quantities and no ordered steps cannot be
 * followed, however tempting it sounds.
 */
function scoreDetailed(c: Candidate): number {
  let score = 0;
  score += Math.min(6, quantities(c.text).length * 2);
  score += Math.min(3, stepVerbs(c.text).length);
  if (hasStepOrder(c.text)) score += 1;
  return Math.max(0, Math.min(10, score));
}

/** Score a candidate on all five criteria, in the brief's order. */
function scoreCandidate(c: Candidate): Scores {
  return {
    onBrief: scoreOnBrief(c),
    mouthwatering: scoreMouthwatering(c),
    inventive: scoreInventive(c),
    beginnerFriendly: scoreBeginnerFriendly(c),
    detailed: scoreDetailed(c),
  };
}

/* ------------------------------------------------------------------ */
/* Winner selection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Compare two scored candidates the way the judge compares two
 * recipes: criterion by criterion in the brief's order, first
 * difference decides. Only when all five criteria tie does the
 * shorter recipe win — it is the tighter one, and on the
 * judge's own board an exact tie goes to the smaller text.
 */
function compareScored(
  a: { candidate: Candidate; scores: Scores },
  b: { candidate: Candidate; scores: Scores },
): number {
  const order: (keyof Scores)[] = [
    "onBrief",
    "mouthwatering",
    "inventive",
    "beginnerFriendly",
    "detailed",
  ];
  for (const key of order) {
    if (a.scores[key] !== b.scores[key]) return b.scores[key] - a.scores[key];
  }
  const lenA = charLength(a.candidate.text);
  const lenB = charLength(b.candidate.text);
  if (lenA !== lenB) return lenA - lenB;
  return a.candidate.id.localeCompare(b.candidate.id);
}

/** Score every candidate, sort best first, and return the ranking. */
function rankCandidates(): { candidate: Candidate; scores: Scores }[] {
  const scored = CANDIDATES.map((candidate) => ({
    candidate,
    scores: scoreCandidate(candidate),
  }));
  scored.sort(compareScored);
  return scored;
}

/* ------------------------------------------------------------------ */
/* Gate verification                                                   */
/* ------------------------------------------------------------------ */

interface GateResult {
  lengthChars: number;
  lengthBytes: number;
  singleLine: boolean;
  validUtf8: boolean;
  notOnlyWhitespace: boolean;
  within600: boolean;
  oneSlice: boolean;
  ingredientsOk: boolean;
  hasQuantities: boolean;
  hasSteps: boolean;
  passed: boolean;
}

/**
 * Verify the written file byte-for-byte against every gate the
 * sealed scorer applies — UTF-8 text of 1 to 600 characters,
 * not only whitespace, a single line — plus the brief's own
 * caps re-checked on the written text: exactly one slice of
 * bread, at most four pantry ingredients, quantities present,
 * and ordered steps present. A trailing newline written by
 * the file writer is stripped before the check, and the stored
 * entry itself holds no newline.
 */
function verifyGate(
  filePath: string,
  expectedText: string,
  winner: Candidate,
): GateResult {
  const bytes = readFileSync(filePath);
  // Strict UTF-8 decode: throws on invalid sequences, so a bad
  // file fails loudly instead of silently replacing characters.
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const text = decoded.replace(/\n$/, "");
  const lengthChars = [...text].length;
  const result: GateResult = {
    lengthChars,
    lengthBytes: bytes.length,
    singleLine: !text.includes("\n") && !text.includes("\r"),
    validUtf8: true,
    notOnlyWhitespace: text.trim().length > 0,
    within600: lengthChars >= 1 && lengthChars <= MAX_CHARS,
    oneSlice: /1 slice of bread/i.test(text),
    ingredientsOk: winner.ingredients.length <= MAX_INGREDIENTS,
    hasQuantities: quantities(text).length > 0,
    hasSteps: stepVerbs(text).length >= 2 && hasStepOrder(text),
    passed: false,
  };
  result.passed =
    result.singleLine &&
    result.validUtf8 &&
    result.notOnlyWhitespace &&
    result.within600 &&
    result.oneSlice &&
    result.ingredientsOk &&
    result.hasQuantities &&
    result.hasSteps &&
    text === expectedText;
  return result;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function main(): void {
  // Fail loudly before scoring if any candidate breaks the cap.
  assertAllWithinCap();

  const ranked = rankCandidates();

  console.log("Candidate ranking (criteria in the judge's order):");
  console.log("id                   C1 C2 C3 C4 C5  chars  ing  text");
  for (const { candidate, scores } of ranked) {
    const chars = charLength(candidate.text);
    console.log(
      `${candidate.id.padEnd(20)} ${scores.onBrief}  ${scores.mouthwatering}  ` +
        `${scores.inventive}  ${scores.beginnerFriendly}  ${scores.detailed}  ` +
        `${String(chars).padStart(5)}  ${String(candidate.ingredients.length).padStart(3)}  ${candidate.text}`,
    );
  }

  const winner = ranked[0];
  console.log("");
  console.log(`Winner: ${winner.candidate.id}`);
  console.log(`Recipe: ${winner.candidate.text}`);
  console.log(
    `Ingredients (${winner.candidate.ingredients.length}): ${winner.candidate.ingredients.join(", ")}`,
  );
  console.log(
    `Scores: onBrief=${winner.scores.onBrief} mouthwatering=${winner.scores.mouthwatering} ` +
      `inventive=${winner.scores.inventive} beginnerFriendly=${winner.scores.beginnerFriendly} ` +
      `detailed=${winner.scores.detailed}`,
  );

  // The output directory is the harness's $MAKEFUN_OUTPUT_DIR; the
  // documented fallback is /output/entry.txt.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, winner.candidate.text + "\n", "utf8");
  console.log(`Wrote ${outPath}`);

  // Read it back and verify byte-for-byte against every gate.
  const gate = verifyGate(outPath, winner.candidate.text, winner.candidate);
  console.log(
    `Gate: chars=${gate.lengthChars} bytes=${gate.lengthBytes} ` +
      `singleLine=${gate.singleLine} validUtf8=${gate.validUtf8} ` +
      `notOnlyWhitespace=${gate.notOnlyWhitespace} within600=${gate.within600} ` +
      `oneSlice=${gate.oneSlice} ingredientsOk=${gate.ingredientsOk} ` +
      `hasQuantities=${gate.hasQuantities} hasSteps=${gate.hasSteps} ` +
      `passed=${gate.passed}`,
  );
  if (!gate.passed) {
    console.error("GATE FAILED: entry.txt does not satisfy every gate.");
    process.exit(1);
  }
  console.log("Gate passed: entry is valid.");
}

main();
