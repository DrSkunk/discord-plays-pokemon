# Discord Plays Pokémon

A TypeScript Discord bot, run with [Bun](https://bun.sh), that lets a server play a Game Boy game together. It posts frames with buttons (discord.js v14 components) and presses the chosen keys in the [serverboy](https://github.com/DrSkunk/serverboy.js) emulator.

## Commands

- Install: `bun install` (no native dependencies; image processing is pure JavaScript)
- Run: `bun run start` or `bun run dev` (watch mode). Needs a `.env` (see `.env.example`) and a ROM in `roms/`.
- Test: `bun test` (tests live in `test/`, use `bun:test`)
- Lint: `bun run lint` (oxlint + prettier check), fix with `bun run lint:fix`
- Typecheck: `bun run typecheck`
- Offline smoke test: `bun src/index.ts --check`
- Standalone executable: `bun run build:executable` (output in `dist/`)

Run lint, typecheck and tests before committing; the husky pre-commit hook runs tests and lint-staged.

## Layout

- `src/index.ts`: CLI (`--help`, `--check`, `--register`) and bot startup/shutdown
- `src/Config.ts`: zod-validated environment configuration; add new settings here and to `.env.example` and the README
- `src/GameboyClient.ts`: emulator wrapper (input timing, frame cache, savestates)
- `src/FrameController.ts`: frame message, buttons, anarchy and democracy handling
- `src/VoteTally.ts`: democracy vote counting (pure logic, keep it tested)
- `src/MemoryReader.ts` and `src/mapping/`: reading Pokémon Red/Blue RAM
- `src/commands/`: slash commands, registered in `src/commands/index.ts`
- `src/WebServer.ts` and `assets/index.html`: debug web interface (Bun.serve + WebSocket)
- `src/Image.ts`, `src/BitmapFont.ts`, `src/MapRenderer.ts`, `src/Gifmaker.ts`: pure-JS PNG/GIF rendering
- `assets/`: files embedded into the executable through `src/EmbeddedAssets.ts`

## Conventions

- Do not add native or `require`-based dynamic loading; everything must bundle with `bun build --compile`. Import assets with `with { type: 'file' }` in `src/EmbeddedAssets.ts`.
- Data directories (`roms/`, `saves/`, `frames/`) are relative to the working directory (`src/Paths.ts`). Sanitize user-provided file names with `sanitizeSaveName` and use `fileTimestamp` for timestamped names (no `:` for Windows).
- Use `MessageFlags.Ephemeral` for private replies and throw `UserError` for messages that should be shown to the user.
- Admin-only commands use `setDefaultMemberPermissions(0)`.
- To add a command: create `src/commands/<Name>.ts` exporting a `Command`, then add it to `src/commands/index.ts`.
- GitHub Actions are pinned by commit SHA; Dependabot keeps them and the dependencies up to date.
