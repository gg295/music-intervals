# Pitch Pulse, version 3 (Live)

Interval ear training with the same core game as the original app and a whole
new look, styled as a night of gig posters. You hear two notes, name the interval, and get a score after 20 rounds.

**To play:** double-click `index.html`. No install, no internet needed.

Version 2, the other design of the same game, is on the `main` branch.

## The same as the original

12 intervals, 10 sampled instruments, duets limited to the range the players
share, five ways to play the notes, streak bonuses and multipliers, and
statistics with your usual wrong answers for each interval.

## New here

- **Every interval draws a shape.** The low note moves a pen sideways, the high
  note moves it up and down. An octave is a loose ribbon, a minor 2nd a dense net.
  After a miss you see the two shapes side by side.
- **Answers on a piano octave.** The first key is the low note, and each other key
  sits where the high note would be if the low note were C.
- **Two pages.** The first has everything needed to start: instruments, interval
  mode, Classic, the mix of the day and weak spots. The second has the wall and stats.
- **The instrument picker.** Click the instruments panel and it grows into the full
  set, with the piano range you get. OK, `Esc` or a click outside closes it.
- **The wall.** Twelve posters that start as line art and gain ink as you improve.
- **The set list.** All 20 questions after a game, each one playable again.
- **Three sessions.** Classic, Weak spots (plays more of what you miss) and
  Mix of the day (the same all day, double XP the first time).
- **Speed bonus.** Up to 50 extra points for answering within 5 seconds.
- **XP and a day streak.** Posters need right answers and accuracy, and never
  lose their ink.
- **Compare after a miss.** Hear the right interval and your answer side by side.

Keys: `Space` replays, `1`–`9`, `0`, `-`, `=` answer, `Enter` next, `Esc` leaves.

Your progress is saved in the browser. On the first visit, answers saved by the
original app in the same browser are copied over where the browser allows it.
The original's data is only read, never changed. Versions 2 and 3 share progress.

## Layout

```
js/core/      the game itself: data, audio, saved progress, rules. Draws nothing.
js/           this version's look: curves, keys, instrument stickers, home page, play screen, effects
css/          styles and embedded fonts
samples/      instrument samples (MP3 inside .js files so they load from disk)
```
