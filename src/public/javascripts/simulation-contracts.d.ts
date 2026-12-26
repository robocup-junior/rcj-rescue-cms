type SignIndex = 0|1|2;
interface SimulationPatch {score:number;time:{minutes:number;seconds:number};status:number;comment:string;sign:{captain?:string;referee?:string;referee_as?:string}}
interface SimulationRun extends Omit<SimulationPatch,'sign'|'comment'> {team:Pick<TeamSummary,'_id'|'name'|'teamCode'|'league'>;competition:CompetitionSummary;round:{name:string};field:{name:string};sign?:SimulationPatch['sign'];comment?:string}
interface SimulationJudgeScope extends angular.IScope {
  sync:number;networkError:boolean;startedTime:boolean;startUnixTime:number;time:number;
  score:number;team:SimulationRun['team'];league:string;competition:CompetitionSummary;round:string;field:string;
  minutes:number;seconds:number;checked:boolean;startedScoring:boolean;checkTeam:boolean;checkRound:boolean;checkMember:boolean;
  toggleCheckTeam():void;toggleCheckRound():void;toggleCheckMember():void;checks():number;
  range(n:number):number[];timeReset():void;infochecked():void;tile_size?:()=>void;toggleTime():void;
  isUndefined(thing:unknown):boolean;saveEverything():void;confirm():void;getParam(key:string):string;go(path:string):void;
}
interface SimulationSignScope extends angular.IScope {
  runId:string;enableSign:boolean[];signData:(string|null)[];
  score:number;field:string;round:string;team:string;league:string;competition?:string;competition_id:string;
  minutes:number;seconds:number;cap_sig?:string;ref_sig?:string;refas_sig?:string;comment?:string;
  range(n:number):number[];isUndefined(thing:unknown):boolean;getParam(key:string):string;go(path:string):void;
  success_message():void;toggleSign(index:SignIndex):void;clearSign(index:SignIndex):void;send_sign():void;
}
interface Window {webkitAudioContext?:typeof AudioContext}
interface JQuery {jSignature():JQuery;jSignature(action:'clear'):JQuery;jSignature(action:'getData',format:'svgbase64'):[string,string]}
