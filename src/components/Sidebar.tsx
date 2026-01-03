import { useMemo, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { Play, FileText, Share2, XCircle, AlertTriangle, Sparkles, ListOrdered, MoreHorizontal, Users, BookOpen } from "lucide-react";
import { PgnUpload } from "./PgnUpload";

export const Sidebar = () => {
    const { history, selectStateIndex, selectedStateIndex, analysisResultsByState, analysisProgress, analyzePgnGame } = useGameStore();
    const [activeTab, setActiveTab] = useState('Moves');

    const moveQualities = useMemo(() => {
        // stateIndex = ply index; moveIndex = stateIndex-1
        const q: Array<string | null> = new Array(history.length).fill(null);
        for (let stateIndex = 1; stateIndex <= history.length; stateIndex++) {
            const r = analysisResultsByState[stateIndex];
            if (r?.classification) q[stateIndex - 1] = r.classification;
        }
        return q;
    }, [analysisResultsByState, history.length]);

    const getQualityIcon = (quality: string | null) => {
        if (!quality) return null;
        const iconClass = "w-3 h-3";
        switch (quality) {
            case 'brilliant':
                return <Sparkles className={iconClass} style={{ color: '#f59e0b' }} />;
            case 'mistake':
                return <XCircle className={iconClass} style={{ color: '#ef4444' }} />;
            case 'inaccuracy':
                return <AlertTriangle className={iconClass} style={{ color: '#f59e0b' }} />;
            case 'blunder':
                return <XCircle className={iconClass} style={{ color: '#ef4444' }} />;
            case 'good':
                return null;
            default:
                return null;
        }
    };

    return (
        <div className="flex flex-col h-full" style={{ backgroundColor: '#312e2b' }}>
            <div className="cc-panel-header">
                <div className="cc-panel-title">
                    <ListOrdered className="w-5 h-5" style={{ color: 'rgba(255,255,255,0.75)' }} />
                    <span>Moves</span>
                </div>
                <button className="cc-icon-btn" title="Menu" style={{ width: 34, height: 30 }}>
                    <MoreHorizontal className="w-5 h-5" />
                </button>
            </div>

            <div className="px-3 pt-2">
                <div className="cc-subtabs">
                    {[
                        { key: 'Moves', label: 'Moves', icon: ListOrdered },
                        { key: 'Chat', label: 'Chat', icon: Users },
                        { key: 'Opening', label: 'Opening', icon: BookOpen },
                    ].map(({ key, label, icon: Icon }) => (
                        <button
                            key={key}
                            onClick={() => setActiveTab(key)}
                            className={`cc-subtab ${activeTab === key ? 'cc-subtab-active' : ''}`}
                        >
                            <span className="inline-flex items-center gap-2">
                                <Icon className="w-4 h-4" />
                                {label}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Move List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {activeTab === 'Moves' && (
                    <div className="p-3">
                        {history.length === 0 ? (
                            <div className="text-center py-12" style={{ color: '#bebebe', fontSize: '14px' }}>
                                No moves yet
                            </div>
                        ) : (
                            <div className="space-y-0.5">
                                {Array.from({ length: Math.ceil(history.length / 2) }).map((_, i) => {
                                    const whiteMove = history[i * 2];
                                    const blackMove = history[i * 2 + 1];
                                    const whiteQuality = moveQualities[i * 2] ?? null;
                                    const blackQuality = moveQualities[i * 2 + 1] ?? null;
                                    const whiteStateIndex = i * 2 + 1;
                                    const blackStateIndex = i * 2 + 2;
                                    const isWhiteSelected = selectedStateIndex === whiteStateIndex;
                                    const isBlackSelected = selectedStateIndex === blackStateIndex;
                                    const isCurrentMove = isWhiteSelected || isBlackSelected;

                                    return (
                                        <div
                                            key={i}
                                            className={`cc-move-row ${isCurrentMove ? 'cc-move-row-active' : ''}`}
                                        >
                                            <span className="cc-move-num">
                                                {i + 1}.
                                            </span>
                                            <button
                                                className="flex items-center gap-1 flex-1 text-left"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: 0,
                                                    cursor: 'pointer',
                                                    color: '#ffffff',
                                                    opacity: isWhiteSelected ? 1 : 0.95,
                                                }}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    selectStateIndex(whiteStateIndex);
                                                }}
                                                title="Go to White move"
                                            >
                                                <span className="font-semibold" style={{ color: '#ffffff' }}>{whiteMove}</span>
                                                {getQualityIcon(whiteQuality)}
                                            </button>
                                            {blackMove && (
                                                <button
                                                    className="flex items-center gap-1 flex-1 text-left"
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        padding: 0,
                                                        cursor: 'pointer',
                                                        color: 'rgba(255,255,255,0.70)',
                                                        opacity: isBlackSelected ? 1 : 0.9,
                                                    }}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        selectStateIndex(blackStateIndex);
                                                    }}
                                                    title="Go to Black move"
                                                >
                                                    <span className="font-semibold" style={{ color: 'rgba(255,255,255,0.70)' }}>{blackMove}</span>
                                                    {getQualityIcon(blackQuality)}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
                {activeTab === 'Chat' && (
                    <div className="p-4 text-center" style={{ color: '#bebebe', fontSize: '14px' }}>
                        Chat feature coming soon
                    </div>
                )}
                {activeTab === 'Opening' && (
                    <div className="p-4">
                        <div className="text-sm mb-2" style={{ color: '#bebebe' }}>Ruy Lopez: Morphy Defense (C77)</div>
                        <div className="text-xs" style={{ color: '#bebebe', opacity: 0.7 }}>
                            {history.length > 0 ? '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6' : 'No opening detected yet'}
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            <div className="border-t p-4 space-y-2" style={{ borderColor: 'rgba(255, 255, 255, 0.1)' }}>
                <PgnUpload />
                <button 
                    onClick={() => {
                        void analyzePgnGame();
                    }}
                    className="btn btn-primary w-full justify-center py-2.5 text-sm"
                >
                    <Play className="w-4 h-4 fill-current" />
                    {analysisProgress.phase === 'engine' || analysisProgress.phase === 'llm' ? 'Analyzing…' : 'Analyze'}
                </button>
                {(analysisProgress.phase === 'engine' || analysisProgress.phase === 'llm') && (
                    <div className="text-xs" style={{ color: '#bebebe' }}>
                        {analysisProgress.message || 'Working…'} {analysisProgress.analyzedStates}/{analysisProgress.totalStates}
                    </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                    <button className="px-3 py-2 text-sm rounded transition-colors" style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        color: '#bebebe',
                        border: '1px solid rgba(255, 255, 255, 0.1)'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'}
                    >
                        Review mistakes
                    </button>
                    <button className="px-3 py-2 text-sm rounded transition-colors flex items-center justify-center gap-1" style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        color: '#bebebe',
                        border: '1px solid rgba(255, 255, 255, 0.1)'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'}
                    >
                        <FileText className="w-3 h-3" />
                        Export PGN
                    </button>
                </div>
                <button className="w-full px-3 py-2 text-sm rounded transition-colors flex items-center justify-center gap-1" style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: '#bebebe',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'}
                >
                    <Share2 className="w-3 h-3" />
                    Share Link
                </button>
            </div>
        </div>
    );
};
