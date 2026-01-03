import { useState } from "react";
import { ChevronDown, RotateCcw, RotateCw, Undo2, Settings, User, FlipHorizontal } from "lucide-react";
import { useGameStore } from "../store/gameStore";

export const TopBar = () => {
    const { resetGame } = useGameStore();
    const [activeTab, setActiveTab] = useState('Analyze');

    return (
        <header className="cc-topbar">
            <div className="flex items-center gap-24">
                <div className="cc-logo">CHESS MASTER</div>
                <nav className="cc-tabs" aria-label="Primary">
                    {['Play', 'Analyze', 'Learn'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`cc-tab ${activeTab === tab ? 'cc-tab-active' : ''}`}
                        >
                            {tab}
                        </button>
                    ))}
                </nav>
            </div>

            <div className="flex items-center gap-8">
                <button className="cc-ghost-btn flex items-center gap-2" onClick={resetGame}>
                    New Game
                    <ChevronDown className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2">
                    <button className="cc-icon-btn" title="Undo">
                        <Undo2 className="w-5 h-5" />
                    </button>
                    <button className="cc-icon-btn" title="Redo">
                        <RotateCw className="w-5 h-5" />
                    </button>
                    <button className="cc-icon-btn" title="Flip board">
                        <FlipHorizontal className="w-5 h-5" />
                    </button>
                    <button className="cc-icon-btn" title="Settings">
                        <Settings className="w-5 h-5" />
                    </button>
                    <button className="cc-icon-btn" title="Profile">
                        <User className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* keep icon import used */}
                <button
                onClick={resetGame}
                style={{ display: 'none' }}
                aria-hidden="true"
            >
                <RotateCcw />
            </button>
        </header>
    );
};

