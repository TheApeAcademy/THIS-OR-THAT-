# Claude Design briefs: Sports and Together mode

Paste each brief into Claude Design inside the This or That project, so it uses the existing design system. Once a design is ready, Claude integrates it.

---

## 1. Sports

Design the Sports screens for This or That in the existing design system, mobile and desktop.

1. **Create → Sports.** A two-way toggle: "Predict a game" / "Goal of the match". Under it, a search field ("Search a team or paste a match link") and a list of game cards. Each card: league · kickoff time, home badge + name, "vs" (or the final score for finished games), away badge + name. Include the empty state ("No games found") and the loading state.
2. **Predict a game, after picking one.** The chosen game card with a "Change game" link, an optional question field (placeholder "Arsenal vs Chelsea: who wins?"), the picks (Home / Draw / Away with team badges; no Draw for sports without draws), and the line "Picks lock at kickoff. Settles itself at full time." A post-anonymously toggle and a "Post prediction" button.
3. **Goal of the match, after picking a finished game.** The game card with its final score, then 2–6 goal rows. Each row has a name field ("Saka 34'") and an "Add the clip" button (video, 30s max) with a remove action, plus "+ Add another goal". Show a clear copyright notice: only clips you filmed yourself or have the right to share.
4. **The match strip on a prediction post** (in the feed and on the detail page), in four states: before kickoff ("Locks in 2h · Settles itself at full time"), live ("● Live 1–0"), waiting for the result ("Picks closed · Settles itself at full time"), and settled ("Result: Arsenal · Full time 2–1 · You called it / Your streak resets", with the Upset tag where it applies).
5. **Report copyright.** An action on a Goal of the match clip, the sheet it opens (reason, optional link to the original, submit), and the "Clip removed for copyright" state a clip shows after a takedown.

---

## 2. Together mode: the Duo test

Design the Duo test for This or That in the existing design system, mobile first.

The idea: two people answer the same pack of 10 debates without seeing each other's picks, then get a shared result card showing how much they agree. It's a feature and a share engine in one.

1. **Start a Duo test.** Pick a pack (Couples, Besties, Food, Lagos vs London, Random) or "Make my own" from 10 debates. Then a share step: a link plus share buttons and the line "They answer blind. You see the match when you're both done."
2. **Answering.** The normal vote card with a Duo header ("Duo test with @tolu · 4 of 10") and a progress bar. Blind: no counts and no partner picks until the end.
3. **Waiting.** "You're done. Waiting on @tolu" with a nudge button.
4. **The result card**, built for screenshots and Stories: both avatars, a big agreement % ("72% in sync"), a playful verdict line, the top 3 clashes (the debates where they picked differently) and the top matches. Buttons: "Fight about it" (opens a private thread for the two of them), "Share result" and "Run it back" (a new pack).
5. **Share image.** A 9:16 Story version of the result card.
6. **Entry points.** Where the Duo test lives: a Create option, a card on Play, and an invite banner when a friend sends you a test.

Open question for B (the design can show both): are Couples their own mode (spicier packs, "who's right" verdicts), or just a pack inside the one Duo test? Recommendation: one Duo test, with Couples as a pack.
