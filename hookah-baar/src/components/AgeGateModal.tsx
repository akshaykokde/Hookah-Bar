import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, ArrowRight, XCircle } from 'lucide-react';

interface AgeGateModalProps {
  onVerified: () => void;
}

export const AgeGateModal: React.FC<AgeGateModalProps> = ({ onVerified }) => {
  const [isBlocked, setIsBlocked] = useState(false);

  if (isBlocked) {
    return (
      <div
        id="age-gate-blocked"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#090807] px-4"
      >
        <div className="max-w-md w-full border border-[#443828] bg-[#151310] p-8 text-center rounded-sm lounge-glow">
          <div className="mx-auto w-14 h-14 flex items-center justify-center rounded-full bg-red-950/40 text-red-400 border border-red-800/40 mb-5">
            <XCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-wide font-['Cinzel',serif] text-[#f1e6d4] mb-3">
            Access Restricted
          </h2>
          <p className="text-sm text-[#b8ab9a] leading-relaxed mb-6 font-['Plus_Jakarta_Sans',sans-serif]">
            Hookah Baar is an interactive lounge simulator exclusively intended for audiences aged 18 and older. While this software contains <strong className="text-[#f1e6d4]">no tobacco, nicotine, or physical smoke</strong>, real tobacco smoking causes serious health hazards including respiratory illness, heart disease, and addiction.
          </p>
          <div className="p-3 bg-[#1e1a14] border border-[#3b3223] text-xs text-[#a69784] mb-6">
            For smoking cessation and health information, visit smokefree.gov or your local health authority.
          </div>
          <button
            id="btn-reconsider-age"
            onClick={() => setIsBlocked(false)}
            className="text-xs uppercase tracking-widest text-[#c99738] hover:text-[#e8be66] transition-colors underline cursor-pointer"
          >
            I made a mistake, I am 18 or older
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="age-gate-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md px-4"
    >
      <div className="max-w-lg w-full border border-[#3f3424] bg-[#14120e] p-7 md:p-9 rounded-sm lounge-glow">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 flex items-center justify-center rounded-sm bg-[#241e14] border border-[#54442c] text-[#dfad4b]">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-widest text-[#c99738] font-semibold">
              Age Verification Required
            </span>
            <h1 className="text-xl md:text-2xl font-bold font-['Cinzel',serif] text-[#f4ece1]">
              Are you 18 or older?
            </h1>
          </div>
        </div>

        <div className="bg-[#1b1712] border-l-2 border-[#c99738] p-4 text-xs text-[#c2b5a3] leading-relaxed mb-6 space-y-2">
          <div className="flex items-center space-x-2 text-[#e3ba64] font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Health & Safety Compliance Notice</span>
          </div>
          <p>
            <strong>Hookah Baar</strong> is a browser-based gesture simulation experiment. It contains{' '}
            <span className="text-[#f5ede3] font-semibold">no tobacco, no nicotine, and no real vapor or combustion</span>. It operates solely as a computer vision visual art toy.
          </p>
          <p className="text-[#9e8f7c]">
            Real tobacco and hookah smoking are injurious to health and habit-forming. You must be 18 years or older to enter.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button
            id="btn-age-no"
            onClick={() => setIsBlocked(true)}
            className="w-full py-3 px-4 border border-[#3a3023] bg-[#1a1712] hover:bg-[#252019] text-[#a89985] hover:text-[#d4c5b0] text-sm uppercase font-semibold tracking-wider transition-colors cursor-pointer rounded-sm"
          >
            No, I am under 18
          </button>
          <button
            id="btn-age-yes"
            onClick={onVerified}
            className="w-full py-3 px-4 bg-[#c99738] hover:bg-[#dfad4b] text-[#120f0a] text-sm uppercase font-bold tracking-wider transition-colors flex items-center justify-center space-x-2 cursor-pointer shadow-lg shadow-[#c99738]/20 rounded-sm"
          >
            <span>Yes, I am 18+</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-6 text-center">
          <p className="text-[11px] text-[#6d6252]">
            Your webcam feed runs 100% locally via on-device MediaPipe and is never recorded or transmitted.
          </p>
        </div>
      </div>
    </div>
  );
};
