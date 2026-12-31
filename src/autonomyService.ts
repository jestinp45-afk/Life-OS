import type { AutonomyAlert, AutonomyPreferences } from "./types";

const BASE = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "") || "";
export async function autonomyApi<T = any>(token:string,path:string,body?:unknown):Promise<T>{
  if(!BASE) throw new Error("Configure VITE_AI_WORKER_URL before enabling background intelligence.");
  if(!token) throw new Error("Sign in to your Life-OS account first.");
  const response=await fetch(`${BASE}${path}`,{method:body===undefined?"GET":"POST",headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||`Life-OS server returned ${response.status}.`);
  return data as T;
}
export async function getAutonomyPreferences(token:string):Promise<AutonomyPreferences>{
  const result=await autonomyApi<{preferences:AutonomyPreferences}>(token,"/api/autonomy/preferences");
  return result.preferences;
}
export async function saveAutonomyPreferences(token:string,preferences:AutonomyPreferences):Promise<AutonomyPreferences>{
  const result=await autonomyApi<{preferences:AutonomyPreferences}>(token,"/api/autonomy/preferences",preferences);
  return result.preferences;
}
export async function runAutonomyNow(token:string):Promise<{scanned:number;newFindings:number;message:string}>{
  return autonomyApi(token,"/api/autonomy/run-now",{});
}
export async function getAutonomyAlerts(token:string,since?:string):Promise<AutonomyAlert[]>{
  const params=new URLSearchParams({limit:"40"});
  if(since)params.set("since",since);
  const query=`?${params.toString()}`;
  const result=await autonomyApi<{alerts:AutonomyAlert[]}>(token,`/api/autonomy/briefing${query}`);
  return result.alerts||[];
}
export async function getAutonomyDeviceToken(token:string):Promise<string>{
  const result=await autonomyApi<{token:string;expiresAt:string}>(token,"/api/autonomy/device-token",{});
  return result.token;
}
export async function getMarketQuotes(token:string,symbols:string[]):Promise<any>{
  return autonomyApi(token,"/api/market/quotes",{symbols});
}
