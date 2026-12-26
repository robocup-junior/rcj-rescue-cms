interface SurveyLocale {language:string;title?:string;description?:string;name?:string;myDescription?:string;topDescription?:string;options?:{value:string;text:string}[]}
type SurveyTextKey='title'|'description'|'name'|'myDescription'|'topDescription';
type SurveyLocales=SurveyLocale[] & Partial<Record<SurveyTextKey,{toString():string}>> & {options?:{value:string;text:string}[]};
interface SurveyQuestion {questionId:string;type:string;i18n:SurveyLocales & (SurveyLocale & {options:{value:string;text:string}[]})[];scale:{least:number;most:number};teamVote:{league:string[];teamList:string[]};f?:BrowserUploadFile<{fileName:string;msg:string}>|null;errFile?:UploadValidationError;uploading?:boolean;errorMsg?:string}
interface SurveyConfig {competition:string;i18n:SurveyLocales;league:string[];team:string[];deadline:string;open:string;enable:boolean;reEdit:boolean;languages:{language:string;enable:boolean}[];questions:SurveyQuestion[]}
interface SurveyAnswer {questionId:string;answer:string;hash?:string}
interface TeamSurveyAnswer {_id:string;team:TeamSummary;answer:SurveyAnswer[]}
interface BrowserSheet {getRow(row:number):{getCell(col:number):{value:string|number|null|undefined;fill:{type:'pattern';pattern:'solid';fgColor:{argb:string}}}};getColumn(col:string):{width:number};mergeCells(startRow:number,startCol:number,endRow:number,endCol:number):void}
interface BrowserWorkbook {creator:string;created:Date;modified:Date;addWorksheet(name:string):BrowserSheet;xlsx:{writeBuffer(options:{base64:boolean}):Promise<ArrayBuffer>}}
