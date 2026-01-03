import { useState } from "react";
import { SkipBack, Rewind, Play, FastForward, SkipForward } from "lucide-react";
import { useGameStore } from "../store/gameStore";

export const BoardControls = () => {
    const [showBestLine, setShowBestLine] = useState(false);
    const [showThreats, setShowThreats] = useState(false);
    const { selectedStateIndex, stateFens, selectStateIndex } = useGameStore();

    const lastIndex = Math.max(0, stateFens.length - 1);
    const canBack = selectedStateIndex > 0;
    const canFwd = selectedStateIndex < lastIndex;

    return (
        <div className="cc-board-strip flex flex-col gap-2 px-4 py-3">
            {/* Navigation Controls */}
            <div className="flex items-center justify-center gap-2">
                <button
                    className="cc-icon-btn"
                    title="First move"
                    disabled={!canBack}
                    style={{ opacity: canBack ? 1 : 0.4, cursor: canBack ? 'pointer' : 'not-allowed' }}
                    onClick={() => selectStateIndex(0)}
                >
                    <SkipBack className="w-4 h-4" />
                </button>
                <button
                    className="cc-icon-btn"
                    title="Previous move"
                    disabled={!canBack}
                    style={{ opacity: canBack ? 1 : 0.4, cursor: canBack ? 'pointer' : 'not-allowed' }}
                    onClick={() => selectStateIndex(selectedStateIndex - 1)}
                >
                    <Rewind className="w-4 h-4" />
                </button>
                <button
                    className="cc-icon-btn cc-play"
                    title="Play/Pause (not implemented)"
                    style={{ width: 40, height: 34, opacity: 0.6, cursor: 'not-allowed' }}
                    disabled
                >
                    <Play className="w-4 h-4" />
                </button>
                <button
                    className="cc-icon-btn"
                    title="Next move"
                    disabled={!canFwd}
                    style={{ opacity: canFwd ? 1 : 0.4, cursor: canFwd ? 'pointer' : 'not-allowed' }}
                    onClick={() => selectStateIndex(selectedStateIndex + 1)}
                >
                    <FastForward className="w-4 h-4" />
                </button>
                <button
                    className="cc-icon-btn"
                    title="Last move"
                    disabled={!canFwd}
                    style={{ opacity: canFwd ? 1 : 0.4, cursor: canFwd ? 'pointer' : 'not-allowed' }}
                    onClick={() => selectStateIndex(lastIndex)}
                >
                    <SkipForward className="w-4 h-4" />
                </button>
            </div>

            {/* Toggles */}
            <div className="flex items-center justify-between px-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    <input
                        type="checkbox"
                        checked={showBestLine}
                        onChange={(e) => setShowBestLine(e.target.checked)}
                        className="w-3.5 h-3.5 rounded cursor-pointer"
                        style={{ accentColor: '#86c232' }}
                    />
                    <span className="text-xs">Show best moves</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    <input
                        type="checkbox"
                        checked={showThreats}
                        onChange={(e) => setShowThreats(e.target.checked)}
                        className="w-3.5 h-3.5 rounded cursor-pointer"
                        style={{ accentColor: '#86c232' }}
                    />
                    <span className="text-xs">Show threats</span>
                </label>
            </div>
        </div>
    );
};

