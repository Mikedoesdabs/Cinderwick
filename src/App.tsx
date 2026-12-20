import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  EyeOff,
  Flame,
  HelpCircle,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import clockEmblemUrl from './assets/images/antique_clock_face_1797704034398.jpg';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { loadSavedProgress, NightmareEngine } from './game/engine';
import { CHAPTERS } from './game/levels';
import { CHARACTER_OPTIONS, CharacterId, HudSnapshot, SavedProgress } from './game/types';

function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type ControlMode = 'computer' | 'mobile';
const CONTROL_MODE_KEY = 'cinderwick_control_mode_v1';

function loadControlMode(): ControlMode {
  try {
    const saved = localStorage.getItem(CONTROL_MODE_KEY);
    if (saved === 'computer' || saved === 'mobile') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
    return 'mobile';
  }
  return 'computer';
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  chapterIndex: 0,
  totalChapters: CHAPTERS.length,
  chapterTitle: CHAPTERS[0].chapterTitle,
  zoneName: CHAPTERS[0].checkpoints[0].zoneName,
  lighterOn: true,
  isHidden: false,
  isCrouching: false,
  isCrouchToggled: false,
  isSprinting: false,
  isClimbing: false,
  stamina: 100,
  keysHeld: [],
  promptText: null,
  alertLevel: 'PATROL',
  alertEntityName: null,
  deaths: 0,
  elapsedSeconds: 0,
  checkpointNotice: null,
  deathFade: 0,
  webglError: null,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 0,
  bossActive: false,
  cutsceneKind: null,
  cutsceneSpeaker: null,
  cutsceneText: null,
  cutsceneIndex: 0,
  cutsceneTotal: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NightmareEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [saved, setSaved] = useState<SavedProgress>(() => loadSavedProgress());
  const [controlMode, setControlMode] = useState<ControlMode>(() => loadControlMode());
  const [showGuide, setShowGuide] = useState(false);
  const [selectedStageIdx, setSelectedStageIdx] = useState<number | null>(null);
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>(
    () => saved.selectedCharacter ?? 'mote',
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const touchMode = controlMode === 'mobile';
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const [joyOffset, setJoyOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const resetJoystick = () => {
    joystickPointerIdRef.current = null;
    setJoyOffset({ x: 0, y: 0 });
    engineRef.current?.setTouchControl('left', false);
    engineRef.current?.setTouchControl('right', false);
    engineRef.current?.setTouchControl('inward', false);
    engineRef.current?.setTouchControl('outward', false);
  };

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = joystickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = 36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setJoyOffset({ x: dx, y: dy });
    const deadzone = 10;
    engineRef.current?.setTouchControl('left', dx < -deadzone);
    engineRef.current?.setTouchControl('right', dx > deadzone);
    engineRef.current?.setTouchControl('inward', dy < -deadzone);
    engineRef.current?.setTouchControl('outward', dy > deadzone);
  };

  useEffect(() => {
    if (hud.phase !== 'PLAYING' || !touchMode) {
      resetJoystick();
    }
  }, [hud.phase, touchMode]);

  const handleSelectControlMode = (mode: ControlMode) => {
    setControlMode(mode);
    try {
      localStorage.setItem(CONTROL_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitFullscreenEnabled?: boolean;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    setCanFullscreen(
      Boolean(
        (doc.fullscreenEnabled && root.requestFullscreen) ||
          (doc.webkitFullscreenEnabled && root.webkitRequestFullscreen) ||
          root.requestFullscreen ||
          root.webkitRequestFullscreen,
      ),
    );
    const syncFs = () => {
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (type: string) => Promise<void>;
        };
        orientation?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // ignore fullscreen errors on unsupported browsers
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setShowGuide((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new NightmareEngine(el, (snapshot) => {
      setHud(snapshot);
      if (snapshot.phase !== 'PLAYING') {
        setSaved(loadSavedProgress());
      }
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const handleStartNew = () => {
    engineRef.current?.startNewGame();
  };

  const handleContinue = () => {
    engineRef.current?.continueGame();
  };

  const handleSelectStage = (idx: number) => {
    setSelectedStageIdx((prev) => (prev === idx ? null : idx));
  };

  const handleSelectCheckpoint = (chapterIdx: number, checkpointId: string) => {
    setSelectedStageIdx(null);
    engineRef.current?.startChapter(chapterIdx, checkpointId);
  };

  const handleSelectCharacter = (id: CharacterId) => {
    setSelectedCharacter(id);
    engineRef.current?.setCharacter(id);
    setSaved(loadSavedProgress());
  };

  const unlockedChapterIndex = Math.max(
    saved.unlockedChapterIndex ?? 0,
    saved.chapterIndex ?? 0
  );
  const unlockedCheckpointSet = new Set<string>(saved.unlockedCheckpointIds ?? []);
  for (let i = 0; i <= unlockedChapterIndex && i < CHAPTERS.length; i++) {
    if (CHAPTERS[i]?.checkpoints[0]) {
      unlockedCheckpointSet.add(CHAPTERS[i].checkpoints[0].id);
    }
  }

  const canContinue = Boolean(
    saved.checkpointId &&
      ((saved.chapterIndex ?? 0) > 0 ||
        saved.checkpointId !== CHAPTERS[0].checkpoints[0].id ||
        saved.elapsedSeconds > 0),
  );

  const savedChapter = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, saved.chapterIndex ?? 0))];
  const activeCheckpoint = saved.checkpointId
    ? savedChapter.checkpoints.find((cp) => cp.id === saved.checkpointId)
    : null;

  const vignetteOpacity =
    hud.phase === 'CAUGHT'
      ? 0.92
      : hud.alertLevel === 'HUNTING'
        ? 0.78
        : hud.isHidden
          ? 0.72
          : 0.46;

  return (
    <main className="fixed inset-0 w-full h-full overflow-hidden bg-[#07090d] text-[#ece8df]">
      {/* Dedicated Three.js WebGL Viewport Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Atmospheric Vignette Scrim */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: vignetteOpacity,
          background:
            hud.alertLevel === 'HUNTING' || hud.phase === 'CAUGHT'
              ? 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 42%, rgba(92,16,14,0.72) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 48%, rgba(4,6,10,0.88) 100%)',
        }}
      />

      {/* WebGL Error Fallback */}
      {hud.webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#07090d] p-6">
          <div className="max-w-md border border-[#2a313d] bg-[#0e1218] p-8 text-center">
            <h1 className="font-display text-2xl font-bold tracking-wide text-[#ece8df]">
              Cinderwick
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#a8a49c]">{hud.webglError}</p>
          </div>
        </div>
      )}

      {/* Active Gameplay Minimal HUD */}
      {hud.phase === 'PLAYING' && hud.bossActive && hud.bossName && (
        <div className="pointer-events-none absolute top-16 left-1/2 z-20 -translate-x-1/2 text-center">
          <p className="font-display text-sm font-bold tracking-[0.2em] uppercase text-[#f4d48c] drop-shadow">
            {hud.bossName}
          </p>
          <div className="mt-1.5 flex items-center justify-center gap-1">
            {Array.from({ length: hud.bossMaxHp }).map((_, i) => (
              <div
                key={i}
                className={
                  i < hud.bossHp
                    ? 'h-2.5 w-6 sm:w-8 border border-[#e6732c] bg-[#e04c24] shadow-[0_0_10px_rgba(224,76,36,0.65)] transition-all duration-300'
                    : 'h-2.5 w-6 sm:w-8 border border-[#3a3630] bg-[#141214]/80 transition-all duration-300'
                }
              />
            ))}
          </div>
          <p className="mt-1 font-mono-tabular text-[10px] font-medium uppercase tracking-[0.16em] text-[#f2a666]/90 drop-shadow">
            Melted {Math.max(0, hud.bossMaxHp - hud.bossHp)}/{hud.bossMaxHp}
          </p>
        </div>
      )}

      {hud.phase === 'PLAYING' && (
        <header className="safe-header-pad pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-start justify-between gap-3">
          <div className="max-w-xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#eab354]/90 drop-shadow">
              {hud.chapterTitle}
            </p>
            <h2 className="font-display text-base font-bold tracking-wide text-[#ece8df] drop-shadow">
              {hud.zoneName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#b5b0a6]">
              <span className="font-mono-tabular">{formatTime(hud.elapsedSeconds)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-[#eab354]" />
                {hud.lighterOn ? 'Lighter Lit' : 'Lighter Dark'}
              </span>
              {hud.isHidden && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#9cc7e8]">
                    <EyeOff className="h-3.5 w-3.5" />
                    Hidden
                  </span>
                </>
              )}
              {hud.keysHeld.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#eab354]">
                    <KeyRound className="h-3.5 w-3.5" />
                    {hud.keysHeld.join(', ')}
                  </span>
                </>
              )}
              {hud.alertLevel !== 'PATROL' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      hud.alertLevel === 'HUNTING'
                        ? 'font-semibold text-[#ef6858]'
                        : 'font-medium text-[#eab354]'
                    }
                  >
                    {hud.alertLevel === 'HUNTING'
                      ? `${hud.alertEntityName ?? 'It'} is right behind you`
                      : `${hud.alertEntityName ?? 'Something'} heard you`}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {!touchMode && (
              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                aria-label="Toggle controls guide (H)"
                className="flex h-10 items-center gap-1.5 border border-[#2c3340] bg-[#0b0e14]/90 px-3 text-xs font-medium text-[#d8d3c9] transition-colors hover:border-[#eab354] hover:text-[#eab354] focus-visible:outline-2 focus-visible:outline-[#eab354] whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>H</span>
              </button>
            )}
            {canFullscreen && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="flex h-10 w-10 items-center justify-center border border-[#2c3340] bg-[#0b0e14]/90 text-[#d8d3c9] transition-colors hover:border-[#eab354] hover:text-[#eab354] focus-visible:outline-2 focus-visible:outline-[#eab354]"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-10 w-10 items-center justify-center border border-[#2c3340] bg-[#0b0e14]/90 text-[#d8d3c9] transition-colors hover:border-[#eab354] hover:text-[#eab354] focus-visible:outline-2 focus-visible:outline-[#eab354]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setPhase('PAUSED')}
              aria-label="Pause game"
              className="flex h-10 items-center gap-2 border border-[#2c3340] bg-[#0b0e14]/90 px-3 sm:px-4 text-xs font-medium text-[#ece8df] transition-colors hover:border-[#eab354] hover:text-[#eab354] focus-visible:outline-2 focus-visible:outline-[#eab354] whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </header>
      )}

      {/* Contextual Action Prompt & Checkpoint Toast (Clean Bottom Edge — press H for Guide) */}
      {hud.phase === 'PLAYING' && (hud.checkpointNotice || hud.promptText) && (
        <div
          className={
            touchMode
              ? 'pointer-events-none absolute bottom-36 sm:bottom-28 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 px-4 text-center'
              : 'pointer-events-none absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 px-4 text-center'
          }
        >
          {hud.checkpointNotice && (
            <div className="scary-text border border-[#59241b]/80 bg-[#0b0707]/92 px-5 py-1.5 font-display text-sm tracking-[0.06em] text-[#d95b43]">
              {hud.checkpointNotice}
            </div>
          )}
          {hud.promptText && (
            touchMode ? (
              <button
                type="button"
                onPointerDown={() => {
                  engineRef.current?.setTouchControl('interactPressed', true);
                  engineRef.current?.setTouchControl('interactHeld', true);
                }}
                onPointerUp={() => engineRef.current?.setTouchControl('interactHeld', false)}
                onPointerCancel={() => engineRef.current?.setTouchControl('interactHeld', false)}
                onPointerLeave={() => engineRef.current?.setTouchControl('interactHeld', false)}
                className="pointer-events-auto touch-none scary-text border border-[#8f6823] bg-[#1a130b]/94 px-5 py-2.5 font-mono-tabular text-xs tracking-wide text-[#f4d48c] shadow-lg active:bg-[#2a1d10]"
              >
                {hud.promptText}
              </button>
            ) : (
              <div className="scary-text border border-[#473322]/85 bg-[#0a0808]/92 px-5 py-2 font-mono-tabular text-xs tracking-wide text-[#e8d5b0] shadow-lg">
                {hud.promptText}
              </div>
            )
          )}
        </div>
      )}

      {/* Controls Overlay (toggled with H) */}
      {showGuide && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#07090d]/78 p-6"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md border border-[#3d3426] bg-[#0d1118]/98 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#242a35] pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#eab354]" />
                <h2 className="font-display text-lg font-bold tracking-wide text-[#f2eee5]">
                  Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center border border-[#2c3340] text-[#c8c2b8] transition-colors hover:border-[#eab354] hover:text-[#eab354]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs text-[#d2ccc2]">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Move</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">W A S D / Arrows</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Jump &amp; climb</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">Space</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Swing on chandeliers</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">Jump up, A / D, Space</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Crouch &amp; hide</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">C (toggle)</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Run</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">Shift (toggle)</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Use / burn / pull</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">E</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Lighter on / off</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">F</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#9c9890]">Pause</dt>
                <dd className="font-mono-tabular text-[#f2ca77]">Esc</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-[#242a35] pt-2.5">
                <dt className="text-[#9c9890]">Show / hide controls</dt>
                <dd className="font-mono-tabular text-[#eab354]">H</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Letterboxed Cutscene & Dialogue Overlay */}
      {hud.phase === 'CUTSCENE' && hud.cutsceneText && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col justify-between">
          {/* Top cinematic bar */}
          <div className="flex h-16 items-center justify-end bg-gradient-to-b from-black via-black/95 to-black/75 px-6">
            <button
              type="button"
              onClick={() => engineRef.current?.skipCutscene()}
              className="border border-[#3a3f4a] bg-[#0e1218]/90 px-3.5 py-1.5 text-xs font-medium tracking-wide text-[#c8c2b8] transition-colors hover:border-[#eab354] hover:text-[#f2ca77]"
            >
              Skip
            </button>
          </div>

          {/* Bottom dialogue bar */}
          <div
            className="flex min-h-[9.5rem] cursor-pointer flex-col items-center justify-center bg-gradient-to-t from-black via-black/96 to-black/78 px-6 py-5 text-center"
            onClick={() => engineRef.current?.advanceCutscene()}
          >
            <div className="w-full max-w-2xl">
              {hud.cutsceneSpeaker && (
                <p className="scary-text mb-1.5 font-mono-tabular text-xs uppercase tracking-[0.26em] text-[#cf4e3a]">
                  {hud.cutsceneSpeaker}
                </p>
              )}
              <p className="scary-text font-sans text-xl italic leading-relaxed text-[#ece4d5] md:text-2xl">
                {hud.cutsceneText}
              </p>
              <div className="mt-3 flex items-center justify-center gap-4 text-[11px] font-mono-tabular text-[#9c9890]">
                <span>
                  {hud.cutsceneIndex + 1} / {hud.cutsceneTotal}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#eab354]">
                  {hud.cutsceneIndex + 1 < hud.cutsceneTotal
                    ? 'Space / Click to continue'
                    : 'Space / Click to finish'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Touch Controls (Mobile mode — virtual joystick + action buttons) */}
      {hud.phase === 'PLAYING' && touchMode && (
        <div className="safe-controls-pad pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-2 select-none">
          {/* Draggable Virtual Joystick */}
          <div
            ref={joystickBaseRef}
            onPointerDown={(e) => {
              if (joystickPointerIdRef.current !== null) return;
              e.preventDefault();
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if pointer capture is unavailable
              }
              joystickPointerIdRef.current = e.pointerId;
              updateJoystickFromEvent(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              e.preventDefault();
              updateJoystickFromEvent(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              resetJoystick();
            }}
            onPointerCancel={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              resetJoystick();
            }}
            onLostPointerCapture={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              resetJoystick();
            }}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Movement joystick"
            className="pointer-events-auto touch-none select-none relative flex h-24 w-24 shrink-0 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 border-[#4f3e26] bg-[#0b0e14]/80 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)]"
          >
            {/* Subtle brass cardinal ticks */}
            <span className="pointer-events-none absolute top-2 h-2 w-0.5 bg-[#8f6823]/70" />
            <span className="pointer-events-none absolute bottom-2 h-2 w-0.5 bg-[#8f6823]/70" />
            <span className="pointer-events-none absolute left-2 h-0.5 w-2 bg-[#8f6823]/70" />
            <span className="pointer-events-none absolute right-2 h-0.5 w-2 bg-[#8f6823]/70" />
            {/* Thumbstick knob */}
            <div
              className="pointer-events-none h-10 w-10 sm:h-12 sm:w-12 rounded-full border-2 border-[#d49a24] bg-[#1e1811]/95 shadow-[0_0_16px_rgba(201,138,34,0.35)]"
              style={{
                transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
              }}
            />
          </div>

          <div
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-none grid grid-cols-3 gap-1.5 sm:gap-2 touch-none select-none"
          >
            <div aria-hidden="true" className="pointer-events-none" />
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.toggleRun();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  engineRef.current?.toggleRun();
                }
              }}
              aria-pressed={hud.isSprinting}
              className={
                hud.isSprinting
                  ? 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#f2ca77] bg-[#241c11]/95 text-[11px] sm:text-xs font-semibold text-[#f4d48c]'
                  : 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#2f3644] bg-[#0b0e14]/90 text-[11px] sm:text-xs font-medium active:border-[#eab354]'
              }
            >
              Run
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.toggleCrouch();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  engineRef.current?.toggleCrouch();
                }
              }}
              aria-pressed={hud.isCrouchToggled}
              className={
                hud.isCrouchToggled
                  ? 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#f2ca77] bg-[#241c11]/95 text-[11px] sm:text-xs font-semibold text-[#f4d48c]'
                  : 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#2f3644] bg-[#0b0e14]/90 text-[11px] sm:text-xs font-medium active:border-[#eab354]'
              }
            >
              Crouch
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.setTouchControl('lighterPressed', true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  engineRef.current?.setTouchControl('lighterPressed', true);
                }
              }}
              className="pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#2f3644] bg-[#0b0e14]/90 text-[11px] sm:text-xs font-medium text-[#eab354] active:border-[#eab354]"
            >
              Light
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.setTouchControl('interactPressed', true);
                engineRef.current?.setTouchControl('interactHeld', true);
              }}
              onPointerUp={() => engineRef.current?.setTouchControl('interactHeld', false)}
              onPointerCancel={() => engineRef.current?.setTouchControl('interactHeld', false)}
              onPointerLeave={() => engineRef.current?.setTouchControl('interactHeld', false)}
              className={
                hud.promptText
                  ? 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#d49a24] bg-[#241c11]/95 text-[11px] sm:text-xs font-semibold text-[#f4d48c] active:bg-[#362815]'
                  : 'pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-2.5 sm:px-3.5 items-center justify-center border border-[#2f3644] bg-[#0b0e14]/90 text-[11px] sm:text-xs font-medium text-[#ece8df] active:border-[#eab354]'
              }
            >
              Interact
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.setTouchControl('jumpPressed', true);
              }}
              className="pointer-events-auto touch-none select-none flex h-11 sm:h-12 min-w-[64px] sm:min-w-[78px] px-3 sm:px-4 items-center justify-center border border-[#8f6823] bg-[#c98a22] text-[11px] sm:text-xs font-semibold text-[#0b0d12] active:bg-[#dea036]"
            >
              Jump
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Fade to Black on Death / Respawn */}
      {hud.deathFade > 0.004 && (
        <div
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          style={{ opacity: hud.deathFade }}
        />
      )}

      {/* Title Screen */}
      {hud.phase === 'TITLE' && (
        <section className="safe-title-pad absolute inset-0 z-30 flex items-start justify-start overflow-y-auto overscroll-contain bg-gradient-to-r from-[#07090d]/95 via-[#07090d]/72 to-transparent md:px-14">
          <div className="my-auto w-full max-w-xl py-2">
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#a87e34] bg-[#120e0b] shadow-[0_0_24px_rgba(201,138,34,0.28)] md:h-20 md:w-20">
                <img
                  src={clockEmblemUrl}
                  alt="Antique clock face"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="scary-text inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-[#c74f38]">
                  don&rsquo;t stay past midnight
                </p>
                <h1 className="scary-title font-display mt-0.5 text-4xl font-normal leading-tight tracking-wider text-[#efe8d8] md:text-5xl [text-wrap:balance]">
                  Cinderwick
                </h1>
                <p className="scary-text font-display text-lg tracking-wider text-[#b8ab98] md:text-xl">
                  The House of Hours
                </p>
              </div>
            </div>
            <p className="mt-3.5 max-w-md text-sm italic leading-relaxed text-[#a89f92] md:text-base">
              The man who built this tower stopped being a man a long time ago. Tonight your friends
              ran back down the hill and locked the gate behind you. You can hear it ticking inside.
            </p>

            {/* Primary Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {canContinue && (
                <button
                  type="button"
                  onClick={handleContinue}
                  className="inline-flex items-center gap-2 bg-[#c98a22] px-6 py-2.5 text-sm font-semibold text-[#0a0c10] transition-colors hover:bg-[#dea036] focus-visible:outline-2 focus-visible:outline-[#f2ca77] whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Continue
                </button>
              )}
              <button
                type="button"
                onClick={handleStartNew}
                className={
                  canContinue
                    ? 'inline-flex items-center gap-2 border border-[#343c4a] bg-[#10141c] px-5 py-2.5 text-sm font-medium text-[#ece8df] transition-colors hover:border-[#eab354] whitespace-nowrap'
                    : 'inline-flex items-center gap-2 bg-[#c98a22] px-6 py-2.5 text-sm font-semibold text-[#0a0c10] transition-colors hover:bg-[#dea036] focus-visible:outline-2 focus-visible:outline-[#f2ca77] whitespace-nowrap'
                }
              >
                <Play className="h-4 w-4 fill-current" />
                New Game
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-10 w-10 items-center justify-center border border-[#2e3542] bg-[#0c1016]/90 text-[#d6d1c7] transition-colors hover:border-[#eab354]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              {canFullscreen && (
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="inline-flex h-10 items-center gap-2 border border-[#2e3542] bg-[#0c1016]/90 px-3.5 text-xs font-medium text-[#d6d1c7] transition-colors hover:border-[#eab354] hover:text-[#f2ca77] whitespace-nowrap"
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  {isFullscreen ? 'Exit Full' : 'Fullscreen'}
                </button>
              )}
              <PWAInstallButton />
            </div>

            {/* Control Mode Picker (Computer / Mobile) */}
            <div className="mt-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9c9890]">
                Mode
              </p>
              <div className="mt-1.5 inline-grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectControlMode('computer')}
                  className={
                    controlMode === 'computer'
                      ? 'inline-flex items-center justify-center gap-2 border border-[#f2ca77] bg-[#241c11]/95 px-4 py-2 text-xs font-semibold text-[#ece8df] transition-colors whitespace-nowrap'
                      : 'inline-flex items-center justify-center gap-2 border border-[#2c3340] bg-[#10141c]/90 px-4 py-2 text-xs font-medium text-[#9c9890] transition-colors hover:border-[#eab354] hover:text-[#ece8df] whitespace-nowrap'
                  }
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Computer
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectControlMode('mobile')}
                  className={
                    controlMode === 'mobile'
                      ? 'inline-flex items-center justify-center gap-2 border border-[#f2ca77] bg-[#241c11]/95 px-4 py-2 text-xs font-semibold text-[#ece8df] transition-colors whitespace-nowrap'
                      : 'inline-flex items-center justify-center gap-2 border border-[#2c3340] bg-[#10141c]/90 px-4 py-2 text-xs font-medium text-[#9c9890] transition-colors hover:border-[#eab354] hover:text-[#ece8df] whitespace-nowrap'
                  }
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            {/* Playable Character Picker */}
            <div className="mt-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9c9890]">
                Character
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {CHARACTER_OPTIONS.map((char) => {
                  const active = selectedCharacter === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => handleSelectCharacter(char.id)}
                      className={
                        active
                          ? 'flex items-center gap-2 border border-[#f2ca77] bg-[#241c11]/95 px-2.5 py-2 text-left transition-colors'
                          : 'flex items-center gap-2 border border-[#2c3340] bg-[#10141c]/90 px-2.5 py-2 text-left transition-colors hover:border-[#eab354]'
                      }
                    >
                      <span
                        className="relative h-6 w-6 shrink-0 rounded-full border"
                        style={{
                          backgroundColor: char.swatch,
                          borderColor: active ? '#f2ca77' : char.accent,
                        }}
                      >
                        <span
                          className="absolute right-0.5 bottom-0.5 h-2 w-2 rounded-full"
                          style={{ backgroundColor: char.accent }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-[#ece8df]">
                          {char.name}
                        </span>
                        <span className="block truncate text-[10px] text-[#9c9890]">
                          {char.role}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage & Checkpoint Select — click any reached act to jump to its checkpoints */}
            <div className="mt-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9c9890]">
                Stages · Click an act for checkpoints
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {CHAPTERS.map((ch, idx) => {
                  const unlocked = idx <= unlockedChapterIndex;
                  const shortAct = ch.chapterTitle.split(' · ')[0];
                  const shortName = ch.chapterTitle.split(' · ')[1] ?? ch.chapterTitle;
                  const isSelected = selectedStageIdx === idx;
                  const isCurrent = idx === (saved.chapterIndex ?? 0) && canContinue;
                  return (
                    <button
                      key={ch.chapterIndex}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => handleSelectStage(idx)}
                      className={
                        !unlocked
                          ? 'flex items-center justify-between border border-[#1d222c] bg-[#0b0e14]/60 px-2.5 py-2 text-left text-[11px] text-[#55534e] cursor-not-allowed'
                          : isSelected
                            ? 'flex flex-col border border-[#f2ca77] bg-[#241c11]/95 px-2.5 py-2 text-left transition-colors'
                            : isCurrent
                              ? 'flex flex-col border border-[#c98a22]/80 bg-[#1a1610]/90 px-2.5 py-2 text-left transition-colors hover:border-[#f2ca77]'
                              : 'flex flex-col border border-[#2c3340] bg-[#10141c]/90 px-2.5 py-2 text-left transition-colors hover:border-[#eab354]'
                      }
                    >
                      <span className="flex w-full items-center justify-between gap-1">
                        <span className={unlocked ? 'text-[10px] font-semibold uppercase tracking-wider text-[#eab354]' : 'text-[10px] uppercase tracking-wider text-[#4e4c48]'}>
                          {shortAct}
                        </span>
                        {!unlocked && <Lock className="h-3 w-3 shrink-0 text-[#4e4c48]" />}
                      </span>
                      <span className={unlocked ? 'truncate text-[11px] font-medium text-[#e5e0d5]' : 'truncate text-[11px] text-[#4e4c48]'}>
                        {shortName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedStageIdx !== null && CHAPTERS[selectedStageIdx] && (
                <div className="mt-2.5 border border-[#3d3426] bg-[#0b0e14]/95 p-2.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#eab354]">
                      {CHAPTERS[selectedStageIdx].chapterTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedStageIdx(null)}
                      aria-label="Close checkpoints"
                      className="text-[#8e8a82] hover:text-[#f2ca77]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CHAPTERS[selectedStageIdx].checkpoints.map((cp, cpIdx) => {
                      const cpUnlocked = unlockedCheckpointSet.has(cp.id);
                      return (
                        <button
                          key={cp.id}
                          type="button"
                          disabled={!cpUnlocked}
                          onClick={() => handleSelectCheckpoint(selectedStageIdx, cp.id)}
                          className={
                            cpUnlocked
                              ? 'inline-flex items-center gap-1.5 border border-[#323a48] bg-[#131822] px-2.5 py-1.5 text-[11px] font-medium text-[#ece8df] transition-colors hover:border-[#eab354] hover:text-[#f2ca77]'
                              : 'inline-flex cursor-not-allowed items-center gap-1.5 border border-[#1d222c] bg-[#0b0e14]/70 px-2.5 py-1.5 text-[11px] text-[#55534e]'
                          }
                        >
                          {cpUnlocked ? (
                            <span className="font-mono-tabular text-[10px] text-[#eab354]">
                              {cpIdx + 1}
                            </span>
                          ) : (
                            <Lock className="h-3 w-3 shrink-0 text-[#4e4c48]" />
                          )}
                          <span>{cp.zoneName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-[#222833] pt-4 text-xs text-[#9c9890]">
              <div className="flex flex-wrap items-center gap-2">
                <span>Press H anytime for controls</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="text-[#eab354] underline-offset-2 hover:underline"
                >
                  Controls
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono-tabular text-[#7f7b73]">
                {activeCheckpoint && canContinue && (
                  <span>
                    {savedChapter.chapterTitle} · {activeCheckpoint.zoneName}
                  </span>
                )}
                {saved.bestTimeSeconds !== null && (
                  <>
                    {activeCheckpoint && canContinue && <span aria-hidden="true">·</span>}
                    <span>Best time: {formatTime(saved.bestTimeSeconds)}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pause Modal */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07090d]/82 p-6">
          <div className="w-full max-w-sm border border-[#2a313d] bg-[#0e1218] p-7">
            <h2 className="font-display text-2xl font-bold text-[#f2eee5]">Paused</h2>
            <p className="mt-1 text-xs text-[#9c9890]">
              {hud.chapterTitle} · {hud.zoneName}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('PLAYING')}
                className="flex w-full items-center justify-center gap-2 bg-[#c98a22] px-4 py-2.5 text-sm font-semibold text-[#0a0c10] transition-colors hover:bg-[#dea036]"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartCheckpoint()}
                className="flex w-full items-center justify-center gap-2 border border-[#2c3340] bg-[#141922] px-4 py-2.5 text-sm font-medium text-[#ece8df] transition-colors hover:border-[#eab354]"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Checkpoint
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('TITLE')}
                className="w-full border border-[#242a35] bg-transparent px-4 py-2.5 text-sm font-medium text-[#a8a39a] transition-colors hover:text-[#ece8df]"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Screen */}
      {hud.phase === 'VICTORY' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07090d]/88 p-6">
          <div className="w-full max-w-md border border-[#3d3426] bg-[#0e1218] p-8">
            <p className="scary-text font-mono-tabular text-xs uppercase tracking-[0.22em] text-[#c74f38]">
              the ticking stopped
            </p>
            <h2 className="scary-title font-display mt-2 text-4xl font-normal text-[#efe8d8]">
              You Got Out
            </h2>
            <p className="mt-3 text-base italic leading-relaxed text-[#a89f92]">
              Cold daylight poured through the open iron gate. The boy walked down the wet hill
              alone and never turned around.
            </p>
            <div className="mt-5 flex items-center gap-3 border-y border-[#232934] py-3 text-xs font-mono-tabular text-[#c8c0b0]">
              <span>Time {formatTime(hud.elapsedSeconds)}</span>
              <span aria-hidden="true">·</span>
              <span>Caught {hud.deaths}</span>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={handleStartNew}
                className="flex-1 bg-[#c98a22] px-5 py-3 text-sm font-semibold text-[#0a0c10] transition-colors hover:bg-[#dea036] whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('TITLE')}
                className="border border-[#2e3542] bg-[#141922] px-4 py-3 text-sm font-medium text-[#d6d1c7] transition-colors hover:border-[#eab354] whitespace-nowrap"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </main>
  );
}
