interface PrintableVictim {victimType?:string;zoneType?:string;type?:string;count?:number}
interface PrintableRun {
  team: ({name:string} & Partial<Pick<TeamSummary,'_id'|'teamCode'|'country'|'league'>>) | null;
  round:{name:string}|null;field:{name:string}|null;
  foundVictims?:PrintableVictim[];rescueOrder?:PrintableVictim[];evacuationLevel?:number;
  nl?:{liveVictim:{found:boolean;identified:boolean}[];deadVictim:{found:boolean;identified:boolean}[]};
  nlLiveVictimCount?:number;nlDeadVictimCount?:number;nlUnknownVictimCount?:number;
}
interface RunPrintScope extends angular.IScope {
  competitionId:string;competition:CompetitionSummary;league:CompetitionLeague;showTeam:boolean;
  teamName:string;Rrounds:Record<string,boolean>;Rfields:Record<string,boolean>;runs:PrintableRun[];
  list:{comment:string};range(n:number):number[];
  list_filter(value:PrintableRun,index:number,array:PrintableRun[]):boolean|number;
  noneSelected(selection:Record<string,boolean>):boolean;clearSelection(selection:Record<string,boolean>):void;
  go(path:string):void;total(lops:number[]):number;active_victim(victims:PrintableVictim[],index:number):boolean;
  victimImgPath(victim:PrintableVictim):string|undefined;evacZoneColor(victim:PrintableVictim):string|undefined;
  victimText(run:PrintableRun):string;victimOrder(victim:PrintableVictim):number;
}
