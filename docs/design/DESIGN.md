# Design — Consumed

## Figma

| Name | Link | Scope | Status |
| --- | --- | --- | --- |
| Consumed | https://www.figma.com/design/9DQhGphfeBrbPN3KTEPP71/Consumed | Home, Films, Books, Film Selected, Book Selected, Statistics (empty) | active |

No Figma asset is used at runtime: covers, the banner and the profile photo come from the vault, and
the filter icon is a small SVG drawn in the project.

### Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#14181c` | application background |
| `--surface` | `#121416` | search bar, side panel |
| `--chrome` | `#0f1011` | top bar, navbar, footer |
| `--border` | `#aeaeae` | 2px border on navbar, covers, search |
| `--accent` | `#ffe681` | active navigation item |
| `--text` | `#ffffff` | primary text |
| `--text-muted` | `#c7c7c7` | metadata values |
| `--text-dim` | `#d9d9d9` | search placeholder |
| `--rating-low` / `--rating-medium` | `#b3261e` / `#c05621` | rating 0–2 / 3–5 (white text) |
| `--rating-high` | `#ffe681` | rating 6–8 (`#14181c` text) |
| `--rating-top` | `#18831c` | rating 9–10 (white text) |
| `--scrollbar-thumb` | `#121518` | scrollbar thumb (transparent track, 6px) |
| `--danger` | `#b3261e` | destructive actions |

Font: `Roboto, system-ui, sans-serif`. Section titles and navigation in uppercase. Cover border:
`2px solid var(--border)`, no rounding.

### Layout grid

- Reference width 1440px; content centred at 1140px (150px margins).
- Top bar: 72px tall, `--chrome` background.
- Profile banner: 1140×250 below the top bar, with the user image in `object-fit: cover` or the
  `#8b8b8b` placeholder. Clicking the area opens the file picker.
- Profile photo: 120px circle overlapping the left of the banner, with the user image in
  `object-fit: cover` or a placeholder. Clicking the area opens the file picker.
- On hover or focus, banner and photo show a **Remover** button on top. The controls are focusable
  and carry a pt-BR `aria-label`.
- Navbar: 1140×64, `--chrome` background, 2px border, overlapping the bottom of the banner. Items
  INÍCIO / FILMES / LIVROS / ESTATÍSTICAS, 24px, `--accent` when active. Routes stay in English:
  `/home`, `/films`, `/books`, `/statistics`.
- Footer: 32px tall, `--chrome` background.
- Content starts around 450px from the top.

Below 1140px the content uses `width: min(1140px, calc(100% - 48px))`; the UI must never create
horizontal scrolling.

### Home

- Section title: 24px, white, `LAST 5 MOVIES WATCHED` / `LAST 5 BOOKS READ`. In pt-BR:
  **ÚLTIMOS 5 FILMES ASSISTIDOS** / **ÚLTIMOS 5 LIVROS LIDOS**.
- Covers 156×231, 2px border, 16px gap, left-aligned.
- Title 44px above the first cover.
- The right side panel (264×571) was left blank by the user: **do not implement**.

### Films / Books

- Search bar: 1140×40, `--surface` background, 2px border, 20px placeholder, centred. Filter/search
  icon on the right inside the bar.
- Cover grid 200×296, 2px border, 5 columns, 35px gap.
- Explicit empty state (text centred in `--text-muted`), never a blank screen.

### Detail (Film / Book)

- Cover 350×518 on the left, 2px border.
- Title 48px; the year does **not** go in the title. It appears as the `Ano:` field in the metadata,
  right after `Editora:` (book) or `Direção:` (film), formatted as `1982` or `44 a.C.` (negative year
  means BC).
- Metadata at 24px, white label, `--text-muted` value, one field per line, 36px tall. Empty fields
  are omitted (neither label nor value).
- Rating block: 150×72, number at 48px `Roboto Black`, colour by band — 0–2 `--rating-low`, 3–5
  `--rating-medium`, 6–8 `--rating-high` with dark text, 9–10 `--rating-top` with white text; with no
  rating it uses `--surface` and `--text-muted`.
- Next to the rating: a film shows `Assistido em:`; a book shows `Início da leitura:` and
  `Fim da leitura:` (no "Lido em"), with dates as `dd/mm/aaaa`.
- Cover and information sit side by side in a `.main` wrapper. Notes (`notes`) occupy a single
  full-width block with a `--surface` background and 2px border, BELOW that row.
- Actions `Voltar`, `Editar` and `Excluir` on a line below the notes block; with no notes, the line
  sits right below cover and information. `Excluir` asks for confirmation.
- Book state on the cover: `nao_lido` → `filter: grayscale(1)`; `lendo` → `filter: saturate(0.45)`;
  `lido` → no filter. The same applies to the card.

### Statistics (the Figma is empty — defined by the SPEC, D27)

Four cards plus a chart, in the same style (`--surface` background, 2px border, `--text-muted`
label):

1. **Itens por mês**
2. **Páginas por mês**
3. **Nota média** (1 decimal place)
4. **Editora mais lida**
5. **Chart** of items per month (pure SVG, no new dependency)

Period filter (month/year) at the top. No data: explicit empty state (AC-21).

### Form (modal — D30)

Does not exist in Figma. Same style: `--bg` background, 2px border, fields with a visible label, two
columns, keyboard focus, `Esc` closes, primary button in `--accent` with dark text. Fields by type:

- Common: title, type, rating (0–10), language, year, notes, cover.
- The year accepts a negative integer for BC dates; the field shows the hint `Use números negativos
  para anos a.C. Ex.: -44 = 44 a.C.` and rejects zero.
- The consumption date appears only for a film.
- Book: state (não lido / lendo / lido), authors (list), publisher, pages, ISBN, reading start and
  end.
- Film: director, runtime (min), screenplay (list), production (list), distribution (list).
- Name fields offer suggestions from values already used for the type; `author`, `screenplay_by`,
  `produced_by` and `distributed_by` accept multiple values as chips.

Interface text in pt-BR; dates displayed as `dd/mm/aaaa`.

## Decisions

### D-01 — `DESIGN.md` replaces `docs/design/UI.md` as the single design log

- Date: 2026-12-01
- Status: active
- Context: The repository kept the visual reference extracted from Figma in `docs/design/UI.md`,
  written in Portuguese and without a decision log. The installed AI instruction pack requires
  `docs/design/DESIGN.md` with exactly two top-level sections, `## Figma` and `## Decisions`, and
  forbids another `docs/` subfolder without an explicit request.
- Decision: `UI.md` is absorbed by this file. The Figma link becomes a row in the `## Figma` table
  and the visual reference (tokens, grid, screens, form) becomes subsections of `## Figma`. The file
  is written in English.
- Rationale: A single design log keeps the visual source of truth and the decision history in one
  place, which is what the pack asks for. Two files would drift.
- Alternatives considered: Keeping `UI.md` alongside `DESIGN.md` (duplicates the visual source of
  truth); moving the visual reference to `docs/human_guide` (it is developer-facing, not user-facing).

### D-02 — Vault state lives in module scope in the main process, not in an injected service

- Date: 2026-12-01
- Status: active
- Context: `apps/desktop/src/main.ts` keeps the open vault in module-level mutable state
  (`currentVaultPath`, `currentVaultInfo`, `currentRepository`, `bootVaultError`) and reads it from
  the IPC handlers. The design rules require dependency inversion and constructor injection, and
  forbid global mutable state as a way to obtain a dependency.
- Decision: The deviation stays for now and is recorded here. The IPC handlers remain module
  functions that close over the process state; no service locator was introduced.
- Rationale: The module state is a single process-wide singleton by nature — one Electron main
  process, one open vault, one database handle. Extracting a `VaultService` and threading it through
  every handler would change the boundary of the main process and require editing the existing IPC
  tests, which the change-control rules demand approving separately. The pack's `ComplexType` and
  type contracts also depend on a language module that is not installed.
- Alternatives considered: Extracting a `VaultService` injected into each handler (deferred, not
  rejected — it is the intended end state); a service locator (explicitly forbidden by the pack);
  leaving the deviation undocumented (forbidden).

### D-03 — Domain primitives are validated at the boundary instead of being complex types

- Date: 2026-12-01
- Status: active
- Context: `ItemInput` carries `title`, `year`, `rating` and `consumed_on` as primitives. The rules
  require a domain concept with a rule to be a type (`Email`, `Money`, `Period`), built with
  validation and value equality.
- Decision: Validation stays in `validateItemInput` in `packages/contract`, at the entry point, and
  the validated values travel as primitives through the repository and the renderer.
- Rationale: The exact `ComplexType<T>` contract is defined by the language module, and
  `.ai-instructions.lock` records `Installed modules: none`, so implementing the interface now would
  mean inventing it. `ItemInput` is also the IPC contract between the preload bridge and the main
  process; changing it to classes would break structured cloning and is a contract change on its own.
- Alternatives considered: Inventing a local `ComplexType` interface (would not match the pack and
  would have to be rewritten); converting every field into a class (breaks the IPC contract and the
  existing tests).

### D-04 — Application shell and renderer boundary

- Date: 2026-11-10
- Status: active
- Context: The renderer must never reach Node directly.
- Decision: `contextIsolation` and `sandbox` are on, `nodeIntegration` is off, and the preload
  exposes a typed API through `contextBridge`. The main process owns the database and the file
  system. Covers are served by `media://vault/<file>`, never by `file://`.
- Rationale: A single narrow bridge keeps the attack surface small and lets the renderer be tested
  without Electron.
- Alternatives considered: `nodeIntegration: true` (rejected: the renderer would get full filesystem
  access); a local HTTP server for media (rejected: it would open a port, and the project has none).
