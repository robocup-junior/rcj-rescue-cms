import { Types } from 'mongoose';
import type { LineMapData, TileTypeData } from '../models/lineMap';
import type { LineRunData } from '../models/lineRun';
import { lineMap } from '../models/lineMap';
type PopulatedMap = Omit<LineMapData, 'tiles' | 'victims'> & { victims: NonNullable<LineMapData['victims']> } & { tiles: (Omit<LineMapData['tiles'][number], 'tileType'> & { tileType: TileTypeData })[] };
interface LineInitializable {
  map: Types.ObjectId | string | PopulatedMap;
  started?: boolean;
  isNL?: boolean;
  nl?: Partial<NonNullable<LineRunData['nl']>>;
  tiles?: LineRunData['tiles'];
  LoPs?: number[];
  rescueOrder?: LineRunData['rescueOrder'];
}
type InitializedLineRun<T> = Omit<T, 'map' | 'tiles' | 'LoPs' | 'nl' | 'rescueOrder'> & {
  map: PopulatedMap;
  tiles: LineRunData['tiles'];
  LoPs: number[];
  nl?: NonNullable<LineRunData['nl']>;
  rescueOrder?: LineRunData['rescueOrder'];
};

export const initLine = async function <T extends LineInitializable>(input: T, rule: string, scored = false): Promise<InitializedLineRun<T> | null> {
  const run: LineInitializable = input;
  if (run.started) return null;

  const query = lineMap.findById(run.map).populate<{ tiles: PopulatedMap['tiles'] }>('tiles.tileType', '-__v');

  let map = await query.lean<PopulatedMap>().exec();
  
  if (map) {
    let checkPointCount = 0;
    // Init tile data  
    run.tiles = new Array(map.indexCount).fill(undefined).map(() => ({
      scoredItems: []
    }));

    for (let m of map.tiles) {
      for (let i of m.index) {
        // Obstacle
        if (m.items!.obstacles > 0) {
          run.tiles[i].scoredItems.push({
            item: "obstacle",
            scored: scored,
            count: m.items!.obstacles
          })
        }

        // Speedbump
        if (m.items!.speedbumps > 0) {
          run.tiles[i].scoredItems.push({
            item: "speedbump",
            scored: scored,
            count: m.items!.speedbumps
          })
        }

        // Gap
        if (m.tileType.gaps > 0) {
          run.tiles[i].scoredItems.push({
            item: "gap",
            scored: scored,
            count: m.tileType.gaps
          })
        }

        // Intersection (not a scoring element in the Entry rules)
        if (m.tileType.intersections > 0 && rule != '2026E') {
          run.tiles[i].scoredItems.push({
            item: "intersection",
            scored: scored,
            count: m.tileType.intersections
          })
        }

        // Seesaw
        if (m.tileType.seesaw > 0) {
          run.tiles[i].scoredItems.push({
            item: "seesaw",
            scored: scored,
            count: m.tileType.seesaw
          })
        }

        // Ramp points
        if (m.items!.rampPoints) {
          run.tiles[i].scoredItems.push({
            item: "ramp",
            scored: scored,
            count: 1
          })
        }

        // CheckPoint
        if (m.checkPoint) {
          run.tiles[i].scoredItems.push({
            item: "checkpoint",
            scored: scored,
            count: 1
          })
          checkPointCount++;
        }
      }
    }

    // Init LoPs Backet
    run.LoPs = new Array(checkPointCount + 1).fill(0);

    // NL Victim Backet
    if (run.isNL) {
      run.nl!.liveVictim = new Array(map.victims!.live).fill({
        "found": scored,
        "identified": scored
      });
  
      run.nl!.deadVictim = new Array(map.victims!.dead).fill({
        "found": scored,
        "identified": scored
      });
    } else {
      // WL Victim Backet
      run.rescueOrder = [];
      if (scored) {
        run.rescueOrder = run.rescueOrder.concat(new Array(map.victims!.live).fill({
          "victimType": "LIVE",
          "zoneType": "GREEN"
        }))
        run.rescueOrder = run.rescueOrder.concat(new Array(map.victims!.dead).fill({
          "victimType": "DEAD",
          "zoneType": "RED"
        }))
      }
    }
    run.map = map;
    // Initialization above supplies these fields on the same mutable input object.
    return run as InitializedLineRun<T>;
  } else {
    return null;
  }
};
