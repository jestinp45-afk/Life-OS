export type AgentId="routine"|"health"|"medication"|"diet"|"sleep"|"wellness"|"finance"|"study"|"career"|"spiritual"|"relationships"|"skincare"|"market"|"digital"|"documents"|"privacy";
export type Priority="urgent"|"high"|"normal"|"low";
export type Finding={id:string;agentId:AgentId;title:string;detail:string;priority:Priority;createdAt:string;action?:string};
export type Run={id:string;agentId:AgentId;summary:string;createdAt:string;findings:Finding[]};
export type Task={id:string;title:string;area:string;due:string;time:string;priority:Priority;done:boolean;repeat:string;remind?:boolean;completedOn?:string;nextId?:string};
export type Data={tasks:Task[];checkins:any[];expenses:any[];income:any[];budgets:any[];bibleReadings:any[];study:any[];goals:any[];prayers:any[];journal:any[];medications:any[];meals:any[];habits:any[];documents:any[];watchlist:any[];chats:any[];findings:Finding[];runs:Run[];settings:{online:boolean;shareSensitive:boolean;notifications:boolean;theme:string;name:string;lastBackup?:string}};
