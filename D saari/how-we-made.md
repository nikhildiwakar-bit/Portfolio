# How we made ARUVI

ARUVI is a one-page website for a silk saree house. The idea in one sentence: **everything on the page behaves like cloth.** A silk falls over the logo, the headline is stitched into a hanging saree, curtains part, clothes swing on a rail, and at the end you weave a saree of your own.

ARUVI is a demo brand. The name, "Estd 1952", the saree names and the prices were made up for this project.

There is no source code here. The mechanics are in [pseudocode.md](pseudocode.md). To build your own with an AI coding agent, use [prompts.md](prompts.md).

![The first screen: a magenta and violet silk with the headline stitched into it and a woman wearing the same saree](screenshots/01-hero.jpg)

## Contents

1. [Five decisions that shaped everything](#1-five-decisions-that-shaped-everything)
2. [The design](#2-the-design)
3. [Section by section](#3-section-by-section)
4. [Preparing the pictures and films](#4-preparing-the-pictures-and-films)
5. [Making it smooth](#5-making-it-smooth)
6. [Phones](#6-phones)
7. [How it was tested](#7-how-it-was-tested)
8. [What we would tell someone starting today](#8-what-we-would-tell-someone-starting-today)

---

## 1. Five decisions that shaped everything

### One material
Every scene uses the same recipe for silk and the same lamp. The hero, the curtains, the endless saree, the loom and the footer are different sections, but they are clearly made of the same cloth. That does more for the feeling of one house than any colour or logo.

### One idea for each section
No two sections work the same way. You swipe a fold, part a curtain, turn a line of women, pull a ribbon, brush along a rail, carry a flame, throw a shuttle. Each one has a single thing to do, and it is always something you could do in a real saree shop.

### One section, one screen
Every section fills one screen and the page scrolls normally. There is no snapping and no empty space between two sections.

### White, with a few dark rooms
We tried the page in many moods, and then with nearly every section white. The final mix is mostly white, because silk has enough colour of its own. The endless saree, the bridal corridor and the footer stay dark, because light and gold need darkness around them.

### Less, again and again
Many effects were built and then taken out: soft colour changes between sections, white fades over the photos, a much busier version of Try the Look. Each time the page got better.

---

## 2. The design

**Colours.** Warm black `#15110d`, a soft grey `#6f685f`, old gold `#b8862f`, light gold `#e2b65c` and kumkum red `#8e1b2c`. The red is for buttons and the logo. Everything loud comes from the silks.

**Type.** Inter, heavy and close-set for headings, regular for the small text. The last words of each heading carry a shine that runs from red to gold. The house name is a drawn crest, not typed text.

**Shapes.** Round pill buttons with a small circle at the end, temple arches, and the stepped edge of a zari border.

**Motion.** Quick to start, long to settle, the way cloth comes to rest.

---

## 3. Section by section

### The opening
A red thread crosses a white page and stitches the outline of the logo. The cloth snaps open, the letters are thrown in one by one, "ESTD" rises, the year rolls up to 1952 and a lotus seal is stamped. All of that takes about four seconds, and a Skip button makes it run faster.

![The red silk falling behind the ARUVI logo, with the house name woven into its border](screenshots/02-logo-silk.jpg)

Then a red Kanjivaram falls in behind the logo, with the house name woven into its border. It is not only for show. While the silk covers the page, the logo flies up into the menu and the first section is hung behind it. When the silk drops away, everything is ready, so there is no separate loading screen.

### Hero
One huge saree hangs over the whole screen. The headline "Silk for the woven divine." is stitched into the cloth, so it bends with every fold. The woman in front wears the same silk.

There are eight silks. Choosing another one rolls a thick fold across the screen, with the old silk on one side and the new one on the other, and she changes along the same line. The first one is Magenta Shot Silk, woven from magenta and violet thread, so it changes colour where it folds.

### Six moods
Six temple arches in a white room, each closed with a curtain in its own silk.

![Six arches with silk curtains, the Festive Radiance curtain drawn aside](screenshots/03-six-moods.jpg)

Reach one and its curtain parts while the arch grows wider. The curtain always keeps its width: pulled aside, the same cloth gathers into deeper folds. That small rule is what makes it look like cloth and not like a sliding picture.

### Try the Look
Eight women stand in a line. The middle one is near and sharp, the others wait further back. Turn the line and each of them grows into the next place. Beside her lie her six pieces: saree, blouse, choker, earrings, bangles and belt.

![A line of women in sarees, with the six pieces of the middle look beside her](screenshots/04-try-the-look.jpg)

Point at a piece and the picture glides in to where she wears it.

![Close view of the turquoise look, with only the choker in full colour on the right](screenshots/05-look-close.jpg)

We threw an earlier, busier version of this section away. The one that stayed is the calmest one: white floor, clean pictures, one movement.

### One endless saree
A dark theatre with one saree running through it in a long curve. Ten photographs are woven into it between gold borders. Far away they are only gold on silk. They come alive as they reach the front.

![A wine-red saree curving through the dark with photographs woven into it](screenshots/06-the-muse.jpg)

### Find your forever saree
All 42 sarees of the page in one endless row, with filters for kind, colour and price. The cards stand on the rim of a very large wheel, so the row makes a gentle arc.

![Women in sarees standing taller than their bright silk cards](screenshots/07-forever-saree.jpg)

Each card is a piece of silk with a border, and the woman is taller than her card. Cutting her head and shoulders free from the card is a small thing, and it is what makes the row feel alive.

### The Rack
25 pieces on wooden hangers, from checked sarees to brocade blouses. Each one is a flat photo on a sheet that bends, hung from its hook by a chain of eight points. Brush along the rail and the clothes sway and push each other aside.

![Folded silk sarees on wooden hangers along a brass rail](screenshots/08-the-rack.jpg)

Tap one and it comes off the rail and turns to you, with its front, back, sizes and price.

![One checked saree taken off the rail, with sizes beside it](screenshots/09-rack-close.jpg)

### Silk, in motion
Five upright films on a strip that drifts by itself. Up to seven cards are visible on a laptop. Tap the middle one and it opens over the whole screen with sound.

![A strip of upright films with the middle one largest](screenshots/10-silk-in-motion.jpg)

### The Bridal Collection
A stone temple corridor before dawn, and you carry the flame. Seven brass lamps wait in a row. Touch one and it catches fire, its light spreads over the silk, and its bride steps out of the dark.

![A bride in deep red silk under an arch of marigolds, with burning brass lamps](screenshots/11-bridal.jpg)

Eight flames light everything: the seven lamps and the one in your hand. Stone, brass, flowers and silk all answer the same light, so the scene holds together.

### The Loom
Pick three silks and the loom weaves them into one saree: border, body and pallu. Every row of cloth remembers which silk it was woven in, so a change starts at the weaving edge and travels down.

![A wooden loom with half-woven cloth hanging over the front beam](screenshots/12-the-loom.jpg)

When the third silk is chosen, the finished saree lifts off the loom, ready for the bag.

![The finished saree floating beside its price](screenshots/13-loom-finished.jpg)

### Footer
The page ends the way it began, with one hanging silk. The name is stitched across it as you arrive, and the links are printed on the cloth.

![A maroon silk with ARUVI stitched across it in gold](screenshots/14-footer.jpg)

---

## 4. Preparing the pictures and films

- **Cut-outs.** Almost every person on the page was cut out of the background. Heads, hands and hems need a look one by one. A picture where part of the saree is missing is better replaced than repaired.
- **Real and made pictures.** The row of 42 sarees uses real photographs only. The clothes on the rail and the eight women in Try the Look are demo pictures made with an image generator.
- **One height for all.** In every row the women share one frame and one floor line, so nobody floats or jumps when the row moves.
- **Soft copies.** The women at the back of the line-up are out of focus. That softness was prepared in advance, because blurring live is slow on phones.
- **Small films.** The strip plays small copies without sound. The full film is loaded only when somebody opens it.

---

## 5. Making it smooth

A page with this many moving scenes is only pleasant if most of them are asleep.

- **Only what you see is drawn.** A scene stops as soon as its section leaves the screen or the tab is hidden.
- **Work is done in quiet moments.** The next scenes are prepared one at a time while the page stands still, so nothing has to be prepared in the middle of a scroll.
- **Pictures are handed over one by one.** Unpacking a large picture can freeze a page for a blink. It happens away from the main work, and never for many pictures at once.
- **Sharpness gives way first.** On a machine that keeps missing frames, the scenes draw a few pixels less until the movement is even again.
- **Few films at once.** Only the films near the middle of the strip are playing.

In our last check on a laptop, a typical frame took between 7 and 14 milliseconds in every section while scrolling. For an even 60 pictures a second, a frame may take about 16.

---

## 6. Phones

Most people will open a page like this on a phone, so each section got its own phone layout. It is not a smaller laptop page.

![Three phones showing the hero, the six moods and Try the Look](screenshots/15-phone-first.jpg)

- **One screen each.** The words and buttons take the room they need, and the picture gets all the rest. That way nothing is cut off on a small phone and nothing looks lost on a large one.
- **Hands, not pointers.** Pointing becomes tapping or holding. A stroke to the side moves the section. A stroke up or down always scrolls the page.
- **Quiet between slides.** On a phone the cards rest in the middle for a moment before the next one slides in, so there is time to read.

![Three phones showing the saree row, the bridal lamps and the loom](screenshots/16-phone-second.jpg)

---

## 7. How it was tested

- Every section on five phone sizes and four larger ones: does it fill exactly one screen, does anything hang over the side?
- Every button, by an automatic visitor who taps, swipes, filters, lights lamps, weaves and fills the bag.
- The whole page scrolled from top to bottom while the time of every frame was written down.
- Pictures of each step, looked at by eye. Numbers do not notice a cut-off hand.

---

## 8. What we would tell someone starting today

1. **Choose one material and stay with it.** Ours was silk. It answered most design questions for us.
2. **Get the pictures right first.** A clean cut-out makes a simple section look expensive. A bad one ruins a clever section.
3. **Give each section one thing to do.** If you need a sentence to explain it, it is too much.
4. **Take things out.** The effects we removed improved the page more than the ones we added.
5. **Build the phone layout on purpose,** section by section, and look at it on small screens.
6. **Hide the loading behind something beautiful.** Ours is a falling silk.
