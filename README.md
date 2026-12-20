# Trivia Duel

A two-player competitive trivia game that runs entirely in the browser.

- A roulette picks one of 8 categories: Geography, Animals, Science, World History, Food & Drink, Sports & Games, Pop Culture, Arts & Literature.
- Both players answer the same question against the clock. Correct answers score 500 points plus up to 500 more for speed; wrong answers and timeouts score 0.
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

1. Each player gets their own pattern of 3 tiles (a shape and a color), shown for a moment before the board appears.
2. Tap the tiles in order on the 4×4 board. The board reshuffles every 2 seconds, so you have to find the next tile again.
3. A wrong tap knocks 2 seconds off your clock (and adds 2 seconds to your time). Run out of clock and you score 0 for that pattern.
4. Scoring is like trivia: 500 plus up to 500 for speed. The reveal ranks who finished first.

The reshuffle is worked out on each device from a shared seed, so nothing is sent while you play. Works online, on one screen (two boards side by side) and solo.

## Playing

- **Two devices:** one player clicks *Host game* and shares the 4-letter code; the other opens the same page and clicks *Join*. Browsers try a direct WebRTC link via [PeerJS](https://peerjs.com/) and, at the same time, a relay through free public MQTT brokers over secure WebSockets; whichever reaches the host first is used. The relay is what makes it work on hotel Wi-Fi and mobile networks. The host's page runs the game, so keep it open.
- **One screen:** player 1 answers with keys 1–4, player 2 with 7–0, or tap your own pad.

## Files

- `index.html` – the game
- `words.js` – the Wordplay word bank (`[word, meaning, 3 wrong meanings, sentence with *word*, origin, 3 wrong origins, word story]`); only append
- `questions.js` – the question bank (`[question, correct, wrong, wrong, wrong, fun fact]` per entry); add questions here
- `net.js` – the peer-to-peer room
- `peerjs.min.js` – PeerJS 1.5.5 (MIT)
- `mqtt.min.js` – MQTT.js 5.18.0 (MIT)
