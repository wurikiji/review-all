# FSRS Dedupe, Notes, And Tags Design

## Summary

Add two related capabilities to the extension:

- stronger page deduplication, with automatic canonicalization for LeetCode problem subpages and popup-assisted same-page selection for other sites
- user metadata on each saved page in the form of a free-form note and free-form tags parsed from a `#`-separated input

These changes should preserve the existing FSRS scheduling flow and keep grading popup-only.

## Goals

- Treat LeetCode problem subpages as the same saved card automatically.
- Let the popup suggest same-prefix saved pages for non-LeetCode sites and allow the user to choose whether the current page is the same card.
- Add editable `note` and `tags` metadata to each saved card.
- Allow note/tag editing from both the popup and the review page.

## Non-Goals

- Automatic dedupe for all websites
- Alias graphs or many-to-one URL mapping tables
- History merging between duplicate cards
- Tag filtering, search, or autocomplete
- Dedupe management from the review page

## Product Rules

### LeetCode Canonicalization

For LeetCode problem pages, all subpages under the same problem collapse to the base problem URL.

Examples:

- `https://leetcode.com/problems/two-sum/`
- `https://leetcode.com/problems/two-sum/submissions/`
- `https://leetcode.com/problems/two-sum/solutions/`

All of the above should resolve to the same canonical card URL:

- `https://leetcode.com/problems/two-sum/`

This canonicalization happens before card lookup, save, delete, note/tag editing, and popup status display.

### Non-LeetCode Dedupe Suggestions

For sites other than LeetCode:

- the current normalized URL remains the default canonical URL
- the popup should detect existing saved cards with the same origin and a shared path prefix
- when such cards exist, the popup should show them as `Possible same page` suggestions
- the user can choose whether to treat the current page as the same saved card or keep it separate

There is no automatic dedupe for non-LeetCode pages in v1.

### Dedupe Decision Behavior

If the user chooses `Use same card` in the popup:

- the selected existing card becomes the kept card
- any separate current-page card for the candidate URL is deleted
- history from the discarded card is not merged
- notes and tags from the discarded card are not merged

This matches the explicit rule that duplicates should be discarded rather than merged.

If the user chooses `Keep separate`:

- no storage change is made
- the suggestion is dismissed for the current popup session only

## Notes And Tags Model

Each saved card gains these metadata fields:

- `note: string`
- `tags: string[]`

### Notes

- free-form text
- optional
- empty string is allowed and means “no note”

### Tags

- entered through a single text field
- parsed using `#` as the separator
- tags may contain spaces
- empty segments are ignored
- tags are trimmed before storage
- duplicate tags are collapsed case-insensitively
- the first-entered casing is preserved for display

Example:

- input: `#array#two pointers#Array# revisit `
- stored tags: `["array", "two pointers", "revisit"]` if the first retained casing is lowercase

The product requirement is case-insensitive dedupe with stable first-kept display text.

## Popup Design

The popup should gain a metadata block beneath the current page summary.

For the active page, the popup should show:

- note textarea
- tags input
- `Save metadata` action

This metadata block is available for both new and existing pages. If metadata is saved on a page that has not yet entered the FSRS queue, the card should still be created using the current canonical URL, title, empty FSRS review state, and the saved metadata.

For non-LeetCode pages with same-prefix matches, the popup should also show a `Possible same page` section.

Each suggestion should show:

- saved title
- canonical saved URL
- `Use same card` action

There is no persistent `Keep separate` storage state in v1. Ignoring the suggestion leaves storage unchanged, and any explicit dismiss action only suppresses that suggestion for the current popup session.

The popup remains the only place where dedupe decisions are made.

## Review Page Design

The review page remains navigation-first for review actions, but it should support metadata editing.

Each due/upcoming row should show:

- title
- canonical URL
- tags, if any
- due status
- existing remove action
- `Edit metadata` action

Expanding `Edit metadata` should reveal:

- note textarea
- tags input
- `Save metadata` action
- `Cancel` action

There are no dedupe controls on the review page.

Recent History remains derived from the currently stored cards only. If a duplicate card is discarded, its history disappears with it.

## Storage Model

The card model should be extended with:

- `note`
- `tags`

The card’s stored `url` remains the canonical storage identity in v1.

No alias table is introduced. Instead:

- LeetCode uses deterministic canonicalization
- non-LeetCode dedupe suggestions are computed on demand by scanning saved cards and comparing origin plus path-prefix similarity

This keeps storage simple and avoids separate alias cleanup logic for deletes and updates.

## Prefix Matching Rules For Suggestions

For non-LeetCode same-page suggestions:

- only compare cards from the same origin
- compare normalized path segments
- suggest cards whose path is an exact prefix match or whose page path is a prefix of the current path
- do not suggest unrelated pages that merely share a short common prefix string

Examples that should be considered candidates:

- `/problems/two-sum/`
- `/problems/two-sum/submissions/`

Examples that should not be considered candidates:

- `/problems/two-sum/`
- `/problems/two-sum-ii/`

The popup should stay conservative. Missing a weak match is preferable to incorrectly suggesting unrelated pages.

## Existing Data Compatibility

Existing cards should continue working without migration breakage.

If a card lacks `note` or `tags`, the extension should treat them as:

- `note = ""`
- `tags = []`

If an existing LeetCode card was previously stored under a subpage URL, the next read or write should resolve it through the new canonical URL rules. The implementation may migrate it eagerly or lazily, but the user-visible result must be a single canonical LeetCode card moving forward.

## Testing Focus

Tests should cover:

- LeetCode canonicalization to the base problem URL
- existing LeetCode subpage cards resolving to the canonical problem card
- non-LeetCode same-prefix suggestions appearing in the popup
- choosing `Use same card` discards the current duplicate card instead of merging
- popup metadata save for notes and tags
- review-page metadata edit for notes and tags
- `#` tag parsing with trimming, spaces, and case-insensitive dedupe
- existing FSRS review, deletion, and review-page behavior remaining intact

## Decisions Made

- LeetCode problem subpages dedupe automatically to the base problem URL
- other sites use popup-only same-prefix suggestions
- duplicate cards are discarded, not merged
- notes are free-form text
- tags are free-form and parsed from `#` separators
- notes and tags are editable from both popup and review page
- dedupe controls stay popup-only
