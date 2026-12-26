import type { CompetitionDocument, RoundDocument, TeamDocument, FieldDocument } from './competition';
import type { LineMapDocument } from './lineMap';
import type { MazeMapDocument } from './mazeMap';

export interface RunReferences {
  competition: CompetitionDocument;
  round: RoundDocument;
  team: TeamDocument;
  field: FieldDocument;
}
export type LineReferences = RunReferences & { map: LineMapDocument };
export type MazeReferences = RunReferences & { map: MazeMapDocument };
export interface PopulatedRunNames {
  team: { name: string };
  round: { name: string };
}
