import type { AgentId } from "../types";
import { AGENT_REGISTRY, getAgentProfile } from "./registry";

export type RouteDecision = { agent: AgentId | null; reason: string; confidence: "explicit" | "keyword" | "central" };
const ROUTES: Array<{pattern:RegExp; agent:AgentId}> = [
  {pattern:/medicin|tablet|dose|prescription|pill|drug reminder/,agent:"medication"},
  {pattern:/calorie|nutrition|meal|protein|diet|food|hydration/,agent:"diet"},
  {pattern:/sleep|bedtime|insomnia|wake up/,agent:"sleep"},
  {pattern:/exercise|workout|walk|stretch|activity|meditat|breathing/,agent:"activity"},
  {pattern:/skin|acne|sunscreen|skincare/,agent:"skincare"},
  {pattern:/stress|mood|anxiety|emotion|mental wellness/,agent:"wellness"},
  {pattern:/health|fitness|symptom|body/,agent:"health"},
  {pattern:/budget|expense|saving|income|money|finance/,agent:"finance"},
  {pattern:/stock|share price|market|company research|investment/,agent:"market"},
  {pattern:/exam|study|assignment|revision|learn|subject/,agent:"study"},
  {pattern:/career|job|resume|cv|interview|skill|certification/,agent:"career"},
  {pattern:/bible|scripture|prayer|faith|devotional|spiritual/,agent:"spiritual"},
  {pattern:/relationship|communication|partner|friend|family conflict/,agent:"relationships"},
  {pattern:/screen time|social media|digital|distraction/,agent:"digital"},
  {pattern:/document|pdf|file|summari[sz]e|research paper/,agent:"documents"},
  {pattern:/privacy|security|password|permission|backup/,agent:"privacy"},
  {pattern:/task|routine|schedule|calendar|plan my day|remind/,agent:"routine"},
];
export function routeMessage(message:string, explicitAgent?:AgentId):RouteDecision {
  if (explicitAgent && getAgentProfile(explicitAgent)) return {agent:explicitAgent,reason:"The user selected this specialised agent.",confidence:"explicit"};
  const text=String(message||"").toLowerCase();
  const match=ROUTES.find(r=>r.pattern.test(text));
  return match ? {agent:match.agent,reason:`Matched the ${match.agent} topic route.`,confidence:"keyword"} : {agent:null,reason:"No confident specialist match; keep the Central Brain in control.",confidence:"central"};
}
export function validateAgentId(value:unknown): value is AgentId {
  return typeof value === "string" && AGENT_REGISTRY.some(a=>a.id===value);
}
