import type { Types } from 'mongoose';
import type { Position } from './mapTypes';

export type Id = string | Types.ObjectId;
export type Side = 'top' | 'right' | 'bottom' | 'left' | 'floor';
export type Rings = Record<string, string>;
export interface RenderTileType {
  _id?: Id;
  image?: string;
  gaps?: number;
  intersections?: number;
  seesaw?: number;
}
export interface LineRenderTile extends Position {
  rot: number;
  tileType: RenderTileType;
  items: { obstacles: number; speedbumps: number; rampPoints: boolean };
  checkPoint?: boolean;
  index: number[];
  levelUp?: string;
  levelDown?: string;
  nowIndex?: number;
  type?: string;
  isElement?: boolean;
}
interface MapMetadata {
  _id?: Id;
  name: string;
  rule?: string;
  league?: string;
  leagueName?: string;
  height: number;
  width: number;
  length: number;
  startTile?: Position;
  startTile2?: Position;
  noQR?: boolean;
  competition?: { name?: string; logo?: string };
}
export interface LineRenderMap extends MapMetadata {
  tiles: LineRenderTile[] | Record<string, LineRenderTile>;
  indexCount: number;
  EvacuationAreaLoPIndex: number;
}
export interface MazeRenderCell extends Position {
  isTile?: boolean;
  isWall?: boolean;
  isLinear?: boolean;
  ignoreWall?: boolean;
  tile?: {
    checkpoint?: boolean;
    speedbump?: boolean;
    ramp?: boolean;
    steps?: boolean;
    blue?: boolean;
    black?: boolean;
    red?: boolean;
    reachable?: boolean;
    changeFloorTo?: number;
    victims?: Record<Side, string>;
    cognitiveTargets?: Partial<Record<Side, { rings?: Rings }>>;
  };
}
export interface MazeRenderMap extends MapMetadata { cells: MazeRenderCell[]; dice?: number | (number | Id | MazeRenderMap)[] }
export interface PrintRun<M> {
  _id?: Id;
  map: M;
  mapImageBuffer?: Buffer;
  competition: { name: string; logo: string; leagues: { league?: string; rule?: string }[] };
  team: { name: string; teamCode?: string; league: string };
  round: { name: string };
  field: { name: string };
  startTime?: number | string | null;
  noQR?: boolean;
  diceNumber?: number | null;
}
export type LinePrintRun = PrintRun<LineRenderMap & { tiles: LineRenderTile[] }>;
export type MazePrintRun = PrintRun<MazeRenderMap>;
