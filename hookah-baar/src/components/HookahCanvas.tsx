import React, { useEffect, useRef } from 'react';
import {
  Landmark,
  HookahFlavor,
  SmokeParticle,
  SmokeRingParticle,
  SparkParticle,
  LiveTrackingState,
  FaceAnalysis,
} from '../types';

interface HookahCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  liveStateRef: React.MutableRefObject<LiveTrackingState>;
}

interface CoverTransform {
  offsetX: number;
  offsetY: number;
  drawW: number;
  drawH: number;
}

function computeCoverTransform(
  canvasW: number,
  canvasH: number,
  videoW: number,
  videoH: number
): CoverTransform {
  if (videoW <= 0 || videoH <= 0) {
    return { offsetX: 0, offsetY: 0, drawW: canvasW, drawH: canvasH };
  }
  const scale = Math.max(canvasW / videoW, canvasH / videoH);
  const drawW = videoW * scale;
  const drawH = videoH * scale;
  const offsetX = (canvasW - drawW) * 0.5;
  const offsetY = (canvasH - drawH) * 0.5;
  return { offsetX, offsetY, drawW, drawH };
}

function mapToScreen(
  nx: number,
  ny: number,
  canvasW: number,
  cover: CoverTransform,
  isMirrored: boolean
): { x: number; y: number } {
  const vx = cover.offsetX + nx * cover.drawW;
  const vy = cover.offsetY + ny * cover.drawH;
  return {
    x: isMirrored ? canvasW - vx : vx,
    y: vy,
  };
}

export const HookahCanvas: React.FC<HookahCanvasProps> = ({ videoRef, liveStateRef }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const smokeParticlesRef = useRef<SmokeParticle[]>([]);
  const vaseSmokeRef = useRef<SmokeParticle[]>([]);
  const smokeRingsRef = useRef<SmokeRingParticle[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const lastTimeRef = useRef<number>(performance.now());
  const bubblePhaseRef = useRef<number>(0);
  const chamberSmokeRef = useRef<number>(0); // 0..1 milky smoke inside glass vase
  const smoothedMouthRef = useRef<{ x: number; y: number } | null>(null);
  const smoothedFistRef = useRef<{ x: number; y: number; angle: number } | null>(null);
  const guideYRef = useRef<number>(0.32);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(320, Math.round(rect.width * dpr));
      const targetH = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    let isRunning = true;
    let animId = 0;

    const spawnMouthCloudPuff = (
      ox: number,
      oy: number,
      intensity: number,
      flavor: HookahFlavor,
      scale: number
    ) => {
      const particles = smokeParticlesRef.current;
      const count = Math.round(4 + intensity * 6);
      for (let i = 0; i < count; i++) {
        const spreadAngle = (Math.random() - 0.5) * Math.PI * 0.72 - Math.PI * 0.5;
        const outwardBoost = (Math.random() - 0.5) * 2.6 * (0.6 + intensity * 0.7);
        const speed = (0.7 + Math.random() * 2.4) * (0.55 + intensity * 0.75) * scale;
        particles.push({
          x: ox + (Math.random() - 0.5) * 24 * scale,
          y: oy + (Math.random() - 0.5) * 14 * scale,
          vx: (Math.cos(spreadAngle) * speed * 0.9 + outwardBoost * scale),
          vy: Math.sin(spreadAngle) * speed * 0.65 - (0.35 + Math.random() * 0.5) * scale,
          radius: (16 + Math.random() * 18) * scale * (0.75 + intensity * 0.5),
          growthRate: (0.45 + Math.random() * 0.65) * scale,
          alpha: 0.08,
          maxAlpha: Math.min(0.68, 0.34 + intensity * 0.34 + Math.random() * 0.12),
          decayRate: 0.0028 + Math.random() * 0.0032,
          wobbleSpeed: 1.2 + Math.random() * 2.1,
          wobbleAmp: (0.55 + Math.random() * 1.1) * scale,
          seed: Math.random() * 1000,
          tint: flavor.smokeTint,
          drag: 0.985,
        });
      }
      // Cap total particles for steady 60fps
      if (particles.length > 260) {
        particles.splice(0, particles.length - 260);
      }
    };

    const spawnSmokeRing = (
      ox: number,
      oy: number,
      intensity: number,
      flavor: HookahFlavor,
      scale: number
    ) => {
      const rings = smokeRingsRef.current;
      rings.push({
        x: ox + (Math.random() - 0.5) * 8 * scale,
        y: oy - 4 * scale,
        vx: (Math.random() - 0.5) * 1.1 * scale,
        vy: -(1.5 + Math.random() * 0.95) * scale,
        radius: (16 + intensity * 8) * scale,
        growthRate: (0.68 + Math.random() * 0.25) * scale,
        thickness: (10 + intensity * 5) * scale,
        alpha: Math.min(0.88, 0.64 + intensity * 0.24),
        decayRate: 0.0042 + Math.random() * 0.0014,
        tiltX: 0.68 + Math.random() * 0.24,
        rotation: (Math.random() - 0.5) * 0.35,
        rotSpeed: (Math.random() - 0.5) * 0.012,
        wobbleSeed: Math.random() * 500,
        wobbleAmp: (0.75 + Math.random() * 0.65) * scale,
        tint: flavor.smokeTint,
        age: 0,
      });

      // Tiny puff behind the ring as it leaves the lips
      const particles = smokeParticlesRef.current;
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: ox + (Math.random() - 0.5) * 14 * scale,
          y: oy + (Math.random() - 0.5) * 8 * scale,
          vx: (Math.random() - 0.5) * 1.2 * scale,
          vy: -(0.6 + Math.random() * 0.8) * scale,
          radius: (10 + Math.random() * 8) * scale,
          growthRate: 0.26 * scale,
          alpha: 0.28,
          maxAlpha: 0.32,
          decayRate: 0.008,
          wobbleSpeed: 2.0,
          wobbleAmp: 0.4 * scale,
          seed: Math.random() * 500,
          tint: flavor.smokeTint,
          drag: 0.97,
        });
      }

      if (rings.length > 24) {
        rings.splice(0, rings.length - 24);
      }
    };

    const render = (time: number) => {
      if (!isRunning) return;

      const dt = Math.min((time - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = time;

      const width = canvas.width;
      const height = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = width / dpr;
      const cssH = height / dpr;
      const s = Math.max(0.72, Math.min(1.38, Math.min(cssW / 960, cssH / 640))) * dpr;

      const state = liveStateRef.current;
      const {
        handAnalysis,
        faceAnalysis,
        lastMouthNorm,
        gestureState,
        drawCharge,
        lungSmoke,
        coalHeat,
        isMirrored,
        showLandmarks,
        flavor,
        mouthThresholdY,
      } = state;

      const isDrawing = gestureState === 'drawing';
      const isHolding = !!(handAnalysis && handAnalysis.isPinch);

      ctx.clearRect(0, 0, width, height);

      // 1. Draw webcam video with aspect-preserving cover transform
      const video = videoRef.current;
      const hasVideo = Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
      const cover = hasVideo && video
        ? computeCoverTransform(width, height, video.videoWidth, video.videoHeight)
        : { offsetX: 0, offsetY: 0, drawW: width, drawH: height };

      if (hasVideo && video) {
        ctx.save();
        if (isMirrored) {
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, cover.offsetX, cover.offsetY, cover.drawW, cover.drawH);
        ctx.restore();

        // Warm moody lounge vignette overlay
        const vignette = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          Math.min(width, height) * 0.25,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72
        );
        vignette.addColorStop(0, 'rgba(18, 13, 8, 0.08)');
        vignette.addColorStop(1, 'rgba(8, 6, 4, 0.52)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Ambient dark lounge backdrop when camera is off
        const grad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          40,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.7
        );
        grad.addColorStop(0, '#211a12');
        grad.addColorStop(0.55, '#120e0a');
        grad.addColorStop(1, '#070605');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Compute exact screen-space mouth position (smoothed for silky stability)
      let mouthScreen: { x: number; y: number } | null = null;
      const mouthNorm = faceAnalysis ? faceAnalysis.mouthCenter : lastMouthNorm;
      if (mouthNorm) {
        const mapped = mapToScreen(mouthNorm.x, mouthNorm.y, width, cover, isMirrored);
        if (!smoothedMouthRef.current) {
          smoothedMouthRef.current = { x: mapped.x, y: mapped.y };
        } else {
          const lerp = faceAnalysis ? 0.35 : 0.08;
          smoothedMouthRef.current.x += (mapped.x - smoothedMouthRef.current.x) * lerp;
          smoothedMouthRef.current.y += (mapped.y - smoothedMouthRef.current.y) * lerp;
        }
        mouthScreen = smoothedMouthRef.current;
      }

      // Smooth guide line height (tracks mouth Y gently if face visible)
      const targetGuideY = mouthScreen
        ? Math.max(0.18, Math.min(0.62, mouthScreen.y / height))
        : mouthThresholdY;
      guideYRef.current += (targetGuideY - guideYRef.current) * 0.06;

      // Flush pending mouth smoke / smoke ring events directly at mouth center
      if (state.pendingEvents.length > 0) {
        const origin = mouthScreen
          ? mouthScreen
          : { x: width * 0.5, y: height * guideYRef.current };

        while (state.pendingEvents.length > 0) {
          const ev = state.pendingEvents.shift()!;
          const evOrigin = ev.originNorm
            ? mapToScreen(ev.originNorm.x, ev.originNorm.y, width, cover, isMirrored)
            : origin;

          if (ev.type === 'ring') {
            spawnSmokeRing(evOrigin.x, evOrigin.y, ev.intensity, flavor, s);
          } else {
            spawnMouthCloudPuff(evOrigin.x, evOrigin.y, ev.intensity, flavor, s);
          }
        }
      }

      // Smoothly update glass chamber smoke density
      const chamberTarget = isDrawing ? Math.min(1, 0.38 + drawCharge * 0.62) : 0.08;
      chamberSmokeRef.current += (chamberTarget - chamberSmokeRef.current) * (isDrawing ? 0.07 : 0.015);

      // 2. Bigger, Majestic Hookah Pot seated cleanly above the bottom toolbar
      const potScale = Math.max(0.68, Math.min(1.42, (cssH / 620))) * dpr;
      const isNarrow = cssW < 640;
      const bottomClearance = (isNarrow ? 128 : 108) * dpr;
      const potX = isNarrow
        ? Math.max(82 * potScale, width * 0.22)
        : Math.max(118 * potScale, width * 0.16);
      const potY = height - bottomClearance - 58 * potScale;
      const bowlX = potX;
      const bowlY = potY - 268 * potScale;

      // 3. Ambient smoke wisps from the bowl (intensified when coal is hot!)
      const ambientProb = 0.26 + coalHeat * 0.55;
      if (Math.random() < ambientProb) {
        smokeParticlesRef.current.push({
          x: bowlX + (Math.random() - 0.5) * 20 * potScale,
          y: bowlY - 22 * potScale,
          vx: (Math.random() - 0.5) * 0.45 * potScale,
          vy: -(0.75 + Math.random() * 0.7 + coalHeat * 0.85) * potScale,
          radius: (8 + Math.random() * 9 + coalHeat * 5) * potScale,
          growthRate: (0.2 + Math.random() * 0.22 + coalHeat * 0.14) * potScale,
          alpha: 0.05,
          maxAlpha: 0.22 + coalHeat * 0.26,
          decayRate: 0.0042 + Math.random() * 0.0035,
          wobbleSpeed: 1.8 + Math.random() * 1.4,
          wobbleAmp: (0.65 + coalHeat * 0.45) * potScale,
          seed: Math.random() * 500,
          tint: flavor.smokeTint,
          drag: 0.992,
        });
      }

      // 4. Burning coal sparks (occasional ember idle, intense shower when inhaling!)
      const sparkProb = isDrawing ? 0.65 + drawCharge * 0.28 : coalHeat > 0.35 ? 0.18 * coalHeat : 0.03;
      if (Math.random() < sparkProb) {
        const spark: SparkParticle = {
          x: bowlX + (Math.random() - 0.5) * 28 * potScale,
          y: bowlY - 18 * potScale,
          vx: (Math.random() - 0.5) * (isDrawing ? 2.8 : 1.1) * potScale,
          vy: -(1.6 + Math.random() * (isDrawing ? 3.8 : 1.6)) * potScale,
          alpha: 1,
          size: (1.5 + Math.random() * (isDrawing ? 2.8 : 1.5)) * potScale,
          color: Math.random() > 0.35 ? '#ffd452' : Math.random() > 0.5 ? '#ff7a18' : '#fff7c4',
          life: 0.45 + Math.random() * (isDrawing ? 0.65 : 0.35),
          maxLife: 1.0,
        };
        spark.maxLife = spark.life;
        sparksRef.current.push(spark);
      }

      // 5. Compute Hose endpoint & Mouthpiece orientation in screen space
      const hosePortX = potX + 32 * potScale;
      const hosePortY = potY - 118 * potScale;

      let targetX = potX + 145 * potScale;
      let targetY = potY + 35 * potScale;
      let handleAngle = -Math.PI * 0.35;

      if (isHolding && handAnalysis) {
        const rawPinch = mapToScreen(
          handAnalysis.pinchPos.x,
          handAnalysis.pinchPos.y,
          width,
          cover,
          isMirrored
        );
        const rawWrist = mapToScreen(
          handAnalysis.wristPos.x,
          handAnalysis.wristPos.y,
          width,
          cover,
          isMirrored
        );
        const mcpNorm = handAnalysis.landmarks[9];
        const rawMcp = mapToScreen(mcpNorm.x, mcpNorm.y, width, cover, isMirrored);

        let rawAngle = Math.atan2(rawMcp.y - rawWrist.y, rawMcp.x - rawWrist.x);

        // Gently tilt mouthpiece tip directly toward the detected mouth when close/drawing
        if (mouthScreen) {
          const distToMouth = Math.hypot(mouthScreen.x - rawPinch.x, mouthScreen.y - rawPinch.y);
          const magnetRadius = 210 * s;
          if (isDrawing || gestureState === 'ready-to-draw' || distToMouth < magnetRadius) {
            const aimAngle = Math.atan2(mouthScreen.y - rawPinch.y, mouthScreen.x - rawPinch.x);
            const blend = isDrawing ? 0.72 : (1 - Math.min(1, distToMouth / magnetRadius)) * 0.5;
            let diff = aimAngle - rawAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            rawAngle += diff * blend;
          }
        }

        if (!smoothedFistRef.current) {
          smoothedFistRef.current = { x: rawPinch.x, y: rawPinch.y, angle: rawAngle };
        } else {
          smoothedFistRef.current.x += (rawPinch.x - smoothedFistRef.current.x) * 0.44;
          smoothedFistRef.current.y += (rawPinch.y - smoothedFistRef.current.y) * 0.44;
          let diff = rawAngle - smoothedFistRef.current.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          smoothedFistRef.current.angle += diff * 0.35;
        }

        targetX = smoothedFistRef.current.x;
        targetY = smoothedFistRef.current.y;
        handleAngle = smoothedFistRef.current.angle;
      } else {
        // Return gracefully toward resting spot beside the hookah base
        if (smoothedFistRef.current) {
          smoothedFistRef.current.x += (targetX - smoothedFistRef.current.x) * 0.1;
          smoothedFistRef.current.y += (targetY - smoothedFistRef.current.y) * 0.1;
          targetX = smoothedFistRef.current.x;
          targetY = smoothedFistRef.current.y;
        }
      }

      // Compute the ferrule (hose-to-handle connection point) so hose joins the handle cleanly
      const hoseScale = Math.max(0.85, Math.min(1.5, cssH / 650)) * dpr * 1.12;
      const activeAngle = isHolding ? handleAngle : -Math.PI * 0.25;
      const activeScale = isHolding ? hoseScale : hoseScale * 0.92;
      const ferruleOffset = 42 * activeScale;
      const handleBaseX = targetX - Math.cos(activeAngle) * ferruleOffset;
      const handleBaseY = targetY - Math.sin(activeAngle) * ferruleOffset;

      // 6. Draw BIGGER Hookah Pot
      drawHookahPot(
        ctx,
        potX,
        potY,
        potScale,
        time,
        isDrawing,
        drawCharge,
        coalHeat,
        chamberSmokeRef.current,
        flavor,
        bubblePhaseRef,
        vaseSmokeRef.current,
        dt
      );

      // 7. Draw BIGGER Braided Hose curving naturally to handle ferrule
      drawHose(
        ctx,
        hosePortX,
        hosePortY,
        handleBaseX,
        handleBaseY,
        isHolding,
        isDrawing,
        drawCharge,
        time,
        hoseScale
      );

      // 8. Draw BIGGER Ornate Mouthpiece Handle (either held or resting beside base)
      drawMouthpiece(ctx, targetX, targetY, activeAngle, isDrawing, drawCharge, activeScale);

      // 9. Draw Coal Sparks
      updateAndDrawSparks(ctx, sparksRef.current, dt);

      // 10. Draw Mouth Exhaled Smoke Clouds
      updateAndDrawSmoke(ctx, smokeParticlesRef.current, dt, time);

      // 11. Draw 3D Expanding Smoke Rings
      updateAndDrawSmokeRings(ctx, smokeRingsRef.current, smokeParticlesRef.current, dt, time, s);

      // 12. Optional Hand & Mouth Landmark Skeleton Overlay
      if (showLandmarks) {
        if (handAnalysis) {
          drawHandSkeleton(ctx, handAnalysis.landmarks, width, cover, isMirrored, handAnalysis.isPinch, dpr);
        }
        if (faceAnalysis) {
          drawMouthOverlay(ctx, faceAnalysis, width, cover, isMirrored, lungSmoke > 0.05, dpr);
        }
      }

      // 13. Subtle dashed mouth-height guide line (adapts smoothly to real mouth Y)
      drawGuideLine(
        ctx,
        width,
        height,
        guideYRef.current,
        isDrawing,
        gestureState === 'ringing',
        drawCharge,
        dpr,
        Boolean(faceAnalysis)
      );

      // 14. Subtle glowing O-ring hint right around mouth ONLY while holding smoke & forming round mouth
      if (mouthScreen && lungSmoke > 0.08 && faceAnalysis?.isRoundMouth) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(mouthScreen.x, mouthScreen.y, 18 * s + Math.sin(time * 0.02) * 3 * s, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(223, 173, 75, 0.55)';
        ctx.lineWidth = 2 * dpr;
        ctx.stroke();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
    };
  }, [videoRef, liveStateRef]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-black select-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

// --- Procedural Big Hookah Pot with Realistic Burning Coal & Chamber Smoke ---
function drawHookahPot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  time: number,
  isDrawing: boolean,
  drawCharge: number,
  coalHeat: number,
  chamberSmoke: number,
  flavor: HookahFlavor,
  bubblePhaseRef: React.MutableRefObject<number>,
  vaseSmoke: SmokeParticle[],
  dt: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Local origin (0, 0) is the heart of the glass vase
  const baseRadius = 74;
  const vaseTop = -88;
  const vaseBottom = 56;
  const waterLevel = -10;

  // Ambient shadow beneath the vase
  const shadowGrad = ctx.createRadialGradient(0, vaseBottom + 10, 12, 0, vaseBottom + 10, baseRadius + 30);
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, vaseBottom + 10, baseRadius + 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm coal light cast onto the vase neck & ash tray
  const trayY = -210;
  const bowlTop = -256;
  const coalCenterY = bowlTop - 13;

  const flicker =
    Math.sin(time * 0.008) * 0.12 +
    Math.sin(time * 0.023) * 0.08 +
    Math.cos(time * 0.041) * 0.05;
  const effectiveHeat = Math.max(0.18, Math.min(1.0, 0.25 + coalHeat * 0.75 + flicker * (0.4 + coalHeat * 0.6)));

  // Glass Vase silhouette path helper
  const traceVase = () => {
    ctx.beginPath();
    ctx.moveTo(-22, vaseTop);
    ctx.bezierCurveTo(-28, vaseTop + 34, -baseRadius - 12, -10, -baseRadius, vaseBottom - 14);
    ctx.bezierCurveTo(-baseRadius + 18, vaseBottom + 12, baseRadius - 18, vaseBottom + 12, baseRadius, vaseBottom - 14);
    ctx.bezierCurveTo(baseRadius + 12, -10, 28, vaseTop + 34, 22, vaseTop);
    ctx.closePath();
  };

  // Vase glass fill
  traceVase();
  const glassGrad = ctx.createLinearGradient(-baseRadius, 0, baseRadius, 0);
  glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  glassGrad.addColorStop(0.22, 'rgba(28, 22, 16, 0.66)');
  glassGrad.addColorStop(0.65, 'rgba(38, 29, 20, 0.62)');
  glassGrad.addColorStop(0.88, 'rgba(255, 232, 185, 0.18)');
  glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  ctx.fillStyle = glassGrad;
  ctx.fill();

  // Clip inside vase for water, submerged downstem, bubbling & chamber smoke
  ctx.save();
  traceVase();
  ctx.clip();

  // Sloshing flavored water surface
  const sloshAmp = isDrawing ? 4.5 + drawCharge * 3.5 : 0.8;
  ctx.fillStyle = flavor.potLiquidColor;
  ctx.beginPath();
  ctx.moveTo(-baseRadius - 20, waterLevel);
  for (let x = -baseRadius - 20; x <= baseRadius + 20; x += 12) {
    const wave =
      Math.sin(x * 0.09 + time * (isDrawing ? 0.022 : 0.004)) * sloshAmp +
      Math.cos(x * 0.16 - time * (isDrawing ? 0.017 : 0.003)) * (sloshAmp * 0.45);
    ctx.lineTo(x, waterLevel + wave);
  }
  ctx.lineTo(baseRadius + 20, vaseBottom + 24);
  ctx.lineTo(-baseRadius - 20, vaseBottom + 24);
  ctx.closePath();
  ctx.fill();

  // Submerged downstem tube
  ctx.fillStyle = 'rgba(190, 145, 55, 0.45)';
  ctx.fillRect(-5, vaseTop, 10, 128);

  // Subtle highlight on water meniscus
  ctx.beginPath();
  ctx.ellipse(0, waterLevel, 56, 7 + sloshAmp * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDrawing ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.18)';
  ctx.fill();

  // Swirling thick milky smoke inside upper glass chamber (always updates/clears cleanly!)
  if (chamberSmoke > 0.05 && Math.random() < 0.25 + chamberSmoke * 0.65) {
    vaseSmoke.push({
      x: (Math.random() - 0.5) * 44,
      y: waterLevel - 2,
      vx: (Math.random() - 0.5) * 1.1,
      vy: -(0.35 + Math.random() * 0.65),
      radius: 12 + Math.random() * 16,
      growthRate: 0.25,
      alpha: 0.08,
      maxAlpha: 0.22 + chamberSmoke * 0.38,
      decayRate: 0.009,
      wobbleSpeed: 2.5,
      wobbleAmp: 0.8,
      seed: Math.random() * 200,
      tint: flavor.smokeTint,
      drag: 0.98,
      isVase: true,
    });
  }

  if (chamberSmoke > 0.04) {
    const chamberGrad = ctx.createLinearGradient(0, vaseTop, 0, waterLevel + 5);
    chamberGrad.addColorStop(0, `rgba(245, 240, 232, ${chamberSmoke * 0.48})`);
    chamberGrad.addColorStop(0.65, `rgba(235, 230, 222, ${chamberSmoke * 0.36})`);
    chamberGrad.addColorStop(1, 'rgba(235, 230, 222, 0.02)');
    ctx.fillStyle = chamberGrad;
    ctx.fillRect(-baseRadius, vaseTop, baseRadius * 2, waterLevel - vaseTop + 10);
  }

  for (let i = vaseSmoke.length - 1; i >= 0; i--) {
    const p = vaseSmoke[i];
    p.radius += p.growthRate * 60 * dt;
    p.y += p.vy * 60 * dt;
    p.x += (p.vx + Math.sin(time * 0.006 + p.seed) * p.wobbleAmp) * 60 * dt;
    if (p.alpha < p.maxAlpha) {
      p.alpha = Math.min(p.maxAlpha, p.alpha + dt * 0.9);
      if (p.alpha >= p.maxAlpha) p.maxAlpha = 0;
    } else {
      p.alpha -= p.decayRate * 60 * dt;
    }
    if (p.alpha <= 0.005 || p.y < vaseTop - 20) {
      vaseSmoke.splice(i, 1);
      continue;
    }
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
    g.addColorStop(0, `rgba(248, 245, 240, ${p.alpha})`);
    g.addColorStop(1, 'rgba(248, 245, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Water bubbles churning vigorously when drawing!
  bubblePhaseRef.current += isDrawing ? 0.38 + drawCharge * 0.25 : 0.04;
  const bubbleCount = isDrawing ? 26 : 5;
  for (let b = 0; b < bubbleCount; b++) {
    const bOffset = (b / bubbleCount) * 64;
    const travelH = Math.max(18, vaseBottom - waterLevel);
    const bY = vaseBottom - ((bubblePhaseRef.current * 42 + bOffset) % travelH);
    const spread = isDrawing ? 34 : 14;
    const bX = Math.sin(time * (isDrawing ? 0.011 : 0.004) + b * 2.1) * spread;
    const bR = isDrawing ? 2.8 + (b % 4) * 1.6 : 1.9;

    ctx.beginPath();
    ctx.arc(bX, bY, bR, 0, Math.PI * 2);
    ctx.fillStyle = isDrawing ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.48)';
    ctx.fill();
  }

  // Subtle decorative etched gold base band inside glass
  ctx.fillStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.fillRect(-baseRadius, vaseBottom - 16, baseRadius * 2, 4);

  ctx.restore(); // end vase clip

  // Vase glass rim & specular glare (properly using moveTo!)
  traceVase();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.42)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Fixed specular glare curve on left curve of vase
  ctx.beginPath();
  ctx.moveTo(-42, -26);
  ctx.bezierCurveTo(-56, 2, -62, 24, -48, 44);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Secondary subtle right rim gleam
  ctx.beginPath();
  ctx.moveTo(48, -14);
  ctx.bezierCurveTo(58, 12, 60, 28, 50, 42);
  ctx.strokeStyle = 'rgba(255, 230, 175, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Ornate brass neck collar at top of vase
  const brassGrad = ctx.createLinearGradient(-26, 0, 26, 0);
  brassGrad.addColorStop(0, '#6a4917');
  brassGrad.addColorStop(0.28, '#d4af37');
  brassGrad.addColorStop(0.55, '#fce592');
  brassGrad.addColorStop(0.85, '#aa7e24');
  brassGrad.addColorStop(1, '#4c3410');

  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.roundRect(-24, vaseTop - 12, 48, 18, 4);
  ctx.fill();
  ctx.strokeStyle = '#38260c';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tall Sculpted Brass Stem
  ctx.fillStyle = brassGrad;
  ctx.fillRect(-10, trayY, 20, vaseTop - trayY);
  ctx.strokeStyle = '#3d2a0d';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-10, trayY, 20, vaseTop - trayY);

  // Decorative turned brass bulbs & rings
  const bulbs = [
    { y: -118, rx: 25, ry: 12 },
    { y: -152, rx: 19, ry: 9 },
    { y: -182, rx: 23, ry: 11 },
  ];
  for (const b of bulbs) {
    ctx.beginPath();
    ctx.ellipse(0, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = brassGrad;
    ctx.fill();
    ctx.strokeStyle = '#3b280d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Purge valve on left side of stem
  ctx.beginPath();
  ctx.ellipse(-26, -118, 9, 6, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.strokeStyle = '#3b280d';
  ctx.stroke();

  // Hose outlet port on right side of stem
  ctx.beginPath();
  ctx.ellipse(26, -118, 12, 7.5, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = '#c99738';
  ctx.fill();
  ctx.strokeStyle = '#3b280d';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Wide Ornate Brass Ash Tray
  ctx.beginPath();
  ctx.ellipse(0, trayY, 64, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.strokeStyle = '#3b280d';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Warm orange coal glow reflection shimmering on the ash tray!
  const trayGlow = ctx.createRadialGradient(0, trayY - 2, 4, 0, trayY - 2, 54);
  trayGlow.addColorStop(0, `rgba(255, 115, 25, ${0.18 + effectiveHeat * 0.42})`);
  trayGlow.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = trayGlow;
  ctx.beginPath();
  ctx.ellipse(0, trayY, 56, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clay Chillum Bowl (larger & richer)
  ctx.beginPath();
  ctx.moveTo(-17, trayY - 2);
  ctx.lineTo(-30, bowlTop);
  ctx.lineTo(30, bowlTop);
  ctx.lineTo(17, trayY - 2);
  ctx.closePath();
  const clayGrad = ctx.createLinearGradient(-30, 0, 30, 0);
  clayGrad.addColorStop(0, '#4f2518');
  clayGrad.addColorStop(0.45, '#a85134');
  clayGrad.addColorStop(0.75, '#8c3f26');
  clayGrad.addColorStop(1, '#33160d');
  ctx.fillStyle = clayGrad;
  ctx.fill();
  ctx.strokeStyle = '#240f08';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Rim warm bounce light on top edge of clay bowl when burning hard
  if (effectiveHeat > 0.35) {
    ctx.beginPath();
    ctx.moveTo(-29, bowlTop + 1);
    ctx.lineTo(29, bowlTop + 1);
    ctx.lineTo(26, bowlTop + 16);
    ctx.lineTo(-26, bowlTop + 16);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 100, 20, ${(effectiveHeat - 0.25) * 0.34})`;
    ctx.fill();
  }

  // Silver Foil Crown on top of bowl
  ctx.beginPath();
  ctx.ellipse(0, bowlTop, 30, 7.5, 0, 0, Math.PI * 2);
  const foilGrad = ctx.createLinearGradient(-30, bowlTop, 30, bowlTop);
  foilGrad.addColorStop(0, '#7c7c7c');
  foilGrad.addColorStop(0.5, '#d6d6d6');
  foilGrad.addColorStop(1, '#686868');
  ctx.fillStyle = foilGrad;
  ctx.fill();
  ctx.strokeStyle = '#4a4a4a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Foil pinholes glowing ember-orange underneath the burning coal!
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 6.5, bowlTop + (i % 2 === 0 ? -1.5 : 1.5), 1.6, 0, Math.PI * 2);
    ctx.fillStyle =
      effectiveHeat > 0.45
        ? `rgba(255, ${Math.round(110 + effectiveHeat * 115)}, 30, ${0.55 + effectiveHeat * 0.45})`
        : '#2a221d';
    ctx.fill();
  }

  // --- REALISTIC BURNING COAL CUBES ---
  // Expanding pulsing heat halo radiating around the coals
  const auraR = 46 + effectiveHeat * 78 + (isDrawing ? drawCharge * 28 : 0);
  const auraGrad = ctx.createRadialGradient(0, coalCenterY, 4, 0, coalCenterY, auraR);
  auraGrad.addColorStop(0, isDrawing ? 'rgba(255, 248, 185, 0.95)' : `rgba(255, 165, 65, ${0.4 + effectiveHeat * 0.45})`);
  auraGrad.addColorStop(0.24, isDrawing ? 'rgba(255, 118, 20, 0.78)' : `rgba(255, 78, 10, ${0.28 + effectiveHeat * 0.36})`);
  auraGrad.addColorStop(0.55, flavor.coalGlowColor);
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.45 + effectiveHeat * 0.55);
  ctx.beginPath();
  ctx.arc(0, coalCenterY, auraR, 0, Math.PI * 2);
  ctx.fillStyle = auraGrad;
  ctx.fill();
  ctx.restore();

  // Rising subtle heat shimmer waves when drawing hard
  if (effectiveHeat > 0.5) {
    ctx.save();
    for (let w = 0; w < 3; w++) {
      const wX = (w - 1) * 14;
      const wAlpha = (effectiveHeat - 0.45) * 0.32;
      ctx.beginPath();
      for (let dy = 0; dy <= 38; dy += 5) {
        const sx = wX + Math.sin(dy * 0.22 - time * 0.015 + w * 2) * 3.5;
        const sy = coalCenterY - 12 - dy;
        if (dy === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = `rgba(255, 195, 110, ${wAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw two glowing coconut charcoal cubes sitting snugly on the foil
  const drawCoalCube = (x: number, y: number, w: number, h: number, seed: number) => {
    const localFlicker = Math.sin(time * 0.014 + seed) * 0.1 + Math.cos(time * 0.031 + seed) * 0.06;
    const heat = Math.max(0.15, Math.min(1, effectiveHeat + localFlicker));

    // Base dark incandescent ember block
    const g = Math.round(45 + heat * 185); // deep red -> bright orange -> yellow
    const b = Math.round(heat > 0.7 ? (heat - 0.7) * 520 : 12);
    const coalGrad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.72, 1, x + w * 0.5, y + h * 0.5, w * 0.9);
    coalGrad.addColorStop(0, `rgb(255, ${Math.min(255, g + 35)}, ${Math.min(255, b + 20)})`);
    coalGrad.addColorStop(0.55, `rgb(${Math.round(165 + heat * 90)}, ${Math.round(g * 0.55)}, ${Math.round(b * 0.2)})`);
    coalGrad.addColorStop(1, heat > 0.65 ? '#9e2605' : '#2e1612');

    ctx.fillStyle = coalGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();

    // Glowing hot cracks/veins inside the coal when drawing
    if (heat > 0.35) {
      ctx.strokeStyle = `rgba(255, ${Math.min(255, Math.round(190 + heat * 65))}, ${Math.round(heat * 170)}, ${0.4 + heat * 0.55})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + h * 0.4);
      ctx.lineTo(x + w * 0.45, y + h * 0.65);
      ctx.lineTo(x + w - 3, y + h * 0.35);
      ctx.stroke();
    }

    // Light grey ash crust along upper face (thins visually as ember blazes hot!)
    const ashOpacity = Math.max(0.18, 0.72 - heat * 0.5);
    ctx.fillStyle = `rgba(65, 58, 55, ${ashOpacity})`;
    ctx.fillRect(x + 2, y + 1, w - 4, 3.5);
    ctx.fillRect(x + 1, y + 4, 4, 4);
    ctx.fillRect(x + w - 5, y + 5, 4, 3.5);
  };

  drawCoalCube(-19, bowlTop - 19, 19, 17, 0);
  drawCoalCube(1, bowlTop - 18, 19, 16, 2.4);

  ctx.restore();
}

// --- BIGGER Flexible Braided Hose ---
function drawHose(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  isHolding: boolean,
  isDrawing: boolean,
  drawCharge: number,
  time: number,
  hoseScale: number
) {
  ctx.save();

  const spanX = Math.abs(endX - startX);
  const droop = isHolding ? Math.max(115, 210 - spanX * 0.14) * hoseScale : 120 * hoseScale;

  const cp1X = startX + (endX - startX) * 0.22 + (isHolding ? 35 : 40) * hoseScale;
  const cp1Y = startY + droop;
  const cp2X = endX - (endX - startX) * 0.2 - (isHolding ? 15 : 25) * hoseScale;
  const cp2Y = Math.max(startY, endY) + droop * 0.72;

  // Soft shadow under hose
  ctx.beginPath();
  ctx.moveTo(startX, startY + 4 * hoseScale);
  ctx.bezierCurveTo(cp1X, cp1Y + 6 * hoseScale, cp2X, cp2Y + 6 * hoseScale, endX, endY + 4 * hoseScale);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 24 * hoseScale;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Outer thick dark leather hose
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
  ctx.strokeStyle = '#18120c';
  ctx.lineWidth = 21 * hoseScale;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Warm gold braided pattern
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
  ctx.strokeStyle = '#9c7328';
  ctx.lineWidth = 14 * hoseScale;
  ctx.setLineDash([10 * hoseScale, 7 * hoseScale]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Secondary woven dark diamond dash
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
  ctx.strokeStyle = '#5a3d14';
  ctx.lineWidth = 7 * hoseScale;
  ctx.setLineDash([5 * hoseScale, 12 * hoseScale]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle top highlight sheen along the hose
  ctx.beginPath();
  ctx.moveTo(startX, startY - 3 * hoseScale);
  ctx.bezierCurveTo(cp1X, cp1Y - 3 * hoseScale, cp2X, cp2Y - 3 * hoseScale, endX, endY - 3 * hoseScale);
  ctx.strokeStyle = 'rgba(255, 224, 145, 0.28)';
  ctx.lineWidth = 3.2 * hoseScale;
  ctx.stroke();

  // Luminous smoke rushing through the hose during inhale!
  if (isDrawing) {
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
    ctx.strokeStyle = `rgba(255, 248, 232, ${0.42 + drawCharge * 0.45})`;
    ctx.lineWidth = (7 + drawCharge * 5) * hoseScale;
    ctx.setLineDash([28 * hoseScale, 32 * hoseScale]);
    ctx.lineDashOffset = -time * 0.24 * hoseScale;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

// --- BIGGER Ornate Brass & Walnut Mouthpiece (FIXED orientation!) ---
function drawMouthpiece(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  isDrawing: boolean,
  drawCharge: number,
  hoseScale: number
) {
  ctx.save();
  ctx.translate(x, y);
  // Tip is drawn along local -Y (0, -90). Rotate by (angle + PI/2) so local -Y aligns with hand vector!
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(hoseScale, hoseScale);

  // Brass ferrule collar at base connecting to hose
  ctx.fillStyle = '#c99738';
  ctx.beginPath();
  ctx.roundRect(-10.5, 34, 21, 16, 3);
  ctx.fill();
  ctx.strokeStyle = '#3d2a0d';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Carved walnut grip handle (chunky & tactile)
  const gripGrad = ctx.createLinearGradient(-12, 0, 12, 0);
  gripGrad.addColorStop(0, '#231308');
  gripGrad.addColorStop(0.45, '#7a461c');
  gripGrad.addColorStop(0.75, '#593112');
  gripGrad.addColorStop(1, '#1a0e06');
  ctx.fillStyle = gripGrad;
  ctx.beginPath();
  ctx.roundRect(-12, -32, 24, 68, [7, 7, 5, 5]);
  ctx.fill();
  ctx.strokeStyle = '#dfad4b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Engraved brass grip bands
  ctx.fillStyle = '#e6bd65';
  ctx.fillRect(-12, -20, 24, 4.5);
  ctx.fillRect(-12, 2, 24, 3.5);
  ctx.fillRect(-12, 22, 24, 4.5);

  // Long tapered brass stem toward lips
  const stemGrad = ctx.createLinearGradient(-6, 0, 6, 0);
  stemGrad.addColorStop(0, '#8c651c');
  stemGrad.addColorStop(0.45, '#ffe08a');
  stemGrad.addColorStop(1, '#543c0e');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.moveTo(-6.5, -32);
  ctx.lineTo(-4.5, -82);
  ctx.lineTo(4.5, -82);
  ctx.lineTo(6.5, -32);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3b290b';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Mouthpiece decorative ring near tip
  ctx.fillStyle = '#e6bd65';
  ctx.beginPath();
  ctx.roundRect(-6.5, -62, 13, 5, 2);
  ctx.fill();

  // Rounded hygienic brass lip tip
  ctx.beginPath();
  ctx.ellipse(0, -84, 6.2, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f2cc70';
  ctx.fill();
  ctx.strokeStyle = '#4a3512';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle glowing suction mist entering mouth when inhaling
  if (isDrawing) {
    const tipGlow = ctx.createRadialGradient(0, -88, 1, 0, -88, 16 + drawCharge * 10);
    tipGlow.addColorStop(0, 'rgba(255, 250, 240, 0.72)');
    tipGlow.addColorStop(0.5, 'rgba(255, 225, 170, 0.3)');
    tipGlow.addColorStop(1, 'rgba(255, 225, 170, 0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(0, -88, 16 + drawCharge * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// --- Volumetric Smoke Particle System ---
function updateAndDrawSmoke(
  ctx: CanvasRenderingContext2D,
  particles: SmokeParticle[],
  dt: number,
  time: number
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    // Smooth fade-in then slow fade-out
    if (p.alpha < p.maxAlpha && p.decayRate < 0.1) {
      p.alpha = Math.min(p.maxAlpha, p.alpha + dt * 1.4);
      if (p.alpha >= p.maxAlpha) p.maxAlpha = 0; // enter decay phase
    } else {
      p.alpha -= p.decayRate * 60 * dt;
    }

    p.radius += p.growthRate * 60 * dt;
    p.vx *= Math.pow(p.drag, 60 * dt);
    p.vy = p.vy * Math.pow(p.drag, 60 * dt) - 0.015 * 60 * dt; // soft upward buoyancy
    const wobble = Math.sin(time * 0.0028 * p.wobbleSpeed + p.seed) * p.wobbleAmp;
    p.x += (p.vx + wobble) * 60 * dt;
    p.y += p.vy * 60 * dt;

    if (p.alpha <= 0.005 || p.y < -p.radius * 2) {
      particles.splice(i, 1);
      continue;
    }

    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
    const a0 = Math.min(1, p.alpha * 0.85).toFixed(3);
    const a1 = Math.min(1, p.alpha * 0.38).toFixed(3);
    grad.addColorStop(0, p.tint.replace(/[\d.]+\)$/, `${a0})`));
    grad.addColorStop(0.52, p.tint.replace(/[\d.]+\)$/, `${a1})`));
    grad.addColorStop(1, p.tint.replace(/[\d.]+\)$/, '0)'));

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }
}

// --- 3D-Shaded Expanding Smoke Rings (Torus Physics) ---
function updateAndDrawSmokeRings(
  ctx: CanvasRenderingContext2D,
  rings: SmokeRingParticle[],
  smokeParticles: SmokeParticle[],
  dt: number,
  time: number,
  scale: number
) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.age += dt;
    r.radius += r.growthRate * 60 * dt;
    r.thickness += 0.16 * 60 * dt * scale;
    r.alpha -= r.decayRate * 60 * dt;
    r.rotation += r.rotSpeed * 60 * dt;
    r.vx *= Math.pow(0.985, 60 * dt);
    r.vy = r.vy * Math.pow(0.988, 60 * dt) - 0.012 * 60 * dt;
    r.x += (r.vx + Math.sin(time * 0.003 + r.wobbleSeed) * r.wobbleAmp) * 60 * dt;
    r.y += r.vy * 60 * dt;
    // Gently flatten perspective slightly as ring rises above eye level
    r.tiltX = Math.max(0.42, r.tiltX - dt * 0.04);

    if (r.alpha <= 0.01 || r.y < -r.radius * 2) {
      // Dissolve final remnants of ring into tiny soft wisps
      if (r.y > 0) {
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          smokeParticles.push({
            x: r.x + Math.cos(ang) * r.radius,
            y: r.y + Math.sin(ang) * r.radius * r.tiltX,
            vx: Math.cos(ang) * 0.4 * scale,
            vy: -0.45 * scale,
            radius: r.thickness * 1.1,
            growthRate: 0.25 * scale,
            alpha: 0.14,
            maxAlpha: 0,
            decayRate: 0.006,
            wobbleSpeed: 2,
            wobbleAmp: 0.5 * scale,
            seed: Math.random() * 100,
            tint: r.tint,
            drag: 0.99,
          });
        }
      }
      rings.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rotation);
    ctx.scale(1, r.tiltX);

    // Draw organic layered torus using radial-gradient ring stroke & soft feathered passes
    const baseColor = r.tint.replace(/[\d.]+\)$/, '');

    // Outer diffuse haze halo of the ring
    ctx.beginPath();
    ctx.arc(0, 0, r.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `${baseColor}${Math.min(1, r.alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = r.thickness * 2.2;
    ctx.stroke();

    // Mid silky torus body
    ctx.beginPath();
    const steps = 36;
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const organic =
        Math.sin(a * 3 + time * 0.005 + r.wobbleSeed) * (1.8 + r.age * 2.2) * scale +
        Math.cos(a * 2 - time * 0.004 + r.wobbleSeed) * (1.2 + r.age * 1.4) * scale;
      const rr = r.radius + organic;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = `${baseColor}${Math.min(1, r.alpha * 0.62).toFixed(3)})`;
    ctx.lineWidth = r.thickness * 1.1;
    ctx.stroke();

    // Bright inner dense vortex core highlight
    ctx.strokeStyle = `rgba(255, 252, 245, ${Math.min(1, r.alpha * 0.72).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, r.thickness * 0.42);
    ctx.stroke();

    ctx.restore();
  }
}

// --- Coal Sparks ---
function updateAndDrawSparks(
  ctx: CanvasRenderingContext2D,
  sparks: SparkParticle[],
  dt: number
) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx * 60 * dt;
    s.y += s.vy * 60 * dt;
    s.vy += 0.06 * 60 * dt; // gravity
    s.life -= dt;
    s.alpha = Math.max(0, s.life / s.maxLife);

    if (s.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --- Hand Landmark Skeleton with Pinch Highlight ---
function drawHandSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: Landmark[],
  canvasW: number,
  cover: CoverTransform,
  isMirrored: boolean,
  isPinch: boolean,
  dpr: number
) {
  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17],
  ];

  ctx.save();
  ctx.strokeStyle = isPinch ? 'rgba(223, 173, 75, 0.85)' : 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2.2 * dpr;

  for (const [start, end] of connections) {
    const p1 = mapToScreen(landmarks[start].x, landmarks[start].y, canvasW, cover, isMirrored);
    const p2 = mapToScreen(landmarks[end].x, landmarks[end].y, canvasW, cover, isMirrored);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i++) {
    const p = mapToScreen(landmarks[i].x, landmarks[i].y, canvasW, cover, isMirrored);
    ctx.beginPath();
    const isPinchFinger = i === 4 || i === 8;
    const isKey = i === 0 || i === 9 || isPinchFinger;
    ctx.arc(p.x, p.y, (isPinchFinger ? 6.5 : isKey ? 4.5 : 2.8) * dpr, 0, Math.PI * 2);
    ctx.fillStyle = isPinchFinger
      ? isPinch
        ? '#ffe082'
        : '#ff9d42'
      : isPinch
      ? '#d4af37'
      : '#ffffff';
    ctx.fill();
  }

  // Highlight pinch anchor line & ring between thumb tip (4) and index tip (8)
  const t = mapToScreen(landmarks[4].x, landmarks[4].y, canvasW, cover, isMirrored);
  const idx = mapToScreen(landmarks[8].x, landmarks[8].y, canvasW, cover, isMirrored);
  const mx = (t.x + idx.x) * 0.5;
  const my = (t.y + idx.y) * 0.5;
  ctx.beginPath();
  ctx.arc(mx, my, (isPinch ? 13 : 10) * dpr, 0, Math.PI * 2);
  ctx.strokeStyle = isPinch ? '#ffe082' : 'rgba(255, 165, 65, 0.55)';
  ctx.lineWidth = (isPinch ? 2.6 : 1.6) * dpr;
  ctx.stroke();
  ctx.restore();
}

// --- Lip / Mouth Tracking Overlay (shown when Tracking toggle is ON) ---
function drawMouthOverlay(
  ctx: CanvasRenderingContext2D,
  face: FaceAnalysis,
  canvasW: number,
  cover: CoverTransform,
  isMirrored: boolean,
  hasSmoke: boolean,
  dpr: number
) {
  const lipIndices = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
  ctx.save();
  ctx.beginPath();
  lipIndices.forEach((idx, i) => {
    const pt = mapToScreen(face.landmarks[idx].x, face.landmarks[idx].y, canvasW, cover, isMirrored);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.strokeStyle = face.isRoundMouth
    ? '#ffe082'
    : face.isInhalePose
    ? '#ff8c42'
    : face.isMouthOpen
    ? '#9ad1ff'
    : hasSmoke
    ? 'rgba(223, 173, 75, 0.7)'
    : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = (face.isRoundMouth || face.isInhalePose ? 2.8 : 1.8) * dpr;
  ctx.stroke();

  const mc = mapToScreen(face.mouthCenter.x, face.mouthCenter.y, canvasW, cover, isMirrored);
  ctx.font = `600 ${11 * dpr}px sans-serif`;
  ctx.fillStyle = face.isRoundMouth
    ? '#ffe082'
    : face.isInhalePose
    ? '#ffad73'
    : 'rgba(255,255,255,0.78)';
  ctx.textAlign = 'center';
  const label = face.isRoundMouth
    ? 'O-RING'
    : face.isInhalePose
    ? 'INHALE POSE'
    : face.isMouthOpen
    ? 'OPEN'
    : 'MOUTH';
  ctx.fillText(label, mc.x, mc.y + 34 * dpr);
  ctx.restore();
}

// --- Mouth Height Guide Line ---
function drawGuideLine(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  thresholdY: number,
  isDrawing: boolean,
  isRinging: boolean,
  charge: number,
  dpr: number,
  hasFace: boolean
) {
  const y = height * thresholdY;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(32 * dpr, y);
  ctx.lineTo(width - 32 * dpr, y);
  ctx.strokeStyle = isDrawing
    ? `rgba(255, 168, 52, ${0.55 + charge * 0.4})`
    : isRinging
    ? 'rgba(255, 224, 130, 0.6)'
    : 'rgba(212, 175, 55, 0.28)';
  ctx.lineWidth = (isDrawing ? 2.2 : 1.3) * dpr;
  ctx.setLineDash([8 * dpr, 8 * dpr]);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.font = `600 ${11 * dpr}px 'Cinzel', serif`;
  ctx.fillStyle = isDrawing ? '#ffd978' : 'rgba(212, 175, 55, 0.68)';
  ctx.textAlign = 'right';
  ctx.fillText(hasFace ? 'MOUTH LEVEL' : 'RAISE HOSE HERE', width - 40 * dpr, y - 8 * dpr);
  ctx.restore();
}
