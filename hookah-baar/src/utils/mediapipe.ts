import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker,
  Classifications,
} from '@mediapipe/tasks-vision';
import { Landmark, HandAnalysis, FaceAnalysis } from '../types';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let handInstance: HandLandmarker | null = null;
let faceInstance: FaceLandmarker | null = null;
let visionPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;

function getVision() {
  if (!visionPromise) {
    visionPromise = FilesetResolver.forVisionTasks(WASM_CDN);
  }
  return visionPromise;
}

export async function initHandLandmarker(): Promise<HandLandmarker> {
  if (handInstance) return handInstance;
  const vision = await getVision();

  try {
    handInstance = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.48,
      minHandPresenceConfidence: 0.48,
      minTrackingConfidence: 0.45,
    });
  } catch {
    handInstance = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.48,
      minHandPresenceConfidence: 0.48,
      minTrackingConfidence: 0.45,
    });
  }

  return handInstance;
}

export async function initFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (faceInstance) return faceInstance;
  try {
    const vision = await getVision();
    try {
      faceInstance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
    } catch {
      faceInstance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
    }
    return faceInstance;
  } catch {
    return null;
  }
}

function euclideanDist(p1: Landmark, p2: Landmark): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Detects a pinch gesture ONLY (thumb tip [4] brought close to index fingertip [8]).
 * Uses hysteresis via `wasPinching` so the hose never flickers or drops accidentally.
 */
export function analyzeHandGestures(
  landmarks: Landmark[],
  wasPinching: boolean = false
): HandAnalysis | null {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];

  const handScale = euclideanDist(wrist, middleMcp);
  if (handScale < 0.015) return null;

  // Distance between thumb tip (4) and index fingertip (8), normalized by hand size
  const pinchDist = euclideanDist(thumbTip, indexTip);
  const pinchDistRatio = pinchDist / handScale;

  // Hysteresis thresholds: clear pinch to grab, slightly wider to release
  const ENTER_THRESHOLD = 0.42;
  const EXIT_THRESHOLD = 0.56;
  const isPinch = wasPinching
    ? pinchDistRatio < EXIT_THRESHOLD
    : pinchDistRatio < ENTER_THRESHOLD;

  // 1.0 when fingertips touch (~0.15), 0.0 when wide open (~0.85)
  const pinchStrength = Math.max(0, Math.min(1, (0.85 - pinchDistRatio) / 0.65));

  // Anchor the hose mouthpiece right between the pinched thumb & index tips
  const pinchPos = {
    x: (thumbTip.x + indexTip.x) * 0.5,
    y: (thumbTip.y + indexTip.y) * 0.5,
  };

  // Wrist to middle MCP orientation vector
  const dx = middleMcp.x - wrist.x;
  const dy = middleMcp.y - wrist.y;
  const angle = Math.atan2(dy, dx);

  return {
    isPinch,
    pinchDistRatio,
    pinchStrength,
    pinchPos,
    wristPos: { x: wrist.x, y: wrist.y },
    angle,
    handScale,
    landmarks,
  };
}

function getBlendshapeScore(blendshapes: Classifications[] | undefined, name: string): number {
  if (!blendshapes || blendshapes.length === 0) return 0;
  const cat = blendshapes[0].categories.find((c) => c.categoryName === name);
  return cat ? cat.score : 0;
}

/**
 * Analyzes face/lip landmarks and MediaPipe blendshapes to detect:
 * 1. `isInhalePose` — user acting like they are inhaling/sucking on the mouthpiece
 *    (pursed, funneled, sealed/rolled, or intentionally parted lips wrapping the pipe)
 * 2. `isRoundMouth` — distinct round "O" mouth shape for blowing smoke rings
 * 3. `isMouthOpen` — open mouth for exhaling smoke clouds
 */
export function analyzeFaceGestures(
  landmarks: Landmark[],
  blendshapes?: Classifications[]
): FaceAnalysis | null {
  if (!landmarks || landmarks.length < 300) return null;

  const upperInner = landmarks[13];
  const lowerInner = landmarks[14];
  const upperOuter = landmarks[0];
  const lowerOuter = landmarks[17];
  const leftCorner = landmarks[61];
  const rightCorner = landmarks[291];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];

  const faceWidth = Math.max(0.05, euclideanDist(leftCheek, rightCheek));
  const mouthWidth = euclideanDist(leftCorner, rightCorner);
  const mouthHeight = euclideanDist(upperInner, lowerInner);
  const outerHeight = euclideanDist(upperOuter, lowerOuter);

  const mouthCenter = {
    x: (upperInner.x + lowerInner.x) * 0.5,
    y: (upperInner.y + lowerInner.y) * 0.5,
  };

  const widthRatio = mouthWidth / faceWidth;
  const heightRatio = mouthHeight / faceWidth;
  const aspectRatio = mouthHeight / Math.max(0.005, mouthWidth);

  const puckerScore = getBlendshapeScore(blendshapes, 'mouthPucker');
  const funnelScore = getBlendshapeScore(blendshapes, 'mouthFunnel');
  const jawOpenScore = getBlendshapeScore(blendshapes, 'jawOpen');
  const rollUpper = getBlendshapeScore(blendshapes, 'mouthRollUpper');
  const rollLower = getBlendshapeScore(blendshapes, 'mouthRollLower');
  const pressLeft = getBlendshapeScore(blendshapes, 'mouthPressLeft');
  const pressRight = getBlendshapeScore(blendshapes, 'mouthPressRight');
  const smileLeft = getBlendshapeScore(blendshapes, 'mouthSmileLeft');
  const smileRight = getBlendshapeScore(blendshapes, 'mouthSmileRight');

  const avgSmile = (smileLeft + smileRight) * 0.5;
  const avgPress = (pressLeft + pressRight) * 0.5;
  const avgRoll = (rollUpper + rollLower) * 0.5;

  // Reject wide relaxed smiles from falsely triggering inhale or O-ring
  const notSmiling = avgSmile < 0.35;

  // Round "O" mouth detection for blowing smoke rings
  const isGeometryRound =
    notSmiling &&
    ((aspectRatio > 0.34 && widthRatio < 0.34 && heightRatio > 0.03) ||
      (aspectRatio > 0.46 && outerHeight / faceWidth > 0.14 && widthRatio < 0.36));

  const isBlendshapeRound =
    notSmiling &&
    ((funnelScore > 0.28 && heightRatio > 0.02) ||
      (puckerScore > 0.38 && heightRatio > 0.018 && widthRatio < 0.35));

  const isRoundMouth = isGeometryRound || isBlendshapeRound;

  // Acting like inhaling from a pipe: lips pursed/sealed around mouthpiece, funneled, rolled in,
  // or narrowly parted as if drawing air in. Neutral closed mouth or smile returns false!
  const lipSealSignal =
    puckerScore > 0.2 ||
    funnelScore > 0.18 ||
    avgRoll > 0.18 ||
    avgPress > 0.24 ||
    (widthRatio < 0.31 && heightRatio > 0.012);

  const partedDrawSignal =
    heightRatio > 0.02 && heightRatio < 0.15 && widthRatio < 0.36;

  const isInhalePose = notSmiling && (lipSealSignal || partedDrawSignal || isRoundMouth);

  const inhaleScore = Math.max(
    0,
    Math.min(
      1,
      Math.max(
        puckerScore * 1.15,
        funnelScore * 1.25,
        avgRoll * 1.3,
        partedDrawSignal ? Math.min(1, heightRatio * 12) : 0
      ) * (notSmiling ? 1 : 0.2)
    )
  );

  const isMouthOpen = heightRatio > 0.038 || jawOpenScore > 0.18 || isRoundMouth;

  return {
    mouthCenter,
    mouthWidth,
    mouthHeight,
    faceWidth,
    aspectRatio,
    isMouthOpen,
    isRoundMouth,
    isInhalePose,
    inhaleScore,
    puckerScore,
    funnelScore,
    jawOpenScore,
    landmarks,
  };
}
