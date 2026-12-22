# Trivia Duel concept guide: category scenes

Reference mockup: [concept/dinosaurs-mockup.jpg](concept/dinosaurs-mockup.jpg). All 24 categories have three scenes.

## The idea
Each category gets its own illustrated scene that frames the question card, and the art reacts to the game:

| Stage | When | Dinosaurs example |
|---|---|---|
| Question (`q`) | Nobody has locked in yet | Big dino squints down at a still egg |
| Locked in (`l`) | At least one player has answered | Dino gasps, the egg cracks and peeks out |
| Reveal (`r`) | The answer is shown | Dino cheers, a baby triceratops hatches |

## Art spec
- Three portrait images per category, same scene and framing, 488 × 1058 or 852 × 1846 (roughly 9:19.5, a phone screen).
- The character sits in the **top ~35%** (left/centre, leave the top-right corner clear for the pills).
- A "payoff" object sits in the **bottom ~25%**, centre-right (leave the bottom-left clear for the status pill / Next button).
- The middle is soft, dark, low-detail background so white text and navy answer cards read on top of it.
- Save as WebP (quality ~78, ~100 KB each) in `assets/themes/<key>-question.webp`, `-locked.webp`, `-reveal.webp`.

## Pixel guide (393 x 734 phone viewport, browser bars excluded)
| Element | X | Y | W | H |
|---|---|---|---|---|
| Header (Trivia Duel + Settings) | 0 | 0 | 393 | 46 |
| Settings button | 275 | 7 | 102 | 32 |
| Category pill | 187 | 58 | 188 | 32 |
| Round progress | 215 | 96 | 160 | 24 |
| Player 1 / Player 2 | 233 | 126 / 162 | 142 | 30 |
| Timer bar | 18 | 226 | 309 | 10 |
| Question | 18 | 250 | 357 | adaptive |
| Answer stack | 18 | below question | 357 | adaptive |
| Player status | 18 | 12 below last answer | ~143 | 28 |

- Question 22 px / 26 px line height. Answers 17 px / 20 px. One-line answer 52 px tall, two-line 60 px, 8 px between.
- Timer and question never move; answers grow one by one as their text wraps. The bottom art stays pinned to the bottom of the card.
- On phones the themed card runs edge to edge under a navy 48 px header; Sound and Music live in the Settings menu.

## Layout (phone-first card, max 460 px wide)
- Top right, stacked pills: category (category colour + icon), `Round x/y · Q a/b`, one score pill per player with a colour dot, a challenge coin with the number of rounds won, and their points this round.
- Timer bar + seconds, then the question in heavy white Nunito with a soft shadow.
- Answers: single column, translucent navy cards, dark letter keys.
- Status pill under the answers: "Both thinking…" then "✓ Keira locked in".
- Reveal: yellow headline ("Keira takes the lead!", "You got it!", "Not quite!"), only the correct answer (green, "Both correct") plus any wrong picks (red, with who picked them), a results panel (time, Fastest badge, +points), the fun fact panel, and a coral Next button bottom-left.

## Adding a category
Add a file stem and a background colour to `THEMES` in `index.html` at the corresponding category index in `CATS`. For example, Dinosaurs uses `["dino","#02414e"]` at index 14. The colour fills the gap between the two halves on tall screens. An optional third value lifts the character by that percentage of the card width in every state. Keep all three files together. The draw preloads just the selected category.

## Multiplayer challenge coins
Each completed round has a slot in the results table. The game supplies round wins, standings and tiebreaks. A tied round leaves the slot empty for everyone. The final screen calls out the last round separately because its winner can differ from the match winner.
