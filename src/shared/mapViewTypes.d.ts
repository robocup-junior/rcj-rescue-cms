export interface ViewMazeCell {
  isLinear?:boolean;isWall?:boolean;ignoreWall?:boolean;
  tile?: {victims?:Record<string,string|undefined>;reachable?:boolean;checkpoint?:boolean;black?:boolean;blue?:boolean;red?:boolean};
}
export interface MapViewLayout {
  tiles:{x:number;y:number;key:string;cell:ViewMazeCell|undefined;victims:boolean;cls:Record<string,boolean|undefined>;style:Record<string,string>}[];
  walls:{key:string;kind:'linear'|'ignored'|'floating';style:Record<string,string>}[];
  style:Record<string,string>;sizer:Record<string,string>;
}
export type MazeMapBuilder = (cells:Record<string,ViewMazeCell|undefined>,width:number,length:number,z:number,rotate:number)=>MapViewLayout;
