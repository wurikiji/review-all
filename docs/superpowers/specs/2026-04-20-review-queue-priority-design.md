# Review Queue Priority Design

## Goal

Make the review queue page faster to scan and act on by replacing the current loose `Due` / `Upcoming` layout with compact, priority-driven sections and denser queue cards.

## Constraints

- Preserve existing storage shape and FSRS scheduling behavior.
- Preserve inline metadata editing and remove confirmation flows.
- Keep the current Svelte route structure and shared stylesheet approach.
- Avoid adding new backend, filtering, or sorting features beyond the new due-window grouping.

## Section Model

Replace the current queue split with three explicit sections:

- `Overdue`: cards whose `dueAt` is in the past or exactly now.
- `Due This Week`: cards whose `dueAt` is after now and no more than 7 calendar days from the current timestamp.
- `Later`: cards whose `dueAt` is more than 7 days away.

This makes near-term work visible at a glance and separates urgent cards from the rest of the backlog.

## Card Direction

Queue cards should become visually denser and flatter than the current tall two-column blocks.

- The primary card body should be a compact clickable area that opens the problem URL directly.
- `Remove` and `Edit metadata` remain explicit controls and must not trigger link navigation.
- The visible information order should be:
  - title
  - normalized URL
  - metadata line with latest grade and difficulty
  - tags
  - due-state badge
- `Last grade` should come from the latest history entry.
- `Difficulty` should render with two decimal places when present.

## Priority Styling

Urgency must be obvious without reading the whole row.

- `Overdue` cards use the strongest treatment: warmer border/background emphasis and a high-contrast due badge.
- `Due This Week` cards use a secondary emphasis distinct from both overdue and neutral backlog cards.
- `Later` cards stay visually quieter and neutral.
- Due badges should use short copy such as `Due now`, `Tomorrow`, `In 3d`, or `Next week`.

## Interaction Rules

- Clicking the card content area should navigate to the problem immediately.
- Clicking metadata buttons inside the card must not navigate away.
- Inline metadata editing stays inside the card but should be visually subordinate to the main queue information.
- Remove confirmation stays inline and scoped to the affected card.

## Summary Area

Keep the summary cards at the top, but rename them to match the new queue model so the page reads consistently: `Overdue`, `This Week`, and `Later`.

## Implementation Scope

- Update queue grouping logic in `src/routes/review/+page.svelte`.
- Refactor review queue markup to support three sections and clickable compact cards.
- Update `src/styles.css` to introduce stronger due-state hierarchy and denser card spacing.
- Extend review page behavior tests to cover:
  - overdue / this-week / later grouping
  - card-content link behavior
  - button click isolation from card navigation
  - latest grade and difficulty visibility in queue cards

## Non-Goals

- No FSRS algorithm changes.
- No storage schema changes.
- No new filtering, manual pinning, or bulk actions.
- No popup redesign in this pass.
