# Trivia Duel

A two-player competitive trivia game that runs entirely in the browser.

- A roulette picks one of 8 categories: Geography, Animals, Science, World History, Food & Drink, Sports & Games, Pop Culture, Arts & Literature.
- Both players answer the same question against the clock. Correct answers score 500 points plus up to 500 more for speed; wrong answers and timeouts score 0.
- The reveal shows the right answer, what the other player picked and a fun fact.
- Games are played in rounds (default 3 rounds of 5 questions, 15 seconds each).

## Playing

- **Two devices:** one player clicks *Host game* and shares the 4-letter code; the other opens the same page and clicks *Join*. Browsers try a direct WebRTC link via [PeerJS](https://peerjs.com/) and, at the same time, a relay through free public MQTT brokers over secure WebSockets; whichever reaches the host first is used. The relay is what makes it work on hotel Wi-Fi and mobile networks. The host's page runs the game, so keep it open.
- **One screen:** player 1 answers with keys 1–4, player 2 with 7–0, or tap your own pad.

## Files

- `index.html` – the game
- `questions.js` – the question bank (`[question, correct, wrong, wrong, wrong, fun fact]` per entry); add questions here
- `net.js` – the peer-to-peer room
- `peerjs.min.js` – PeerJS 1.5.5 (MIT)
- `mqtt.min.js` – MQTT.js 5.18.0 (MIT)
