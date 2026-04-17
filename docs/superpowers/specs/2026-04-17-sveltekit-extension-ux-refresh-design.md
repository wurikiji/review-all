# SvelteKit Extension UX Refresh Design

## Goal

Improve the popup and review dashboard UI/UX without changing the extension's product behavior, storage rules, or FSRS workflow.

## Constraints

- Preserve popup-only grading.
- Preserve review-page grading-free behavior.
- Preserve note/tag editing, dedupe suggestions, and remove confirmations.
- Keep Chrome extension packaging and existing Svelte route structure intact.
- Prefer styling and markup improvements over new component infrastructure.

## Popup Direction

The popup should feel like a compact review console instead of a stack of equal-weight forms.

- Introduce a stronger hero/status card for the current page.
- Make the due state and page title the first thing the eye lands on.
- Separate primary review actions from secondary metadata tools.
- Keep `Open Review List` visible, but style it as navigation rather than a competing primary action.
- Treat dedupe suggestions as warning/context panels, not peer cards.
- Make unsupported/loading/error states feel intentional and designed.

## Review Dashboard Direction

The review page should read like a dashboard with queue management, not a plain list of sections.

- Add a compact summary band with queue counts.
- Make the due section visually dominant over upcoming and history.
- Restructure rows so title, URL, tags, due state, and actions have clearer spatial roles.
- Keep metadata editing inline but visually subordinate.
- Keep destructive actions secondary and clearly separated.
- Style history as archival support information rather than a competing primary panel.

## Visual System

- Keep a light theme.
- Use sharper hierarchy with fewer same-weight text blocks.
- Increase contrast between headings, body text, helper text, and muted metadata.
- Introduce clearer button roles:
  - primary review actions
  - neutral navigation/save actions
  - destructive remove actions
- Use more deliberate card framing, spacing rhythm, and status treatments.
- Keep the visual language restrained and clinical rather than playful.

## Implementation Scope

- Update shared CSS tokens and layout primitives in `src/styles.css`.
- Refactor popup markup in `src/routes/popup/+page.svelte` for stronger section hierarchy.
- Refactor review markup in `src/routes/review/+page.svelte` for summary cards and improved row structure.
- Preserve test behavior coverage and update selectors only when markup changes require it.

## Non-Goals

- No new features.
- No filtering/search/sorting additions.
- No backend or storage changes.
- No FSRS algorithm changes.
- No shadcn-svelte dependency adoption in this pass unless it becomes necessary to support the redesign cleanly.
