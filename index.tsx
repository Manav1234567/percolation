/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

type TilingMode = 'square' | 'triangular' | 'hexagonal';

// Cell interface for bond percolation model
interface Cell {
    // Random values for gate generation
    bottom?: number;
    right?: number;
    bottom_right?: number; // For triangular and hex "SE" bond
    bottom_left?: number;  // For hex "SW" bond

    // Gate open/closed state
    top_open: boolean;
    right_open: boolean;
    bottom_open: boolean;
    left_open: boolean;
    top_right_open: boolean;
    bottom_right_open: boolean;
    top_left_open: boolean;
    bottom_left_open: boolean;

    color: string;
}

// Generates a pleasant random color
const getRandomColor = () => {
    const r = Math.floor(56 + Math.random() * 200);
    const g = Math.floor(56 + Math.random() * 200);
    const b = Math.floor(56 + Math.random() * 200);
    return `rgb(${r}, ${g}, ${b})`;
};

const App = () => {
    // State for sliders and controls
    const [gridSize, setGridSize] = useState(100);
    const [probability, setProbability] = useState(0.5);
    const [seed, setSeed] = useState(0);
    const [showOutlines, setShowOutlines] = useState(true);
    const [tilingMode, setTilingMode] = useState<TilingMode>('square');

    const [cells, setCells] = useState<Cell[][]>([]);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Main effect to run the simulation logic based on the tiling mode
    useEffect(() => {
        const newCells: Cell[][] = Array.from({ length: gridSize }, (_, r) =>
            Array.from({ length: gridSize }, (_, c) => ({
                // Add bonds based on tiling mode
                right: Math.random(),
                bottom: tilingMode !== 'hexagonal' ? Math.random() : undefined,
                bottom_right: tilingMode !== 'square' ? Math.random() : undefined,
                bottom_left: tilingMode === 'hexagonal' ? Math.random() : undefined,
                
                // Gate states initialized to closed
                top_open: false, right_open: false, bottom_open: false, left_open: false,
                top_right_open: false, bottom_right_open: false, top_left_open: false, bottom_left_open: false,
                color: '#ffffff',
            }))
        );

        // --- Gate Opening Logic ---
        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                // Standard right gate (all modes)
                if (newCells[r][c].right! < probability) {
                    const neighborC = (c + 1) % gridSize;
                    newCells[r][c].right_open = true;
                    newCells[r][neighborC].left_open = true;
                }

                if (tilingMode === 'square' || tilingMode === 'triangular') {
                    // Bottom gate for square and triangular
                    if (newCells[r][c].bottom! < probability) {
                        const neighborR = (r + 1) % gridSize;
                        newCells[r][c].bottom_open = true;
                        newCells[neighborR][c].top_open = true;
                    }
                }
                
                if (tilingMode === 'triangular') {
                    // Diagonal gate for triangular
                    if (newCells[r][c].bottom_right! < probability) {
                        const neighborR = (r + 1) % gridSize;
                        const neighborC = (c + 1) % gridSize;
                        newCells[r][c].bottom_right_open = true;
                        newCells[neighborR][neighborC].top_left_open = true;
                    }
                }
                
                if (tilingMode === 'hexagonal') {
                    // Hexagonal SE and SW gates
                    const isOddRow = r % 2 !== 0;
                    const neighborR = (r + 1) % gridSize;

                    // Bottom-Right Gate
                    const brNeighborC = (c + (isOddRow ? 1 : 0) + gridSize) % gridSize;
                    if (newCells[r][c].bottom_right! < probability) {
                        newCells[r][c].bottom_right_open = true;
                        newCells[neighborR][brNeighborC].top_left_open = true;
                    }

                    // Bottom-Left Gate
                    const blNeighborC = (c + (isOddRow ? 0 : -1) + gridSize) % gridSize;
                    if (newCells[r][c].bottom_left! < probability) {
                        newCells[r][c].bottom_left_open = true;
                        newCells[neighborR][blNeighborC].top_right_open = true;
                    }
                }
            }
        }
        
        // --- Clustering Logic (BFS) ---
        const visited = Array.from({ length: gridSize }, () => Array(gridSize).fill(false));
        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                if (!visited[r][c]) {
                    const clusterColor = getRandomColor();
                    const queue: [number, number][] = [[r, c]];
                    visited[r][c] = true;

                    let head = 0;
                    while (head < queue.length) {
                        const [currR, currC] = queue[head++];
                        newCells[currR][currC].color = clusterColor;
                        
                        const cell = newCells[currR][currC];
                        const neighbors: [number, number][] = [];

                        // Get neighbors based on open gates and tiling mode
                        if (cell.top_open) neighbors.push([(currR - 1 + gridSize) % gridSize, currC]);
                        if (cell.right_open) neighbors.push([currR, (currC + 1) % gridSize]);
                        if (cell.bottom_open) neighbors.push([(currR + 1) % gridSize, currC]);
                        if (cell.left_open) neighbors.push([currR, (currC - 1 + gridSize) % gridSize]);
                        
                        if (tilingMode === 'triangular') {
                            if (cell.top_left_open) neighbors.push([(currR - 1 + gridSize) % gridSize, (currC - 1 + gridSize) % gridSize]);
                            if (cell.bottom_right_open) neighbors.push([(currR + 1) % gridSize, (currC + 1) % gridSize]);
                            if (cell.top_right_open) neighbors.push([(currR - 1 + gridSize) % gridSize, (currC + 1) % gridSize]);
                            if (cell.bottom_left_open) neighbors.push([(currR + 1) % gridSize, (currC - 1 + gridSize) % gridSize]);
                        } else if (tilingMode === 'hexagonal') {
                            const isOddRow = currR % 2 !== 0;
                             if (cell.top_right_open) neighbors.push([(currR - 1 + gridSize) % gridSize, (currC + (isOddRow ? 1 : 0) + gridSize) % gridSize]);
                             if (cell.top_left_open) neighbors.push([(currR - 1 + gridSize) % gridSize, (currC + (isOddRow ? 0 : -1) + gridSize) % gridSize]);
                             if (cell.bottom_right_open) neighbors.push([(currR + 1) % gridSize, (currC + (isOddRow ? 1 : 0) + gridSize) % gridSize]);
                             if (cell.bottom_left_open) neighbors.push([(currR + 1) % gridSize, (currC + (isOddRow ? 0 : -1) + gridSize) % gridSize]);
                        }

                        for (const [nR, nC] of neighbors) {
                            if (!visited[nR][nC]) {
                                visited[nR][nC] = true;
                                queue.push([nR, nC]);
                            }
                        }
                    }
                }
            }
        }

        setCells(newCells);

    }, [gridSize, probability, seed, tilingMode]);

    // Effect to draw the grid when data changes
    useEffect(() => {
        const canvas = canvasRef.current;
        const parent = canvas?.parentElement;
        if (!canvas || !parent || cells.length === 0) return;

        if (cells.length !== gridSize || cells[0]?.length !== gridSize) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        const size = Math.min(parent.clientWidth, parent.clientHeight) * 0.98;
        canvas.width = size;
        canvas.height = size;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        switch (tilingMode) {
            case 'square':
            case 'triangular':
                drawSquareOrTriangularGrid(ctx, size);
                break;
            case 'hexagonal':
                drawHexagonalGrid(ctx, size);
                break;
        }

    }, [cells, gridSize, showOutlines, tilingMode]);
    
    // Resize handler
    useEffect(() => {
        const handleResize = () => setCells(currentCells => [...currentCells]);
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const drawSquareOrTriangularGrid = (ctx: CanvasRenderingContext2D, size: number) => {
        const cellSize = size / gridSize;
        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                ctx.fillStyle = cells[r][c].color;
                ctx.fillRect(c * cellSize, r * cellSize, cellSize + 0.5, cellSize + 0.5);
            }
        }

        if (showOutlines) {
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = Math.max(1, Math.min(2.5, cellSize / 8));
            ctx.beginPath();
            for (let r = 0; r < gridSize; r++) {
                for (let c = 0; c < gridSize; c++) {
                    const cell = cells[r][c];
                    const x1 = c * cellSize, y1 = r * cellSize;
                    const x2 = (c + 1) * cellSize, y2 = (r + 1) * cellSize;
                    if (!cell.top_open) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y1); }
                    if (!cell.right_open) { ctx.moveTo(x2, y1); ctx.lineTo(x2, y2); }
                    if (!cell.bottom_open) { ctx.moveTo(x1, y2); ctx.lineTo(x2, y2); }
                    if (!cell.left_open) { ctx.moveTo(x1, y1); ctx.lineTo(x1, y2); }
                    if (tilingMode === 'triangular' && !cell.bottom_right_open) {
                        ctx.moveTo(x2, y1); ctx.lineTo(x1, y2);
                    }
                }
            }
            ctx.stroke();
        }
    };

    const drawHexagonalGrid = (ctx: CanvasRenderingContext2D, size: number) => {
        const hexHeight = size / (gridSize * 0.75 + 0.25);
        const hexRadius = hexHeight / (2 * 0.866);
        const hexWidth = 2 * hexRadius * 0.866;

        const vertDist = hexHeight * 0.75;

        const drawHexPath = (x: number, y: number) => {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const angle_deg = 60 * i - 30;
                const angle_rad = Math.PI / 180 * angle_deg;
                ctx.lineTo(x + hexRadius * Math.cos(angle_rad), y + hexRadius * Math.sin(angle_rad));
            }
            ctx.closePath();
        };

        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                const x = (hexWidth * c) + (r % 2 !== 0 ? hexWidth / 2 : 0);
                const y = vertDist * r;
                
                drawHexPath(x + hexRadius, y + hexRadius);
                ctx.fillStyle = cells[r][c].color;
                ctx.fill();
            }
        }
        
        if (showOutlines) {
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = Math.max(1, Math.min(2.5, hexRadius / 8));
            for (let r = 0; r < gridSize; r++) {
                for (let c = 0; c < gridSize; c++) {
                    const cell = cells[r][c];
                    const x = (hexWidth * c) + (r % 2 !== 0 ? hexWidth / 2 : 0) + hexRadius;
                    const y = vertDist * r + hexRadius;
                    
                    for (let i = 0; i < 6; i++) {
                        let shouldDraw = false;
                        if (i === 0 && !cell.top_right_open) shouldDraw = true;
                        if (i === 1 && !cell.right_open) shouldDraw = true;
                        if (i === 2 && !cell.bottom_right_open) shouldDraw = true;
                        if (i === 3 && !cell.bottom_left_open) shouldDraw = true;
                        if (i === 4 && !cell.left_open) shouldDraw = true;
                        if (i === 5 && !cell.top_left_open) shouldDraw = true;

                        if (shouldDraw) {
                            const start_angle_rad = Math.PI / 180 * (60 * i - 60);
                            const end_angle_rad = Math.PI / 180 * (60 * (i + 1) - 60);
                            ctx.beginPath();
                            ctx.moveTo(x + hexRadius * Math.cos(start_angle_rad), y + hexRadius * Math.sin(start_angle_rad));
                            ctx.lineTo(x + hexRadius * Math.cos(end_angle_rad), y + hexRadius * Math.sin(end_angle_rad));
                            ctx.stroke();
                        }
                    }
                }
            }
        }
    };
    
    const InfoText = () => {
        switch (tilingMode) {
            case 'square':
                return <>This visualizer demonstrates <strong>bond percolation</strong> on a <strong>square tiling</strong>. The probability <code>p</code> controls how many gates are open between adjacent cells.</>;
            case 'triangular':
                return <>This shows percolation on a <strong>triangular lattice</strong>. The simulation runs on a square grid where diagonal connections are also allowed, which is topologically equivalent to a triangular tiling.</>;
            case 'hexagonal':
                 return <>This shows percolation on a <strong>hexagonal (honeycomb) tiling</strong>. Each cell has up to six neighbors, and the critical probability for spanning is different from a square lattice.</>;
        }
    };


    return (
        <>
            <div className="controls-panel">
                <h1>Percolation Visualizer</h1>

                <div className="control-group">
                    <label>Tiling Mode</label>
                    <div className="tiling-controls">
                        <button className={tilingMode === 'square' ? 'active' : ''} onClick={() => setTilingMode('square')}>Square</button>
                        <button className={tilingMode === 'triangular' ? 'active' : ''} onClick={() => setTilingMode('triangular')}>Triangular</button>
                        <button className={tilingMode === 'hexagonal' ? 'active' : ''} onClick={() => setTilingMode('hexagonal')}>Hexagonal</button>
                    </div>
                </div>

                <p className="info-text">
                   <InfoText/>
                </p>

                <div className="control-group">
                    <label htmlFor="gridSize">
                        Grid Size: <span className="value-display">{gridSize} x {gridSize}</span>
                    </label>
                    <input
                        type="range" id="gridSize" min="10" max="700" step="1"
                        value={gridSize} onChange={(e) => setGridSize(Number(e.target.value))}
                        aria-label={`Grid size slider, current value ${gridSize}`}
                    />
                </div>
                <div className="control-group">
                    <label htmlFor="probability">
                        Probability (p): <span className="value-display">{probability.toFixed(2)}</span>
                    </label>
                    <input
                        type="range" id="probability" min="0" max="1" step="0.01"
                        value={probability} onChange={(e) => setProbability(Number(e.target.value))}
                        aria-label={`Probability slider, current value ${probability.toFixed(2)}`}
                    />
                </div>
                <div className="control-group toggle-group">
                    <label htmlFor="showOutlines">
                        Show Outlines
                    </label>
                    <input
                        type="checkbox" id="showOutlines" checked={showOutlines}
                        onChange={(e) => setShowOutlines(e.target.checked)}
                        aria-label="Toggle visibility of grid outlines"
                    />
                </div>
                <button className="retry-btn" onClick={() => setSeed(s => s + 1)}>
                    Retry
                </button>
            </div>
            <main className="canvas-container" aria-label="Percolation grid visualization">
                <canvas ref={canvasRef}></canvas>
            </main>
        </>
    );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}
