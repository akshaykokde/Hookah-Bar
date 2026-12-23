import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HookahCanvas } from './components/HookahCanvas';
import { HUD } from './components/HUD';
import { AgeGateModal } from './components/AgeGateModal';
import { CameraPrompt } from './components/CameraPrompt';
import { HOOKAH_FLAVORS } from './utils/flavors';
import { GestureState, HookahFlavor, LiveTrackingState } from './types';
import {
  initHandLandmarker,
  initFaceLandmarker,
  analyzeHandGestures,
  analyzeFaceGestures,
} from './utils/mediapipe';
import { soundManager } from './utils/audio';
import { HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';

export default function App() {
  const [isVerified, setIsVerified] = useState<boolean>(() => {
    return sessionStorage.getItem('hookah_baar_age_verified') === 'true';
  });

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Throttled UI state for HUD only (canvas reads liveStateRef directly at 60fps)
  const [gestureState, setGestureState] = useState<GestureState>('idle');
  const [drawCharge, setDrawCharge] = useState<number>(0);
  const [lungSmoke, setLungSmoke] = useState<number>(0);
  const [bowlFreshness, setBowlFreshness] = useState<number>(100);
  const [isMirrored, setIsMirrored] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showLandmarks, setShowLandmarks] = useState<boolean>(false);
  const [selectedFlavor, setSelectedFlavor] = useState<HookahFlavor>(HOOKAH_FLAVORS[0]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const mouthThresholdY = 0.32;

  const liveStateRef = useRef<LiveTrackingState>({
    handAnalysis: null,
    faceAnalysis: null,
    lastMouthNorm: null,
    gestureState: 'idle',
    drawCharge: 0,
    lungSmoke: 0,
    coalHeat: 0.08,
    bowlFreshness: 100,
    isMirrored: true,
    showLandmarks: false,
    flavor: HOOKAH_FLAVORS[0],
    mouthThresholdY,
    pendingEvents: [],
  });

  // Sync user controls into liveStateRef
  useEffect(() => {
    liveStateRef.current.isMirrored = isMirrored;
  }, [isMirrored]);

  useEffect(() => {
    liveStateRef.current.showLandmarks = showLandmarks;
  }, [showLandmarks]);

  useEffect(() => {
    liveStateRef.current.flavor = selectedFlavor;
  }, [selectedFlavor]);

  const handleAgeVerified = () => {
    setIsVerified(true);
    sessionStorage.setItem('hookah_baar_age_verified', 'true');
  };

  const stopCamera = useCallback(() => {
    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    soundManager.stopBubbling();
    const s = liveStateRef.current;
    s.handAnalysis = null;
    s.faceAnalysis = null;
    s.gestureState = 'idle';
    s.drawCharge = 0;
    s.lungSmoke = 0;
    s.coalHeat = 0.08;
    s.pendingEvents.length = 0;

    setIsCameraActive(false);
    setGestureState('idle');
    setDrawCharge(0);
    setLungSmoke(0);
  }, []);

  const startCamera = async () => {
    setError(null);
    setIsLoadingModel(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await new Promise<void>((resolve) => {
          if (video.readyState >= 2) {
            resolve();
            return;
          }
          const onReady = () => {
            video.removeEventListener('loadeddata', onReady);
            resolve();
          };
          video.addEventListener('loadeddata', onReady);
        });
        await video.play();
      }

      // Initialize HandLandmarker (required) and FaceLandmarker (optional enhancement for mouth/O-ring tracking)
      const [hand, face] = await Promise.all([
        initHandLandmarker(),
        initFaceLandmarker(),
      ]);

      handLandmarkerRef.current = hand;
      faceLandmarkerRef.current = face;

      setIsLoadingModel(false);
      setIsCameraActive(true);
    } catch (err: unknown) {
      setIsLoadingModel(false);
      stopCamera();
      const errorMessage =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Webcam permission was denied. Please allow camera access in your browser to play.'
            : err.name === 'NotFoundError'
            ? 'No camera found on your system. Please connect a webcam.'
            : `Failed to initialize camera or vision model: ${err.message}`
          : 'Failed to access camera.';
      setError(errorMessage);
    }
  };

  // Real-time Hand + Face detection & Hookah state machine
  useEffect(() => {
    if (!isCameraActive || !handLandmarkerRef.current || !videoRef.current) return;

    let isRunning = true;
    let lastVideoTime = -1;
    let lastTimestampMs = 0;
    let lastFrameTime = performance.now();
    let lastHudSync = 0;

    let holdSmokeTimer = 0;
    let ringCooldown = 0;
    let cloudCooldown = 0;
    let inhaleGraceTimer = 0;
    let exhaleStarted = false;
    let wasPinching = false;
    let lastSyncedState: GestureState = liveStateRef.current.gestureState;

    const processFrame = () => {
      if (!isRunning) return;

      const video = videoRef.current;
      const handLandmarker = handLandmarkerRef.current;
      const faceLandmarker = faceLandmarkerRef.current;
      const s = liveStateRef.current;

      const now = performance.now();
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      // Run MediaPipe inference only when a fresh video frame arrives with strictly monotonic timestamp
      if (video && video.readyState >= 2 && video.videoWidth > 0 && handLandmarker) {
        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          lastTimestampMs = Math.max(lastTimestampMs + 1, Math.round(now));

          try {
            const handRes = handLandmarker.detectForVideo(video, lastTimestampMs);
            if (handRes.landmarks && handRes.landmarks.length > 0) {
              const analysis = analyzeHandGestures(handRes.landmarks[0], wasPinching);
              wasPinching = Boolean(analysis && analysis.isPinch);
              s.handAnalysis = analysis;
            } else {
              wasPinching = false;
              s.handAnalysis = null;
            }
          } catch {
            // Skip occasional transient frame error
          }

          if (faceLandmarker) {
            try {
              const faceRes = faceLandmarker.detectForVideo(video, lastTimestampMs);
              if (faceRes.faceLandmarks && faceRes.faceLandmarks.length > 0) {
                const face = analyzeFaceGestures(
                  faceRes.faceLandmarks[0],
                  faceRes.faceBlendshapes
                );
                s.faceAnalysis = face;
                if (face) {
                  s.lastMouthNorm = { x: face.mouthCenter.x, y: face.mouthCenter.y };
                }
              } else {
                s.faceAnalysis = null;
              }
            } catch {
              // Skip occasional transient frame error
            }
          }
        }
      }

      const hand = s.handAnalysis;
      const face = s.faceAnalysis;
      const isPinch = Boolean(hand && hand.isPinch);

      // Check if pinched mouthpiece tip is near the detected mouth
      let isNearMouth = false;
      if (isPinch && hand && face) {
        const tipApproxX = hand.pinchPos.x + Math.cos(hand.angle) * (hand.handScale * 0.72);
        const tipApproxY = hand.pinchPos.y + Math.sin(hand.angle) * (hand.handScale * 0.72);
        const distTip = Math.hypot(
          tipApproxX - face.mouthCenter.x,
          tipApproxY - face.mouthCenter.y
        );
        const distPinch = Math.hypot(
          hand.pinchPos.x - face.mouthCenter.x,
          hand.pinchPos.y - face.mouthCenter.y
        );
        const hitRadius = Math.max(0.15, face.faceWidth * 0.85);
        isNearMouth = Math.min(distTip, distPinch) < hitRadius;
      }

      // Only inhale when pinched near mouth AND actually acting like inhaling (lip seal/purse/parted draw)
      const isActingInhale = Boolean(face && face.isInhalePose);
      let isDrawingNow = false;
      if (isNearMouth && isActingInhale) {
        inhaleGraceTimer = 0.22; // tiny grace prevents flicker during a real inhale
        isDrawingNow = true;
      } else if (isNearMouth && s.gestureState === 'drawing' && inhaleGraceTimer > 0) {
        inhaleGraceTimer = Math.max(0, inhaleGraceTimer - dt);
        isDrawingNow = true;
      } else {
        inhaleGraceTimer = 0;
      }

      // Cool timers
      if (ringCooldown > 0) ringCooldown = Math.max(0, ringCooldown - dt);
      if (cloudCooldown > 0) cloudCooldown = Math.max(0, cloudCooldown - dt);

      // --- State Machine ---
      if (isDrawingNow) {
        // Actively drawing smoke from the hookah pot!
        s.gestureState = 'drawing';
        const inhaleBoost = face ? 0.75 + face.inhaleScore * 0.5 : 1;
        s.drawCharge = Math.min(1.0, s.drawCharge + (dt / 1.8) * inhaleBoost);
        s.coalHeat = Math.min(1.0, s.coalHeat + dt * 1.3 * inhaleBoost);
        holdSmokeTimer = 0;
        exhaleStarted = false;

        soundManager.startBubbling();
        soundManager.setBubbleIntensity(s.drawCharge);
      } else {
        soundManager.stopBubbling();
        // Coal gradually cools back toward a warm glowing ember
        s.coalHeat = Math.max(0.08, s.coalHeat - dt * 0.2);

        // If user just finished a draw, move accumulated smoke into lungs!
        if (s.drawCharge > 0.01) {
          if (s.drawCharge >= 0.08) {
            s.lungSmoke = Math.min(1.0, Math.max(s.lungSmoke, s.drawCharge));
            const burned = Math.max(2, s.drawCharge * 7.5);
            s.bowlFreshness = Math.max(0, s.bowlFreshness - burned);
            holdSmokeTimer = 0;
            exhaleStarted = false;
            ringCooldown = 0;
            cloudCooldown = 0;
          }
          s.drawCharge = 0;
        }

        // If holding inhaled smoke, listen to the person's mouth!
        if (s.lungSmoke > 0.02) {
          holdSmokeTimer += dt;
          const mouthOrigin = face ? face.mouthCenter : s.lastMouthNorm ?? undefined;

          if (face && face.isRoundMouth) {
            // Round "O" mouth -> blow crisp expanding SMOKE RINGS!
            s.gestureState = 'ringing';
            exhaleStarted = false;
            if (ringCooldown <= 0) {
              s.pendingEvents.push({
                type: 'ring',
                intensity: Math.min(1, 0.55 + s.lungSmoke * 0.45),
                originNorm: mouthOrigin,
              });
              soundManager.playSmokeRingSound();
              s.lungSmoke = Math.max(0, s.lungSmoke - 0.17);
              ringCooldown = 0.42;
            }
          } else if (
            (face && face.isMouthOpen && holdSmokeTimer > 0.14) ||
            exhaleStarted ||
            holdSmokeTimer > 0.9
          ) {
            // Normal exhale -> billowing dense smoke cloud from the person's mouth!
            if (!exhaleStarted) {
              exhaleStarted = true;
              soundManager.playExhaleSound(s.lungSmoke);
            }
            s.gestureState = 'exhaling';
            if (cloudCooldown <= 0) {
              s.pendingEvents.push({
                type: 'cloud-puff',
                intensity: Math.min(1, 0.4 + s.lungSmoke * 0.65),
                originNorm: mouthOrigin,
              });
              cloudCooldown = 0.08;
            }
            s.lungSmoke = Math.max(0, s.lungSmoke - dt * 0.64);
          } else {
            s.gestureState = 'holding-smoke';
          }
        } else {
          s.lungSmoke = 0;
          exhaleStarted = false;
          if (isNearMouth) {
            s.gestureState = 'ready-to-draw';
          } else {
            s.gestureState = isPinch ? 'holding' : 'idle';
          }
        }
      }

      // Throttled HUD sync (~15fps or immediately on state transition)
      if (now - lastHudSync > 65 || s.gestureState !== lastSyncedState) {
        lastHudSync = now;
        lastSyncedState = s.gestureState;
        setGestureState(s.gestureState);
        setDrawCharge(s.drawCharge);
        setLungSmoke(s.lungSmoke);
        setBowlFreshness(s.bowlFreshness);
      }

      animFrameIdRef.current = requestAnimationFrame(processFrame);
    };

    animFrameIdRef.current = requestAnimationFrame(processFrame);

    return () => {
      isRunning = false;
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isCameraActive]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleToggleCamera = () => {
    if (isCameraActive) {
      stopCamera();
    } else {
      startCamera();
    }
  };

  const handleRefillBowl = () => {
    soundManager.playRefillSound();
    liveStateRef.current.bowlFreshness = 100;
    liveStateRef.current.coalHeat = Math.max(liveStateRef.current.coalHeat, 0.55);
    setBowlFreshness(100);
  };

  const handleToggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    soundManager.setMuted(nextMute);
  };

  return (
    <div className="relative w-screen h-screen bg-[#0d0b09] text-[#e8ded2] overflow-hidden flex flex-col items-center justify-center font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Age Gate on Load */}
      {!isVerified && <AgeGateModal onVerified={handleAgeVerified} />}

      {/* Off-screen video element (avoids display:none decoding stalls in some browsers) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="pointer-events-none fixed -left-[9999px] top-0 w-px h-px opacity-0"
        width={1280}
        height={720}
      />

      {/* Main Procedural Hookah Stage & Canvas */}
      <main className="relative w-full h-full flex items-center justify-center">
        <HookahCanvas videoRef={videoRef} liveStateRef={liveStateRef} />

        {/* HUD Overlay */}
        <HUD
          isCameraActive={isCameraActive}
          gestureState={gestureState}
          drawCharge={drawCharge}
          lungSmoke={lungSmoke}
          bowlFreshness={bowlFreshness}
          isMirrored={isMirrored}
          isMuted={isMuted}
          showLandmarks={showLandmarks}
          selectedFlavor={selectedFlavor}
          onToggleCamera={handleToggleCamera}
          onToggleMirror={() => setIsMirrored((m) => !m)}
          onToggleMute={handleToggleMute}
          onToggleLandmarks={() => setShowLandmarks((v) => !v)}
          onRefillBowl={handleRefillBowl}
          onSelectFlavor={setSelectedFlavor}
          isLoadingModel={isLoadingModel}
        />

        {/* Camera Start Prompt & Error Handler */}
        {(!isCameraActive || error) && (
          <CameraPrompt
            isLoading={isLoadingModel}
            error={error}
            onStartCamera={startCamera}
            onRetry={startCamera}
          />
        )}
      </main>
    </div>
  );
}
