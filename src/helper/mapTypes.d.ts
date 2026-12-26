export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface FloodCell extends Position {
  isTile?: boolean;
  isWall?: boolean;
  tile?: { reachable?: boolean; changeFloorTo?: number };
}

export interface FloodMap {
  cells: FloodCell[];
  startTile: Position;
  width: number;
  height: number;
  length: number;
}

export interface PathTile extends Position {
  rot: number;
  checkPoint?: boolean;
  tileType: {
    _id: string | { toString(): string };
    paths?: Partial<Record<string, string>>;
  };
  index?: number[];
  next?: string[];
  next_dir?: (string | undefined)[];
  levelUp?: string;
  levelDown?: string;
  evacEntrance?: number;
  evacExit?: number;
}

/** The fields initialised for every tile before traversal begins. */
export type IndexedPathTile = PathTile & {
  index: number[];
  next: string[];
  next_dir: (string | undefined)[];
};

export interface PathMap {
  tiles: PathTile[];
  startTile: Position;
  startTile2: Position;
  indexCount?: number;
  EvacuationAreaLoPIndex?: number;
}
