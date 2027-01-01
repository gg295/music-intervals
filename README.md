# Pitch Pulse, version 2

Interval ear training with the same core game as the original app and a whole
new look. You hear two notes, name the interval, and get a score after 20 rounds.

**To play:** double-click `index.html`. No install, no internet needed.

Version 3, a second design of the same game, is on the `v3` branch.

## The same as the original

12 intervals, 10 sampled instruments, duets limited to the range the players
share, five ways to play the notes, streak bonuses and multipliers, and
statistics with your usual wrong answers for each interval.

## New here

- **The Stretchies.** One creature per interval. Belly speaker is the low note,
  head is the high note, and the neck has one band per semitone. Each hat is a
  hint to a tune that starts with that jump.
- **Three sessions.** Classic, Weak spots (plays more of what you miss) and Mix
  of the day (the same all day, double XP the first time).
- **Speed bonus.** Up to 50 extra points for answering within 5 seconds.
- **Stars, XP and a day streak.** Each interval earns up to 4 stars. The stars
  need right answers and accuracy, and are never taken away.
- **Compare after a miss.** Hear the right interval and your answer side by side.

Keys: `Space` replays, `1`–`9`, `0`, `-`, `=` answer, `Enter` next, `Esc` leaves.

Your progress is saved in the browser. On the first visit, answers saved by the
original app in the same browser are copied over where the browser allows it.
The original's data is only read, never changed. Versions 2 and 3 share progress.

## Layout

```
js/core/      the game itself: data, audio, saved progress, rules. Draws nothing.
js/           this version's look: creatures, home page, play screen, effects
css/          styles and embedded fonts
samples/      instrument samples (MP3 inside .js files so they load from disk)
```
