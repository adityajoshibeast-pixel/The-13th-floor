/** Central configuration: every gameplay and rendering tunable lives here. */
export type Preset = 'low' | 'medium' | 'high' | 'ultra';

export interface QualitySettings {
  pixelRatioCap: number; shadowMapSize: number; dynamicLights: number; msaa: number; bloom: boolean; ao: boolean;
  mirrorSize: number; mirrorEvery: number; anisotropy: number; envSize: number; rain: number; dust: number; flashlightShadow: boolean; textureScale: number;
}

export const Config = {
  title: 'THE 13TH FLOOR',
  tagline: 'Every time you return, something changes.',
  saveVersion: 1,
  player: {
    height: 1.72, radius: 0.30, walkSpeed: 1.65, runSpeed: 3.0, crouchSpeed: 0.85, acceleration: 12, friction: 10,
    eyeBobAmplitude: 0.012, mouseSensitivity: 0.0022, fov: 75, maxPitch: 85,
    /** eye sits this far below the crown of the head */ eyeDrop: 0.11, crouchHeight: 1.12, crouchLerp: 9, stepHeight: 0.24, gravity: 14,
    /** longest collision sub-step in metres, keeps the capsule from tunnelling */ maxSubStep: 0.12, bobFrequency: 1.85, strideLength: 0.74, runStride: 1.12,
  },
  interaction: { reach: 2.3, defaultHoldTime: 0.5, inspectionDistance: 0.55, /** forgiveness added around interaction boxes */ padding: 0.05 },
  render: {
    exposure: 1.0, near: 0.045, far: 260,
    shadowMapSize: { low: 512, medium: 1024, high: 2048, ultra: 4096 },
    pixelRatioCap: { low: 0.75, medium: 1.0, high: 1.0, ultra: 1.5 },
    grain: 0.01, vignette: 0.24, aberration: 0.0009, lift: 0.006, contrast: 1.03, saturation: 0.97, bloomStrength: 0.16, bloomRadius: 0.55, bloomThreshold: 1.05,
  },
  streaming: { activeRoomLimit: 8, adjacentRoomPreload: 2, unloadDelaySeconds: 20, memoryBudgetMB: 768 },
  audio: { master: 0.8, ambience: 0.75, music: 0.35, dialogue: 0.85, sfx: 0.75, /** seconds */ crossfade: 2.2, occludedCutoff: 620, openCutoff: 18000 },
  accessibility: { reducedMotion: false, flashingEffects: false, subtitles: true, reducedScares: false, puzzleHints: true, subtitleScale: 1, crosshair: true, holdToToggle: true },
  quality: { targetFPS: 30, adaptiveEnabled: true, downAfterSeconds: 4, upAfterSeconds: 20, minScale: 0.6, scaleStep: 0.08 },
  mirror: { storyDelay: 0.8, lateDelay: 0.35, historySeconds: 2.5 },
  elevator: { doorSeconds: 1.5, secondsPerFloor: 0.75, minTravel: 3.2, maxTravel: 7.5, autoClose: 9 },
  door: { openSeconds: 0.85, openAngle: 1.62 },
  flashlight: { intensity: 15, angle: 0.6, penumbra: 1, distance: 26, lag: 14 },
  npc: { walkSpeed: 1.05, turnSpeed: 5.5, blinkMin: 2.2, blinkMax: 5.6, lookRange: 4.2, personalSpace: 0.75 },
  puzzle: { radioTolerance: 0.18, radioLockSeconds: 1.4, loopTarget: 5, stairTarget: 6, /** year and hour of the three clocks on the wall of B3, from left to right as they are read; the hours are the run code */ runClocks: [[1968, 12], [1976, 12], [1983, 6]] },
  endings: { evidenceForSecret: 35, memoriesForSecret: 5, evidenceForPreserve: 30 },
  presets: {
    low: { pixelRatioCap: 0.75, shadowMapSize: 512, dynamicLights: 3, msaa: 0, bloom: false, ao: false, mirrorSize: 384, mirrorEvery: 2, anisotropy: 2, envSize: 64, rain: 900, dust: 60, flashlightShadow: false, textureScale: 0.5 },
    medium: { pixelRatioCap: 1, shadowMapSize: 1024, dynamicLights: 5, msaa: 2, bloom: true, ao: false, mirrorSize: 512, mirrorEvery: 1, anisotropy: 4, envSize: 128, rain: 1800, dust: 120, flashlightShadow: true, textureScale: 1 },
    high: { pixelRatioCap: 1, shadowMapSize: 2048, dynamicLights: 8, msaa: 4, bloom: true, ao: true, mirrorSize: 1024, mirrorEvery: 1, anisotropy: 8, envSize: 256, rain: 3200, dust: 200, flashlightShadow: true, textureScale: 1 },
    ultra: { pixelRatioCap: 1.5, shadowMapSize: 4096, dynamicLights: 12, msaa: 4, bloom: true, ao: true, mirrorSize: 1024, mirrorEvery: 1, anisotropy: 16, envSize: 256, rain: 5000, dust: 300, flashlightShadow: true, textureScale: 1 },
  } as Record<Preset, QualitySettings>,
};

export interface UserSettings {
  preset: Preset | 'auto'; resolutionScale: number; fov: number; sensitivity: number; invertY: boolean; smoothing: boolean; fullscreen: boolean; brightness: number; vsyncCap: number;
  audio: { master: number; ambience: number; music: number; dialogue: number; sfx: number };
  access: typeof Config.accessibility; keys: Record<string, string>; guideLang: 'en' | 'hi';
}

export const DefaultKeys: Record<string, string> = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', crouch: 'KeyC', interact: 'KeyE', flashlight: 'KeyF',
  inventory: 'KeyI', journal: 'KeyJ', map: 'KeyM', evidence: 'KeyQ', objectives: 'Tab', pause: 'Escape',
};

export function defaultSettings(): UserSettings {
  const { mouseSensitivity, fov } = Config.player; const { master, ambience, music, dialogue, sfx } = Config.audio;
  return { preset: 'auto', resolutionScale: 1, fov, sensitivity: mouseSensitivity, invertY: false, smoothing: false, fullscreen: false, brightness: 1, vsyncCap: 0,
    audio: { master, ambience, music, dialogue, sfx }, access: { ...Config.accessibility }, keys: { ...DefaultKeys }, guideLang: 'en' };
}
