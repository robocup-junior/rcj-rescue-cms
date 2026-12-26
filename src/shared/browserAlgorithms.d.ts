type Rings = string | Record<string, string | undefined> | null | undefined;

interface CognitiveTarget {
  COLORS: Record<string, string>;
  SIDE_CENTRES: Record<string, [number, number]>;
  code(rings: Rings): string;
  background(rings: Rings): string;
  style(rings: Rings): Record<string, string>;
  sideStyle(rings: Rings, side: string): Record<string, string>;
  circles(rings: Rings): { radius: number; color: string }[];
}

interface MazeLinearScope {
  cells: Record<string, {
    isTile?: boolean;
    isWall?: boolean;
    isLinear?: boolean;
    virtualWall?: boolean;
    ignoreWall?: boolean;
    changeFloorWall?: number;
    tile?: { reachable?: boolean; black?: boolean; changeFloorTo?: number };
  }>;
  startTile: { x: number; y: number; z: number };
  width: number;
  length: number;
  height: number;
  virtualWall?: unknown[];
}

interface MazeLinearApi {
  recalculate(scope: MazeLinearScope): void;
}
