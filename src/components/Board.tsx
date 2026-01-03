import { useLayoutEffect, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import { useGameStore } from "../store/gameStore";

export const Board = () => {
    const { fen, makeMove, lastMove, selectedStateIndex, analysisResultsByState } = useGameStore();
    const bestMoveUci = analysisResultsByState[selectedStateIndex]?.bestMoveUci ?? null;
    const containerRef = useRef<HTMLDivElement>(null);
    const [boardPx, setBoardPx] = useState<number>(640);

    const onDrop = (sourceSquare: string, targetSquare: string) => {
        return makeMove(sourceSquare, targetSquare);
    };

    // Custom colors for squares
    const customSquareStyles = {
        ...(lastMove && (lastMove as any).from && (lastMove as any).to && {
            [(lastMove as any).from]: { backgroundColor: 'rgba(255, 255, 0, 0.35)' },
            [(lastMove as any).to]: { backgroundColor: 'rgba(255, 255, 0, 0.35)' }
        }),
        ...(bestMoveUci && {
            [bestMoveUci.slice(0, 2)]: { backgroundColor: 'rgba(134, 194, 50, 0.25)' },
        }),
    };

    useLayoutEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const update = () => {
            const rect = el.getBoundingClientRect();
            const next = Math.floor(Math.min(rect.width, rect.height));
            if (Number.isFinite(next) && next > 200) setBoardPx(next);
        };

        update();
        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => update());
            ro.observe(el);
        }
        window.addEventListener('resize', update);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', update);
        };
    }, []);

    return (
        <div ref={containerRef} className="w-full h-full flex items-center justify-center">
            <Chessboard
                position={fen}
                onPieceDrop={onDrop}
                boardOrientation="white"
                boardWidth={boardPx}
                customBoardStyle={{
                    borderRadius: "4px",
                    boxShadow: 'none'
                }}
                customDarkSquareStyle={{ backgroundColor: "#769656" }} // Green (like Chess.com)
                customLightSquareStyle={{ backgroundColor: "#eeeed2" }} // Light beige (like Chess.com)
                customSquareStyles={customSquareStyles}
                animationDuration={200}
            />
        </div>
    );
};
