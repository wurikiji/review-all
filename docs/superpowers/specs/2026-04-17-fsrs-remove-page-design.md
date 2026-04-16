# FSRS Page Removal Flow Design

## Summary

Add permanent page removal to both the popup and the review list page. A saved page should be removable from either surface, but deletion must always require confirmation first. The review list should also display the saved address for each page in addition to the title.

## Goals

- Let the user permanently remove a saved page from the popup.
- Let the user permanently remove a saved page directly from each row on the review list page.
- Require explicit confirmation before deletion in both places.
- Show the saved address on the review list page.

## Non-Goals

- Soft-delete behavior
- Undo after deletion
- A separate management mode
- Moving grading controls onto the review page

## Product Rules

- Deletion is permanent.
- Deleting a page removes:
  - the saved card
  - the due/scheduling state
  - the full review history for that URL
- Popup deletion is available only when the current page is already saved.
- Review page remains navigation-only for review actions; removal is allowed as queue management.

## Popup Removal Design

For a saved page, the popup should expose a visible secondary action inside the current-page summary card:

- `Remove from queue`

Clicking that action should not delete immediately. Instead, the summary card should enter an inline confirmation state with:

- a short warning that removal is permanent
- a confirm action
- a cancel action

The popup should stay compact and should not rely on a browser-native alert or confirm dialog.

## Review Page Removal Design

Each saved row in Due and Upcoming should expose a visible row-level `Remove` action.

Clicking that action should switch only that row into an inline confirmation state with:

- a brief destructive warning
- confirm action
- cancel action

This interaction should be local to the row so the user can manage the queue without leaving the page or opening a separate detail view.

## Review Page Row Layout

Each queue row should show:

- primary line: page title as the main link target
- secondary line: saved normalized URL/address
- trailing area: due status and row-level remove action

The address should be visually secondary but still readable and copyable.

## History Behavior

Because deletion is permanent, removing a page must also remove its history from `Recent History`. After a delete, the page should disappear from:

- Due
- Upcoming
- Recent History

## Implementation Focus

This change should stay focused on storage and UI:

- storage layer: delete card by normalized URL
- popup UI: inline remove action and confirmation
- review page UI: address display plus row-level remove confirmation

No broader scheduling or review-state changes are needed.

## Testing Focus

Tests should cover:

- popup removal for a saved page
- confirmation required before popup delete
- review page row removal
- confirmation required before row delete
- deleted page disappears from due/upcoming/history views
- review page shows saved address for each row

## Decisions Made

- removal available from both popup and review page
- confirmation step required
- deletion is permanent
- review page rows show address
- popup remove control is a secondary action
- review page removal is row-level
