import { useEffect } from 'react';
import { Board } from './components/Board';
import { Sidebar } from './components/Sidebar';
import { AnalysisPanel } from './components/AnalysisPanel';
import { TopBar } from './components/TopBar';
import { BoardControls } from './components/BoardControls';
import { useStockfish } from './hooks/useStockfish';
import { useGameStore } from './store/gameStore';

function App() {
    useStockfish(); // Initialize engine

    useEffect(() => {
        // Load previously saved game if needed, or init logic
        localStorage.getItem('chess_games');
        // We don't auto-load the last game by default to avoid confusion, but we could.
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            // Don’t hijack typing in inputs/textarea or contenteditable
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;

            const state = useGameStore.getState();
            const lastIndex = Math.max(0, state.stateFens.length - 1);

            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                state.selectStateIndex(Math.max(0, state.selectedStateIndex - 1));
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                state.selectStateIndex(Math.min(lastIndex, state.selectedStateIndex + 1));
            } else if (e.key === 'Home') {
                e.preventDefault();
                state.selectStateIndex(0);
            } else if (e.key === 'End') {
                e.preventDefault();
                state.selectStateIndex(lastIndex);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div className="h-screen w-screen overflow-hidden flex flex-col" style={{ backgroundColor: '#262421' }}>
            {/* Top Bar - Fixed 56px */}
            <TopBar />

            {/* Main Game Area */}
            <main className="flex-1 flex flex-row overflow-hidden min-h-0" style={{ display: 'flex', flexDirection: 'row', flexWrap: 'nowrap', padding: '18px', gap: '18px', alignItems: 'flex-start' }}>
                {/* Left Rail: Moves + Controls (280-320px) */}
                <div className="flex flex-col" style={{ width: '320px', flexShrink: 0, height: 'calc(100vh - 56px - 36px)' }}>
                    <div className="h-full glass-panel overflow-hidden">
                        <Sidebar />
                    </div>
                </div>

                {/* Center: Board Focus */}
                <div className="flex-1 flex flex-col items-center justify-start gap-10" style={{ minWidth: 0, flexShrink: 1, paddingTop: 10 }}>
                    {/* Board */}
                    <div
                        className="aspect-square select-none overflow-hidden"
                        style={{
                            flexShrink: 0,
                            width: 'clamp(520px, 72vh, 700px)',
                            height: 'clamp(520px, 72vh, 700px)',
                            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.55)',
                            borderRadius: 10,
                        }}
                    >
                        <Board />
                    </div>
                    
                    {/* Board Controls Strip */}
                    <div style={{ flexShrink: 0, width: 'clamp(520px, 72vh, 700px)' }}>
                        <BoardControls />
                    </div>
                </div>

                {/* Right Panel: Engine + Coach (360-420px) */}
                <div className="flex flex-col" style={{ width: '420px', flexShrink: 0, height: 'calc(100vh - 56px - 36px)' }}>
                    <div className="h-full glass-panel overflow-hidden">
                        <AnalysisPanel />
                    </div>
                </div>
            </main>
        </div>
    );
}

export default App;
