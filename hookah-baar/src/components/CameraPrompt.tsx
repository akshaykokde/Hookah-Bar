import React from 'react';
import { Camera, AlertCircle, RefreshCw, Sparkles, Hand, ArrowUp, Wind } from 'lucide-react';

interface CameraPromptProps {
  isLoading: boolean;
  error: string | null;
  onStartCamera: () => void;
  onRetry: () => void;
}

export const CameraPrompt: React.FC<CameraPromptProps> = ({
  isLoading,
  error,
  onStartCamera,
  onRetry,
}) => {
  if (error) {
    return (
      <div
        id="camera-error-container"
        className="absolute inset-0 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 z-30 pointer-events-auto"
      >
        <div className="max-w-md w-full border border-red-900/60 bg-[#16110f] p-6 md:p-8 rounded-sm text-center lounge-glow">
          <div className="mx-auto w-12 h-12 rounded-full bg-red-950/50 border border-red-800 text-red-400 flex items-center justify-center mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold font-['Cinzel',serif] text-[#f2e6d6] mb-2">
            Camera Connection Required
          </h2>
          <p className="text-xs text-[#c4b5a4] leading-relaxed mb-6">
            {error}
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              id="btn-retry-camera"
              onClick={onRetry}
              className="w-full py-2.5 px-4 bg-[#c99738] hover:bg-[#dfad4b] text-[#110f0c] text-xs uppercase font-bold tracking-wider rounded-sm transition-colors cursor-pointer flex items-center justify-center space-x-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Camera Permission</span>
            </button>
            <p className="text-[11px] text-[#786c5e]">
              Please ensure your browser has granted permission to access your webcam.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id="camera-starter-overlay"
      className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 z-20 pointer-events-auto"
    >
      <div className="max-w-lg w-full border border-[#403423] bg-[#14120e]/95 p-6 md:p-8 rounded-sm text-center shadow-2xl lounge-glow">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-tr from-[#694411] to-[#dfad4b] text-[#110f0c] mb-4 shadow-lg shadow-[#c99738]/20">
          {isLoading ? (
            <RefreshCw className="w-7 h-7 animate-spin" />
          ) : (
            <Camera className="w-7 h-7" />
          )}
        </div>

        <h2 className="text-2xl font-bold font-['Cinzel',serif] tracking-wide text-[#f4eee4] mb-2">
          Step into the Lounge
        </h2>
        <p className="text-xs md:text-sm text-[#b3a492] mb-6 leading-relaxed max-w-md mx-auto">
          Control your personal virtual shisha with intuitive hand gestures. Hold the hose, draw at mouth level, and watch thick procedural smoke drift across your room.
        </p>

        {/* 3 Step gesture infographic */}
        <div className="grid grid-cols-3 gap-2.5 mb-6 text-left">
          <div className="bg-[#1c1813] border border-[#332a1d] p-3 rounded-sm">
            <div className="flex items-center space-x-1.5 text-[#dfad4b] mb-1">
              <Hand className="w-4 h-4" />
              <span className="text-[10px] font-bold uppercase tracking-wider">1. Pinch</span>
            </div>
            <p className="text-[11px] text-[#9c8e7c] leading-snug">
              Pinch your thumb and index finger together to hold the hose.
            </p>
          </div>

          <div className="bg-[#1c1813] border border-[#332a1d] p-3 rounded-sm">
            <div className="flex items-center space-x-1.5 text-[#ff8833] mb-1">
              <ArrowUp className="w-4 h-4" />
              <span className="text-[10px] font-bold uppercase tracking-wider">2. Inhale</span>
            </div>
            <p className="text-[11px] text-[#9c8e7c] leading-snug">
              Bring tip to your lips &amp; purse/part them to inhale &amp; burn coal.
            </p>
          </div>

          <div className="bg-[#1c1813] border border-[#332a1d] p-3 rounded-sm">
            <div className="flex items-center space-x-1.5 text-[#9ab5d6] mb-1">
              <Wind className="w-4 h-4" />
              <span className="text-[10px] font-bold uppercase tracking-wider">3. Exhale</span>
            </div>
            <p className="text-[11px] text-[#9c8e7c] leading-snug">
              Lower hand to blow clouds, or make an &ldquo;O&rdquo; mouth for smoke rings.
            </p>
          </div>
        </div>

        <button
          id="btn-start-camera-main"
          onClick={onStartCamera}
          disabled={isLoading}
          className="w-full py-3.5 px-6 bg-[#c99738] hover:bg-[#dfad4b] text-[#110f0c] text-xs md:text-sm uppercase font-bold tracking-widest transition-all rounded-sm shadow-xl shadow-[#c99738]/25 cursor-pointer flex items-center justify-center space-x-2"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Loading Vision Model...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Turn On Camera & Enter</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-[#7a6d5c] mt-3">
          Webcam is operated strictly client-side on your device.
        </p>
      </div>
    </div>
  );
};
