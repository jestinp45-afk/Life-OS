import type { AgentId, Group } from "../types";
import type { ManagerId } from "../managers/registry";

export type RequestKind = "conversation" | "question" | "planning" | "research" | "record-update" | "automation" | "mixed";
export type RequestComplexity = "quick" | "standard" | "deep";
export type ActionRisk = "read-only" | "approval-required" | "sensitive-review";

export type AgentMatch = { agentId: AgentId; score: number; reasons: string[] };
export type RequestIntent = {
  kind: RequestKind;
  complexity: RequestComplexity;
  actionRisk: ActionRisk;
  primaryAgent: AgentId | null;
  matches: AgentMatch[];
  managerIds: ManagerId[];
  crossDomain: boolean;
  needsFreshExternalData: boolean;
  confidence: number;
  summary: string;
};

export type RetrievedRecord = {
  id: string;
  group: Group;
  kind: string;
  title: string;
  detail: string;
  date?: string;
  relevance: number;
};

export type RetrievalPacket = {
  groups: Group[];
  scanned: number;
  eligible: number;
  returned: number;
  truncated: boolean;
  contextCharacters: number;
  byGroup: Partial<Record<Group, number>>;
  records: RetrievedRecord[];
};

export type BrainSubtask = {
  id: string;
  managerId: ManagerId;
  agentIds: AgentId[];
  objective: string;
  order: number;
  dependsOn: string[];
  output: "local-analysis" | "external-evidence" | "cross-domain-review";
  approvalRequired: true;
};

export type CentralBrainPlan = {
  version: "2.0";
  requestId: string;
  createdAt: string;
  intent: RequestIntent;
  primaryAgent: AgentId | null;
  selectedManagers: ManagerId[];
  selectedAgents: AgentId[];
  permittedGroups: Group[];
  subtasks: BrainSubtask[];
  retrieval: RetrievalPacket;
  contextBudget: { maxRecords: number; maxCharacters: number; historyTurns: number };
  governance: string[];
};



export type EvidenceQuality = {
  status: "verified" | "partially-verified" | "conflicting" | "unverified";
  score: number;
  sourceCount: number;
  directEvidenceCount: number;
  staleSourceCount: number;
  duplicateSourceCount: number;
  warnings: string[];
};
