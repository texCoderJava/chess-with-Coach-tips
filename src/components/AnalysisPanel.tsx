import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { useGameStore } from "../store/gameStore";
import { BarChart3, Lightbulb, MoreHorizontal, Play as PlayIcon, ExternalLink } from "lucide-react";
import { generateCoachTips } from "../services/coachTipClient";

export const AnalysisPanel = () => {
    const { selectedStateIndex, analysisResultsByState, analysisProgress } = useGameStore();
    const [activeTab, setActiveTab] = useState('Analysis');
    const [tipLoading, setTipLoading] = useState(false);
    const [tipError, setTipError] = useState<string | null>(null);

    const result = analysisResultsByState[selectedStateIndex];

    const isEmpty = analysisProgress.phase === 'idle' || analysisProgress.totalStates === 0;

    const evalCp = result?.evalCpWhite ?? null;
    const evalValue = (evalCp ?? 0) / 100;
    const evalColor = evalCp != null && evalCp > 0 ? '#86c232' : evalCp != null && evalCp < 0 ? '#ef4444' : '#ffffff';
    // Calculate eval bar: centered at 50%, positive extends upward, negative extends downward
    const evalBarHeight = Math.min(Math.abs(evalValue) * 15, 50); // Max 50% in each direction
    const evalBarPosition = evalCp != null && evalCp > 0 
        ? (50 - evalBarHeight)  // Positive: bar starts above center, extends upward
        : evalCp != null && evalCp < 0 
            ? 50  // Negative: bar starts at center, extends downward
            : 50; // Neutral: at center

    const pvDisplay = useMemo(() => {
        if (isEmpty) return [];
        const fen = result?.fen;
        const lines = result?.pvLines ?? [];
        if (!fen || lines.length === 0) return [];
        return lines
            .slice()
            .sort((a, b) => a.multipv - b.multipv)
            .slice(0, 3)
            .map((line) => {
                const g = new Chess();
                try { g.load(fen); } catch { /* ignore */ }
                const sanMoves: string[] = [];
                for (const uci of line.pvUci.slice(0, 8)) {
                    const from = uci.slice(0, 2);
                    const to = uci.slice(2, 4);
                    const promo = uci.length >= 5 ? uci[4] : undefined;
                    try {
                        const mv = g.move({ from, to, promotion: promo as any });
                        if (!mv) break;
                        sanMoves.push(mv.san);
                    } catch {
                        // PV move may be illegal in this reconstructed position; stop rendering further PV moves
                        break;
                    }
                }
                return {
                    multipv: line.multipv,
                    scoreCpWhite: line.scoreCpWhite,
                    pvSan: sanMoves.join(' '),
                    bestMoveSan: sanMoves[0] ?? null,
                };
            });
    }, [isEmpty, result?.fen, result?.pvLines]);

    const getEvalText = (ev: number) => {
        if (ev > 3) return "White is winning";
        if (ev < -3) return "Black is winning";
        if (Math.abs(ev) < 0.5) return "Equal position";
        return ev > 0 ? "White has an edge" : "Black has an edge";
    };

    const isDone = analysisProgress.phase === 'done';

    // Lazy-load Coach Tip on demand (tab click), cache into zustand store
    useEffect(() => {
        if (activeTab !== "Coach's Tip") return;
        if (!isDone) return;
        if (selectedStateIndex <= 0) return; // no move at initial position

        const after = analysisResultsByState[selectedStateIndex];
        if (!after) return;
        if (after.coachTip) return; // already cached
        if (tipLoading) return;

        const before = analysisResultsByState[selectedStateIndex - 1];
        if (!before) return;

        setTipError(null);
        setTipLoading(true);

        const items = [
            {
                id: String(selectedStateIndex),
                ply: selectedStateIndex,
                side: (before.turn === 'w' ? 'White' : 'Black') as 'White' | 'Black',
                playedSan: after.moveSan,
                evalBeforeCp: before.evalCpWhite ?? null,
                evalAfterCp: after.evalCpWhite ?? null,
                bestMoveUci: before.bestMoveUci ?? null,
                pvLines: (before.pvLines || []).map((l) => ({
                    scoreCpWhite: l.scoreCpWhite,
                    pvUci: l.pvUci,
                })),
                classification: after.classification,
            },
        ];

        generateCoachTips(items)
            .then((resp) => {
                const tip = resp?.[0];
                if (!tip) return;
                useGameStore.setState((s) => {
                    const existing = s.analysisResultsByState[selectedStateIndex];
                    if (!existing) return s;
                    return {
                        ...s,
                        analysisResultsByState: {
                            ...s.analysisResultsByState,
                            [selectedStateIndex]: {
                                ...existing,
                                coachTip: tip.coachTip ?? existing.coachTip,
                                whyBullets: tip.whyBullets ?? existing.whyBullets,
                            },
                        },
                    };
                });
            })
            .catch((e) => {
                setTipError(e instanceof Error ? e.message : 'Failed to load coach tip');
            })
            .finally(() => {
                setTipLoading(false);
            });
    }, [activeTab, isDone, selectedStateIndex, analysisResultsByState, tipLoading]);

    if (isEmpty) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-center px-6" style={{ backgroundColor: '#312e2b' }}>
                <Lightbulb className="w-12 h-12 mb-4" style={{ color: '#bebebe', opacity: 0.3 }} />
                <p style={{ color: '#bebebe', fontSize: '14px' }}>Upload a PGN and click Analyze to see engine feedback.</p>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col" style={{ backgroundColor: '#312e2b' }}>
            <div className="cc-panel-header">
                <div className="cc-panel-title">
                    <BarChart3 className="w-5 h-5" style={{ color: 'rgba(255,255,255,0.75)' }} />
                    <span>Analysis</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="cc-subtabs">
                        {['Analysis', "Why?", "Coach's Tip"].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`cc-subtab ${activeTab === tab ? 'cc-subtab-active' : ''}`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                    <button className="cc-icon-btn" title="Menu" style={{ width: 34, height: 30 }}>
                        <MoreHorizontal className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {activeTab === 'Analysis' && (
                    <div className="p-4 space-y-4">
                        {/* Evaluation Bar */}
                        <div className="flex items-start gap-4 mb-6">
                            {/* Vertical Eval Bar */}
                            <div className="w-6 h-64 rounded relative overflow-hidden flex-shrink-0" style={{ backgroundColor: '#262421', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                                <div
                                    className="absolute w-full rounded transition-all"
                                    style={{
                                        height: `${evalBarHeight}%`,
                                        top: `${evalBarPosition}%`,
                                        backgroundColor: evalColor,
                                        minHeight: '4px'
                                    }}
                                />
                            </div>
                            {/* Eval Info */}
                            <div className="flex-1">
                                <div className="text-4xl font-bold mb-1" style={{ color: evalColor }}>
                                    {evalCp != null && evalCp > 0 ? '+' : ''}{evalValue.toFixed(2)}
                                </div>
                                <div className="text-sm mb-4" style={{ color: '#bebebe' }}>
                                    {getEvalText(evalValue)}
                                </div>
                                <div className="flex items-center justify-between text-xs" style={{ color: 'rgba(255,255,255,0.70)' }}>
                                    <div>Stockfish (depth {result?.depth ?? '—'})</div>
                                    <div>{analysisProgress.phase === 'engine' ? '…' : 'OK'}</div>
                                </div>
                            </div>
                        </div>

                        {/* Top Candidate Moves */}
                        <div className="mb-4">
                            <div className="text-xs uppercase tracking-wider mb-3 font-semibold" style={{ color: '#bebebe' }}>
                                Top Moves
                            </div>
                            <div className="space-y-2">
                                {pvDisplay.map((candidate, i) => (
                                    <div
                                        key={i}
                                        className="cc-candidate-row"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-semibold text-sm" style={{ color: '#ffffff' }}>
                                                    {i + 1}. {candidate.bestMoveSan || '—'}
                                                </span>
                                                <span className="text-sm font-semibold" style={{ color: '#86c232' }}>
                                                    {(candidate.scoreCpWhite / 100).toFixed(2)}
                                                </span>
                                            </div>
                                            <div className="cc-evalbar" aria-hidden="true">
                                                <div style={{ width: `${Math.min(100, Math.max(6, Math.abs(candidate.scoreCpWhite) / 6))}%` }} />
                                            </div>
                                        </div>
                                        <button className="cc-icon-btn" title="Play this move" style={{ width: 34, height: 30 }}>
                                            <PlayIcon className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Principal Variation */}
                        <div>
                            <div className="text-xs uppercase tracking-wider mb-2 font-semibold" style={{ color: '#bebebe' }}>
                                Principal Variation
                            </div>
                            <div className="p-3 rounded text-sm font-mono" style={{ 
                                backgroundColor: '#262421',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                color: '#ffffff'
                            }}>
                                {pvDisplay[0]?.pvSan || 'No variation available'}
                            </div>
                        </div>

                        {/* Why this move? (like Chess.com section inside Analysis) */}
                        <div className="mt-2">
                            <div className="cc-panel-header" style={{ padding: '10px 12px', borderRadius: 10 }}>
                                <div className="cc-panel-title" style={{ fontSize: 14 }}>
                                    <span style={{ color: 'rgba(255,255,255,0.9)' }}>Why this move?</span>
                                </div>
                            </div>
                            <div className="p-3" style={{ color: 'rgba(255,255,255,0.78)' }}>
                                {isDone ? (
                                    <>
                                        <div className="text-sm" style={{ marginBottom: 8 }}>
                                            <span style={{ color: 'rgba(255,255,255,0.6)' }}>Move: </span>
                                            <span style={{ fontWeight: 700 }}>{result?.moveSan || '—'}</span>
                                            {result?.classification ? <span style={{ marginLeft: 8, color: 'rgba(255,255,255,0.6)' }}>• {result.classification}</span> : null}
                                        </div>
                                        <div className="space-y-2">
                                            {(result?.whyBullets ?? []).slice(0, 3).map((b, idx) => (
                                                <div key={idx} className="text-sm">
                                                    <span style={{ color: 'rgba(255,255,255,0.55)' }}>{idx + 1}. </span>
                                                    {b}
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>
                                        {analysisProgress.phase === 'engine' || analysisProgress.phase === 'llm' ? 'Generating insights…' : 'Run analysis to see why.'}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "Why?" && (
                    <div className="p-4 space-y-4">
                        <div>
                            <div className="text-sm mb-3" style={{ color: '#ffffff' }}>
                                <span style={{ color: '#bebebe' }}>Your move: </span>
                                <span className="font-semibold">{result?.moveSan || '—'}</span>
                                {result?.classification === 'blunder' && <span style={{ color: '#ef4444' }}> (??)</span>}
                                {result?.classification === 'mistake' && <span style={{ color: '#ef4444' }}> (?)</span>}
                                {result?.classification === 'inaccuracy' && <span style={{ color: '#f59e0b' }}> (!)</span>}
                            </div>
                            <div className="text-sm mb-4" style={{ color: '#ffffff' }}>
                                <span style={{ color: '#bebebe' }}>Best line: </span>
                                <span className="font-semibold" style={{ color: '#86c232' }}>{pvDisplay[0]?.pvSan || '—'}</span>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {(isDone ? (result?.whyBullets ?? []) : []).slice(0, 3).map((b, idx) => (
                                <div key={idx} className="p-3 rounded border-l-4" style={{ borderLeftColor: '#86c232', backgroundColor: 'rgba(134, 194, 50, 0.08)' }}>
                                    <div className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                                        {idx + 1}. {b}
                                    </div>
                                </div>
                            ))}
                            {!isDone && (
                                <div className="text-sm" style={{ color: '#bebebe' }}>
                                    Finish analysis to see “Why?” details.
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button className="text-xs flex items-center gap-1 px-3 py-1.5 rounded transition-colors" style={{
                                color: '#86c232',
                                border: '1px solid rgba(134, 194, 50, 0.3)'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(134, 194, 50, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <ExternalLink className="w-3 h-3" />
                                Similar puzzles
                            </button>
                            <button className="text-xs flex items-center gap-1 px-3 py-1.5 rounded transition-colors" style={{
                                color: '#86c232',
                                border: '1px solid rgba(134, 194, 50, 0.3)'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(134, 194, 50, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <ExternalLink className="w-3 h-3" />
                                Practice theme
                            </button>
                        </div>
                    </div>
                )}

                {activeTab === "Coach's Tip" && (
                    <div className="p-4">
                        <div className="p-4 rounded mb-4" style={{
                            backgroundColor: 'rgba(245, 158, 11, 0.1)',
                            border: '1px solid rgba(245, 158, 11, 0.3)'
                        }}>
                            <div className="flex items-start gap-3">
                                <Lightbulb className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: '#f59e0b' }} />
                                <div>
                                    <div className="text-sm font-semibold mb-2" style={{ color: '#f59e0b' }}>
                                        Coach's Tip
                                    </div>
                                    <div className="text-sm leading-relaxed" style={{ color: '#ffffff' }}>
                                        {!isDone ? (
                                            "Coach tips appear after analysis completes."
                                        ) : tipLoading ? (
                                            "Generating a coach tip…"
                                        ) : tipError ? (
                                            tipError
                                        ) : (
                                            result?.coachTip || "No coach tip for this move."
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button className="text-xs flex items-center gap-1 px-3 py-1.5 rounded transition-colors" style={{
                                color: '#86c232',
                                border: '1px solid rgba(134, 194, 50, 0.3)'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(134, 194, 50, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <ExternalLink className="w-3 h-3" />
                                Similar puzzles
                            </button>
                            <button className="text-xs flex items-center gap-1 px-3 py-1.5 rounded transition-colors" style={{
                                color: '#86c232',
                                border: '1px solid rgba(134, 194, 50, 0.3)'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(134, 194, 50, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <ExternalLink className="w-3 h-3" />
                                Practice theme
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
