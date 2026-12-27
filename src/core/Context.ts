/** The one object every gameplay and interface module receives. Types only, so there are no import cycles at run time. */
import type * as THREE from 'three';
import type { UserSettings } from './Config';
import type { StateManager } from './StateManager';
import type { InputManager } from './InputManager';
import type { SaveManager } from './SaveManager';
import type { QualityManager } from './QualityManager';
import type { AssetManager } from './AssetManager';
import type { ResourceManager } from './ResourceManager';
import type { WorldStateManager } from '../world/WorldStateManager';
import type { RoomManager } from '../world/RoomManager';
import type { DoorSystem } from '../world/DoorSystem';
import type { ElevatorSystem } from '../world/ElevatorSystem';
import type { FloorManager } from '../world/FloorManager';
import type { PortalSystem } from '../world/PortalSystem';
import type { EnvironmentDirector } from '../world/EnvironmentDirector';
import type { SpatialAnomalySystem } from '../world/SpatialAnomalySystem';
import type { HistoricalVersionManager } from '../world/HistoricalVersionManager';
import type { Colliders } from '../world/Colliders';
import type { PlayerController } from '../player/PlayerController';
import type { CameraRig } from '../player/CameraRig';
import type { Interactor } from '../player/Interactor';
import type { Inventory } from '../player/Inventory';
import type { ItemInspector } from '../player/ItemInspector';
import type { Flashlight } from '../player/Flashlight';
import type { FirstPersonBody } from '../characters/FirstPersonBody';
import type { ProtagonistManager } from '../characters/ProtagonistManager';
import type { CharacterFactory } from '../characters/CharacterFactory';
import type { NPCDirector } from '../characters/NPCDirector';
import type { DialogueManager } from '../characters/DialogueManager';
import type { AudioManager } from '../audio/AudioManager';
import type { SpatialAudio } from '../audio/SpatialAudio';
import type { AmbientMixer } from '../audio/AmbientMixer';
import type { MusicDirector } from '../audio/MusicDirector';
import type { PuzzleManager } from '../gameplay/PuzzleManager';
import type { ObjectiveManager } from '../gameplay/ObjectiveManager';
import type { ChapterManager } from '../gameplay/ChapterManager';
import type { Journal } from '../gameplay/Journal';
import type { EvidenceBoard } from '../gameplay/EvidenceBoard';
import type { EndingDirector } from '../gameplay/EndingDirector';
import type { CheckpointManager } from '../gameplay/CheckpointManager';
import type { AccessibilityManager } from '../gameplay/AccessibilityManager';
import type { StoryDirector } from '../gameplay/StoryDirector';
import type { ScreenManager } from '../render/Screens';
import type { PostFX } from '../render/PostFX';
import type { Atmosphere } from '../render/Atmosphere';
import type { ReflectionManager } from '../render/ReflectionManager';
import type { LightingRig } from '../render/LightingRig';
import type { MaterialLibrary } from '../render/MaterialLibrary';
import type { UI } from '../ui/UI';
export interface Ctx {
  settings: UserSettings; saveSettings: () => void; state: StateManager; input: InputManager; saves: SaveManager; quality: QualityManager; assets: AssetManager; resources: ResourceManager;
  scene: THREE.Scene; renderer: THREE.WebGLRenderer; gpu: string; fx: PostFX; atm: Atmosphere; refl: ReflectionManager; lighting: LightingRig; lib: MaterialLibrary; screens: ScreenManager;
  world: WorldStateManager; rooms: RoomManager; doors: DoorSystem; lift: ElevatorSystem; floors: FloorManager; portals: PortalSystem; env: EnvironmentDirector; anomalies: SpatialAnomalySystem; history: HistoricalVersionManager; col: Colliders;
  player: PlayerController; camera: CameraRig; interactor: Interactor; inventory: Inventory; inspector: ItemInspector; torch: Flashlight; body: FirstPersonBody;
  who: ProtagonistManager; factory: CharacterFactory; npcs: NPCDirector; dialogue: DialogueManager;
  audio: AudioManager; space: SpatialAudio; ambient: AmbientMixer; music: MusicDirector;
  puzzles: PuzzleManager; objectives: ObjectiveManager; chapters: ChapterManager; journal: Journal; board: EvidenceBoard; endings: EndingDirector; checkpoint: CheckpointManager; access: AccessibilityManager; story: StoryDirector;
  ui: UI; game: GameActions;
}
/** things only the top level can do */
export interface GameActions {
  newGame: () => Promise<void>; load: (slot: string) => Promise<boolean>; toMenu: () => Promise<void>; quit: () => void; pause: (on: boolean) => void; saveTo: (slot: string) => Promise<boolean>;
  /** move the player to a landmark with the screen black */ teleport: (landmark: string, opts?: { version?: string; keepBlack?: boolean }) => Promise<void>;
  fade: (to: number, seconds: number) => Promise<void>; resize: () => void; applyQuality: () => Promise<void>; isDesktop: boolean; benchmark: () => Promise<void>; playtime: number; settle: (ms?: number) => Promise<void>; /** compile and upload before something is seen for the first time */ warm: (o: THREE.Object3D, ms?: number, more?: unknown[]) => Promise<void>;
}
