/** Inputs used by the score calculators after map population. These are not DB documents. */
export interface LineScoreRun {
  LoPs: number[];
  tiles: { scoredItems: { item: string; scored: boolean | number; count: number }[] }[];
  rescueOrder?: { victimType?: string; zoneType?: string }[];
  exitBonus: boolean;
  showedUp?: boolean;
}

export interface StandardLineScoreRun extends LineScoreRun {
  map: { victims: { live: number; dead?: number }; EvacuationAreaLoPIndex: number };
}

export interface EntryLineScoreRun extends LineScoreRun {
  nl: {
    liveVictim: { found: boolean; identified: boolean }[];
    deadVictim: { found: boolean; identified: boolean }[];
  };
}

export interface LineScore {
  raw_score: number;
  score: number;
  multiplier: number;
}

export interface MazeCell {
  x: number;
  y: number;
  z: number;
  isTile?: boolean;
  isLinear?: boolean;
  tile: {
    reachable?: boolean;
    speedbump?: boolean;
    checkpoint?: boolean;
    ramp?: boolean;
    steps?: boolean;
    blue?: boolean;
    victims: Record<string, string>;
    cognitiveTargets?: Record<string, { rings: Record<string, string> }>;
  };
}

export interface MazeScoreRun {
  map: { cells: (Omit<MazeCell, 'tile'> & {tile?: MazeCell['tile']})[]; leagueType: string };
  tiles: {
    x: number;
    y: number;
    z: number;
    scoredItems: {
      speedbump?: boolean;
      checkpoint?: boolean;
      ramp?: boolean;
      steps?: boolean;
      blue?: number;
      victims: Record<string, boolean>;
      rescueKits: Record<string, number>;
    };
  }[];
  LoPs: number;
  exitBonus: boolean;
  misidentification: number;
}

export interface MazeScore {
  score: number;
  victims: { type: string; count: number; kits?: number }[];
  kits?: number;
}
