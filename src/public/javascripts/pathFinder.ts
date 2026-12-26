interface PathPosition {x: number; y: number; z: number}
interface EditorPathTile extends PathPosition {
 tileType: {_id: string; paths: Record<string, string | undefined>};
 rot: number; checkPoint?: boolean; levelUp?: string; levelDown?: string;
 index: number[]; next: string[]; evacExit?: number;
}
interface EditorPathMap {
 tiles: Record<string, EditorPathTile>;
 startTile: PathPosition; startTile2: PathPosition;
 indexCount?: number; EvacuationAreaLoPIndex?: number;
}
let lastCheckpointIndex = -1;
function pathFinder (map: EditorPathMap): EditorPathMap {
  lastCheckpointIndex = -1;
  let tiles = map.tiles;
  let startTile = tiles[map.startTile.x + ',' + map.startTile.y + ',' + map.startTile.z];
  if(!startTile) return map;
  let startDir: string | undefined = "";
  let startPaths = startTile.tileType.paths;
  Object.keys(startPaths).forEach(function (dir, index) {
    let nextTile = tiles[nextCoord(startTile, rotateDir(dir, startTile.rot))];
    if (nextTile !== undefined) {
      startDir = rotateDir(dir, startTile.rot)
    }
  });

  return traverse(startTile, startDir, tiles, map, 0, 0, false);
};

function evacTile(tile: EditorPathTile){
  return tile.tileType._id == "58cfd6549792e9313b1610e1" || tile.tileType._id == "58cfd6549792e9313b1610e2" || tile.tileType._id == "58cfd6549792e9313b1610e3";
}

function traverse(curTile: EditorPathTile, entryDir: string | undefined, tiles: Record<string, EditorPathTile>, map: EditorPathMap, index: number, chpCount: number, restartFlag: boolean): EditorPathMap {
  if(curTile.checkPoint) chpCount++;
  let next_Coord = nextCoord(curTile, entryDir);
  tiles[curTile.x + ',' + curTile.y + ',' + curTile.z].index.push(index);
  let nextTile = tiles[next_Coord];

  console.log(curTile)
  if(curTile.checkPoint){
    lastCheckpointIndex = index;
  }

  if (curTile.tileType._id == '58cfd6549792e9313b1610e0') {
    map.indexCount = index + 1;
    map.tiles = tiles;
    return map;
  }
  
  if (nextTile === undefined || evacTile(nextTile)) {
    let startTile2 = tiles[map.startTile2.x + ',' + map.startTile2.y + ',' + map.startTile2.z];
    if(startTile2 === undefined || restartFlag){
      map.EvacuationAreaLoPIndex = chpCount;
      map.indexCount = index + 1;
      map.tiles = tiles;
      return map;
    }
    let startDir2: string | undefined = "";
    let startPaths2 = startTile2.tileType.paths;
    for (const [key, value] of Object.entries(startPaths2)) {
      if(key == "$init") continue;
      if(!value) continue;

      let entryDir2 = rotateDir(key, startTile2.rot);
      let fromTile = tiles[fromCoord(startTile2, entryDir2)];
      if (fromTile !== undefined) {
        if(evacTile(fromTile)){
          fromTile.evacExit = dir2num(flipDir(entryDir2));
          startDir2 = entryDir2;
          break;
        }
      }
    }
    restartFlag = true;
    tiles[curTile.x + ',' + curTile.y + ',' + curTile.z].next.push(next_Coord);
    map.EvacuationAreaLoPIndex = chpCount;
    return traverse(startTile2, startDir2, tiles, map, index + 1, chpCount, restartFlag);

  }
  tiles[curTile.x + ',' + curTile.y + ',' + curTile.z].next.push(next_Coord);

  return traverse(nextTile, flipDir(exitDir(curTile, entryDir)), tiles, map, index + 1, chpCount, restartFlag);
}

function exitDir(curTile: EditorPathTile, entryDir: string | undefined) {
  let dir = rotateDir(entryDir, -curTile.rot);
  return rotateDir(curTile.tileType.paths[String(dir)], curTile.rot);
}

function nextCoord(curTile: EditorPathTile, entryDir: string | undefined) {
  let exit = exitDir(curTile, entryDir);
  let coord;
  switch (exit) {
    case "top":
      coord = curTile.x + ',' + (curTile.y - 1);
      break;
    case "right":
      coord = (curTile.x + 1) + ',' + curTile.y;
      break;
    case "bottom":
      coord = curTile.x + ',' + (curTile.y + 1);
      break;
    case "left":
      coord = (curTile.x - 1) + ',' + curTile.y;
      break;
  }
  
  if (curTile.levelUp !== undefined && exit == curTile.levelUp) {
    coord += ',' + (curTile.z + 1);
  } else if (curTile.levelDown !== undefined && exit == curTile.levelDown) {
    coord += ',' + (curTile.z - 1);
  } else {
    coord += ',' + curTile.z;
  }
  
  return coord!;
}

function fromCoord(curTile: EditorPathTile, fromDir: string | undefined) {
  let coord;
  switch (fromDir) {
    case "top":
      coord = curTile.x + ',' + (curTile.y - 1);
      break;
    case "right":
      coord = (curTile.x + 1) + ',' + curTile.y;
      break;
    case "bottom":
      coord = curTile.x + ',' + (curTile.y + 1);
      break;
    case "left":
      coord = (curTile.x - 1) + ',' + curTile.y;
      break;
  }
  coord += ',' + curTile.z;
  return coord!;
}

function rotateDir(dir: string | undefined, rot: number): string | undefined {
  switch (rot) {
    case 0:
      return dir;
    
    case -270:
    case 90:
      switch (dir) {
        case "top":
          return "right";
        case "right":
          return "bottom";
        case "bottom":
          return "left";
        case "left":
          return "top";
      }
    
    case -180:
    case 180:
      return flipDir(dir);
    
    case -90:
    case 270:
      switch (dir) {
        case "top":
          return "left";
        case "right":
          return "top";
        case "bottom":
          return "right";
        case "left":
          return "bottom";
      }
  }
}

function flipDir(dir: string | undefined): string | undefined {
  switch (dir) {
    case "top":
      return "bottom";
    case "right":
      return "left";
    case "bottom":
      return "top";
    case "left":
      return "right";
  }
}

function dir2num(dir: string | undefined){
  switch (dir) {
    case "top":
      return 0;
    case "right":
      return 90;
    case "bottom":
      return 180;
    case "left":
      return 270;
  }
}
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
