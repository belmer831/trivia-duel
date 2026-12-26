# Trivia Duel

A mobile game collection for 2–6 people in a shared room, with solo and one-screen options.

## Game night

1. Choose a name or switch to a saved profile. One person taps **Host a room** and shares the four-letter code or invite link. Everyone should load the same version of the game. A link fills in the code so each person can check their profile before joining.
2. Everyone joins the hub. The host picks a game, chooses settings and starts the match. Guests see the choice and follow automatically. Players who arrive during a match wait for the hub. If all six seats are occupied, the next player waits for an opening.
3. At the results, guests can request another game. The host can play again or return everyone to the hub to change modes or admit waiting players. **Tonight** counts one win per competitive match across Trivia and Link Four. It lists team percentages for Wordplay. Color Scramble is experimental and unranked.
4. To change hosts between games, open room options in the hub and select **Pass hosting**. Keep both phones open while the room reconnects. During any match, tap **Exit** to leave early. The host returns everyone to the hub without recording an unfinished result; a guest returns to the main menu and leaves the active lineup. Wordplay keeps points already earned and passes an abandoned turn to the next player with a full clock. A reload or brief connection loss keeps the seat available for Resume. Solo and one-screen games return to the main menu. Ending the room shows a final recap.

**My record** belongs to the selected profile in this browser. Switching profiles keeps records separate. Names and badges identify people during play, and duplicates get distinct labels. Personal records stay on the device. Clearing site data removes them. The old leaderboard is no longer loaded and its results are not imported.

**Resume** is available on the same browser and profile for up to 12 hours after the most recent saved room update. A guest can rejoin an active match if the host is still running it. A host reload restores the hub with completed results and cancels an unfinished match. Keep the host page open throughout a match.

## Trivia

- A roulette picks one of 24 categories. Before a game you can optionally choose a theme pack (Classic, Movie Night, Explorer, Time Travelers, Brain Gym, Kids' Pick, Game Night Mix) or tap your own mix of categories; an empty basket plays them all.
- All players answer the same question against the clock. Correct answers score 500 points plus up to 500 more for speed; wrong answers and timeouts score 0.
- The best score in a round wins that round, and whoever wins the most rounds wins the game. A tied round goes to nobody. Total points only break a tie on rounds, and the results screen also names the player with the most points.
- The reveal shows the right answer, what everyone picked and a fun fact.
- Games are played in rounds (default 3 rounds of 5 questions, 15 seconds each).

## Wordplay mode (co-op prototype)

One player chooses a definition and the next matches meanings to roots. The roles rotate each word. Drag the meanings into place or tap to fill the next slot, then lock in the answer. A clue reduces the available points for that part by half. Other players can react while waiting.

Words live in `words.js`; roots in `WROOTS` there. Choose Easy, Medium, Hard, or Expert at setup (Medium by default). Both the definition and the root match have a difficulty rating. The harder half determines the tier. Everyone plays the same tier, and each tier has enough words for a 50-word match without repeats, even when a saved rotation starts over. If a guest has an older word list, the host uses shared words and asks for a reload when the list is too small. Best scores are separate for each difficulty, team size and game length.

## Color Scramble (race prototype)

1. Each player gets their own pattern of 5 rune stones (one of 4 Nordic runes in one of 4 glow colours; add more in `CRUNE`/`CCOL`), shown for a moment before the board appears. The results show what each rune means.
2. Match your pattern in order on the 4×4 board. A match goes into your tray. A miss destroys the stone. When a stone leaves the board, the stones above it fall and a new one drops in at the top.
3. Online, everyone shares one board. Correct claims within 350 ms of the first tap all count. Circular badges show only other players’ initials, even when you share a pickup. Rival trays show everyone’s progress.
   - A **Wild** cycles through the rune symbols inside a rainbow rim. It matches whatever you need next.
   - A purple **Cursed** stone also matches your next rune. After the shared pickup window, it leaves a trapped Wild in its place. Only players who collected the Cursed stone see the purple marker. They can’t take the bait. If everyone still playing shared the pickup, the board refills normally.
   - The first opponent to take the bait keeps their rune. If they have at least two runes left, those runes shuffle and the next target changes. A brief message names the player who set the trap. Other players who share that Wild get credit without a second shuffle. Nobody loses progress or time.
   - **Reforge** swaps up to two random spare stones in place. It protects special stones, pending claims and every active player’s next target. Use it anytime during play with a three-second cooldown and no time penalty.
4. A wrong tap (wrong symbol, or the right symbol out of order) knocks 4 seconds off your clock (and adds 4 seconds to your time). Run out of clock and you score 0 for that pattern.
5. Scoring is like trivia: 500 plus up to 500 for speed. The reveal ranks who finished first.

Each board gets one special at the start or during one of the first two refills. Shared boards have equal chances of a Wild or Cursed stone. Solo and same-screen players have separate boards and get only Wilds.

The host resolves claims, traps and Reforge. Reload the game on every phone before playing. An updated host deals ordinary stones for the match if a guest has an older build.

## Link Four (race)

1. Everyone gets the same 16 words, which hide four groups of four. Each player solves their own copy, in any order. Some words seem to fit two groups, but only one arrangement uses all 16.
2. Tap four words; the fourth tap checks them. Tap a word again to unselect it, or use *Clear*. A wrong guess makes you wait 2 seconds, and only you are told if you were one word off.
3. While solving, you see only how many groups the other players have found. Once three groups are found, the last one fills itself in. After solving all four, choose an unfinished player under **Who needs your help?** to watch their live board. Tap an unselected word to send a 👍 suggestion; it never selects a word for them or changes scoring. Suggestions clear when their selection changes. If they use your suggestion in a solved group, you see a thank-you on your screen. Tap another player to switch or Back to return.
4. The first to find all four wins the board (a round coin), and the most boards wins the match. Solving scores 1,000 plus up to 1,000 for speed; an unsolved board scores 200 per group found. Points break ties.

**History** keeps missed sets on your own device for the current board. Select one or two words to underline other words you tried with that exact selection. Each matching attempt stays together beneath the grid. Select three words and a dimmed tile with a red × would repeat a miss. Tapping it keeps your three choices. Shuffle and Clear preserve history. Solving a group removes obsolete suggestions from the grid, while History retains the complete attempts.

**Clue** is always available during play. Tap it to clear current selections and enter clue mode, then tap a word to see its category in a brief bubble beside that tile. The board stays playable. Tap Cancel to leave clue mode before choosing a word. It costs 15, 20, 30, 40 or 60 seconds on a 2, 3, 4, 5 or 8 minute board. Each new word costs time, even if another word in its category has already been revealed. Tap a bookmarked word during normal play to select or deselect it and see its category again for free. You can also reread clues in History. The clock keeps running. Clues and guesses stay private, and only your own clock and finish time include the cost.

**Skip puzzle:** In an online match, the host can open Settings → Skip puzzle and confirm to reveal a stuck board early. Anyone who has not solved all four groups scores zero for that board; players who already solved it keep their usual score. If nobody solved it, nobody receives the round coin. The match continues normally.

A match is 5 boards unless you change it. Works online and solo. Each player needs their own screen. The host (or solo player) picks a difficulty: Easy (everyday groups), Medium (more traps), Hard (real knowledge) or Genius (the link is in the words themselves). Boards live in `links.js`, each with a level `d` from 1 to 4; run `node tools/check-links.js` after adding one to check it has exactly one solution.

All active boards, including the knowledge puzzles and the original five trial themes, share the same rotation. Each deal picks an unseen board from the selected difficulty until that pool is exhausted. For multiplayer the host limits the pool to boards everyone has loaded. Refresh older tabs before joining to get the full set. Replaced versions stay out of play.

### Optional puzzle ratings

Tap **Rate** on the board or answer screen, then pick Bad (1), Okay (2), Good (3) or Excellent (4). The clock keeps running. Reopen to change a vote. Queued means the phone is waiting for confirmation. The game retries after reconnecting or reopening if browser storage is available. Run `node tools/test-ratings.cjs` to test this locally.

Each play gets a random vote ID per player. Only the vote ID, zero-based board ID, rating and edit number leave the phone for this feature. The service adds the UTC day of first receipt. The game never broadcasts votes to the room. Anyone can submit, so treat ratings as feedback and check for outliers.

For a private audit, use the owner's Sites database connection for **Link Four Ratings**, binding `DB`, table `puzzle_ratings`. Read all pages, skip the all-zero test vote ID and group by `board_id` to look up `LINKS[board_id]`. Count each row once. Review the distribution and sample size alongside each board. The public endpoint only accepts writes. When expanding the bank beyond ID 183, also raise the board limit in the ratings worker.

## Connections and shared devices

- Online rooms use PeerJS and public MQTT relays. Use nicknames. Anyone with the code can try to join, and room traffic includes the current game, display names and tonight’s results. A code is not a password.
- On one screen, choose a saved second profile to record both results, or type a guest name to record only player one’s result. For Trivia, use the two touch pads or keys 1–4 and 7–0. Link Four needs separate screens for multiplayer.

## Room tests

Run `node tools/test-multiplayer.cjs` to simulate two or three phones with Node alone. It checks departures, reconnection, timers, suggestions and scoring in all four games.

With Node, Playwright and Chromium installed, run these from the repository root. Set `CHROME` to a browser executable if needed. Set `SHOTS` to an existing directory to capture screens.

```sh
node tools/test-night.cjs
node tools/test-night.cjs --capacity
node tools/test-night.cjs --history
node tools/test-night.cjs --watch
node tools/test-night.cjs --rune-social
```

The tests use isolated browser contexts, a local MQTT simulation and accelerated game steps. They exercise room transitions and scoring without contacting live players. Before releasing, also check real phones on separate networks, including locking and reopening a guest phone and transferring hosting.

## Files

- `index.html` – the game and room flow
- `night.js` and `night.css` – player identity, game modes, results, standings and mobile styles
- `words.js` – the Wordplay word bank (`[word, meaning, 3 wrong meanings, sentence with *word*, origin, 3 wrong origins, word story]`); only append
- `links.js` – the Link Four boards; only append
- `link.css` – Link Four's look
- `questions.js` – the question bank (`[question, correct, wrong, wrong, wrong, fun fact]` per entry); add questions here
- `net.js` – the peer-to-peer room
- `peerjs.min.js` – PeerJS 1.5.5 (MIT)
- `mqtt.min.js` – MQTT.js 5.18.0 (MIT)
- `assets/themes/` – illustrated category scenes (Dinosaurs so far); see `docs/STYLE.md` for the concept guide
