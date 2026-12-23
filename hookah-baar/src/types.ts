export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

export type GestureState =
  | 'idle'
  | 'holding'
  | 'ready-to-draw'
  | 'drawing'
  | 'holding-smoke'
  | 'exhaling'
  | 'ringing';

export interface HookahFlavor {
  id: string;
  name: string;
  tagline: string;
  coalGlowColor: string;
  smokeTint: string;
  potLiquidColor: string;
}

export interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  growthRate: number;
  alpha: number;
  maxAlpha: number;
  decayRate: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  seed: number;
  tint: string;
  drag: number;
  isVase?: boolean;
}

export interface SmokeRingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  growthRate: number;
  thickness: number;
  alpha: number;
  decayRate: number;
  tiltX: number; // elliptical perspective squish (0.42 - 1.0)
  rotation: number;
  rotSpeed: number;
  wobbleSeed: number;
  wobbleAmp: number;
  tint: string;
  age: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HandAnalysis {
  isPinch: boolean;
  pinchDistRatio: number; // thumb-index distance divided by handScale
  pinchStrength: number; // 0..1
  pinchPos: { x: number; y: number }; // midpoint between thumb tip (4) and index tip (8)
  wristPos: { x: number; y: number }; // normalized video coords
  angle: number; // normalized raw angle from wrist(0) to middle MCP(9)
  handScale: number;
  landmarks: Landmark[];
}

export interface FaceAnalysis {
  mouthCenter: { x: number; y: number }; // normalized video coords
  mouthWidth: number;
  mouthHeight: number;
  faceWidth: number;
  aspectRatio: number; // innerH / outerW
  isMouthOpen: boolean;
  isRoundMouth: boolean; // "O" shape for blowing smoke rings
  isInhalePose: boolean; // user acting like inhaling (pursed/funneled/sealed/parted lips around tip)
  inhaleScore: number; // 0..1
  puckerScore: number; // 0..1
  funnelScore: number; // 0..1
  jawOpenScore: number; // 0..1
  landmarks: Landmark[];
}

export interface PendingSmokeEvent {
  type: 'cloud-puff' | 'ring';
  intensity: number; // 0..1
  originNorm?: { x: number; y: number };
}

export interface LiveTrackingState {
  handAnalysis: HandAnalysis | null;
  faceAnalysis: FaceAnalysis | null;
  lastMouthNorm: { x: number; y: number } | null;
  gestureState: GestureState;
  drawCharge: number; // 0..1
  lungSmoke: number; // 0..1
  coalHeat: number; // 0..1
  bowlFreshness: number; // 0..100
  isMirrored: boolean;
  showLandmarks: boolean;
  flavor: HookahFlavor;
  mouthThresholdY: number;
  pendingEvents: PendingSmokeEvent[];
}
