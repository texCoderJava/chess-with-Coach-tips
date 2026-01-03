### Chess Master (Chess.com‑style Analysis UI)

**Chess Master** is a Chess.com-inspired chess analysis app that lets you **upload a PGN**, step through the game **move-by-move**, and view **engine analysis**, **why-this-move explanations**, and **Coach’s Tips** (generated via an OpenAI-backed server).

### Features
- **PGN upload** (`.pgn` / `.txt`)
- **Move navigation**
  - Click White/Black moves independently
  - Keyboard: **← / →** (prev/next), **Home / End** (first/last)
  - Control strip: first/prev/next/last
- **Stockfish analysis**
  - Queued evaluation per position
  - MultiPV (top candidate lines)
- **Coach Tips + Why bullets**
  - Generated via `POST /api/coach-tip` (Express server → OpenAI)
  - Lazy-loaded on the **Coach’s Tip** tab (shows loader while generating)
- **Modern 3‑column UI** closely matching Chess.com’s analysis layout

### Tech stack
- **React + TypeScript + Vite**
- **zustand** for state management
- **chess.js** for PGN parsing / legality
- **react-chessboard** for board UI
- **Stockfish** (web worker via `public/stockfish.js`)
- **Express** proxy server for OpenAI calls

### Requirements
- Node.js 18+ (recommended)
- An **OpenAI API key** (for Coach Tips)

### Setup
Install dependencies:

```bash
npm install
```

### Run (UI + server)
Coach tips require the server and the `OPENAI_API_KEY` environment variable.

#### Windows PowerShell

```powershell
$env:OPENAI_API_KEY="YOUR_KEY_HERE"
npm run dev:all
```

#### Windows CMD

```bat
set OPENAI_API_KEY=YOUR_KEY_HERE
npm run dev:all
```

Open the app at `http://localhost:5173`.

### Health check (server)
The server runs on `http://127.0.0.1:8787` by default.

- `GET /health` should return `{"ok":true}`
- The UI calls `/api/coach-tip` (Vite proxy → `127.0.0.1:8787`)

### Notes
- If you see `Missing OPENAI_API_KEY`, make sure you set the env var in the **same terminal session** where you run `npm run dev:all`.
- If you get an IPv6 proxy error (`ECONNREFUSED ::1:8787`), the project is already configured to use IPv4 (`127.0.0.1`).

### Scripts
- **`npm run dev`**: Vite dev server only
- **`npm run dev:all`**: Vite + Express server (recommended)
- **`npm run build`**: Type-check and build for production


