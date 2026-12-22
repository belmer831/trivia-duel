# Trivia Duel concept guide: category scenes

Reference mockup: [concept/dinosaurs-mockup.jpg](concept/dinosaurs-mockup.jpg). Styled so far: Animals (1), Science (2), Space & Astronomy (13), Dinosaurs (14).

## The idea
Each category gets its own illustrated scene that frames the question card, and the art reacts to the game:

| Stage | When | Dinosaurs example |
|---|---|---|
| Question (`q`) | Nobody has locked in yet | Big dino squints down at a still egg |
| Locked in (`l`) | At least one player has answered | Dino gasps, the egg cracks and peeks out |
| Reveal (`r`) | The answer is shown | Dino cheers, a baby triceratops hatches |

## Art spec
- Three portrait images per category, same scene and framing, about 852 x 1846 (roughly 9:19.5, a phone screen).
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
- On phones the themed card runs edge to edge under a navy 46 px header; Sound and Music live in the Settings menu.

## Layout (phone-first card, max 460 px wide)
- Top right, stacked pills: category (category colour + icon), `Round x/y · Q a/b`, one score pill per player with a colour dot, a star per round won, and their points this round.
- Timer bar + seconds, then the question in heavy white Nunito with a soft shadow.
- Answers: single column, translucent navy cards, dark letter keys.
- Status pill under the answers: "Both thinking…" then "✓ Keira locked in".
- Reveal: yellow headline ("Keira takes the lead!", "You got it!", "Not quite!"), only the correct answer (green, "Both correct") plus any wrong picks (red, with who picked them), a results panel (time, Fastest badge, +points), the fun fact panel, and a coral Next button bottom-left.

## Adding a category
Add an entry to `THEMES` in `index.html` keyed by category id:
```js
14:{bg:"#0f3d4b",img:{q:"assets/themes/dino-question.webp",l:"assets/themes/dino-locked.webp",r:"assets/themes/dino-reveal.webp"}}
```
`bg` is the scene's mid-fog colour, shown if a very tall card leaves a gap between the top and bottom art. Categories without a `THEMES` entry keep the classic card.
