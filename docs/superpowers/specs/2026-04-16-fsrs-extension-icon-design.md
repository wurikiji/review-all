# FSRS Extension Icon Design

## Summary

Create a monochrome Chrome extension icon for LC FSRS that emphasizes memory and spaced retention rather than coding or problem-solving. The icon should feel serious and minimal, remain abstract, and read clearly at small extension sizes.

## Goals

- Express memory and retention rather than code or puzzles.
- Keep the icon serious, minimal, and abstract.
- Ensure legibility at Chrome extension sizes, especially `16x16`.
- Produce a reusable source asset plus extension-ready PNG exports.

## Non-Goals

- Literal coding symbolism such as brackets, terminals, or problem-sheet metaphors.
- Playful mascots or expressive illustrations.
- Multicolor, gradient, or shaded icon treatments.
- Text inside the icon.

## Visual Direction

The icon will use an abstract memory-ring concept. The mark should suggest stored recall through repeated or echoed shape rather than through figurative illustration. It should look stable, restrained, and precise.

The recommended form is:

- a strong outer ring or near-ring silhouette
- one deliberate break or interruption in that silhouette
- one internal echoed or offset cavity that implies retained imprint

The symbol should avoid perfect generic symmetry if that makes it look like a stock clock or sync icon. A slight structural asymmetry is desirable, as long as the icon still feels calm and geometric.

## Style Rules

- Monochrome only
- Dark mark on transparent background
- No gradients
- No shadows
- No text
- No decorative detail that does not survive at small sizes

The icon should be built as a filled shape rather than relying on thin outlines. Thin stroke-based icons are more likely to collapse at `16x16`.

## Construction Rules

- Use a square artboard for the master source
- Favor bold silhouette over fine internal detail
- Preserve a clear center/inner void so the icon does not become a solid blob
- Keep negative space deliberate and stable at small sizes
- Prioritize `16x16` readability over complexity at larger sizes

The icon should visually succeed first at `16x16`. If it works there, it will naturally scale to `32x32`, `48x48`, and `128x128`.

## Deliverables

Store one editable source asset in the repo and export the Chrome-ready PNG sizes:

- `16x16`
- `32x32`
- `48x48`
- `128x128`

Recommended repo shape:

- `assets/icon/icon.svg` as the editable master
- `assets/icon/icon-16.png`
- `assets/icon/icon-32.png`
- `assets/icon/icon-48.png`
- `assets/icon/icon-128.png`

The extension manifest should reference the PNG exports for toolbar/action and extension icon usage.

## Selection Approach

Generate a small set of close variants around the same abstract memory-ring direction, then select the strongest candidate based on:

- `16x16` clarity
- visual seriousness
- distinctiveness without ornament
- compatibility with monochrome rendering

Only the selected mark should be committed as the final icon set.

## Constraints

- The icon must remain abstract.
- The icon must remain monochrome.
- The icon must prioritize memory/repetition semantics over coding semantics.
- The icon must work on a transparent background.

## Decisions Made

- Memory-focused direction over coding-focused direction
- Serious minimal tone
- Monochrome palette
- Abstract icon rather than literal memory symbol
- Memory-ring metaphor as the anchor concept
