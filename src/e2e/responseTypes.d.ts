interface E2ETeam {_id:string;name:string;teamCode:string;country:string;league:string;competition:string;document:{token:string}}
interface E2EUser {_id:string;username:string;email?:string;competitions:{id:string;accessLevel:number;role:string[]}[]}
interface E2ERun {_id:string;team:E2ETeam;round:{name:string};field:{name:string};normalizationGroup:string;score:number;tiles:{scoredItems:{item:string;count:number;scored:boolean}[]}[];rescueOrder:{victimType:string;zoneType:string}[];nl:{liveVictim:{found:boolean;identified:boolean}[];deadVictim:{found:boolean;identified:boolean}[]};LoPs:number[]}
interface E2ELineTile {x:number;y:number;z:number;rot:number;tileType:InspectedTileType;items:{obstacles:number}}
interface E2EMazeCell {x:number;y:number;z:number;isWall?:boolean;tile?:{victims?:Record<string,string>}}
interface E2EMazePatch {scoredItems:{victims:Record<string,boolean>;rescueKits:Record<string,number>}}
interface E2ELinePatch {scoredItems:{item:string;count:number;scored:boolean}[]}
interface E2ECapturedPatch {nl:E2ERun['nl'];status:number;sign:{captain:string}}
