/** JSON fields actually exposed by the public competition and signage APIs. */
interface CompetitionLeague {
  league?: string;
  rule?: string;
  name?: string;
  type?: string;
  num: number;
  mode: string;
  disclose: boolean;
}
interface CompetitionSummary {
  _id: string;
  name?: string;
  logo: string;
  preparation: boolean;
  manualInput: boolean;
  leagues: CompetitionLeague[];
}
interface LeagueSummary {
  id: string;
  name: string;
  type: 'line' | 'maze' | 'simulation';
  rule?: string;
}
interface SignageSummary { _id: string; name?: string }
interface NamedRecord {_id:string;name?:string}
interface LocalizedConfig extends NamedRecord {
  i18n: {language:string;name:string}[];
  languages: {language:string;enable:boolean}[];
}

// SweetAlert 7.33 exposes fire() on the callable constructor and mixins, but its
// published declarations omit it. Input validators also accept false at runtime.
type BrowserAlertOptions = Omit<import('sweetalert2').SweetAlertOptions, 'inputValidator'> & {
  height?: string | number;
  didOpen?: () => void;
  inputValidator?: (value:string) => string | false | null | Promise<string | false | null>;
};
interface BrowserAlert {
  (options: BrowserAlertOptions): Promise<{value?:unknown;dismiss?:string}>;
  (title:string,text?:string,type?:import('sweetalert2').SweetAlertType): Promise<{value?:unknown;dismiss?:string}>;
  fire: BrowserAlert;
  close(): void;
  showLoading():void;
  getContent():HTMLElement;
  clickConfirm():void;getPopup():HTMLElement|null;showValidationMessage(message:string):void;
  mixin(options: BrowserAlertOptions): BrowserAlert;
}
declare const swal: BrowserAlert;
declare const Swal: BrowserAlert;
interface TeamSummary {_id:string;name:string;teamCode:string;country:string;league:string;document:{token:string;deadline?:number}}
interface AssignedReviewTeam {_id:string;league:string;name:string;code:string;region:string;assienedQuestionsNum:number;answeredQuestionsNum:number;deadline:number;reviewItems:string[]}
interface ScheduledGame {_id:string;league:string;startTime:number}
interface UploadValidationError {$error:string;$errorParam:unknown}
interface BrowserUploadFile<T> extends File {upload?:angular.angularFileUpload.IUploadPromise<T>;result?:T;progress?:number}
interface BrowserHttpError {status:number;statusText:string;data:{msg:string;message?:string;error?:string;err?:string}}
interface JQuery {qrcode(text:string):JQuery}
interface Window {RV_LEGACY_BROWSER?:boolean}
type LocalizedTextKey = 'name'|'title'|'description'|'myDescription'|'topDescription';
type LocalizedText = {language:string} & Partial<Record<LocalizedTextKey,string>>;
interface ReservationSlot {slotId:string;start:string;duration:number;max:number;booked:TeamSummary[];myBooked?:boolean;edit?:boolean}
interface ReservationDetails {deadline:string;languages:{language:string;enable:boolean}[];i18n:LocalizedText[];slot:ReservationSlot[]}
interface BrowserSocket {on(event:string,handler:(...data:unknown[])=>void):this;emit(event:string,channel:string):this}
type BrowserSocketFactory = (origin:string,options:{transports:string[]}) => BrowserSocket;
interface JQuery {slideToUnlock(options:{lockText:string;unlockText:string;unlockfn:()=>void}):JQuery}
interface HTMLElement {doScroll?:()=>void}

interface JQuery {fileinput(options:{showUpload:boolean;showPreview:boolean;showRemove:boolean;showCancel:boolean;msgPlaceholder:string;allowedFileExtensions:string[];msgValidationError:string}):JQuery}
