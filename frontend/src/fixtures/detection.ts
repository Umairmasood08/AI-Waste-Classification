import type { Detection, DetectionReport } from '../types/detection'

// Hand-drawn boxes for materials.jpg only. All confidences and times are fictional.
function example(category: Detection['category'], x: number, y: number, width: number,
  height: number, detectionConfidence: number, classificationConfidence: number): Detection {
  return {
    category, detectionConfidence, classificationConfidence,
    box: { x: x / 1536, y: y / 1024, width: width / 1536, height: height / 1024 },
  }
}

export const samples = {
  scene: {
    durationMs: 245,
    detections: [
      example('plastic', 115, 54, 305, 472, 0.92, 0.76),
      example('metal', 615, 139, 275, 355, 0.87, 0.81),
      example('glass', 1095, 35, 298, 502, 0.95, 0.89),
      example('paper', 172, 610, 475, 345, 0.79, 0.93),
      example('organic', 771, 575, 595, 397, 0.84, 0.91),
    ],
  },
  none: { durationMs: 112, detections: [] },
} satisfies Record<string, DetectionReport>
