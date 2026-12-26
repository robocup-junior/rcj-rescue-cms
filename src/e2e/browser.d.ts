/** Page state inspected by E2E assertions; these are the fields the selected controllers expose. */
interface InspectedTileType {_id:string;gaps:number;intersections:number;seesaw:number;speedbumps:number}
interface InspectedPageScope {
  startedTime:boolean;
  sync:number;
  stopAt:number;
  time:number;
  duration:number;
  users?:{username:string}[];
  tileSet:{tiles:{tileType:InspectedTileType}[]};
}
declare const angular:{element(element:Element|null):{scope():InspectedPageScope}};
declare function io(origin:string,options:{transports:string[]}):{
  onAny(callback:(event:string,...args:unknown[])=>void):void;
  on(event:string,callback:()=>void):void;
  emit(event:string,room:string):void;
};
interface Window {heard:{event:string;args:unknown[]}[];__ran?:unknown;notReloaded?:boolean}
