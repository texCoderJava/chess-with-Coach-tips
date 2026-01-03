import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useGameStore } from "../store/gameStore";

export const PgnUpload = () => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const { loadGame, analyzePgnGame } = useGameStore();

    const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const text = await file.text();
            // Load the game from PGN
            loadGame(text);

            // Kick off whole-game analysis (async)
            setTimeout(() => {
                analyzePgnGame().catch((e) => {
                    console.error("Analysis failed:", e);
                    alert("Analysis failed. Check console/server logs.");
                });
            }, 50);
        } catch (error) {
            console.error("Error loading PGN:", error);
            alert("Failed to load PGN file. Please check the format.");
        } finally {
            setIsUploading(false);
            // Reset file input
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <>
            <input
                ref={fileInputRef}
                type="file"
                accept=".pgn,.txt"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
            />
            <button
                onClick={handleClick}
                disabled={isUploading}
                className="px-3 py-2 text-sm rounded transition-colors flex items-center justify-center gap-1 w-full"
                style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: '#bebebe',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    opacity: isUploading ? 0.5 : 1
                }}
                onMouseEnter={(e) => {
                    if (!isUploading) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                }}
                onMouseLeave={(e) => {
                    if (!isUploading) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                }}
            >
                <Upload className="w-3 h-3" />
                {isUploading ? 'Uploading...' : 'Upload PGN'}
            </button>
        </>
    );
};

