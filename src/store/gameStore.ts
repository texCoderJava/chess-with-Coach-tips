import { create } from 'zustand';
import { Chess, Move } from 'chess.js';
import { analyzeFen } from '../hooks/useStockfish';
import { generateCoachTips } from '../services/coachTipClient';

interface SavedGame {
  id: string;
  date: number;
  pgn: string;
  result: string;
}

type AnalysisPhase = 'idle' | 'parsing' | 'engine' | 'llm' | 'done' | 'error';

export type MoveClassification = 'brilliant' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface PvLine {
  multipv: number;
  depth: number;
  scoreCpWhite: number;
  pvUci: string[]; // e.g. ["e2e4","e7e5",...]
}

export interface AnalysisResultByState {
  stateIndex: number; // 0 = initial position, 1 = after 1 ply, ...
  fen: string;
  turn: 'w' | 'b';
  // Move that led to this state (null for stateIndex=0)
  moveSan: string | null;
  // Engine analysis of THIS state (position to move)
  evalCpWhite: number | null;
  depth: number | null;
  pvLines: PvLine[]; // multipv 1..N
  bestMoveUci: string | null; // from multipv=1, first pv move
  // Derived for the move that produced this state (stateIndex-1 -> stateIndex)
  deltaCpWhite: number | null; // eval(stateIndex) - eval(stateIndex-1)
  lossCpForMover: number | null; // negative = mover worsened position for themselves
  classification: MoveClassification | null;
  coachTip: string | null;
  whyBullets: string[] | null;
}

export interface AnalysisProgress {
  phase: AnalysisPhase;
  totalStates: number;
  analyzedStates: number;
  llmTotal: number;
  llmDone: number;
  message: string | null;
  error: string | null;
}

interface GameState {
  game: Chess;
  fen: string;
  history: string[];
  lastMove: Move | null;
  status: 'playing' | 'checkmate' | 'draw' | 'stalemate';
  turn: 'w' | 'b';

  // PGN + Analysis State (whole-game)
  pgn: string | null;
  stateFens: string[]; // 0..N
  selectedStateIndex: number; // 0..N
  analysisResultsByState: Record<number, AnalysisResultByState>;
  analysisProgress: AnalysisProgress;

  // Actions
  makeMove: (sourceSquare: string, targetSquare: string, promotionPiece?: string) => boolean;
  resetGame: () => void;
  loadGame: (pgn: string) => void;
  saveGame: () => void;
  selectStateIndex: (stateIndex: number) => void;
  analyzePgnGame: () => Promise<void>;
}

export const useGameStore = create<GameState>((set, get) => ({
  game: new Chess(),
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  history: [],
  lastMove: null,
  status: 'playing',
  turn: 'w',

  pgn: null,
  stateFens: [new Chess().fen()],
  selectedStateIndex: 0,
  analysisResultsByState: {},
  analysisProgress: {
    phase: 'idle',
    totalStates: 0,
    analyzedStates: 0,
    llmTotal: 0,
    llmDone: 0,
    message: null,
    error: null,
  },

  makeMove: (source, target, promotion = 'q') => {
    const { game } = get();
    try {
      const move = game.move({
        from: source,
        to: target,
        promotion: promotion,
      });

      if (move) {
        set({
          fen: game.fen(),
          history: game.history(),
          lastMove: move,
          turn: game.turn(),
          status: game.isGameOver()
            ? (game.isCheckmate() ? 'checkmate' : 'draw')
            : 'playing',
        });
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  },

  resetGame: () => {
    const newGame = new Chess();
    set({
      game: newGame,
      fen: newGame.fen(),
      history: [],
      lastMove: null,
      status: 'playing',
      turn: 'w',
      pgn: null,
      stateFens: [newGame.fen()],
      selectedStateIndex: 0,
      analysisResultsByState: {},
      analysisProgress: {
        phase: 'idle',
        totalStates: 0,
        analyzedStates: 0,
        llmTotal: 0,
        llmDone: 0,
        message: null,
        error: null,
      },
    });
  },

  loadGame: (pgn) => {
    const loaded = new Chess();
    try {
      loaded.loadPgn(pgn);
    } catch {
      set({
        analysisProgress: {
          phase: 'error',
          totalStates: 0,
          analyzedStates: 0,
          llmTotal: 0,
          llmDone: 0,
          message: null,
          error: 'Invalid PGN',
        },
      });
      return;
    }

    // Build per-state fens: 0 = initial, i = after i plies
    const movesVerbose = loaded.history({ verbose: true }) as Move[];
    const replay = new Chess();
    const fens: string[] = [replay.fen()];
    const sans: string[] = [];
    for (const m of movesVerbose) {
      replay.move(m.san);
      sans.push(m.san);
      fens.push(replay.fen());
    }

    // Start at beginning (so navigation is first -> last as requested)
    const initialGame = new Chess();

    set({
      pgn,
      stateFens: fens,
      selectedStateIndex: 0,
      analysisResultsByState: {},
      analysisProgress: {
        phase: 'idle',
        totalStates: 0,
        analyzedStates: 0,
        llmTotal: 0,
        llmDone: 0,
        message: null,
        error: null,
      },
      game: initialGame,
      fen: fens[0],
      history: sans,
      lastMove: null,
      status: loaded.isGameOver() ? 'draw' : 'playing',
      turn: initialGame.turn(),
    });
  },

  saveGame: () => {
    const { game } = get();
    const pgn = game.pgn();
    const savedGame: SavedGame = {
      id: crypto.randomUUID(),
      date: Date.now(),
      pgn,
      result: game.isCheckmate() ? (game.turn() === 'w' ? '0-1' : '1-0') : '*',
    };

    const existing = JSON.parse(localStorage.getItem('chess_games') || '[]');
    localStorage.setItem('chess_games', JSON.stringify([savedGame, ...existing]));
  },

  selectStateIndex: (stateIndex) => {
    const { stateFens, history } = get();
    const clamped = Math.max(0, Math.min(stateIndex, stateFens.length - 1));
    const fen = stateFens[clamped] ?? new Chess().fen();
    const g = new Chess();
    try {
      g.load(fen);
    } catch {
      // ignore
    }
    const moveSan = clamped > 0 ? history[clamped - 1] ?? null : null;
    set({
      selectedStateIndex: clamped,
      game: g,
      fen,
      turn: g.turn(),
      lastMove: moveSan ? ({ san: moveSan } as unknown as Move) : null,
    });
  },

  analyzePgnGame: async () => {
    try {
      const { pgn, stateFens, history } = get();
      if (!pgn || stateFens.length <= 1) return;

    const totalStates = stateFens.length;
    set({
      analysisProgress: {
        phase: 'engine',
        totalStates,
        analyzedStates: 0,
        llmTotal: 0,
        llmDone: 0,
        message: 'Analyzing with Stockfish…',
        error: null,
      },
      analysisResultsByState: {},
    });

    const resultsByState: Record<number, AnalysisResultByState> = {};

    for (let stateIndex = 0; stateIndex < totalStates; stateIndex++) {
      const fen = stateFens[stateIndex];
      const turn = (fen.split(' ')[1] as 'w' | 'b') || 'w';
      const moveSan = stateIndex === 0 ? null : (history[stateIndex - 1] ?? null);

      try {
        const res = await analyzeFen({
          fen,
          depth: 16,
          multiPv: 3,
          timeoutMs: 2500,
        });

        resultsByState[stateIndex] = {
          stateIndex,
          fen,
          turn,
          moveSan,
          evalCpWhite: res.scoreCpWhite ?? null,
          depth: res.depth ?? null,
          pvLines: res.pvLines ?? [],
          bestMoveUci: res.bestMoveUci ?? null,
          deltaCpWhite: null,
          lossCpForMover: null,
          classification: null,
          coachTip: null,
          whyBullets: null,
        };
      } catch (e) {
        set({
          analysisProgress: {
            ...get().analysisProgress,
            phase: 'error',
            error: e instanceof Error ? e.message : 'Stockfish analysis failed',
            message: null,
          },
        });
        return;
      }

      set({
        analysisProgress: {
          ...get().analysisProgress,
          analyzedStates: stateIndex + 1,
        },
      });
    }

    // Compute deltas/classification per move (move i: state i -> state i+1)
    const classify = (lossCp: number): MoveClassification => {
      if (lossCp <= -300) return 'blunder';
      if (lossCp <= -120) return 'mistake';
      if (lossCp <= -60) return 'inaccuracy';
      return 'good';
    };

    for (let moveIndex = 0; moveIndex < totalStates - 1; moveIndex++) {
      const before = resultsByState[moveIndex];
      const after = resultsByState[moveIndex + 1];
      if (!before || !after || before.evalCpWhite == null || after.evalCpWhite == null) continue;

      const deltaCpWhite = after.evalCpWhite - before.evalCpWhite;
      const mover = before.turn; // side to move before making the move
      const lossCpForMover = mover === 'w' ? deltaCpWhite : -deltaCpWhite;
      const classification = classify(lossCpForMover);

      resultsByState[moveIndex + 1] = {
        ...after,
        deltaCpWhite,
        lossCpForMover,
        classification,
      };
    }

    set({
      analysisResultsByState: resultsByState,
      analysisProgress: {
        ...get().analysisProgress,
        phase: 'llm',
        message: 'Generating Coach Tips…',
      },
    });

    // Select critical moves (balanced): top 10 by loss (most negative), from inaccuracy+
    const candidates: Array<{ moveIndex: number; loss: number }> = [];
    for (let moveIndex = 0; moveIndex < totalStates - 1; moveIndex++) {
      const after = resultsByState[moveIndex + 1];
      if (!after || after.lossCpForMover == null || after.classification == null) continue;
      if (after.classification === 'good') continue;
      candidates.push({ moveIndex, loss: after.lossCpForMover });
    }
    candidates.sort((a, b) => a.loss - b.loss); // most negative first
    const critical = candidates.slice(0, 10);

    const llmTotal = critical.length;
    set({
      analysisProgress: {
        ...get().analysisProgress,
        llmTotal,
        llmDone: 0,
      },
    });

    // Batch size 5
    const batchSize = 5;
    for (let i = 0; i < critical.length; i += batchSize) {
      const batch = critical.slice(i, i + batchSize);
      const items = batch.map(({ moveIndex }) => {
        const before = resultsByState[moveIndex];
        const after = resultsByState[moveIndex + 1];
        return {
          id: String(moveIndex + 1), // state index after move
          ply: moveIndex + 1,
          side: (before.turn === 'w' ? 'White' : 'Black') as 'White' | 'Black',
          playedSan: after.moveSan,
          evalBeforeCp: before.evalCpWhite,
          evalAfterCp: after.evalCpWhite,
          bestMoveUci: before.bestMoveUci,
          pvLines: (before.pvLines || []).map((l) => ({
            scoreCpWhite: l.scoreCpWhite,
            pvUci: l.pvUci,
          })),
          classification: after.classification,
        };
      });

      try {
        const resp = await generateCoachTips(items);
        for (const tip of resp) {
          const stateIndex = parseInt(tip.id, 10);
          if (!Number.isFinite(stateIndex)) continue;
          const existing = resultsByState[stateIndex];
          if (!existing) continue;
          resultsByState[stateIndex] = {
            ...existing,
            coachTip: tip.coachTip ?? existing.coachTip,
            whyBullets: tip.whyBullets ?? existing.whyBullets,
          };
        }
      } catch (e) {
        // If LLM fails, we still finish engine analysis
        set({
          analysisProgress: {
            ...get().analysisProgress,
            phase: 'done',
            message: 'Analysis complete (Coach Tips unavailable).',
            error: e instanceof Error ? e.message : 'Coach Tip generation failed',
          },
          analysisResultsByState: resultsByState,
        });
        return;
      }

      set({
        analysisProgress: {
          ...get().analysisProgress,
          llmDone: Math.min(get().analysisProgress.llmDone + batch.length, llmTotal),
        },
        analysisResultsByState: resultsByState,
      });
    }

    set({
      analysisResultsByState: resultsByState,
      analysisProgress: {
        ...get().analysisProgress,
        phase: 'done',
        message: 'Analysis complete',
        error: null,
      },
    });
    } catch (e) {
      set({
        analysisProgress: {
          phase: 'error',
          totalStates: get().analysisProgress.totalStates,
          analyzedStates: get().analysisProgress.analyzedStates,
          llmTotal: get().analysisProgress.llmTotal,
          llmDone: get().analysisProgress.llmDone,
          message: null,
          error: e instanceof Error ? e.message : 'Unexpected analysis error',
        },
      });
    }
  },
}));
