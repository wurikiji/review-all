# FSRS Extension UX/UI Redesign

## Summary

Redesign both the popup and review page as one cohesive polished review dashboard. The visual tone should be clinical and data-oriented rather than cozy, playful, or purely utilitarian. The popup must balance current review status and grading actions equally, while the review page remains navigation-only and emphasizes due work over everything else.

## Goals

- Make the extension feel like a focused review product rather than a plain utility panel.
- Give the popup stronger hierarchy between current-page context and review actions.
- Make the review page clearer, more scannable, and visually consistent with the popup.
- Preserve the serious, minimal tone already chosen for the product and icon.
- Keep grading controls popup-only.

## Non-Goals

- Adding new product features or new review states.
- Moving grading actions onto the review page.
- Playful, cozy, or gamified visual language.
- Heavy animation or decorative motion.

## Product Constraints

- Popup and review page should feel like one system.
- Review page remains navigation-only.
- Popup continues to support `Again`, `Hard`, `Good`, and `Easy`.
- Review list navigation must remain always visible from the popup.

## Visual Direction

The redesign should use a clinical/data visual system:

- very light neutral page backgrounds
- dark, sharp text
- restrained cool-gray surfaces
- subtle borders and dividers
- minimal accent usage reserved for status emphasis

The visual language should feel reliable, precise, and analytical. It should not drift into dashboard excess, but it should use real hierarchy rather than plain stacked text.

## Popup Design

The popup should be restructured into dashboard cards with equal emphasis on review state and review action.

Recommended sections:

1. **Header row**
   - product label
   - persistent navigation control to the review list/history page

2. **Active page summary card**
   - page title as the primary content
   - one strong status label: `New`, `Due now`, or `Due in ...`
   - compact metadata such as last-reviewed timestamp only when available

3. **Action card**
   - large, evenly weighted `Again`, `Hard`, `Good`, `Easy` buttons
   - clear spacing and consistent sizing
   - high legibility over decorative styling

The popup should be readable in seconds: what page is this, what is its state, what action can I take next.

## Review Page Design

The review page should use the same card system and typography rules as the popup, but with more room for lists and history.

Recommended structure:

1. **Header area**
   - page title / product context
   - optional summary line if useful

2. **Due card**
   - this should visually dominate the page
   - strongest section title and clearest row treatment

3. **Upcoming card**
   - secondary emphasis relative to Due

4. **Recent History card**
   - presented as a compact audit-style table or table-like layout

Each queue row should prioritize:

- page title as the main click target
- due status/time as a secondary but scannable field

The review page must not include grading controls.

## Layout System

Use a card-based layout with restrained spacing and strong hierarchy.

Rules:

- card surfaces should separate content groups clearly
- section titles should be short and visually strong
- metadata should be compact, aligned, and easy to scan
- titles should remain the primary focal point in both popup and review page
- navigation and action controls should be obvious without being visually loud

The popup should feel dense but not cramped. The review page should feel structured rather than table-heavy by default.

## Typography

Typography should support a clinical/data tone:

- strong headings
- compact labels
- restrained body text
- tabular or semi-tabular alignment where useful for dates/status

Typography should create hierarchy instead of relying on color alone.

## Buttons And Status Treatment

Review buttons in the popup should:

- be large enough to tap/click confidently
- appear equal in structural importance
- still be visually distinguishable by level or tone
- avoid turning into loud multicolor state buttons

Status treatment should:

- emphasize `Due now` most strongly
- keep `New` and `Due in ...` visually distinct
- use a restrained accent or tone shift rather than decorative badges

## Interaction Behavior

- keep interaction fast and direct
- avoid animation-heavy behavior
- if any motion is used, limit it to subtle loading or state transitions
- do not hide key information behind extra clicks

## Implementation Focus

This redesign should primarily touch:

- shared styling
- popup layout and class structure
- review page layout and class structure

It should not require new product logic unless necessary to support clearer presentation.

## Decisions Made

- redesign both popup and review page together
- use a polished review dashboard direction
- use a clinical/data visual tone
- emphasize popup state and popup actions equally
- keep review page navigation-only
