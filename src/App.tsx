import { Play, Pause, SkipForward, SkipBack, Volume2, Music, VolumeX, Trophy } from 'lucide-react';
import React, { useEffect, useRef, useState, useCallback } from 'react';

// --- GAME CONSTANTS ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 }
];
const INITIAL_DIR = { x: 0, y: -1 }; // Moving up
const BASE_SPEED = 150; // ms per tick

// --- MUSIC CONFIG ---
const TRACKS = [
  { id: 1, title: 'Aya Sher', artist: 'AI Generated', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 2, title: 'Cybernetic Pulse', artist: 'AI Generated - SoundHelix', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { id: 3, title: 'Synthwave Cascade', artist: 'AI Generated - SoundHelix', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' }
];

const generateFood = (snake: {x: number, y: number}[]) => {
  let newFood;
  while (true) {
    newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE)
    };
    // Ensure food doesn't spawn ON the snake
    const isOnSnake = snake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
    if (!isOnSnake) break;
  }
  return newFood;
};

export default function App() {
  // --- STATE: Snake Game ---
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [food, setFood] = useState({ x: 5, y: 5 });
  const [gameOver, setGameOver] = useState(false);
  const [isGamePaused, setIsGamePaused] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  
  const dirQueue = useRef<{x: number, y: number}[]>([]);
  const lastProcessedDir = useRef(INITIAL_DIR);

  // --- STATE: Music Player ---
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);

  // Load High Score from LocalStorage
  useEffect(() => {
    const saved = localStorage.getItem('neonSnakeHighScore');
    if (saved) setHighScore(parseInt(saved, 10));
    setFood(generateFood(INITIAL_SNAKE));
  }, []);

  // --- INPUT LOGIC ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent default scrolling for game keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === 'p' || e.key === 'P') {
        setIsGamePaused(prev => !prev);
        return;
      }

      let nextDir = null;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          nextDir = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          nextDir = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          nextDir = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          nextDir = { x: 1, y: 0 };
          break;
      }

      if (nextDir) {
        const lastDir = dirQueue.current.length > 0 
          ? dirQueue.current[dirQueue.current.length - 1] 
          : lastProcessedDir.current;
          
        // Prevent 180 degree turns
        if (nextDir.x !== -lastDir.x || nextDir.y !== -lastDir.y) {
          dirQueue.current.push(nextDir);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- GAME LOOP ---
  useEffect(() => {
    if (gameOver || isGamePaused) return;

    const moveSnake = () => {
      if (dirQueue.current.length > 0) {
        lastProcessedDir.current = dirQueue.current.shift()!;
      }
      const dir = lastProcessedDir.current;

      setSnake(prevSnake => {
        const head = prevSnake[0];
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };

        // Wall Collision
        if (
          newHead.x < 0 || newHead.x >= GRID_SIZE || 
          newHead.y < 0 || newHead.y >= GRID_SIZE
        ) {
          handleGameOver();
          return prevSnake;
        }

        // Self Collision
        if (prevSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          handleGameOver();
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        // Food Eating
        if (newHead.x === food.x && newHead.y === food.y) {
          const newScore = score + 10;
          setScore(newScore);
          setFood(generateFood(newSnake));
        } else {
           // Normal move
          newSnake.pop();
        }

        return newSnake;
      });
    };

    // Calculate dynamic speed (gets faster as you score more)
    const speed = Math.max(50, BASE_SPEED - Math.floor(score / 50) * 12);
    const timeoutId = setTimeout(moveSnake, speed);
    
    return () => clearTimeout(timeoutId);
  }, [snake, food, gameOver, isGamePaused, score]);

  const handleGameOver = useCallback(() => {
    setGameOver(true);
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('neonSnakeHighScore', score.toString());
    }
  }, [score, highScore]);

  const restartGame = () => {
    setSnake(INITIAL_SNAKE);
    lastProcessedDir.current = INITIAL_DIR;
    dirQueue.current = [];
    setScore(0);
    setGameOver(false);
    setIsGamePaused(false);
    setFood(generateFood(INITIAL_SNAKE));
  };

  // --- AUDIO CONTROLS ---
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Autoplay handler when track changes
  useEffect(() => {
    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(e => console.log('Autoplay blocked:', e));
    }
  }, [currentTrackIndex]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(e => console.log('Play blocked by browser:', e));
    }
    setIsPlaying(!isPlaying);
  };

  const playNextTrack = useCallback(() => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    // Let current state of `isPlaying` dictate if next plays automatically, but usually we want to force string playing once a user interacts:
    setIsPlaying(true);
  }, []);

  const playPrevTrack = () => {
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  };

  const currentTrack = TRACKS[currentTrackIndex];

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = (clickX / rect.width) * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-neutral-950 font-mono text-white overflow-hidden select-none">
      
      {/* Background Graphic Grid */}
      <div className="absolute inset-0 z-0 bg-[linear-gradient(rgba(34,197,94,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(34,197,94,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,rgba(34,197,94,0.08)_0%,transparent_60%)] pointer-events-none" />

      {/* HEADER */}
      <header className="relative z-10 px-8 py-4 border-b border-green-500/30 flex justify-between items-center bg-black/40 backdrop-blur-md shadow-[0_4px_30px_rgba(34,197,94,0.1)]">
        <h1 className="text-3xl font-black italic tracking-[0.2em] neon-text">NEON SNAKE</h1>
        <div className="flex gap-6 text-xl tracking-widest px-4 font-bold border-l border-green-500/30">
           <div className="flex items-center gap-2 text-green-400">
              <span className="text-white/50 text-xs">SCORE</span>
              <span className="min-w-[4ch]">{score}</span>
           </div>
           <div className="flex items-center gap-2 text-fuchsia-400">
              <span className="text-white/50 text-xs flex items-center gap-1"><Trophy size={14}/></span>
              <span className="min-w-[4ch]">{highScore}</span>
           </div>
        </div>
      </header>
      
      {/* MAIN GAME AREA */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 tablet:p-8">
        
        <div className="text-white/50 text-xs mb-4 uppercase tracking-widest flex items-center gap-4">
           <span>[W/A/S/D] or ARROWS to Move</span>
           <span>[P] to Pause</span>
        </div>

        {/* Board Container */}
        <div 
          className="relative w-full max-w-[500px] aspect-square border-2 border-green-500 neon-border bg-black/80 shadow-[0_0_50px_rgba(34,197,94,0.15)]"
          style={{
             display: 'grid',
             gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
             gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`
          }}
        >
           {/* Render Grid Cells purely for logic coordinate matching */}
           {Array.from({length: GRID_SIZE * GRID_SIZE}).map((_, i) => {
              const x = i % GRID_SIZE;
              const y = Math.floor(i / GRID_SIZE);
              
              const isHead = snake[0].x === x && snake[0].y === y;
              const isBody = snake.slice(1).some(s => s.x === x && s.y === y);
              const isFood = food.x === x && food.y === y;
              
              return (
                 <div key={i} className="w-full h-full relative">
                    {/* Grid subtle lines (optional, maybe too busy) */}
                    {/* <div className="absolute inset-0 border border-white/[0.02]" /> */}

                    {isHead && (
                       <div className="absolute inset-[1px] bg-green-300 rounded-[2px] shadow-[0_0_12px_#86efac] z-20" />
                    )}
                    {isBody && (
                       <div className="absolute inset-[1px] bg-green-500 rounded-[2px] shadow-[0_0_8px_#22c55e] z-10 opacity-90" />
                    )}
                    {isFood && (
                       <div className="absolute inset-[2px] bg-fuchsia-500 rounded-full shadow-[0_0_12px_#d946ef] z-10 animate-pulse" />
                    )}
                 </div>
              )
           })}

           {/* PAUSE OVERLAY */}
           {isGamePaused && !gameOver && (
             <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center z-30">
               <h2 className="text-3xl font-black neon-text text-white tracking-widest uppercase animate-pulse">PAUSED</h2>
             </div>
           )}

           {/* GAME OVER OVERLAY */}
           {gameOver && (
              <div className="absolute inset-0 flex items-center justify-center flex-col bg-black/80 backdrop-blur-sm z-30 neon-border-pink">
                 <h2 className="text-5xl font-black mb-2 neon-text-pink text-white tracking-widest">GAME OVER</h2>
                 <p className="text-fuchsia-400 mb-8 font-bold">FINAL SCORE // {score}</p>
                 <button 
                   className="px-8 py-3 text-lg border-2 border-green-400 text-green-400 font-bold tracking-widest uppercase hover:bg-green-400 hover:text-black transition-all hover:shadow-[0_0_20px_#4ade80] duration-300 rounded-sm"
                   onClick={restartGame}
                 >
                    INITIALIZE <span className="opacity-50">RETRY</span>
                 </button>
              </div>
           )}
        </div>
      </main>

      {/* MUSIC PLAYER FOOTER */}
      <footer className="relative z-20 h-24 border-t border-fuchsia-500/30 flex items-center justify-between px-6 bg-black/60 backdrop-blur-xl shrink-0 shadow-[0_-10px_30px_rgba(217,70,239,0.05)]">
        
        {/* Hidden Audio Element */}
        <audio 
          ref={audioRef} 
          src={currentTrack.url}
          onTimeUpdate={() => {
             if (audioRef.current) {
                setCurrentTime(audioRef.current.currentTime);
                setDuration(audioRef.current.duration || 0);
             }
          }}
          onLoadedMetadata={() => {
             if (audioRef.current) setDuration(audioRef.current.duration);
          }}
          onEnded={playNextTrack}
          crossOrigin="anonymous" // Sometimes needed for external audio domains
        />

        {/* Track Info */}
        <div className="flex items-center gap-4 w-1/4 min-w-[200px]">
          <div className="w-12 h-12 bg-fuchsia-950 neon-border-pink flex shrink-0 items-center justify-center relative overflow-hidden group">
             {isPlaying && (
                <div className="absolute inset-0 bg-fuchsia-500/20 animate-pulse pointer-events-none" />
             )}
             <Music className="text-fuchsia-400 z-10 group-hover:scale-110 transition-transform" size={20} />
          </div>
          <div className="truncate shrink">
            <div className="font-bold text-fuchsia-400 text-sm truncate uppercase tracking-wider">{currentTrack.title}</div>
            <div className="text-xs text-white/50 truncate uppercase tracking-widest mt-1">{currentTrack.artist}</div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center w-2/4 gap-3 max-w-[500px]">
           <div className="flex items-center gap-8">
              <button 
                className="text-white/50 hover:text-white transition-colors" 
                onClick={playPrevTrack}
                aria-label="Previous Track"
              >
                <SkipBack size={24} />
              </button>
              
              <button 
                className="w-12 h-12 rounded-full border-2 border-fuchsia-400 flex items-center justify-center text-fuchsia-400 hover:bg-fuchsia-400 hover:text-black transition-all shadow-[0_0_15px_rgba(217,70,239,0.3)] hover:shadow-[0_0_20px_rgba(217,70,239,0.7)]" 
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                 {isPlaying ? <Pause size={20} className="fill-current" /> : <Play size={20} className="fill-current ml-1" />}
              </button>
              
              <button 
                className="text-white/50 hover:text-white transition-colors" 
                onClick={playNextTrack}
                aria-label="Next Track"
              >
                <SkipForward size={24} />
              </button>
           </div>
           
           <div className="w-full flex items-center gap-3 text-xs text-white/50 font-sans tracking-wide">
              <span className="w-10 text-right">{formatTime(currentTime)}</span>
              <div 
                className="flex-1 h-1.5 bg-white/10 rounded-full relative overflow-hidden cursor-pointer group hover:bg-white/20 transition-colors" 
                onClick={handleSeek}
              >
                 <div 
                   className="absolute top-0 left-0 h-full bg-fuchsia-500 shadow-[0_0_8px_#d946ef] group-hover:bg-fuchsia-400 transition-colors" 
                   style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }} 
                 />
              </div>
              <span className="w-10 text-left">{formatTime(duration)}</span>
           </div>
        </div>

        {/* Volume / Extra */}
        <div className="w-1/4 min-w-[150px] flex justify-end items-center gap-3 pr-2">
          <button 
            onClick={() => setIsMuted(!isMuted)} 
            className="text-white/50 hover:text-fuchsia-400 transition-colors"
          >
            {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input 
            type="range" 
            min="0" 
            max="1" 
            step="0.01" 
            className="w-24 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-fuchsia-500 hover:accent-fuchsia-400 outline-none" 
            value={isMuted ? 0 : volume} 
            onChange={(e) => {
              setIsMuted(false);
              setVolume(parseFloat(e.target.value));
            }} 
            aria-label="Volume"
          />
        </div>
      </footer>
    </div>
  );
}

