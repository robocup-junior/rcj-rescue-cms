// Fixed ids of the seed data, shared by the e2e server and the tests.
const ids = {
  competition: '6e2e00000000000000000001',
  judge: '6e2e00000000000000000002',
  round: '6e2e00000000000000000010',
  finishedRound: '6e2e00000000000000000012',
  field: '6e2e00000000000000000011',
  teams: {
    Line: '6e2e00000000000000000020',
    Maze: '6e2e00000000000000000021',
    Erebus: '6e2e00000000000000000022',
    LineNL: '6e2e00000000000000000023',
    MazeNL: '6e2e00000000000000000024',
  },
  maps: {
    Line: '6e2e00000000000000000030',
    Maze: '6e2e00000000000000000031',
    LineNL: '6e2e00000000000000000032',
    MazeNL: '6e2e00000000000000000033',
  },
  // Maps with a tile of each kind, for whole runs judged on the UI (scenarios.spec.js)
  scenarioMaps: {
    Maze: '6e2e00000000000000000034',
    MazeNL: '6e2e00000000000000000035',
  },
  runs: {
    Line: '6e2e00000000000000000040',
    Maze: '6e2e00000000000000000041',
    Erebus: '6e2e00000000000000000042',
    MazeNL: '6e2e00000000000000000043',
  },
  finishedRuns: {
    Line: '6e2e00000000000000000050',
    Maze: '6e2e00000000000000000051',
    Erebus: '6e2e00000000000000000052',
    LineNL: '6e2e00000000000000000053',
  },
};

export = ids;
