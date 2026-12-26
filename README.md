# Onigiri

Monorepo for the **Onigiri**.


## Prerequisites

- **Node.js** `>= 20`
- **pnpm** `12.31.0`

## Development Setup

```bash
git clone https://github.com/safin-sys/onigiri.git
cd onigiri
pnpm install
```

`pnpm install` runs `wxt prepare` via the extension's `postinstall` script to generate `.wxt/tsconfig.json` and WXT types.

### Running in dev mode

Launch a clean browser window with the extension auto-loaded and live reloading:

```bash
# Chrome
pnpm --filter @onigiri/extension dev:chrome

# Firefox
pnpm --filter @onigiri/extension dev:firefox
```

## Build Commands

Run from the repository root:

| Command | Description | Output |
| --- | --- | --- |
| `pnpm build` | Build both Chrome and Firefox MV3 targets | Both directories below |
| `pnpm build:chrome` | Build Chrome MV3 only | `apps/extension/.output/chrome-mv3/` |
| `pnpm build:firefox` | Build Firefox MV3 only | `apps/extension/.output/firefox-mv3/` |
| `pnpm typecheck` | Run `wxt prepare` and `tsc --noEmit` | — |
| `pnpm clean` | Remove `.output`, `.wxt`, and `dist` directories | — |

## License

[GPL-3.0-only](./LICENSE)
