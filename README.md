# Trivia Duel

A two-player competitive trivia game that runs entirely in the browser.

- A roulette picks one of 24 categories. Before a game you can optionally choose a theme pack (Classic, Movie Night, Explorer, Time Travelers, Brain Gym, Kids' Pick, Game Night Mix) or tap your own mix of categories; an empty basket plays them all.
- Both players answer the same question against the clock. Correct answers score 500 points plus up to 500 more for speed; wrong answers and timeouts score 0.
- The best score in a round wins that round, and whoever wins the most rounds wins the game. A tied round goes to nobody. Total points only break a tie on rounds, and the results screen also names the player with the most points.
- The reveal shows the right answer, what the other player picked and a fun fact.
- Games are played in rounds (default 3 rounds of 5 questions, 15 seconds each).

## Wordplay mode (co-op prototype)

Pick **Wordplay** at the top of the start page (or in the lobby settings). Players work as a team on each word:

1. One player picks the word's **meaning**, then the other picks its **origin**. The roles swap every word.
2. Answers are timed like trivia: 500 points plus up to 500 for speed.
3. Either half can take a **clue** for half points (250 plus up to 250): for the meaning, the word used in a sentence; for the origin, two wrong answers are removed.

The origin half is **root building blocks**: the word is split into its roots (com + panion) and you pick what each root means, one at a time. Each root is an equal share of the points. An optional **Origin style: Drag & build** setting turns this into dragging meaning pieces (the right ones plus decoys, about 6) into a slot under each root, then *Lock it in*; tapping a piece also drops it in the next empty slot. Online, the partner who isn't answering can tap an answer to show a 👍 hint.

Words live in `words.js`; roots in `WROOTS` there. Only words with roots are played for now (70). Works online, on one screen and solo.

## Color Scramble (race prototype)

Pick **Color Scramble** at the top of the start page (or in the lobby settings).

1. Each player gets their own pattern of 5 rune stones (one of 4 Nordic runes in one of 4 glow colours; add more in `CRUNE`/`CCOL`), shown for a moment before the board appears. The results show what each rune means.
2. Tap the tiles in order on the 4×4 board. A right tile goes into your tray; a wrong one is destroyed. Either way it leaves the board, the tiles above it in that column fall down a row, and a new tile drops in at the top, so the board keeps shifting under your fingers.
3. Online, everyone shares one board and the patterns overlap, so you can grab a tile someone else needs. They then have to find another one or wait for one to drop in (new tiles lean toward ones someone still needs).
4. A wrong tap (wrong symbol, or the right symbol out of order) knocks 4 seconds off your clock (and adds 4 seconds to your time). Run out of clock and you score 0 for that pattern.
5. Scoring is like trivia: 500 plus up to 500 for speed. The reveal ranks who finished first.

The host's page owns the board; a guest's taps show right away and the host settles who got a tile first. On one screen each player has their own board (no stealing). Solo works too.

## Link Four (race)

Pick **Link Four** at the top of the start page (or in the lobby settings).

1. Everyone gets the same 16 words, which hide four groups of four. Each player solves their own copy, in any order. Some words seem to fit two groups, but only one arrangement uses all 16.
2. Tap four words; the fourth tap checks them. Tap a word again to unselect it, or use *Clear*. A wrong guess makes you wait 2 seconds, and only you are told if you were one word off.
3. You see how many groups the other players have found, never which ones. Once three groups are found, the last one fills itself in.
4. The first to find all four wins the board (a round coin), and the most boards wins the match. Solving scores 1,000 plus up to 1,000 for speed; an unsolved board scores 200 per group found. Points break ties.

A match is 5 boards unless you change it. Works online and solo. Each player needs their own screen. The host (or solo player) picks a difficulty: Easy (everyday groups), Medium (more traps), Hard (real knowledge) or Genius (the link is in the words themselves). Boards live in `links.js`, each with a level `d` from 1 to 4; run `node tools/check-links.js` after adding one to check it has exactly one solution.

## Playing

- **Two devices:** one player clicks *Host game* and shares the 4-letter code; the other opens the same page and clicks *Join*. Browsers try a direct WebRTC link via [PeerJS](https://peerjs.com/) and, at the same time, a relay through free public MQTT brokers over secure WebSockets; whichever reaches the host first is used. The relay is what makes it work on hotel Wi-Fi and mobile networks. The host's page runs the game, so keep it open.
- **One screen:** player 1 answers with keys 1–4, player 2 with 7–0, or tap your own pad.

## Files

- `index.html` – the game
- `words.js` – the Wordplay word bank (`[word, meaning, 3 wrong meanings, sentence with *word*, origin, 3 wrong origins, word story]`); only append
- `links.js` – the Link Four boards; only append
- `link.css` – Link Four's look
- `questions.js` – the question bank (`[question, correct, wrong, wrong, wrong, fun fact]` per entry); add questions here
- `net.js` – the peer-to-peer room
- `peerjs.min.js` – PeerJS 1.5.5 (MIT)
- `mqtt.min.js` – MQTT.js 5.18.0 (MIT)
- `assets/themes/` – illustrated category scenes (Dinosaurs so far); see `docs/STYLE.md` for the concept guide
