# SvelteKit Chrome Extension Migration Design

## Summary

Migrate the current React-based Chrome extension to a SvelteKit-based Chrome extension while preserving the current extension behavior. The popup and review dashboard should be rebuilt in Svelte, and the UI may be redesigned modestly, especially by using `shadcn-svelte`, but the existing FSRS scheduling, dedupe, note/tag, and queue-management behaviors should remain functionally equivalent.

## Goals

- Keep the product as a Chrome extension.
- Replace the React UI/runtime with SvelteKit.
- Preserve current extension behavior and storage compatibility.
- Allow a modest UI redesign using Svelte-native patterns and `shadcn-svelte`.

## Non-Goals

- Turning the product into a normal web app
- Adding new product features during migration
- Changing the data model semantics beyond what is required for framework migration
- Adding a backend, sync service, or user accounts

## Product Invariants

The migration must preserve these behaviors:

- popup-only FSRS grading
- one successful grade submission per popup session for the current page
- review dashboard remains grading-free
- LeetCode canonicalization to base problem URL
- non-LeetCode popup-only same-page suggestions
- duplicate cards are discarded, not merged
- note/tag editing from both popup and review dashboard
- storage compatibility with existing saved cards

The migration should be judged by behavioral parity first, visual parity second.

## Recommended Architecture

### Domain Layer

The current logic modules should remain plain TypeScript modules with no framework dependency:

- `fsrs`
- `storage`
- `url`
- `metadata`
- `time`
- `types`

These modules are the durable core of the extension. The migration should avoid rewriting their behavior unless required by integration or test harness changes.

### UI Layer

The popup and review dashboard should become SvelteKit routes or route-backed entrypoints:

- popup surface
- review dashboard surface

These should use Svelte components, Svelte state/store patterns, and `shadcn-svelte` primitives where they improve clarity:

- cards
- buttons
- inputs
- textarea
- dialog/alert patterns if needed
- badges/chips for tags/status

The UI may become more polished than the current React version, but it should not change the actual user workflow.

### Extension Integration Layer

The extension still needs:

- MV3 manifest output
- popup entry mapping
- options/review-page entry mapping
- Chrome permissions
- Chrome API access from extension pages

The build setup must produce a loadable Chrome extension, not just a browser app build.

## Migration Strategy

I recommend a full migration that still preserves the existing domain modules rather than rewriting the logic around SvelteKit server patterns.

The migration should:

1. replace the React/Vite app shell with a SvelteKit-compatible extension build
2. rebuild popup UI in Svelte
3. rebuild review dashboard UI in Svelte
4. replace React-oriented tests with Svelte-oriented tests
5. keep the domain logic and storage behavior stable unless compatibility issues require surgical changes

This is a full migration of the app runtime and UI stack, not just a component swap. But it should still treat the current TypeScript logic as the source of truth.

## Build And Packaging Direction

The current project uses Vite plus the CRX plugin for React entrypoints. After migration, the project should use a SvelteKit-compatible approach that still emits a Chrome extension build.

The important outcome is:

- popup and review dashboard are built from SvelteKit/Svelte sources
- the generated output is compatible with MV3
- the manifest continues to point to popup and review page outputs correctly

The exact plugin/adapter choice should be made during implementation planning, but the migration design requires:

- no loss of extension packaging support
- no reliance on SvelteKit server rendering for extension pages
- browser-only/client-side behavior for extension surfaces

## UI Migration Rules

### Popup

The popup must continue to support:

- current-page summary
- due/new/upcoming status
- FSRS grade buttons
- note and tags editing
- same-page suggestions
- remove-from-queue flow
- review-list navigation

The layout may be redesigned with Svelte and `shadcn-svelte`, but the popup must still read quickly and preserve the current action ordering.

### Review Dashboard

The review dashboard must continue to support:

- due section
- upcoming section
- recent history
- row-level remove flow
- row-level metadata editing
- title + canonical URL display
- tags display

It must continue to exclude:

- FSRS grade buttons
- dedupe decision controls

### Styling

The migration may replace the existing handcrafted React-era layout/styling with Svelte-friendly composition and `shadcn-svelte` styling primitives. The redesign should stay clinical and dashboard-oriented rather than ornamental.

## State Management Expectations

The migrated UI should use idiomatic Svelte state patterns:

- local component state for form/edit modes
- derived display state where useful
- shared stores only when there is actual shared UI state

Do not introduce large global state machinery unless the migration truly needs it.

## Testing Direction

The current React Testing Library tests should be replaced with a Svelte-compatible test stack.

Tests should continue to cover:

- URL normalization and dedupe helpers
- storage compatibility and migration edge cases
- popup grading behavior
- popup metadata editing
- popup dedupe suggestions
- popup duplicate-submit lock
- review dashboard metadata editing
- review dashboard remove behavior
- history derivation

Behavioral regression coverage matters more than preserving the exact current test file structure.

## Existing Data Compatibility

Storage compatibility must be preserved.

The migrated extension must continue to read cards created by the current extension, including:

- canonical and legacy LeetCode entries
- cards without note/tags fields from older versions
- dedupe-related storage cleanup behavior already implemented

The migration must not force users to reset local extension storage.

## Risk Areas

The main risks are:

- extension build output and MV3 packaging with SvelteKit
- popup/options-page entry integration
- replacing React tests without losing behavioral coverage
- preserving popup session-specific behavior like one-shot grading lock
- avoiding accidental rewrites of storage or FSRS behavior during UI migration

These risks should drive the implementation plan order.

## Success Criteria

The migration is successful if:

- the extension builds and loads as an unpacked MV3 Chrome extension
- popup and review dashboard are implemented in Svelte/SvelteKit
- current behavior is preserved for grading, dedupe, notes/tags, and queue management
- existing stored data remains usable
- the test suite is restored at equivalent behavioral coverage

## Decisions Made

- the product remains a Chrome extension
- this is a full migration to SvelteKit, not a staged UI-only swap
- behavior should be preserved closely
- UI may be redesigned modestly
- `shadcn-svelte` is allowed and encouraged where useful
