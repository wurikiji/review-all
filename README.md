# Review All

Review All is a Chrome extension for saving coding-test problem pages and reviewing them with FSRS-style spaced repetition. The popup grades the current page, and the review page groups saved problems by due date.

## Features

- Grade the active problem page as `Hell`, `Hard`, `Good`, or `Easy`.
- Store short notes and tags per problem.
- Review saved problems in Overdue, Due This Week, Later, and Recent History sections.
- Normalize LeetCode problem URLs so submissions and description pages point to the same review card.

## Requirements

- Node.js 20 or newer
- npm
- Chrome or a Chromium-based browser

## Installation

Install dependencies:

```sh
npm install
```

Build the extension:

```sh
npm run build
```

Load it in Chrome:

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the generated `build` directory from this project.

## Usage

1. Open a coding-test problem page.
2. Click the Review All extension icon.
3. Choose a grade:
   - `Hell`: failed recall or needs a full reset
   - `Hard`: solved with difficulty
   - `Good`: recalled normally
   - `Easy`: recalled quickly
4. Optionally add a note or tags from the popup.
5. Open the review list from the popup to revisit due problems.

## Development

Run the extension build in watch mode:

```sh
npm run dev
```

Run tests:

```sh
npm test
```

Create a production build:

```sh
npm run build
```

## Project Structure

- `src/routes/popup`: extension popup UI
- `src/routes/review`: review queue page
- `src/lib`: FSRS scheduling, storage, URL, and metadata logic
- `static/manifest.json`: Chrome extension manifest
- `assets/icon`: source and exported extension icons
