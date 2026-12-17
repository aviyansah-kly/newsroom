# WYSIWYG — Insert Table

## Scope
Adds table creation and editing inside **Text content blocks** in Newsroom's Editor Workspace:
- First Text Block uses Tiptap v3 `TableKit` from the same pinned `3.12.0` release family.
- Subsequent Text Blocks use the existing inline `contenteditable` WYSIWYG.
- The same **Table** toolbar action appears beside editorial inserts; all other editor and publishing workflows are unchanged.

## UX
- Click **Table** in a Text Block toolbar.
- Select a table size in one click via a visual **6 × 6 grid**, or enter exact **Rows** and **Columns** (1–12 each). A live dimension label follows hover/focus, with keyboard arrow navigation. **Header Row** is enabled by default.
- The popup shows **Insert Table** mode only when outside tables. Inside a table it switches to contextual **Edit Table**, grouping Add / Structure / Remove actions. Delete Table requires an explicit second confirmation click. Keyboard arrow navigation is supported on the visual grid; Escape closes and returns focus.
- Cells are editable in place. When the caret is inside a table, open **Table** again to access **Add Row Below**, **Add Column Right**, **Delete Row**, **Delete Column**, **Toggle Header Row**, and **Delete Table**.
- Supports keyboard focus, Escape and outside-click dismissals, responsive dialog placement, semantic Light/Dark tokens, and compact Lucide iconography.

## Implementation
- `scripts/newsroom-inline-table.js`: isolated toolbar enhancement, dialog, contenteditable table operations, Tiptap command bridge, caret preservation and input notifications.
- `styles/newsroom-inline-table.css`: scoped Design System toolbar, dialog, and table appearance.
- `index.html`: adds one version-pinned Tiptap TableKit import to the existing Tiptap extensions, a CSS link, and a deferred script. No other existing HTML/editor behaviors are changed.
- Existing Tiptap `getHTML()` and local demo persistence include TableKit table nodes. For extra contenteditable Text Blocks, editor content is managed by the existing prototype workflow. No server persistence or publication behavior is introduced.
- `tests/editor-table-smoke.cjs`: Chromium QA for both editors, dimensions, editable cell content, insertion actions, header behavior, Light/Dark and mobile.
- `.github/workflows/wysiwyg-table-smoke.yml`: Ubuntu 24.04 isolated Chromium QA to avoid known Playwright incompatibility on older `ubuntu-latest` workflows.

## QA and baseline acceptance
- ✅ Dedicated Chromium QA on Ubuntu 24.04 **PASSED**, including insertion/editing, header toggle, delete row/column/table, preservation of surrounding content, Light/Dark and mobile screenshots: [workflow run 49998316921](https://github.com/aviyansah-kly/newsroom/actions/runs/49998316921). Artifact: `newsroom-wysiwyg-table-qa`.
- Several repository-wide checks intentionally freeze the exact approved `index.html` blob SHA. Adding the TableKit extension changes that file and therefore trips the **locked baseline** guards. These checks must be reviewed and the new baseline explicitly approved; do not suppress or bypass them.
- The old browser workflows using `ubuntu-latest` can also fail during Playwright installation on Ubuntu 26.04 before reaching app assertions.

## Safeguards
Do not merge to `main` or deploy to the production Newsroom Worker without Product Design approval and passing feature QA. Existing Article Settings, Review & Publish, schemas, and user management are not modified.
