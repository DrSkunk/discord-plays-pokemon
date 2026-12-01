# Discord plays Pokémon

[![Build and Test](https://github.com/DrSkunk/discord-plays-pokemon/actions/workflows/build_test.yml/badge.svg)](https://github.com/DrSkunk/discord-plays-pokemon/actions/workflows/build_test.yml)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)

A Discord bot that lets a server play a Game Boy game together. The bot posts the current frame with buttons for the Game Boy keys and presses whatever the players choose.

![Discord preview](imgs/preview.png)

`/info` shows details read from the emulator's RAM, like the stats of your Pokémon.
![Pokemon info](imgs/stats.png)

`/map` shows your current position in Kanto.
![Pokemon map](imgs/map.png)

Every two hours the bot posts a summary GIF of what happened.
![Summary example](imgs/summary-example.gif)

## Commands

| Command            | Description                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| `/frame`           | Post the latest frame with the control buttons (only in the game channel) |
| `/info [pokemon]`  | Player and party info, or details for one Pokémon (1-6)                   |
| `/map`             | Current position on the map                                               |
| `/settings`        | Current settings                                                          |
| `/help`            | Help                                                                      |
| `/save [filename]` | Create a savestate (managers only by default)                             |
| `/load [filename]` | Load a savestate, or list them when no file is given (managers only)      |
| `/mode <gamemode>` | Switch between Anarchy and Democracy (managers only)                      |

`/save`, `/load` and `/mode` are hidden for regular members by default. Server admins can change who may use them under _Server Settings → Integrations_.

## Anarchy mode vs Democracy mode

In **anarchy mode** every button press is executed immediately. Presses that come in while the game is still processing the previous one replace it.

In **democracy mode** the first press starts a voting round of `DEMOCRACY_MODE_TIMEOUT` milliseconds. Everyone gets one vote (pressing another button changes your vote) and can additionally vote to repeat the key 2-5 times. When the round ends the key with the most votes is pressed; ties go to the key that was voted for first. The repeat count is the most popular choice among the voters of the winning key.

## Running the bot

### 1. Create the bot

1. Create an application in the [Discord developer portal](https://discord.com/developers/applications/) and copy the token under **Bot**.
2. Invite it with the `bot` and `applications.commands` scopes and the _View Channel_, _Send Messages_, _Attach Files_ and _Embed Links_ permissions.
3. Enable developer mode in Discord, then right-click your server and the game channel and choose **Copy ID**.

No privileged intents are needed.

### 2. Download

Download the zip for your platform from the [latest release](https://github.com/DrSkunk/discord-plays-pokemon/releases/latest) and extract it. It contains a single executable; you don't need to install Bun or Node.js. Verify the download against `SHA256SUMS.txt` if you like.

On macOS you may need to remove the quarantine flag first: `xattr -d com.apple.quarantine ./discord-plays-pokemon-macos-*`.

### 3. Configure

In the folder you'll run the bot from:

1. Copy `config.example` to `.env` and fill in at least `DISCORD_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID` and `ROMFILE`.
2. Put your ROM in a `roms` folder (for example `roms/pokemon-red.gb` with `ROMFILE=pokemon-red.gb`). You need to supply your own legally obtained ROM.

The bot creates `saves/` and `frames/` next to it. Values from the real environment take precedence over `.env`.

| Variable                 | Default     | Description                                                                                             |
| ------------------------ | ----------- | ------------------------------------------------------------------------------------------------------- |
| `DISCORD_TOKEN`          | required    | Bot token                                                                                               |
| `DISCORD_GUILD_ID`       | required    | Server ID; slash commands are registered here                                                           |
| `DISCORD_CHANNEL_ID`     | required    | Channel where frames, GIFs and `/frame` are used                                                        |
| `ROMFILE`                | required    | File in `roms/`, or a relative/absolute path                                                            |
| `MODE`                   | `ANARCHY`   | `ANARCHY` or `DEMOCRACY`                                                                                |
| `DEMOCRACY_MODE_TIMEOUT` | `10000`     | Voting round length in ms (1000-900000)                                                                 |
| `SCALE`                  | `3`         | Frame scale, 1-6 (base resolution is 160×144)                                                           |
| `SAVESTATE_INTERVAL`     | `30`        | Minutes between automatic savestates, `0` disables it. These are emulator savestates, not in-game saves |
| `WEB_PORT`               | `2020`      | Port of the debug web interface, `0` disables it                                                        |
| `WEB_HOST`               | `127.0.0.1` | Address the web interface listens on                                                                    |
| `WEB_TOKEN`              | none        | When set, the web interface requires `?token=<WEB_TOKEN>` (at least 8 characters)                       |
| `LOG_LEVEL`              | `info`      | `debug`, `info`, `warn` or `error`                                                                      |

### 4. Start

```sh
./discord-plays-pokemon          # start the bot (also registers the slash commands)
./discord-plays-pokemon --check  # verify the executable works without connecting to Discord
./discord-plays-pokemon --register # only (re-)register the slash commands
```

On start the most recent savestate is loaded automatically. Use `/frame` in the game channel to get the controls. Stop the bot with <kbd>Ctrl</kbd>+<kbd>C</kbd>; it saves a savestate before exiting.

### Docker

```sh
docker run -d --name discord-plays-pokemon \
  --env-file .env \
  -v "$PWD/roms:/app/roms:ro" \
  -v "$PWD/saves:/app/saves" \
  -v "$PWD/frames:/app/frames" \
  ghcr.io/drskunk/discord-plays-pokemon:stable
```

The container runs as the unprivileged `bun` user, so the mounted `saves` and `frames` folders must be writable by UID 1000. To reach the web interface from outside the container, set `WEB_HOST=0.0.0.0` and a `WEB_TOKEN`, and publish the port with `-p 127.0.0.1:2020:2020`.

## Debug web interface

The bot serves a live view of the game with buttons for every key, a fast-text toggle and savestate management on `http://127.0.0.1:2020`. Anyone who can reach it controls the game and the savestates, so it only listens on localhost by default. If you expose it, always set `WEB_TOKEN` and open `http://<host>:2020/?token=<WEB_TOKEN>`, preferably behind HTTPS.

## Development

Requires [Bun](https://bun.sh) (see `packageManager` in `package.json` for the version).

```sh
bun install
bun run dev            # start with auto-reload
bun test               # unit tests
bun run lint           # oxlint + prettier
bun run typecheck
bun run build:executable  # standalone executable in dist/
```

A pre-commit hook runs the tests and lint-staged. Releases are built by GitHub Actions when a `v*` tag matching the `package.json` version is pushed: executables for Windows, macOS and Linux are attached to the GitHub release, and a Docker image is published to GHCR.

## Licenses

The source code in this repository is ISC licensed. The emulator, [serverboy](https://github.com/DrSkunk/serverboy.js), is GPL-2.0 licensed and is bundled into the release executables and Docker image; see `THIRD_PARTY_LICENSES.txt` in the release for all bundled dependencies.
