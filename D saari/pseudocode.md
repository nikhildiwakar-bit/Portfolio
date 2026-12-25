# Pseudocode: how the moving parts of ARUVI work

Language-agnostic steps that explain the logic. This is not the source code and is not copied from
it. Each part belongs to a prompt in [prompts.md](prompts.md).

**Conventions:** `→` means "leads to". `#` starts a note on why. A spring pulls a value towards a
target and lets it overshoot a little before it settles.

## Contents

1. [One stage for every scene](#1-one-stage-for-every-scene)
2. [Getting scenes ready in quiet moments](#2-getting-scenes-ready-in-quiet-moments)
3. [Sharpness that steps down](#3-sharpness-that-steps-down)
4. [Two threads and one lamp](#4-two-threads-and-one-lamp)
5. [The stitched logo](#5-the-stitched-logo)
6. [The silk that hides the change](#6-the-silk-that-hides-the-change)
7. [Menu: hide and return](#7-menu-hide-and-return)
8. [One fold, two silks](#8-one-fold-two-silks)
9. [A curtain that keeps its width](#9-a-curtain-that-keeps-its-width)
10. [The line-up](#10-the-line-up)
11. [Looking closely at one piece](#11-looking-closely-at-one-piece)
12. [The saree that never ends](#12-the-saree-that-never-ends)
13. [The arc of cards](#13-the-arc-of-cards)
14. [Clothes that swing](#14-clothes-that-swing)
15. [The strip of films](#15-the-strip-of-films)
16. [One flame, many lamps](#16-one-flame-many-lamps)
17. [The loom that remembers](#17-the-loom-that-remembers)
18. [The jelly ribbon](#18-the-jelly-ribbon)
19. [One bag for the whole page](#19-one-bag-for-the-whole-page)

---

## 1. One stage for every scene

```text
WHEN a section comes near the screen: make its canvas, prepare the scene, then allow drawing
EVERY FRAME, only IF the section is on screen AND the tab is open:
    hand the scene the time, the pointer and how far the section has come in or gone out
    the scene draws itself and knows nothing about the page
IF the graphics chip takes the canvas away → wait for it to return, otherwise show plain pictures
```

---

## 2. Getting scenes ready in quiet moments

```text
keep a list of scenes that are not ready yet
WHEN the page has stood still for a moment: prepare the nearest one, only that one
    unpack pictures away from the main work, and hand them to the graphics chip one per moment
    # all at once would freeze the page for a blink, one by one nobody notices
IF the visitor scrolls → stop after the current piece and wait for the next quiet moment
```

---

## 3. Sharpness that steps down

```text
START with as many pixels as the screen wants, but never more than a fixed budget
EVERY FRAME: a late frame adds to a counter, a frame on time takes a little away
IF the counter gets high → draw slightly fewer pixels and start counting again
    # a softer picture that moves well looks better than a sharp one that stutters
stop at a lower limit, so the cloth never turns to mush
```

---

## 4. Two threads and one lamp

```text
FOR each point of cloth: find which thread lies on top here, the long one or the cross one
    colour = a mix of both ; the more the fold turns away, the more the second thread wins
    silk shines in a stripe across its threads, not in a round spot    # this is what says "silk"
    gold is dark until it faces the lamp, then a few single threads flash
every scene uses this same recipe and the same lamp, so all sarees belong to one room
```

---

## 5. The stitched logo

```text
the logo is a set of lines ; hide each line by pushing its dashes just out of sight
pull the thread across the page → pull the outline into view → let the red cloth snap open on a spring
throw the letters in one after another, tall and thin, and let them land and settle
the year: each digit is a reel of numerals that rolls up and stops on its own number
stamp the seal: large to small very fast, a ring runs outwards and the logo takes the knock
```

---

## 6. The silk that hides the change

```text
drop the silk in from the top, behind the logo, until it covers the whole screen
WHILE it covers: hang the hero behind it, unseen, and fly the logo to its measured place in the menu
keep the cloth running until the hero says it is ready, but not longer than a fixed time
    # the visitor sees falling silk, never a loading screen
THEN let the silk fall away downwards: the hero already hangs there
```

---

## 7. Menu: hide and return

```text
EVERY SCROLL: compare with the last position
    near the top → show ; clearly down → hide ; clearly up → show      # ignore tiny shakes
the section under the middle of the screen is the current one → slide the pill to its link
WHILE pointing at another link: the pill visits it, and goes home afterwards
```

---

## 8. One fold, two silks

```text
both silks are ready ; one number says where the fold stands, from one edge of the screen to the other
FOR each point of cloth: on this side of the fold → new silk, on that side → old silk
    near the fold: lift the cloth into a thick round crest and gather it from both sides
the woman uses the same line: her old picture on one side of it, her new one on the other
a swipe moves the number directly ; on release it runs to the nearer end on its own
```

---

## 9. A curtain that keeps its width

```text
one number per arch says how far it is open ; the open one also gets a wider share of the row
half a curtain always holds the same amount of cloth
    less room → the same cloth in deeper and closer folds              # it gathers, it never shrinks
the free edge follows late and swings, the top is pinned to the rail
behind it: wall layer and woman layer, moved by different small amounts as the pointer moves
```

---

## 10. The line-up

```text
place = her number minus the turn, counted the short way round the loop
a small table says for place 0, 1, 2, 3...: how far aside, how small, how high, how soft
EVERY FRAME WHILE turning: read between the table's rows on a smooth curve, for every woman at once
    softness comes from soft copies made beforehand and faded in       # live blur is slow on phones
WHEN the turn arrives: load her six pieces first, then show them, and stop all work
```

---

## 11. Looking closely at one piece

```text
for every woman and every piece, store the point where she wears it
WHEN a piece is held or pointed at: zoom so that this point lands in the free part of the screen
    the other women step out of the way and the other pieces grow pale
pointing at the next piece glides from here to there, without going home in between
WHEN nothing is held any more: wait a blink, then return             # so a slip does not flicker
```

---

## 12. The saree that never ends

```text
ONCE: walk along the curve in equal steps and note place, direction and width in a table
every stretch of cloth looks its place up in that same table          # so they join without a seam
EVERY FRAME: slide the cloth along the table by a tiny amount, or by what the hand pulled
    a stretch that has left at the far end gets the next picture and returns at the start
far away a picture is only gold on silk ; it comes alive as it reaches the front
```

---

## 13. The arc of cards

```text
FOR each card: distance = its number minus the row's position, counted the short way round
    aside = distance ; drop and lean grow with the distance, as on the rim of a great wheel
    past half the row the card jumps to the other end, out of sight   # endless without copies
hand: move the row directly, and on release let it run on and settle on a card
WHEN a filter changes: put the cards away, keep only the matches, let them rise again from the middle
```

---

## 14. Clothes that swing

```text
each piece hangs from its hook by a chain of a few points: sideways, towards you, and turn
EVERY FRAME: each point is pulled to the one above it, slowed by the air and nudged by a draught
    the pointer pushes the points it passes ; neighbours that touch push each other apart
bend the flat photo along its chain, and add only the light that the bending changes
a taken piece leaves the row on a spring and turns to face you ; the others grow pale
```

---

## 15. The strip of films

```text
EVERY FRAME: move the strip a little ; size, lean and shade of a card follow its distance from the middle
only cards near the middle play, as small silent copies ; the others show a still picture
    # several full films at once would slow the whole page down
WHEN the middle card is tapped: open the full film from its start, with sound, over everything
WHILE it is open: the strip rests ; tap a side → next film, hold → pause, pull down → close
```

---

## 16. One flame, many lamps

```text
there are as many lights as lamps, plus the one in the visitor's hand
FOR each point of stone, brass, flower or silk: add up what each light gives, by distance and angle
WHEN the hand's flame touches a lamp's wick: that light grows from nothing with a small flare
    from that lamp, light spreads over its bride like water, until all of her is lit
only the last lit bride stands in front ; earlier lamps keep burning
```

---

## 17. The loom that remembers

```text
keep a long list of rows ; each row remembers which silk made its border, its body and its pallu
EVERY THROW: the shuttle crosses, a few new rows are added at the weaving edge, the reed beats them in
    the cloth moves on by that much and hangs down over the front beam
WHEN a silk is chosen: only rows woven from now on carry it          # so the change travels down
WHEN three are chosen: weave quickly to the end piece, then lift the finished saree off the loom
```

---

## 18. The jelly ribbon

```text
the middle line of the ribbon is a chain of points on springs
EVERY FRAME: each point is pulled towards a slow travelling wave and towards its two neighbours
    a pointer that crosses the ribbon pushes the nearest points, and the push runs along the chain
draw the ribbon and its words along that line
on phones: draw one long strip once and only slide it               # almost no work for the battery
```

---

## 19. One bag for the whole page

```text
one small list outside all sections: what is in the bag, what is on the wishlist
every "add" button in every section changes this list ; every counter on the page listens to it
WHEN something is added: the button says so for a moment and the number in the menu jumps
a full look or three woven silks go in together, with their lower price worked out in one place
nothing is stored: a fresh visit starts with an empty bag
```
