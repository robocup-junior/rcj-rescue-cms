type MailVariables = Record<string,string|number|undefined>;
interface MailIssue {level:'danger'|'warning';key:string;params?:Record<string,string>}
interface MailComposeFunctions {
  clean(html:unknown):string;
  hasContent(html:unknown):boolean;
  check(subject:string,content:string,values:MailVariables):MailIssue[];
}
interface MailRange {index:number;length:number}
interface MailLinkValue {url:string;text:string|null;remove?:false}
interface MailRemoveValue {remove:true}
type MailDialogValue = MailLinkValue|MailRemoveValue;
interface MailUrlOptions {title:string;text?:string|null;url?:string|null;textShown:boolean;removable:boolean}
interface MailButtonValue {url:string|null;text:string|null}
interface MailBlot {statics:{blotName:string};parent:MailBlot|null;domNode:HTMLElement;length():number;constructor:MailBlotConstructor}
interface MailBlotConstructor {
  new(...args:unknown[]):MailBlot;
  create(...args:unknown[]):HTMLElement;value(node:HTMLElement):MailButtonValue;
  blotName:string;tagName:string;className:string;
}
interface MailEditor {
  root:HTMLElement;container:HTMLElement;
  keyboard:{addBinding(key:{key:string;shortKey:boolean},callback:()=>boolean):void};
  getSelection(focus:true):MailRange;getSelection(focus?:boolean):MailRange|null;
  getFormat(range:MailRange):{link?:string};getLeaf(index:number):[MailBlot|null,number];
  getIndex(blot:MailBlot):number;getLength():number;getText(index:number,length:number):string;
  deleteText(index:number,length:number,source:string):void;
  formatText(index:number,length:number,format:string,value:string|boolean,source:string):void;
  insertText(index:number,text:string,source:string):void;
  insertText(index:number,text:string,format:string,value:string,source:string):void;
  insertEmbed(index:number,format:string,value:{text:string;url:string},source:string):void;
  setSelection(index:number,length:number,source:string):void;
  getModule(name:'toolbar'):{container:HTMLElement};
}
type MailToolbarControl = string|{header?:(number|false)[];color?:string[];background?:string[];list?:'ordered'|'bullet';align?:string[]};
interface MailEditorConfig {
  modules:{toolbar:{container:MailToolbarControl[][];handlers:Record<string,(this:{quill:MailEditor})=>void>};imageResize:object;imageDropAndPaste:object};
  theme:string;debug:string;placeholder:string;readOnly:boolean;bounds:HTMLElement;scrollContainer:null;
}
interface MailComposeApi extends MailComposeFunctions {
  translate(key:string,params?:Record<string,string|number>):string;
  translations(keys:string[]):PromiseLike<Record<string,string>>;
  variables():MailVariables;
  escapeHtml(value:unknown):string;
  render(value:string|undefined,values:MailVariables,html?:boolean):string;
  renderMail(subject:string|undefined,content:string|undefined,values:MailVariables):{title:string;content:string};
  normalizeUrl(url:string|null|undefined):string|null;varLabel(key:string):string;
  linkDialog(editor:MailEditor):Promise<void>;
  buttonDialog(editor:MailEditor,blot?:MailBlot|null):Promise<void>;
  register():void;quillConfig():MailEditorConfig;attach(editor:MailEditor):void;
}
interface MailComposerController {
  subject?:string;content?:string;recipients?:{variable:MailVariables}[];showErrors?:boolean;
  field:'subject'|'content';index:number|`${number}`;mobile:boolean;
  rendered:{title:string;content:string};current():{variable:MailVariables};hasContent():boolean;
  label(key:string):string;sample(key:string):string|number|undefined;
  recipientLabel(recipient:{variable:MailVariables}):string|number;
  variableKeys():string[];editorCreated(editor:MailEditor):void;selected(range:MailRange|null):void;insertVariable(key:string):void;
}
interface Window {MailCompose:MailComposeApi}
