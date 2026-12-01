[Português](README.md) | English

# Consumed

Personal desktop app to track movies and books you have already consumed, with a rating from 0 to
10, metadata per type, local cover/poster and statistics by period. The header shows an optional
banner and profile photo, stored in the vault itself.

Electron 45 + Angular 22 + SQLite. Single user, pt-BR interface, no server and no telemetry.

## Requirements

- Node 24 LTS (pinned in `.tool-versions`; run `asdf install`)
- Linux (MVP distribution target)
- `python3`, `make` and `g++` to build `better-sqlite3`

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

Starts the Angular server on `http://localhost:4200`, waits for it to respond and opens Electron.

On first run the app asks for the **vault** folder. It holds the database (`consumed.db`) and the
`imagens/` folder. To open a specific vault without going through the dialog, set
`CONSUMED_VAULT_DIR=/path/to/vault`.

## Scripts

| Command                | What it does                                           |
| ---------------------- | ------------------------------------------------------ |
| `npm run dev`          | Angular + Electron in development mode                 |
| `npm run build`        | Builds contract, renderer and main process             |
| `npm test`             | Tests for the three workspaces (Vitest), with coverage |
| `npm run lint`         | ESLint (TypeScript + Angular templates)                |
| `npm run format`       | Prettier across the whole repository                   |
| `npm run format:check` | Checks formatting without changing files               |
| `npm run e2e`          | Full build + Playwright against Electron               |
| `npm run package`      | Builds the AppImage in `release/`                      |
| `npm run make`         | Alias for `npm run package`                            |

## Structure

```text
README.en.md       English version of this README
apps/web           Angular renderer (hash routing, no Node access)
apps/desktop       Electron main process, IPC, SQLite and vault
packages/contract  shared types and input validation
e2e                Playwright tests that launch Electron
docs/spec          approved SPEC and decision log
docs/design        visual reference extracted from Figma
```

The renderer never talks to Node directly: `contextIsolation`, `sandbox` and a typed API exposed by
the preload via `contextBridge`. The main process owns the database and the file system. Covers are
served by the `media://vault/<file>` protocol, never by `file://`.

## Data

- Database: `<vault>/consumed.db` (SQLite, WAL)
- Settings: the `setting` table in `consumed.db` stores the relative paths
  `profile_banner_image` and `profile_avatar_image`
- Image formats: `png`, `jpg`, `jpeg`, `webp` and `gif`, limited to 10 MB per file
- Backup: copy the vault folder
- The app never writes outside the chosen folder

### Images in the vault

Covers, banner and profile photo live in `<vault>/imagens/` as `imagens/<uuid>.webp`. Every
imported image goes through the same pipeline before being written:

- Resized to fit the box for its type, with no cropping and no upscaling; the aspect ratio is
  preserved and an image smaller than the box keeps its original dimensions.
- Stored as WebP at quality 80. The user's original file is left untouched.
- EXIF orientation applied; all other metadata, including GPS, is stripped.
- GIF is accepted and stored as a static image (first frame).

| Type          | Maximum box (2× the displayed size) |
| ------------- | ----------------------------------- |
| Item cover    | 700 × 1036 px                       |
| Banner        | 2280 × 500 px                       |
| Profile photo | 240 × 240 px                        |

The vault is copied for backup, so keeping a 4K poster to display it at 350×518 makes backup and
disk usage more expensive. Images already written to the vault before this version are not
reprocessed: they keep being served as they are.

## Tests

```bash
npm test          # unit and component tests
npm run e2e       # end-to-end with Electron
```

Minimum coverage of 80% for statements, branches, functions and lines in the three workspaces.
