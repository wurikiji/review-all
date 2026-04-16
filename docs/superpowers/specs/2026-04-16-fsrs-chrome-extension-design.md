# FSRS Chrome Extension Design

## Summary

Build a Manifest V3 Chrome extension that helps review coding-test problem pages using FSRS v6. A problem enters the queue only when the user grades the active page from the extension popup with one of the four FSRS ratings: `Again`, `Hard`, `Good`, or `Easy`.

The extension is URL-based rather than site-specific. The popup always shows the four grading buttons, identifies whether the active page is already in the queue, and shows whether it is due now or how long remains until it is due. A dedicated extension page lists due items, upcoming items, and recent review history.

## Goals

- Create a local-first Chrome extension with no backend dependency.
- Use FSRS v6 scheduling behavior with the standard four review grades.
- Let the user review any `http` or `https` problem page based on normalized URL.
- Show current queue state for the active page directly in the popup.
- Provide a dedicated review page for due and upcoming cards.

## Non-Goals

- Site-specific integrations for LeetCode, Baekjoon, Programmers, or other platforms.
- Automatic queue entry on page visit.
- Automatic difficulty detection from page content.
- Cross-device sync or user accounts.
- Injected in-page overlays for reviewing.

## User Experience

### Popup

The popup reads the active tab and supports three states:

- `New`: the page is not in the review queue yet.
- `Due now`: the page exists in the queue and its due timestamp is in the past or present.
- `Due in <time>`: the page exists in the queue and its next due timestamp is in the future.

The popup always displays:

- the normalized URL status for the active page
- the current page title
- the four FSRS buttons: `Again`, `Hard`, `Good`, `Easy`

For existing cards, the popup also shows compact metadata:

- saved title
- last review time
- next due time

If the active tab is not a normal web page, review controls are disabled and the popup explains that only `http` and `https` pages are supported.

### Review Page

The extension includes an internal page that shows:

- due cards
- upcoming cards
- recent review history

Each card entry links back to the saved URL. The user manually opens the page, attempts the problem, and then re-grades it from the popup.

## Card Identity And Storage Model

Each card is keyed by normalized URL. The URL is the stable identity, and the page title is display metadata.

Each card stores:

- normalized URL
- latest page title
- created timestamp
- updated timestamp
- last review timestamp
- next due timestamp
- FSRS difficulty
- FSRS stability
- review count
- lapse count if needed by the scheduler
- review log entries

Each review log entry stores:

- timestamp
- grade (`Again`, `Hard`, `Good`, `Easy`)
- resulting due timestamp
- resulting stability
- resulting difficulty

All timestamps are stored in UTC. The UI renders relative time locally, for example `Due now`, `Due in 3h`, or `Due in 2d`.

## FSRS v6 Scheduling Rules

The scheduler follows FSRS v6 using the standard four-grade model.

Relevant wiki details from the March 18, 2026 revision of the FSRS algorithm page:

- FSRS-6 uses 21 parameters.
- Default parameters are:
  `[0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]`
- Same-day review stability update in FSRS-6:
  `S'(S, G) = S * exp(w17 * (G - 3 + w18)) * S^(-w19)`
- Forgetting curve in FSRS-6:
  `R(t, S) = (1 + factor * t / S)^(-w20)`
  where `factor = 0.9^(-1 / w20) - 1`

The extension should implement the full FSRS v6 scheduler, including:

- first review initialization
- normal inter-day reviews
- same-day reviews using the FSRS-6 same-day stability rule
- interval calculation from requested retention

The implementation should keep the FSRS engine isolated from Chrome APIs so it can be unit tested directly.

## Architecture

### Popup Module

Responsibilities:

- read active tab URL and title
- normalize the URL
- load card state
- compute display status (`New`, `Due now`, `Due in <time>`)
- submit review grades

### Review Page Module

Responsibilities:

- query due cards
- query upcoming cards
- show recent review history
- link each entry back to the saved URL

### Storage Layer

Responsibilities:

- persist cards
- persist review log entries
- normalize and resolve URL keys
- query due and upcoming cards
- update title metadata safely

### FSRS Engine

Responsibilities:

- apply FSRS v6 formulas
- distinguish first review, same-day review, and inter-day review behavior
- return updated card state after a grade

This module must be pure and testable outside Chrome.

### Time Formatting Layer

Responsibilities:

- convert timestamps into due-state labels
- format relative time for popup and review page

### Background Worker

Not required for v1 unless implementation details make message passing or shared actions cleaner. Start without it unless needed.

## URL Normalization

The extension is web-address based, so normalization matters.

Normalization requirements for v1:

- support only `http` and `https`
- strip URL fragments
- remove obvious tracking parameters where safe
- keep the normalized URL stable enough that the same problem page does not become duplicate cards

The normalized URL must be used as the primary key for storage and queue membership.

## Error Handling

- Unsupported URLs should disable review actions and explain why.
- Storage read/write failures should surface a compact error in the popup or review page.
- If title fetch succeeds but save fails, no partial queue state should be shown as persisted.
- If a URL is already stored and the live page title changed, update the stored title on the next successful interaction.

## Testing Strategy

Focus tests on the parts most likely to break behavior:

- URL normalization
- first card creation from a popup grade
- repeat reviews across all four grades
- same-day review handling
- due-status formatting
- due/upcoming storage queries
- popup state derivation for `New`, `Due now`, and `Due in <time>`

Testing should prefer:

- unit tests for FSRS engine and time formatting
- unit or integration tests for storage layer
- targeted UI tests for popup and review page state rendering

## Recommended Tech Direction

Use a TypeScript-based Chrome extension project with Manifest V3. Keep the first version local-first with `chrome.storage.local`.

The implementation should avoid site-specific scraping and avoid a backend. The main technical risk is scheduler correctness, so the project should bias toward a pure, testable FSRS core and thin UI layers.

## Scope Check

This scope is focused enough for one implementation plan:

- initialize the extension project
- implement the FSRS scheduler and tests
- implement popup state and review actions
- implement the internal review page
- wire storage and status formatting together

## Decisions Made

- Git repository required.
- Commit after every implementation task.
- Queue entry happens only when the user clicks one of the four FSRS buttons.
- The popup is the grading surface.
- Use the standard FSRS grades: `Again`, `Hard`, `Good`, `Easy`.
- Card identity is `page title + normalized URL`, with normalized URL as the key.
- Provide both popup review status and a dedicated internal review page.
- Review remains manual; the extension does not auto-grade after a page visit.
- The popup always shows the four FSRS buttons immediately.
- If a page is already queued, the popup also shows whether it is due now or when it will be due.
