# SvelteKit Extension UX Refresh Plan

## Goal

Apply a behavior-preserving UX refresh to the popup and review dashboard.

## Steps

1. Refresh shared styling primitives in `src/styles.css`
   - strengthen typography, spacing, surfaces, and button roles
   - add summary/stat styling and improved row layout support

2. Refactor popup layout in `src/routes/popup/+page.svelte`
   - create clearer hero/status/action/metadata sections
   - preserve all existing popup interactions and test ids where practical

3. Refactor review layout in `src/routes/review/+page.svelte`
   - add summary band
   - improve due/upcoming row structure
   - keep history readable but secondary

4. Adjust tests only where structure changes require selector updates
   - keep behavior assertions intact

5. Verify
   - `npm test -- src/routes/popup/popup-route.test.ts src/routes/review/review-route.test.ts src/routes/popup/popup-behavior.test.ts src/routes/review/review-behavior.test.ts`
   - `npm run build`
