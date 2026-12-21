# ADR-002 · Database collation: utf8mb4_uca1400_polish_as_ci   (TASK-000b, 2026-12-21)

Status: accepted (chosen by the user)

Context: the first setup used `polish_ai_ci`, where `'Łukasz' = 'Lukasz'` and `'ABC' = 'abc'`,
also in UNIQUE keys. In Polish, Ł, Ą, Ż… are separate letters, so treating them as equal is wrong.

Decision: `utf8mb4_uca1400_polish_as_ci` for server, database and connections
(`character-set-collations` in `db/conf.d/breakpoint.cnf`, otherwise literals fall back to
`uca1400_ai_ci`).
- Accent-sensitive: `'Łukasz' ≠ 'Lukasz'`, `'ząb' ≠ 'zab'`.
- Case-insensitive: cashier search `'ola'` finds `'Ola'`; discount code `'lato10'` = `'LATO10'`.
- Polish order: Adam, Ąda, Lena, Łukasz, Ola, Zofia, Żaneta.

Consequences: a column that must be case-sensitive declares `COLLATE utf8mb4_bin` in its
migration. Search without Polish characters ("lukasz") will not find "Łukasz".
