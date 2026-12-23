import React from 'react';
import {
  Camera,
  CameraOff,
  RotateCcw,
  FlipHorizontal,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Flame,
  Sparkles,
  Circle,
  Wind,
} from 'lucide-react';
import { GestureState, HookahFlavor } from '../types';
import { HOOKAH_FLAVORS } from '../utils/flavors';

interface HUDProps {
  isCameraActive: boolean;
  gestureState: GestureState;
  drawCharge: number;
  lungSmoke: number;
  bowlFreshness: number;
  isMirrored: boolean;
  isMuted: boolean;
  showLandmarks: boolean;
  selectedFlavor: HookahFlavor;
  onToggleCamera: () => void;
  onToggleMirror: () => void;
  onToggleMute: () => void;
  onToggleLandmarks: () => void;
  onRefillBowl: () => void;
  onSelectFlavor: (flavor: HookahFlavor) => void;
  isLoadingModel: boolean;
}

export const HUD: React.FC<HUDProps> = ({
  isCameraActive,
  gestureState,
  drawCharge,
  lungSmoke,
  bowlFreshness,
  isMirrored,
  isMuted,
  showLandmarks,
  selectedFlavor,
  onToggleCamera,
  onToggleMirror,
  onToggleMute,
  onToggleLandmarks,
  onRefillBowl,
  onSelectFlavor,
  isLoadingModel,
}) => {
  const stateLabels: Record<
    GestureState,
    { text: string; bg: string; border: string; textCol: string; dot: string }
  > = {
    idle: {
      text: 'IDLE · PINCH THUMB & INDEX TO HOLD HOSE',
      bg: 'bg-[#1b1814]/90',
      border: 'border-[#383023]',
      textCol: 'text-[#9c8e7c]',
      dot: 'bg-[#5e5344]',
    },
    holding: {
      text: 'PINCHING HOSE · BRING TIP TO MOUTH',
      bg: 'bg-[#241c10]/95',
      border: 'border-[#c99738]/60',
      textCol: 'text-[#e8be66]',
      dot: 'bg-[#dfad4b]',
    },
    'ready-to-draw': {
      text: 'AT MOUTH · PURSE LIPS & INHALE',
      bg: 'bg-[#2e200e]/95',
      border: 'border-[#ff9d42]/75',
      textCol: 'text-[#ffd099]',
      dot: 'bg-[#ff9d42] animate-pulse',
    },
    drawing: {
      text: 'DRAWING · BURNING COAL',
      bg: 'bg-[#3d1808]/95',
      border: 'border-[#ff5900]/75',
      textCol: 'text-[#ffb380]',
      dot: 'bg-[#ff5500] animate-ping',
    },
    'holding-smoke': {
      text: 'HOLDING SMOKE · BLOW OR MAKE "O"',
      bg: 'bg-[#24201a]/95',
      border: 'border-[#e6bd65]/75',
      textCol: 'text-[#f5dfa4]',
      dot: 'bg-[#f2cc70] animate-pulse',
    },
    exhaling: {
      text: 'EXHALING SMOKE CLOUD',
      bg: 'bg-[#212326]/95',
      border: 'border-[#9ab5d6]/70',
      textCol: 'text-[#d0e2f5]',
      dot: 'bg-[#a3c2e6] animate-pulse',
    },
    ringing: {
      text: 'BLOWING SMOKE RINGS',
      bg: 'bg-[#2c2214]/95',
      border: 'border-[#ffe082]/80',
      textCol: 'text-[#ffe69a]',
      dot: 'bg-[#ffe082] animate-ping',
    },
  };

  const currentBadge = stateLabels[gestureState];

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-4 md:p-6 z-20">
      {/* Top Bar */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pointer-events-auto">
        {/* Brand */}
        <div className="flex items-center space-x-3 bg-[#110f0c]/90 border border-[#31291e] px-3.5 py-2 rounded-sm backdrop-blur-md self-start">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#784d12] to-[#dfad4b] flex items-center justify-center text-[#110f0c] font-bold shadow-md shadow-[#dfad4b]/20">
            <Flame className="w-4 h-4 fill-current" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold font-['Cinzel',serif] tracking-wider text-[#f5ede0] leading-none">
              HOOKAH BAAR
            </h1>
            <span className="text-[10px] uppercase tracking-widest text-[#a89578] font-medium">
              Gestural Shisha Simulator
            </span>
          </div>
        </div>

        {/* Center Status Indicator */}
        <div className="flex items-center justify-center">
          <div
            id="status-badge"
            className={`px-3.5 py-2 border rounded-sm flex items-center space-x-2.5 backdrop-blur-md transition-colors duration-200 ${currentBadge.bg} ${currentBadge.border}`}
          >
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${currentBadge.dot}`} />
            <span className={`text-[11px] sm:text-xs font-bold tracking-wider font-['Cinzel',serif] ${currentBadge.textCol}`}>
              {currentBadge.text}
            </span>
          </div>
        </div>

        {/* Bowl Freshness & Refill */}
        <div className="flex items-center space-x-3 bg-[#110f0c]/90 border border-[#31291e] px-3.5 py-2 rounded-sm backdrop-blur-md self-end md:self-auto">
          <div className="flex flex-col min-w-[110px]">
            <div className="flex justify-between items-center text-[10px] uppercase tracking-wider mb-1">
              <span className="text-[#a89578] font-medium">Bowl Flavor</span>
              <span
                className={`font-semibold ${
                  bowlFreshness < 25
                    ? 'text-red-400'
                    : bowlFreshness < 60
                    ? 'text-amber-300'
                    : 'text-[#dfad4b]'
                }`}
              >
                {Math.round(bowlFreshness)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#211b13] rounded-full overflow-hidden border border-[#382e20]">
              <div
                className="h-full bg-gradient-to-r from-[#b3741b] to-[#dfad4b] transition-all duration-300"
                style={{ width: `${bowlFreshness}%` }}
              />
            </div>
          </div>

          <button
            id="btn-refill-bowl"
            onClick={onRefillBowl}
            title="Rekindle coals & refill shisha bowl"
            className="p-1.5 bg-[#241e15] hover:bg-[#382e1f] text-[#dfad4b] hover:text-[#fae084] border border-[#4a3c26] rounded-sm transition-colors cursor-pointer flex items-center space-x-1 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[10px] uppercase font-semibold tracking-wider">Refill</span>
          </button>
        </div>
      </header>

      {/* Compact Vertical Side Meter (Right edge — keeps face completely clear) */}
      {(gestureState === 'drawing' ||
        ((gestureState === 'holding-smoke' ||
          gestureState === 'ringing' ||
          gestureState === 'exhaling') &&
          lungSmoke > 0.04)) && (() => {
        const isDrawing = gestureState === 'drawing';
        const isRinging = gestureState === 'ringing';
        const isExhaling = gestureState === 'exhaling';
        const pct = Math.round(
          Math.min(100, Math.max(0, (isDrawing ? drawCharge : lungSmoke) * 100))
        );
        const label = isDrawing
          ? 'INHALE'
          : isRinging
          ? 'RINGS'
          : isExhaling
          ? 'EXHALE'
          : 'HOLD';

        return (
          <aside
            id="side-smoke-meter"
            className={`absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 py-3 px-2 rounded-sm border backdrop-blur-md pointer-events-none transition-colors ${
              isDrawing
                ? 'bg-[#1a110a]/90 border-[#ff7722]/65'
                : isRinging
                ? 'bg-[#1c160d]/90 border-[#ffe082]/70'
                : 'bg-[#13120f]/88 border-[#c99738]/45'
            }`}
          >
            {isDrawing ? (
              <Sparkles className="w-3.5 h-3.5 text-[#ffd978]" />
            ) : isRinging ? (
              <Circle className="w-3.5 h-3.5 text-[#ffe082]" />
            ) : (
              <Wind className="w-3.5 h-3.5 text-[#d0e2f5]" />
            )}

            {/* Vertical Fill Bar (bottom to top) */}
            <div className="relative w-2.5 h-32 sm:h-40 bg-[#211b13] rounded-full overflow-hidden border border-[#3d3224]">
              <div
                className={`absolute inset-x-0 bottom-0 rounded-full transition-all duration-75 ${
                  isDrawing
                    ? 'bg-gradient-to-t from-[#ff4400] via-[#ffaa00] to-[#fff3b0]'
                    : isRinging
                    ? 'bg-gradient-to-t from-[#c99738] to-[#ffe69a]'
                    : 'bg-gradient-to-t from-[#9ab5d6] to-[#f5e6c4]'
                }`}
                style={{ height: `${pct}%` }}
              />
            </div>

            <span
              className={`text-[10px] font-semibold tabular-nums ${
                isDrawing ? 'text-[#ffb076]' : 'text-[#e8dfd2]'
              }`}
            >
              {pct}%
            </span>

            <span
              className={`text-[9px] font-bold tracking-[0.2em] font-['Cinzel',serif] ${
                isDrawing
                  ? 'text-[#ffb076]'
                  : isRinging
                  ? 'text-[#ffe082]'
                  : 'text-[#d0e2f5]'
              }`}
              style={{ writingMode: 'vertical-rl' }}
            >
              {label}
            </span>
          </aside>
        );
      })()}

      {/* Bottom Bar */}
      <footer className="flex flex-col gap-2.5 pointer-events-auto">
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#110f0c]/90 border border-[#2d251a] p-2.5 sm:p-3 rounded-sm backdrop-blur-md">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <button
              id="btn-toggle-camera"
              onClick={onToggleCamera}
              disabled={isLoadingModel}
              className={`px-3.5 py-2 rounded-sm text-xs uppercase font-bold tracking-wider transition-colors flex items-center space-x-2 cursor-pointer border ${
                isCameraActive
                  ? 'bg-[#291e12] border-[#806024] text-[#ffd276] hover:bg-[#362716]'
                  : 'bg-[#c99738] border-[#dfad4b] text-[#0f0e0c] hover:bg-[#dfad4b]'
              }`}
            >
              {isCameraActive ? (
                <>
                  <CameraOff className="w-4 h-4 text-[#dfad4b]" />
                  <span>Turn Off Camera</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Turn On Camera</span>
                </>
              )}
            </button>

            <button
              id="btn-toggle-mirror"
              onClick={onToggleMirror}
              title={isMirrored ? 'Selfie View (Mirrored)' : 'Direct View (Unmirrored)'}
              className={`p-2 rounded-sm text-xs border transition-colors cursor-pointer flex items-center space-x-1.5 ${
                isMirrored
                  ? 'bg-[#1f1b14] border-[#4a3b25] text-[#dfad4b]'
                  : 'bg-[#151310] border-[#2e261a] text-[#7a6f60]'
              }`}
            >
              <FlipHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline text-[11px] font-medium">
                {isMirrored ? 'Mirrored' : 'Flipped'}
              </span>
            </button>

            <button
              id="btn-toggle-sound"
              onClick={onToggleMute}
              title={isMuted ? 'Unmute Hookah Bubbling & Breath' : 'Mute Sound'}
              className={`p-2 rounded-sm text-xs border transition-colors cursor-pointer flex items-center space-x-1.5 ${
                !isMuted
                  ? 'bg-[#1f1b14] border-[#4a3b25] text-[#dfad4b]'
                  : 'bg-[#151310] border-[#2e261a] text-[#7a6f60]'
              }`}
            >
              {!isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline text-[11px] font-medium">
                {!isMuted ? 'Sound On' : 'Muted'}
              </span>
            </button>

            <button
              id="btn-toggle-landmarks"
              onClick={onToggleLandmarks}
              title={showLandmarks ? 'Hide Hand & Mouth Tracking' : 'Show Hand & Mouth Tracking'}
              className={`p-2 rounded-sm text-xs border transition-colors cursor-pointer flex items-center space-x-1.5 ${
                showLandmarks
                  ? 'bg-[#1f1b14] border-[#4a3b25] text-[#dfad4b]'
                  : 'bg-[#151310] border-[#2e261a] text-[#7a6f60]'
              }`}
            >
              {showLandmarks ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline text-[11px] font-medium">Tracking</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-[10px] uppercase font-semibold tracking-wider text-[#8e7f6e] hidden md:inline">
              Flavor:
            </span>
            <div className="flex items-center space-x-1 overflow-x-auto py-0.5">
              {HOOKAH_FLAVORS.map((fl) => (
                <button
                  key={fl.id}
                  id={`flavor-${fl.id}`}
                  onClick={() => onSelectFlavor(fl)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedFlavor.id === fl.id
                      ? 'bg-[#2e2314] border-[#dfad4b] text-[#ffd978]'
                      : 'bg-[#151310] border-[#2a2318] text-[#918371] hover:text-[#d4c3ac] hover:border-[#3d3324]'
                  }`}
                  title={fl.tagline}
                >
                  {fl.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-center px-2">
          <p className="text-[11px] text-[#706454] leading-tight">
            18+ · a simulation with no tobacco or nicotine. Smoking is injurious to health.
          </p>
          <p className="text-[10px] text-[#4d4438] mt-0.5">
            The camera feed is processed entirely on your device and never leaves your browser.
          </p>
        </div>
      </footer>
    </div>
  );
};
