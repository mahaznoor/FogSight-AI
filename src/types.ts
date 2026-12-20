export type CameraFacing = "environment" | "user";

export type CameraMode =
  | "auto"
  | "light"
  | "dense"
  | "night"
  | "lane"
  | "glare"
  | "lowlight"
  | "natural"
  | "original";

export type Scene = "clear" | "light" | "moderate" | "dense" | "uncertain" | "night";
export interface Tuning {
  fog: number;
  noise: number;
  sharpness: number;
  contrast: number;
  brightness: number;
  saturation: number;
  temperature: number;
  highlights: number;
  shadows: number;
}

export interface FrameResult {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  processingMs: number;
  backend: "classical" | "aodnet";
}

export interface WorkerFrameMessage {
  type: "frame";
  data: ArrayBuffer;
  width: number;
  height: number;
  mode: CameraMode;
  intensity: number;
  tuning?: Tuning;
  epoch?: number;
  restoration?: number;
  eco?: boolean;
}

export type WorkerMessage =
  | WorkerFrameMessage
  | { type: "load-model"; forceWasm?: boolean; modelUrl: string }
  | { type: "unload-model" };

export type WorkerResponse =
  | {
      type: "frame";
      data: ArrayBuffer;
      width: number;
      height: number;
      low: boolean;
      scene: Scene;
      epoch: number;
      inferenceMs: number;
      provider: string;
      restoration: number;
      reused: boolean;
      processingMs: number;
      backend: "classical" | "aodnet";
    }
  | { type: "model-status"; status: "loading" | "ready" | "unavailable" | "error"; detail?: string }
  | { type: "error"; detail: string };
