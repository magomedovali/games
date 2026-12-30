import { useEffect, useRef } from "react";
import { startGame, stopGame } from "@/game/boot";

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !overlay) return;
    startGame(canvas, overlay);
    return () => stopGame();
  }, []);

  return (
    <main id="game-root">
      <canvas id="game-canvas" ref={canvasRef} aria-label="Трёхмерный шутер Последний двор" />
      <div id="ui-overlay" ref={overlayRef} />
    </main>
  );
}
