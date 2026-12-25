# Prompts: build your own ARUVI

Short prompts for an AI coding agent, one for each part of the page, in the order to paste them.
They say what to build and how it should feel. The details are yours to decide, so your site
will not be a copy.

**Tips**

- Paste the master brief first, then one prompt at a time, and check the result before the next.
- Give the agent the matching screenshot from the table below.
- Look at every step on a laptop and on a phone.
- For the hard parts, give the agent the matching part of [pseudocode.md](pseudocode.md).

## What you need to bring

| What | Details |
|---|---|
| Women in sarees | Full-length photos you may use, with the background cut away. One of them opens the page. |
| Pieces of each look | Blouse, necklace, earrings, bangles and belt, each cut out on its own. |
| Clothes on hangers | Front and back pictures of every saree and blouse for the rail. |
| Silk close-ups | A zari border and a few woven motifs that repeat without a seam. |
| Films | A few upright films of people wearing the clothes. |
| A name and a logo | Drawn as lines and shapes, so it can be stitched and moved. |

Use pictures and films only with the permission of the people who made them and who are in them.

## Contents

| # | Prompt | Screenshot |
|---|---|---|
| 0 | [Master brief](#0-master-brief-paste-this-first) | [01-hero.jpg](screenshots/01-hero.jpg) |
| 1 | [Brand, colours and data](#1-brand-colours-and-data) | · |
| 2 | [One stage for every scene](#2-one-stage-for-every-scene) | · |
| 3 | [Silk that catches the light](#3-silk-that-catches-the-light) | · |
| 4 | [Opening: the stitched logo](#4-opening-the-stitched-logo) | [02-logo-silk.jpg](screenshots/02-logo-silk.jpg) |
| 5 | [Floating menu](#5-floating-menu) | [01-hero.jpg](screenshots/01-hero.jpg) |
| 6 | [Hero: a hanging silk](#6-hero-a-hanging-silk) | [01-hero.jpg](screenshots/01-hero.jpg) |
| 7 | [Six moods](#7-six-moods) | [03-six-moods.jpg](screenshots/03-six-moods.jpg) |
| 8 | [Try the Look](#8-try-the-look) | [04-try-the-look.jpg](screenshots/04-try-the-look.jpg) |
| 9 | [One endless saree](#9-one-endless-saree) | [06-the-muse.jpg](screenshots/06-the-muse.jpg) |
| 10 | [Find your forever saree](#10-find-your-forever-saree) | [07-forever-saree.jpg](screenshots/07-forever-saree.jpg) |
| 11 | [The Rack](#11-the-rack) | [08-the-rack.jpg](screenshots/08-the-rack.jpg) |
| 12 | [Silk, in motion](#12-silk-in-motion) | [10-silk-in-motion.jpg](screenshots/10-silk-in-motion.jpg) |
| 13 | [The Bridal Collection](#13-the-bridal-collection) | [11-bridal.jpg](screenshots/11-bridal.jpg) |
| 14 | [The Loom](#14-the-loom) | [12-the-loom.jpg](screenshots/12-the-loom.jpg) |
| 15 | [Footer](#15-footer) | [14-footer.jpg](screenshots/14-footer.jpg) |
| 16 | [Text ribbon and bag](#16-text-ribbon-and-bag) | · |
| 17 | [Phones](#17-phones) | [15-phone-first.jpg](screenshots/15-phone-first.jpg) |
| 18 | [Final check](#18-final-check) | · |

---

## 0. Master brief (paste this first)

```text
Build a one-page website for a heritage silk saree house. Everything on it should behave like cloth.
Order: logo opening, floating menu, hanging silk, six curtained arches, try a full look, one endless
saree, a row of all sarees with filters, a rail of clothes, films, bridal lamps, a loom, footer.
Rules: every section fills one screen, normal scrolling, no snapping, no empty bands between them.
Clean and airy: white sections, with a few dark ones for drama. Phones and reduced motion must work.
Set up the project and an empty page with these sections, then wait for the next prompt.
```

---

## 1. Brand, colours and data

```text
Keep the house name in one place, so changing it once changes every line of text.
Colours: warm black for text, grey for small text, old gold, and one deep kumkum red for buttons.
One plain, heavy typeface for headings and text. The last words of a heading carry a red-to-gold shine.
One small data file per section: name, price, picture, colour, kind. No text inside the components.
Buttons are round pills with a small circle and an arrow or a plus that moves when pointed at.
```

---

## 2. One stage for every scene

```text
Many sections draw a live scene. Give them all one shared helper that owns the clock, the pointer and
the scroll position, so a scene only has to draw itself (pseudocode 1).
It draws only while its section is on screen and the tab is open, and rests otherwise.
Get the scenes further down ready one at a time while the page stands still (pseudocode 2).
Cap the number of pixels, and take a step down on a machine that keeps missing frames (pseudocode 3).
If a scene cannot run at all, the section must still work with plain pictures and buttons.
```

---

## 3. Silk that catches the light

```text
Write one shared recipe for silk, used by every scene, so the whole page is lit by the same lamp.
Silk is woven from two threads: one colour lengthwise, one across. The eye mixes them, and the angle
of the fold decides which one wins, so a silk can be magenta on the crest and violet on the flank.
Gold thread is metal: dull when turned away, bright when a fold faces the light (pseudocode 4).
Add folds that really gather the cloth, so the pattern gets tighter on the sides of each fold.
```

---

## 4. Opening: the stitched logo

```text
A white page. A red thread crosses it and stitches the outline of the logo. The cloth snaps open, the
letters are thrown in, "ESTD" rises, the year rolls up like a counter and a lotus seal is stamped.
Then a red silk falls in behind the logo, with the house name woven into its border (pseudocode 5, 6).
While it covers the page, the logo flies up into the menu. The silk drops away from a finished hero.
Add a Skip button. Never hold a visitor on a slow line. With reduced motion, show the still logo only.
```

---

## 5. Floating menu

```text
A dark, rounded bar that floats over the page: logo, section links, wishlist, bag, "Visit the Store".
A gold pill marks the section you are in and slides from link to link, also when you point at one.
A thin gold ring runs around the bar and a fine thread shows how far down the page you are.
It hides on the way down and returns on the way up (pseudocode 7). Clicking a link scrolls there.
On phones: logo, wishlist, bag and a menu button that opens the full list.
```

---

## 6. Hero: a hanging silk

```text
The first screen is one huge hanging saree. "Silk for the woven divine." is stitched into it in gold,
and a woman stands in front, wearing that same silk. The cloth breathes and gives way to the pointer.
Eight silks: pick one with the swatches, the arrows or a swipe. A thick fold rolls across the screen,
the old silk on one side and the new one on the other, and she changes along the same line
(pseudocode 8). Name, price, "Add to bag", "Try the look" and "Browse the rack" follow the silk.
Until someone touches it, it shows all its silks once by itself.
```

---

## 7. Six moods

```text
A white room with six temple arches, each closed by a curtain in its own silk. Heading: "Six moods.
Timeless drapes." Reach one and its curtain parts, the arch grows wider and the others make room.
Behind it stands a photo in two layers, wall and woman, that shift a little against each other.
The curtain keeps its width: pulled aside, the same cloth gathers into tighter folds (pseudocode 9).
Left alone, they open one after another. "Step inside" leads on to the matching section.
On phones it is a row to swipe, and the arch in the middle opens.
```

---

## 8. Try the Look

```text
Eight women stand in a line on a white floor. The one in the middle is near and sharp, the others
wait further back, smaller and softer. Arrows, a drag or a click on another woman turns the line, and
each one grows into the next place (pseudocode 10). Beside her lie her six pieces with prices.
Point at a piece, or hold it, and the picture glides in to where she wears it (pseudocode 11).
Let go and the line is back. "Add full look to bag" takes all six for ten percent less.
No boxes around the pieces, no fades over the woman: only clean pictures on white.
```

---

## 9. One endless saree

```text
A dark theatre with a single saree running through it in a long curve, from far away to close by.
Photographs are woven into the cloth as panels between gold borders. It never ends (pseudocode 12).
It moves on by itself. Drag, swipe or use the arrows to pull it along.
The panel in the middle turns to face the visitor and lights up, and its name and price appear.
The first time it is seen, the saree comes streaming in from the side.
```

---

## 10. Find your forever saree

```text
All sarees in one endless row, standing on the rim of a very large wheel, so the row makes an arc.
Each card is a piece of bright silk with a gold border, and the woman is taller than her card.
Behind her head a patterned halo turns when she is in the middle or pointed at.
Filters for kind, colour and price. A choice that would show nothing cannot be pressed.
Every card is in the page only once: one that leaves on the left returns on the right (pseudocode 13).
Buttons to add to bag and wishlist on each card. Drag, arrows and keyboard all move the row.
```

---

## 11. The Rack

```text
A wooden-hanger rail across the whole screen: "Every silk, on the rail." The clothes ride in and swing.
Each piece is a flat photo on a bending sheet, hung from its hook by a short chain (pseudocode 14).
Brush along the rail with the pointer and the clothes sway, touch each other and make room.
Tap one and it is taken off the rail and turns to face you: front, back, sizes, price, "Add to bag".
Buttons below choose the kind of clothes, and the rail refills with them.
```

---

## 12. Silk, in motion

```text
Upright films on a strip that drifts by itself, the middle one largest, up to seven on a laptop.
In the strip use small, silent copies, and play only the ones near the middle (pseudocode 15).
Tap the middle one and it opens over the whole screen with sound and works like the stories people
know: bars on top, tap the sides to change, hold to pause, pull down or press Esc to close.
From there, the saree in the film can go straight into the bag.
On phones a film rests in the middle for a moment, then the next one slides in.
```

---

## 13. The Bridal Collection

```text
A stone temple corridor before dawn, with a row of brass lamps that are not lit yet.
The pointer, or a finger, carries a small flame, and everything near it is lit by it.
Touch a lamp and it catches fire. Its light spreads over the cloth and its bride steps out of the dark
under an arch of marigolds, with the name and price of her saree beside her (pseudocode 16).
A small row of flames counts how many lamps are lit. Petals fall slowly.
The lamps are real buttons, so the section also works with a keyboard.
```

---

## 14. The Loom

```text
"Three silks, one weave." A wooden loom seen from the weaver's seat, threads running far into the room.
Pick three silks: the first becomes the border, the second the body, the third the pallu.
Moving across the loom throws the shuttle, and new cloth comes towards you and hangs down in front.
A change of silk begins at the weaving edge and travels down with the cloth (pseudocode 17).
When the third is chosen, the finished saree lifts off the loom. Any three together cost ten percent
less: "Add all three to bag" or "Weave another".
```

---

## 15. Footer

```text
Close the page the way it opened: one deep red silk hangs over the whole screen.
The house name is stitched across it, very large, and it appears stitch by stitch as you arrive.
The links, a newsletter field and the small print are printed on the lower part of the same cloth,
above a gold temple border. The cloth sways a little and gives way to the pointer.
Use the same recipe for silk and gold as in the hero (pseudocode 4), so first and last scene match.
```

---

## 16. Text ribbon and bag

```text
At the bottom of the screen runs a narrow red ribbon with short lines about the house.
It ripples like jelly and wobbles when the pointer crosses it (pseudocode 18). On phones, draw it once
and only slide it along, which costs almost nothing.
One bag and one wishlist for the whole page: every button in every section adds to the same one
(pseudocode 19). Both open in a drawer from the side with pictures, amounts and a total.
This is a demo: nothing is saved and nothing can be paid.
```

---

## 17. Phones

```text
Go through every section on a phone. Each one must fit exactly one screen above the text ribbon:
nothing cut off, nothing hanging over the side, no empty band, no snapping.
Let the picture take whatever height is left after the words and the buttons, never the reverse.
Swatches stand in a column at the side, long lists become one row to swipe, and pointing becomes
tapping or holding. A sideways stroke moves the section, an up or down stroke always scrolls the page.
Put these changes in one file, so the laptop version cannot be harmed.
```

---

## 18. Final check

```text
Walk through the whole page on a small phone, a large phone, a tablet, a small laptop and a big screen.
Check that no section is taller than the screen, nothing scrolls sideways and the console stays clean.
Press every button and add from every section: the bag must always show the right number and total.
Scroll fast from top to bottom and back. Fix whatever stutters before adding anything new.
Then check it with the keyboard only, with reduced motion, and on a slow connection.
```
