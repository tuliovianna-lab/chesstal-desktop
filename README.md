# ChessTal Desktop — chess diagram → FEN

> 🇧🇷 Leia em português: [LEIAME.md](LEIAME.md)

A small desktop app (Windows, built with [Tauri 2](https://tauri.app)) that turns a picture of a chess board into a
FEN string. Drop an image, paste a screenshot with **Ctrl+V** or pick a file: the app shows the detected grid over the
picture, draws the recognized position and gives you the FEN, ready to copy or open on Lichess.

The recognition engine is [chesstal-rs](https://github.com/tuliovianna-lab/chesstal-rs) (pure Rust, model embedded),
used here as a library. The model itself is on Hugging Face:
[tuliovianna/chess-diagram-to-fen](https://huggingface.co/tuliovianna/chess-diagram-to-fen).

## Features

- Drag and drop, paste from the clipboard (Ctrl+V) or choose a file (PNG, JPEG, WebP).
- Works on printed diagrams, chess.com/Lichess screenshots and social-media posts (the board is found inside the
  picture).
- The detected 8×8 grid is drawn in red over the image, so you can see what was read.
- **Position editor** (✏️ pencil button turns it on/off) to fix recognition mistakes: pick a piece in the palettes above/below the board and click squares,
  or drag pieces (from the palette or from the board); drag a piece off the board, right-click it or use the eraser to
  remove it. The trash button clears the board to set up a position from scratch.
- Side to move as a switch with the white/black king, and castling rights (suggested from the king and rook squares).
- **Change side** (⇅ icon): diagrams drawn from Black's side are detected automatically (from where the kings and pawns
  of each color are) and read correctly; this button overrides it. It changes the direction the pawns move — and the FEN.
- **Rotate board** (↻ icon) turns the whole board — squares, pieces and coordinates together — like Lichess's flip button. It only
  changes the view; the FEN stays the same.
- Copy the FEN or open the position on the Lichess analysis board, with the same orientation.
- Recognition runs locally, in ~70 ms for a cropped board and ~300–600 ms when the board must be found in a screenshot.

## Project layout

```
chesstal-desktop/
├── index.html            # The window's page (layout)
├── src/                  # Frontend (TypeScript, no framework)
│   ├── main.ts           # Image input (drop / paste / file), calls Rust, shows the result
│   ├── board.ts          # Draws the board, the editor palettes and the grid overlay
│   ├── editor.ts         # Position editor: click-to-place, drag and drop, eraser
│   ├── fen.ts            # Builds the FEN, suggests castling, detects Black-side diagrams, Lichess link
│   └── styles.css        # Look and feel
├── public/pieces/        # "cburnett" SVG piece set (BSD license, see LICENSE.md there)
├── src-tauri/            # Backend (Rust)
│   ├── Cargo.toml        # Depends on chesstal-rs (pinned to a commit)
│   ├── tauri.conf.json   # Window, security policy and installer settings
│   ├── capabilities/     # What the page is allowed to call
│   ├── icons/            # App icons
│   └── src/
│       ├── main.rs       # Entry point
│       ├── lib.rs        # Starts Tauri and loads the recognizer once
│       └── scan.rs       # The `scan_bytes` command: image bytes → 64 squares + grid
├── package.json          # Frontend tooling (Vite, TypeScript, Tauri CLI)
└── vite.config.ts        # Dev server settings
```

## How it works

1. The page reads the image (drop, paste or file) as raw bytes and sends them to Rust with `invoke("scan_bytes", bytes)`
   — no JSON conversion, so it is fast even for big screenshots.
2. `scan.rs` decodes the image, calls `chesstal::slice_board` (finds the board and cuts the 64 squares) and
   `PieceRecognizer::classify_board` (the CNN), off the UI thread.
3. It returns the 64 squares plus the grid lines as fractions of the image, which the page draws over the picture.
4. The FEN is built on the page, so changing side to move, castling, diagram side or flipping does not re-scan.

## Requirements

- [Rust](https://rustup.rs) 1.88+ and [Node.js](https://nodejs.org) 20+.
- Windows 10/11 (uses the built-in WebView2).

## Running and building

```bash
npm install          # once: frontend tools
npm run tauri dev    # opens the app in development mode (reloads on save)
npm run tauri build  # release build + installer
```

The first build compiles the neural-network engine and takes a few minutes. The installer ends up in
`src-tauri/target/release/bundle/nsis/` and the standalone executable in `src-tauri/target/release/`.

## Updating the engine

The engine version is pinned in `src-tauri/Cargo.toml`:

```toml
chesstal = { git = "https://github.com/tuliovianna-lab/chesstal-rs", rev = "5d3a6ef", default-features = false }
```

Change `rev` to a newer commit of chesstal-rs and rebuild.

## License

MIT — see [LICENSE](LICENSE). Piece images: "cburnett" by Colin M. L. Burnett, BSD license
([public/pieces/LICENSE.md](public/pieces/LICENSE.md)).
