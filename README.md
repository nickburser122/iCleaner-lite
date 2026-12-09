# iCleaner Lite

A stripped-down, local-only claims-report cleaner based on the default behavior of [nickburser122/icleaner](https://github.com/nickburser122/icleaner). The interface is new and intentionally unrelated to the original app.

## Use

Open `index.html`, focus the paste area, and paste a claims report with Ctrl+V or Command+V. On touch devices, tap and hold in the paste area and choose Paste.

The app immediately cleans the report, copies the result, clears the paste field, and shows the copied row count as a stamp. There is no import review, report preview, output table, dataset library, download flow, or manual copy button in the normal workflow.

The segmented control in the title row switches the theme directly between system, light, and dark with one click. System is the default: the app follows the OS color-scheme preference and switches live when it changes. The control is a real radio group, so arrow keys also move between the three options. The chosen mode is kept in localStorage and applied before first paint, so a dark reload never flashes light. The dark theme is a carbon-copy ledger: deep ink-green paper, chalk-cream text, and the same green stamp and red period.

If the browser denies clipboard access, a single Copy result button appears. This is the only fallback interaction.

The footer button, `iCleaner full app`, opens the full iCleaner — import review, report preview, filters, presets, and downloads — in a new tab. It is a plain external link to the app's published preview (`icleaner-woad.vercel.app`) and makes no network request until clicked.

## Fixed default behavior

- Detects tab, comma, semicolon, pipe, and two-or-more-space delimiters.
- Supports quoted delimited fields and isolates tabular rows from surrounding report text.
- Uses the original default ID + Status selection, preferring National ID, then matching ID/Patient ID/Member ID, then Claim ID.
- Preserves the original fallback to ID + Name + Approval + Claim ID, then all columns, when ID + Status cannot be matched.
- Removes Pending and recognized Under Review/Awaiting rows by default.
- Sorts by canonical claim Status A–Z, keeping unknown source values and putting blanks last.
- Translates recognized statuses to Arabic: Approved → موافقة, Rejected → رفض, and Follow ST Protocol → رفض.
- Copies tab-separated values without a header row.
- Sanitizes copied cells by replacing embedded tabs/newlines with spaces and trimming surrounding whitespace.

## Files

- `index.html` — entry page, semantic single-screen interface, pre-paint theme bootstrap, and the footer link to the full app.
- `css/style.css` — ledger-paper design: light and carbon-copy dark tokens, states, reduced-motion support, and local type.
- `js/cleaner.js` — synchronous local parsing, header inference, preset selection, claim-status handling, filtering, sorting, and TSV generation. Unchanged from the original engine.
- `js/app.js` — paste handling, clipboard writes, state transitions, accessible announcements, clipboard-permission fallback, and theme selection.
- `fonts/vollkorn-latin.woff2` — variable display face for the title, served locally.
- `favicon.svg` — vector favicon: two ledger rows and the red period.

There are no URL parameters, libraries, CDNs, APIs, analytics, service workers, or remote assets.

## Storage and privacy

No table schemas or databases are used. Report contents and cleaned results are not saved to localStorage, IndexedDB, cookies, files, or any server. Text exists only in memory during processing. The app makes no external network requests; the only external reference is the footer link to the published full app, which is followed only when clicked. The single localStorage key `icleaner-theme` stores only the theme preference (system, light, or dark); clearing it returns the app to system-following behavior.

Clipboard writes require browser support and permission. Automatic copy cannot be guaranteed in every browser or embedded preview; the explicit Copy result fallback handles denial without displaying the cleaned report.
