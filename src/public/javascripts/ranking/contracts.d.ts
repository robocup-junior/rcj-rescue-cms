interface RankingSocket extends BrowserSocket {connect(origin:string):this}
interface RankedVictim {victimType?:string;zoneType?:string;type?:string;count:number}
interface RankingRow {
  team: Pick<TeamSummary,'_id'|'name'|'teamCode'|'country'|'league'>;
  finalScore:number|string;
  games:Record<string,{_id:string;score:number|string;normalizedScore?:number;used?:boolean;time:{minutes:number;seconds:number}}>;
  gameSum:{score?:number|string;time?:{minutes:number;seconds:number};lops?:number;victims?:RankedVictim[]|{live:number;dead:number;unknown:number}};
}
interface RankingMode {nonNormalized:boolean;normalized:boolean;document:boolean;technicalChallenge:boolean;teamCode?:boolean}
interface RankingPayload {ranking:RankingRow[];runGroups:string[];modeDetails:RankingMode;documentBlockTitles?:{_id:string;i18n:LocalizedText[]}[]}
interface RankingScope extends angular.IScope {
  competitionId:string;competition:CompetitionSummary;league:CompetitionLeague;
  showTeam:boolean;showTime:boolean;showVictims:boolean;showLops:boolean;
  finalScoreDecimals:number;normalScoreDecimals:number;teamWidth:number;
  nowR:number;showFrom:number;top3:boolean;time:number;displayLang:string;
  comment:{top?:string;bottom?:string};ranking:RankingRow[];runGroups:string[];
  documentBlock?:RankingPayload['documentBlockTitles'];showMode:RankingMode;maxGameNum:number;
  gameRowSpan:number;updateTime:string;
  formatNumber(value:number|string|null|undefined,decimals:number):string;
  go(path:string):void;startSig():void;range(n:number):number[];
  langContent(data:LocalizedText[] & Partial<Record<LocalizedTextKey,object>>,target:LocalizedTextKey):object|string|undefined;
  openRunDetails(id:string):void;victimImgPath(victim:RankedVictim):string|undefined;
  evacZoneColor(victim:RankedVictim):string|undefined;victimOrder(victim:RankedVictim):number;
  updateGameRowSpan():void;
}
interface Window {iframeEnd():void}
