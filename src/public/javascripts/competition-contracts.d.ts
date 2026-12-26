interface CompetitionRunsScope extends angular.IScope {
  competitionId:string;isJudge:number;show_ended:boolean;curTime:number;teamName:string;
  competition:CompetitionSummary;league:LeagueSummary;rankingOpen:Record<string,boolean>;rankingMode:Record<string,string>;
  runs:PrintableRun[];rounds:Record<string,boolean>;fields:Record<string,boolean>;
  update_list():void;manualInputEnabled():boolean;
  list_filter(value:PrintableRun,index:number,array:PrintableRun[]):boolean|number;
  go(path:string):void;go_judge(path:string,teamName:string):void;no_judge():void;
}
interface JQuery {exTableFilter(options:{filters:Record<number,{append:{to:string;type:string}}> }):JQuery}
