# Newsroom

Newsroom adalah source of truth untuk prototype dan handoff CMS editorial Liputan6.

## Purpose

Repository ini hanya memuat versi yang sedang dipakai untuk delivery ke Product, IT, dan Frontend Engineer. Histori eksplorasi/alternatif tetap berada di repository lama `cms-liputan6-alternatif3` dan tidak dibawa ke sini.

## Structure

- `index.html` — current Newsroom editorial prototype, langsung dibuka dari root deployment.
- `design-system/` — foundations, reusable components, dan editorial patterns.
- `docs/` — frontend handoff dan mapping prototype ke design-system contract.

## Product naming

Canonical product name: **Newsroom**.

Target preview hostname: `newsroom.avi-yansah.workers.dev`.

## Handoff principle

Navigation menggunakan link/URL, action menggunakan button, toggle menggunakan button dengan state yang eksplisit. Prototype-only patches, versioned refinement scripts, dummy backend behavior, dan histori eksperimen tidak dianggap sebagai production contract.

## Approved Design System interaction patterns

- [Field Validation Warning](design-system/field-validation-warning.md) — canonical reusable attention rules for all editorial fields; orange warning uses the existing AI field-review ring animation with different color tokens.
- [Field Highlight handoff](docs/field-highlight-contract.md) — implementation notes for frontend engineers.

- [Field Label Title Case](design-system/field-label-title-case.md) — standard capitalization for form labels across Newsroom.

- [UI Terminology Glossary](design-system/ui-terminology-glossary.md) — canonical naming across fields, modals, validation and pages.

## Design System Portal

- [Buka Design System](https://newsroom.avi-yansah.workers.dev/design-system/portal/) untuk panduan, tokens, dan playground.
- `design-system/portal/` adalah halaman statis tanpa dependensi build dan tanpa koneksi data editorial. CSS foundation tetap dibaca dari `design-system/foundations/tokens.css`.
- Source of truth tetap kontrak di `design-system/` dan `docs/`; perbarui contoh portal saat kontrak berubah. Untuk mengecek lokal, serve root repo melalui HTTP dan buka `/design-system/portal/`.
- Portal ini terpisah dari editor di root. Gunakan data dummy dan deploy dengan konfigurasi Worker `newsroom` yang sama.
