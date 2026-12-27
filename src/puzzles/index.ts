import type { Ctx } from '../core/Context';
import { ApartmentKey } from './ApartmentKey';
import { ElevatorPanel } from './ElevatorPanel';
import { CCTVSequence } from './CCTVSequence';
import { PhotographComparison } from './PhotographComparison';
import { RadioArchive } from './RadioArchive';
import { ClockSynchronization } from './ClockSynchronization';
import { InfiniteStaircase } from './InfiniteStaircase';
import { MirrorAlignment } from './MirrorAlignment';
import { HiddenApartment } from './HiddenApartment';
import { ResidentStatements } from './ResidentStatements';
import { BlueprintAssembly } from './BlueprintAssembly';
import { RepeatingCorridor } from './RepeatingCorridor';
import { ResearchAccess } from './ResearchAccess';
import { TimelineReconstruction } from './TimelineReconstruction';
import { RealityRestoration } from './RealityRestoration';
import { AerialTuning, ChessProblem, LaundryCycle, LiftMelody, MailboxLock } from './OptionalPuzzles';
export function registerPuzzles(c: Ctx): void { for (const P of [ApartmentKey, ElevatorPanel, CCTVSequence, PhotographComparison, RadioArchive, ClockSynchronization, InfiniteStaircase, MirrorAlignment, HiddenApartment, ResidentStatements, BlueprintAssembly, RepeatingCorridor, ResearchAccess, TimelineReconstruction, RealityRestoration, MailboxLock, LaundryCycle, ChessProblem, AerialTuning, LiftMelody]) c.puzzles.register(new P(c)); }
