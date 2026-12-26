/// <reference path="../../shared/browserAlgorithms.d.ts" />
interface StoredTimer {
  run: string;
  start: number;
  prev: number;
}

// The UMD loader is used in browsers without Node globals.
declare const module: { exports: unknown };

interface Window {
  cognitiveTarget: CognitiveTarget;
  MazeLinear: MazeLinearApi;
  guardHistory(hold: () => boolean): void;
  judgeTimer: {
    keep(kind: string, run: string | null | undefined, start: number, prev: number): void;
    drop(kind: string, run: string | null | undefined): void;
    kept(kind: string, run: string, duration: number, saved: number): { start: number; prev: number } | null;
  };
}
declare const buildMazeMap: import('../../shared/mapViewTypes').MazeMapBuilder;
declare function revealRunPage(resize:()=>void):void;
declare function mazeVictimImage(cell:import('../../shared/mapViewTypes').ViewMazeCell|null|undefined,side:string):string|null;
declare function placeEvacZone():void;
