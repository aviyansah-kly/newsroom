# Advertorial — Custom Display Date (Backdate)

## Product requirement and placement
- Appears immediately below the existing **Published Date & Time / Modified Date & Time** information within **Publication Status** in the right-hand **Article Settings → Info** panel. It is contextual and shown **only when Editorial Format = Advertorial**.
- **Original Published Date** and **Modified Date** remain read-only and never change. The existing **Schedule Publish** fields and status remain independent.
- Label is **Custom Display Date** rather than silently overwriting **Published Date**. This clarifies which timestamp is original and which one is intended for reader-facing display.

## UI behavior
1. Set **Editorial Format = Advertorial** in Article Settings.
2. Find **Custom Display Date** directly beneath Publication Status timestamps. Turn on **Use Custom Display Date** to expand the form.
3. Set **Display Date**, **Time (WIB)**, and mandatory **Reason / Client Request** (at least 10 characters).
4. **Apply Display Date** validates the requested date is **strictly earlier** than the original Published Date and shows a separate labeled display-date preview.
5. Disabling the switch restores the original display in the prototype without erasing previously entered custom date/reason. **Reset to Original** clears the override. Changing Editorial Format away from Advertorial automatically deactivates the override.
6. The **Review & Publish** modal shows both **Original Published** and **Display Date (Preview Only)** when the override is active.
7. Every apply/disable/reset records a compact local **Change History** with reason, actor label and time.

## Implementation and safety
- Isolated UI modules: `scripts/newsroom-advertorial-display-date.js`, `styles/newsroom-advertorial-display-date.css`.
- Mounted by `scripts/newsroom-shell.js`, preserving the locked `index.html` byte-for-byte.
- Prototype data is stored under an article-scoped `localStorage` key, **not inside the official CMS article object**. It does not alter the original Published/Modified timestamps, scheduling inputs, real API data, review actions, or article body.
- Read-only integration object: `window.NewsroomAdvertorialDisplayDate.getMetadataPreview()` returns `originalPublishedAt`, `customDisplayDate` (WIB +07:00), `displayDateActive`, `displayDateReason`, and `backendPersisted:false`.
- Current Published/Modified dates are dummy values in the preview. **Backend integration is required** for authoritative original timestamps, article ownership, role permissions, immutable audit logs, and controlled publication of reader-facing metadata.
- Do not use a custom display date to conceal the real publication date in editorial audit/history. Product and Editorial/Legal must approve the public-facing disclosure and related advertorial labeling before production deployment.

## Recommended CMS handover contract
For a production API, keep **separate fields**:
- `published_at` — authoritative and immutable original publish timestamp.
- `modified_at` — authoritative edit timestamp.
- `display_published_at_override` — optional WIB display-date override, only enabled for approved Advertorial records.
- `display_date_reason` / `display_date_changed_by` / `display_date_changed_at` — review and accountability.
- Append-only server audit with before/after values, actor and reason; require a restricted editorial/publisher permission.

The override must **not** rewrite `published_at`, `modified_at`, scheduled publishing, canonical `datePublished` structured data, or canonical/sitemap chronology. Front-end use and disclosure of the override must be reviewed by Editorial/Legal so readers are not misled.

## QA
- `tests/advertorial-display-date-smoke.cjs`: Chromium assertions for Advertorial-only visibility, validation, separate read-only original/modified/schedule values, local draft reload, audit actions, Review & Publish preview, Dark Mode and mobile.
- `.github/workflows/advertorial-display-date-smoke.yml`: independent browser test on Ubuntu 24.04. **PASS:** [run 51244372454](https://github.com/aviyansah-kly/newsroom/actions/runs/51244372454), with Light/Dark/Mobile screenshot artifact `newsroom-advertorial-display-date-qa`.
- **Do not merge or deploy to the live Newsroom without Product Design + Editorial + IT review.**
