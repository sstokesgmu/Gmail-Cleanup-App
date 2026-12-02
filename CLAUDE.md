# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Interactive Node.js CLI (ESM, `"type": "module"`, no build step) that connects to Gmail via the official `googleapis` client and helps bulk-move emails to Trash — by sender, by local search, or by a raw Gmail query.

## Commands

```bash
npm start                         # node src/index.js (live Gmail; OAuth on first run)
npm run dev                       # same, with node --watch
MOCK_MODE=true npm start          # run against src/test/mockMessages.js, no Gmail access

node --test "src/test/*.test.js"  # run all tests (node:test, no framework)
node --test src/test/statisticsService.test.js        # single file
node --test --test-name-pattern="cleanup percentage" "src/test/*.test.js"  # single test
```

There is no `npm test`: `package.json` declares `"scripts"` twice and the second block (start/dev only) wins. `node --test src/test/` (directory form) fails — use the glob. No linter is configured.

## Architecture

- `src/index.js` — entry. Authenticates, builds the Gmail client, prints the profile, then hands off to `startMenu`. In mock mode it passes `null` as the client.
- `src/auth/googleAuth.js` — OAuth via `@google-cloud/local-auth` with the `gmail.modify` scope. Reads `credentials.json` and caches the refresh token in `token.json`, both resolved from `process.cwd()` (run from the repo root). Both files and `.env` are gitignored.
- `src/cli/` — readline-driven menus. `mainMenu.js` owns the session: a single shared `messages` array plus pagination state (`nextPageToken`), loaded lazily in batches via `getMessageBatch`. Sub-menus (`senderMenu` → `senderThreadMenu`, `searchMenu` → `searchResultsMenu`, `statisticsMenu`, `queryCleanupMenu`) receive `(messages, rl, gmail)` (argument order varies per menu).
- `src/services/`
  - `gmailServices.js` — list/paginate message IDs and fetch normalized metadata (`{id, threadId, from, subject, date, snippet, labels}`), one `messages.get` per message. Default query excludes trash/spam/sent/drafts.
  - `deleteMessages.js` — per-message `messages.trash`; short-circuits with a log when `process.env.MOCK_MODE === "true"`.
  - `queryCleanupService.js` — server-side path: runs an arbitrary Gmail query (500/page) and trashes via `batchModify` in chunks of 1000 (adds `TRASH`, removes `INBOX`), stopping at the first failed chunk and returning `unprocessedIds`. Does **not** honor `MOCK_MODE` and does not call `recordDeletion`.
  - `statisticsService.js` — module-level singleton tracking session deletions; `initializeStatistics` resets it, `recordDeletion` updates it.
- `src/utils/` — pure helpers: sender parsing/grouping (`senderUtils`), local search filtering (`searchUtils`), parsing user selection input like ranges/lists (`selectionUtils`).

### Key conventions

- **Shared mutable state:** after a deletion, menus remove trashed items from the caller's `messages` array *in place* (`splice` loops) so the main menu's loaded list stays in sync. Reassigning the array locally does not propagate — keep in-place mutation when touching deletion flows.
- Deletion flow in menus: `trashMessages` → `recordDeletion(messages, deletedIds, failedIds)` → splice deleted IDs out of the shared array.
- Destructive actions require explicit typed confirmation (e.g. query cleanup requires typing `TRASH`).

## Testing

- Tests live in `src/test/*.test.js` using `node:test` + `node:assert/strict`.
- `src/helpers/mockGmailClient.js` (`createMockPaginationClient`) fakes `users.messages.list/get` with numeric-string page tokens and records calls for assertions.
- CLI menu tests set `process.env.MOCK_MODE = "true"` and drive menus with a fake readline object whose `question()` returns scripted inputs (throws on unexpected prompts).
- `src/test/mockMessages.js` doubles as the dataset for `MOCK_MODE` at runtime (imported by `mainMenu.js`).
