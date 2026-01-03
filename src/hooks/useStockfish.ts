import { useEffect } from 'react';

import type { PvLine } from '../store/gameStore';

type AnalyzeFenArgs = {
    fen: string;
    depth: number;
    multiPv: number;
    timeoutMs: number;
};

export type AnalyzeFenResult = {
    depth: number | null;
    scoreCpWhite: number | null;
    bestMoveUci: string | null;
    pvLines: PvLine[];
};

type Job = {
    args: AnalyzeFenArgs;
    resolve: (res: AnalyzeFenResult) => void;
    reject: (err: Error) => void;
};

let worker: Worker | null = null;
let workerReadyPromise: Promise<void> | null = null;
let jobQueue: Job[] = [];
let isRunningJob = false;

function fenTurn(fen: string): 'w' | 'b' {
    const parts = fen.split(' ');
    const t = parts[1];
    return t === 'b' ? 'b' : 'w';
}

function ensureWorkerReady(): Promise<void> {
    if (workerReadyPromise) return workerReadyPromise;

    workerReadyPromise = new Promise<void>((resolve) => {
        worker = new Worker('/stockfish.js');
        const w = worker;

        const onMessage = (event: MessageEvent) => {
            const line = String(event.data ?? '');
            // Wait for uciok + readyok
            if (line === 'uciok') {
                w.postMessage('isready');
            } else if (line === 'readyok') {
                w.removeEventListener('message', onMessage);
                resolve();
            }
        };

        w.addEventListener('message', onMessage);
        w.postMessage('uci');
    });

    return workerReadyPromise;
}

function parseInfoLine(line: string) {
    // Expected shape: info depth D multipv K score cp S pv e2e4 e7e5 ...
    if (!line.startsWith('info')) return null;
    if (!line.includes(' pv ')) return null;
    const parts = line.trim().split(/\s+/g);

    const depthIdx = parts.indexOf('depth');
    const multipvIdx = parts.indexOf('multipv');
    const scoreCpIdx = parts.indexOf('cp');
    const scoreMateIdx = parts.indexOf('mate');
    const pvIdx = parts.indexOf('pv');
    if (pvIdx === -1) return null;

    const depth = depthIdx !== -1 ? Number(parts[depthIdx + 1]) : null;
    const multipv = multipvIdx !== -1 ? Number(parts[multipvIdx + 1]) : 1;

    let scoreCp: number | null = null;
    if (scoreCpIdx !== -1) scoreCp = Number(parts[scoreCpIdx + 1]);
    if (scoreMateIdx !== -1) {
        // Mate scores are treated as very large centipawn values for sorting.
        const mate = Number(parts[scoreMateIdx + 1]);
        if (Number.isFinite(mate)) scoreCp = mate > 0 ? 100000 : -100000;
    }

    const pvUci = parts.slice(pvIdx + 1).filter(Boolean);

    if (!Number.isFinite(multipv) || multipv < 1) return null;
    return {
        depth: Number.isFinite(depth as number) ? (depth as number) : null,
        multipv,
        scoreCp,
        pvUci,
    };
}

async function runNextJob() {
    if (isRunningJob) return;
    const next = jobQueue.shift();
    if (!next) return;

    isRunningJob = true;
    try {
        await ensureWorkerReady();
        if (!worker) throw new Error('Stockfish worker not initialized');

        const { fen, depth, multiPv, timeoutMs } = next.args;
        const turn = fenTurn(fen);

        const pvByMultipv = new Map<number, PvLine>();
        let bestScoreCpWhite: number | null = null;
        let bestMoveUci: string | null = null;
        let bestDepth: number | null = null;

        // Configure MultiPV for this run
        worker.postMessage(`setoption name MultiPV value ${multiPv}`);
        worker.postMessage('isready');

        let done = false;
        let timeoutHandle: number | null = null;

        const finish = () => {
            if (done) return;
            done = true;
            if (timeoutHandle) window.clearTimeout(timeoutHandle);
            worker?.postMessage('stop');
            const pvLines = Array.from(pvByMultipv.values()).sort((a, b) => a.multipv - b.multipv);
            next.resolve({
                depth: bestDepth,
                scoreCpWhite: bestScoreCpWhite,
                bestMoveUci,
                pvLines,
            });
        };

        const onMessage = (event: MessageEvent) => {
            const line = String(event.data ?? '');

            if (line.startsWith('bestmove')) {
                // bestmove e2e4 ponder ...
                const parts = line.split(/\s+/g);
                const bm = parts[1];
                if (bm && bm !== '(none)') bestMoveUci = bm;
                finish();
                return;
            }

            const parsed = parseInfoLine(line);
            if (!parsed) return;

            const { multipv, scoreCp, pvUci: pv } = parsed;
            const parsedDepth = parsed.depth;

            // Normalize score to White perspective assuming stockfish.js score is relative to side-to-move
            let scoreCpWhite: number | null = scoreCp;
            if (scoreCpWhite != null && turn === 'b') scoreCpWhite = -scoreCpWhite;

            const pvLine: PvLine = {
                multipv,
                depth: parsedDepth ?? 0,
                scoreCpWhite: scoreCpWhite ?? 0,
                pvUci: pv,
            };

            pvByMultipv.set(multipv, pvLine);

            if (multipv === 1) {
                bestDepth = parsedDepth ?? bestDepth;
                bestScoreCpWhite = scoreCpWhite ?? bestScoreCpWhite;
                if (pv.length > 0) bestMoveUci = pv[0];
            }

            // If we already reached requested depth on multipv=1, we can finish early
            if (multipv === 1 && parsedDepth != null && parsedDepth >= depth) {
                // Let bestmove come through if it arrives quickly, otherwise stop now.
                finish();
            }
        };

        worker.addEventListener('message', onMessage);

        timeoutHandle = window.setTimeout(() => {
            finish();
        }, timeoutMs);

        worker.postMessage(`position fen ${fen}`);
        // multipv is set via setoption; keep go simple for compatibility
        worker.postMessage(`go depth ${depth}`);

        // Ensure cleanup after resolve/reject
        const originalResolve = next.resolve;
        const originalReject = next.reject;
        next.resolve = (r) => {
            worker?.removeEventListener('message', onMessage);
            originalResolve(r);
        };
        next.reject = (e) => {
            worker?.removeEventListener('message', onMessage);
            originalReject(e);
        };
    } catch (e) {
        next.reject(e instanceof Error ? e : new Error('Stockfish job failed'));
    } finally {
        isRunningJob = false;
        // Continue queue
        void runNextJob();
    }
}

export function analyzeFen(args: AnalyzeFenArgs): Promise<AnalyzeFenResult> {
    return new Promise((resolve, reject) => {
        jobQueue.push({ args, resolve, reject });
        void runNextJob();
    });
}

// Optional hook: ensure the worker spins up early in the app lifecycle
export const useStockfish = () => {
    useEffect(() => {
        void ensureWorkerReady();
    }, []);
    return null;
};
