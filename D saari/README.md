<div align="center">

<img src="screenshots/01-hero.jpg" alt="The first screen of ARUVI: a hanging magenta and violet silk with a stitched headline and a woman wearing the same saree" width="100%">

# ARUVI

### A saree website where everything behaves like cloth.

A one-page home for a silk saree house. A silk falls over the logo, curtains part, clothes swing on a rail, and at the end you weave a saree of your own.

**[Prompts](prompts.md)** &nbsp;·&nbsp; **[Pseudocode](pseudocode.md)** &nbsp;·&nbsp; **[How we made it](how-we-made.md)** &nbsp;·&nbsp; **[Screenshots](screenshots)**

</div>

---

## What is in here

| File | What you get |
|---|---|
| 🧩 **[prompts.md](prompts.md)** | A master brief and 18 short prompts for an AI coding agent, in the order to paste them |
| ⚙️ **[pseudocode.md](pseudocode.md)** | The logic behind 19 moving parts, in plain steps |
| 📖 **[how-we-made.md](how-we-made.md)** | The story: decisions, design, pictures, speed, phones, testing |
| 🖼️ **[screenshots](screenshots)** | All 16 pictures in full size |

> **The source code is private and is not in this repo.** Everything here is for building your own version.

---

## The page in one scroll

<div align="center">

**Stitched logo** &nbsp;→&nbsp; **Eight hanging silks** &nbsp;→&nbsp; **Six curtained arches** &nbsp;→&nbsp; **Try a full look** &nbsp;→&nbsp; **One endless saree** &nbsp;→&nbsp; **42 sarees in an arc** &nbsp;→&nbsp; **A swinging rail** &nbsp;→&nbsp; **Films** &nbsp;→&nbsp; **Seven bridal lamps** &nbsp;→&nbsp; **Weave your own** &nbsp;→&nbsp; **The last silk**

<table>
<tr>
<td align="center" width="280"><h2>42</h2>sarees in one row</td>
<td align="center" width="280"><h2>8</h2>full looks to try</td>
<td align="center" width="280"><h2>25</h2>pieces on the rail</td>
</tr>
<tr>
<td align="center"><h2>7</h2>bridal lamps</td>
<td align="center"><h2>5</h2>films</td>
<td align="center"><h2>9</h2>screen sizes checked</td>
</tr>
</table>

</div>

---

## Take the tour

### 1. The logo opens the page

<img src="screenshots/02-logo-silk.jpg" alt="A red silk falls behind the ARUVI logo" width="100%">

A red thread stitches the logo, the letters are thrown in and the year rolls up to 1952. Then a red silk falls behind it, with the house name woven into its border.

**The silk is also the loading screen.** While it covers the page, the first section is hung up behind it.

<sub>Build it: [prompt 4](prompts.md#4-opening-the-stitched-logo), [5](prompts.md#5-floating-menu) · How it works: [pseudocode 5](pseudocode.md#5-the-stitched-logo), [6](pseudocode.md#6-the-silk-that-hides-the-change)</sub>

<br>

### 2. Eight hanging silks

The first screen, at the top of this page. The headline is stitched into the cloth and bends with every fold. Pick another silk and a thick fold rolls across: old silk on one side, new silk on the other, and the woman changes along the same line.

<sub>Build it: [prompt 6](prompts.md#6-hero-a-hanging-silk), [3](prompts.md#3-silk-that-catches-the-light) · How it works: [pseudocode 4](pseudocode.md#4-two-threads-and-one-lamp), [8](pseudocode.md#8-one-fold-two-silks)</sub>

<br>

### 3. Six moods

<img src="screenshots/03-six-moods.jpg" alt="Six temple arches with silk curtains, one drawn aside" width="100%">

Six temple arches, each closed with its own silk. Reach one and the curtain parts. The cloth never shrinks, it gathers into deeper folds, and that is why it looks real.

<sub>Build it: [prompt 7](prompts.md#7-six-moods) · How it works: [pseudocode 9](pseudocode.md#9-a-curtain-that-keeps-its-width)</sub>

<br>

### 4. Try the Look

<img src="screenshots/04-try-the-look.jpg" alt="A line of women in sarees with six pieces beside them" width="100%">

<img src="screenshots/05-look-close.jpg" alt="Close view of one look with the choker in colour" width="100%">

Eight women in a line. Turn it, and each one grows into the next place. Point at the necklace, the bangles or the blouse, and the picture glides in to where she wears it. All six pieces go into the bag with one button.

<sub>Build it: [prompt 8](prompts.md#8-try-the-look) · How it works: [pseudocode 10](pseudocode.md#10-the-line-up), [11](pseudocode.md#11-looking-closely-at-one-piece)</sub>

<br>

### 5. One endless saree

<img src="screenshots/06-the-muse.jpg" alt="A red saree curving through the dark with photographs woven into it" width="100%">

One saree runs through a dark theatre with ten photographs woven into it. Pull it along with your hand. It never ends.

<sub>Build it: [prompt 9](prompts.md#9-one-endless-saree) · How it works: [pseudocode 12](pseudocode.md#12-the-saree-that-never-ends)</sub>

<br>

### 6. Find your forever saree

<img src="screenshots/07-forever-saree.jpg" alt="Women in sarees standing taller than their bright cards" width="100%">

All 42 sarees in one endless arc, with filters for kind, colour and price. Each woman is taller than her card, so she seems to step out of it.

<sub>Build it: [prompt 10](prompts.md#10-find-your-forever-saree) · How it works: [pseudocode 13](pseudocode.md#13-the-arc-of-cards)</sub>

<br>

### 7. The Rack

<img src="screenshots/08-the-rack.jpg" alt="Silk sarees on wooden hangers along a rail" width="100%">

<img src="screenshots/09-rack-close.jpg" alt="One checked saree taken off the rail, with sizes and price" width="100%">

25 pieces on a rail. Brush along it and the clothes swing and push each other aside. Tap one to take it off the rail and see its front, back and sizes.

**They are flat photos.** Each one hangs on a sheet that bends along a short chain, and that is enough to make it cloth.

<sub>Build it: [prompt 11](prompts.md#11-the-rack) · How it works: [pseudocode 14](pseudocode.md#14-clothes-that-swing)</sub>

<br>

### 8. Silk, in motion

<img src="screenshots/10-silk-in-motion.jpg" alt="A strip of upright films with the middle one largest" width="100%">

Five upright films on a strip that drifts by itself. Tap the middle one: it opens over the whole screen with sound and works like the stories you know.

<sub>Build it: [prompt 12](prompts.md#12-silk-in-motion) · How it works: [pseudocode 15](pseudocode.md#15-the-strip-of-films)</sub>

<br>

### 9. The Bridal Collection

<img src="screenshots/11-bridal.jpg" alt="A bride under an arch of marigolds with burning brass lamps" width="100%">

A temple corridor before dawn, and you carry the flame. Touch a brass lamp and its bride steps out of the dark. Eight flames light the stone, the brass, the flowers and the silk.

<sub>Build it: [prompt 13](prompts.md#13-the-bridal-collection) · How it works: [pseudocode 16](pseudocode.md#16-one-flame-many-lamps)</sub>

<br>

### 10. The Loom

<img src="screenshots/12-the-loom.jpg" alt="A wooden loom with half-woven cloth" width="100%">

<img src="screenshots/13-loom-finished.jpg" alt="The finished saree beside its price" width="100%">

Pick three silks and weave them into one saree: border, body and pallu. Every row remembers which silk it was woven in, so a change travels down the cloth. Then the finished saree lifts off the loom.

<sub>Build it: [prompt 14](prompts.md#14-the-loom) · How it works: [pseudocode 17](pseudocode.md#17-the-loom-that-remembers)</sub>

<br>

### 11. The last silk

<img src="screenshots/14-footer.jpg" alt="A maroon silk with ARUVI stitched across it in gold" width="100%">

The page ends the way it began. The name is stitched across one hanging silk, and the links are printed on the cloth.

<sub>Build it: [prompt 15](prompts.md#15-footer), [16](prompts.md#16-text-ribbon-and-bag) · How it works: [pseudocode 18](pseudocode.md#18-the-jelly-ribbon), [19](pseudocode.md#19-one-bag-for-the-whole-page)</sub>

<br>

### 12. On a phone

<img src="screenshots/15-phone-first.jpg" alt="Three phones with the hero, the six moods and Try the Look" width="100%">

<img src="screenshots/16-phone-second.jpg" alt="Three phones with the saree row, the bridal lamps and the loom" width="100%">

Every section has its own phone layout and fits exactly one screen. A stroke to the side moves the section, a stroke up or down always scrolls the page.

<sub>Build it: [prompt 17](prompts.md#17-phones) · How it works: [pseudocode 3](pseudocode.md#3-sharpness-that-steps-down), [13](pseudocode.md#13-the-arc-of-cards)</sub>

---

## Smooth, although so much moves

- Only the scene you are looking at is drawn. All others rest.
- The next scenes are prepared one by one while the page stands still.
- On a slower machine the scenes give up a little sharpness first, so the movement stays even.

More about it in [how-we-made.md](how-we-made.md#5-making-it-smooth).

---

## Build your own

1. **Collect your pictures.** The list is at the top of [prompts.md](prompts.md#what-you-need-to-bring).
2. **Paste the master brief** into your AI coding agent. It sets the rules for the whole project.
3. **Go prompt by prompt,** in order. Give the agent the matching screenshot each time.
4. **Keep [pseudocode.md](pseudocode.md) in the project,** so the agent can look up the difficult parts.
5. **Check every step** on a laptop and on a phone before you paste the next prompt.

It does not have to be sarees. Suits, curtains, carpets or scarves work the same way: one material, good cut-out photos, and one thing to do in each section.

<sub>ARUVI is a demo brand. Its name, its history, the product names and the prices were made up for this project.</sub>

<div align="center">
<br>

**Start here → [prompts.md](prompts.md)**

</div>
