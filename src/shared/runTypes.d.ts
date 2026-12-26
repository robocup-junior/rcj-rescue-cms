import type { Types } from 'mongoose';
import type { CompetitionData, TeamData, RoundData, FieldData } from '../models/competition';
import type { LineMapData, TileTypeData } from '../models/lineMap';
import type { MazeRenderMap } from '../helper/renderTypes';
import type { MazeScoreRun } from '../helper/scoringTypes';

export type WithId<T> = T & {_id: Types.ObjectId};
export type PopulatedLineMap = WithId<Omit<LineMapData, 'tiles' | 'victims'>> & {
  victims: NonNullable<LineMapData['victims']>;
  tiles: (Omit<LineMapData['tiles'][number], 'tileType' | 'items'> & {
    tileType: WithId<TileTypeData>;
    items: NonNullable<LineMapData['tiles'][number]['items']>;
  })[];
};
export type PopulatedMazeMap = WithId<MazeRenderMap & MazeScoreRun['map']>;
export interface RunReferences<M> {
  competition: WithId<CompetitionData>;
  team: WithId<TeamData>;
  round: WithId<RoundData>;
  field: WithId<FieldData>;
  map: M;
}
/** Fields removed for public readers are optional only in the response, not in storage. */
export type RunResponse<D, M, Hidden extends keyof D> = Omit<D, Hidden | keyof RunReferences<M>> &
  Partial<Pick<D, Hidden>> & Omit<RunReferences<M>, 'map' | 'field'> & {
    _id: Types.ObjectId;
    map?: M;
    field?: WithId<FieldData>;
    originalScore?: number;
    normalizedScore?: number;
  };
