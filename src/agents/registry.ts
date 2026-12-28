import { AGENTS } from "../data";
import type { AgentId, Group } from "../types";

export type SourceKind = "official" | "research" | "education" | "reference" | "integration" | "professional";
export type KnowledgeSource = {
  id: string; name: string; url: string; kind: SourceKind;
  agents: AgentId[]; description: string; access: "public-web" | "api-planned";
  update: "on-demand" | "scheduled" | "integration";
};
export type AgentProfile = {
  id: AgentId; name: string; area: string; description: string;
  dataGroups: Group[]; sourceIds: string[]; safety: string;
  capabilities: string[];
};

// Curated source directory. Phase 2 retrieval is enabled through the authenticated
// Cloudflare gateway for health, diet, study, spiritual and finance agents. Other
// entries remain a verified-source directory until their later integration phase.
export const KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  {id:"who",name:"World Health Organization",url:"https://www.who.int/",kind:"official",agents:["health","diet","sleep","wellness","activity"],description:"Public-health guidance and technical publications; PubMed evidence retrieval is enabled for relevant queries.",access:"public-web",update:"on-demand"},
  {id:"medlineplus",name:"MedlinePlus",url:"https://medlineplus.gov/",kind:"official",agents:["health","medication","wellness"],description:"Patient-friendly health and medicine information.",access:"public-web",update:"on-demand"},
  {id:"cdc",name:"Centers for Disease Control and Prevention",url:"https://www.cdc.gov/",kind:"official",agents:["health","diet","sleep"],description:"Public-health and prevention guidance.",access:"public-web",update:"on-demand"},
  {id:"icmr-nin",name:"ICMR–National Institute of Nutrition",url:"https://www.nin.res.in/",kind:"official",agents:["diet","health"],description:"Indian nutrition research and dietary guidance; used as a curated authority alongside indexed nutrition research.",access:"public-web",update:"on-demand"},
  {id:"usda-fooddata",name:"USDA FoodData Central",url:"https://fdc.nal.usda.gov/",kind:"official",agents:["diet"],description:"Food composition and nutrient data.",access:"api-planned",update:"on-demand"},
  {id:"dailymed",name:"DailyMed",url:"https://dailymed.nlm.nih.gov/",kind:"official",agents:["medication"],description:"Official medicine labeling information.",access:"public-web",update:"on-demand"},
  {id:"fda-drugs",name:"US FDA Drugs",url:"https://www.fda.gov/drugs",kind:"official",agents:["medication"],description:"Drug safety communications and regulatory information.",access:"public-web",update:"on-demand"},
  {id:"aasm",name:"American Academy of Sleep Medicine",url:"https://aasm.org/",kind:"professional",agents:["sleep"],description:"Sleep medicine education and clinical resources.",access:"public-web",update:"on-demand"},
  {id:"nimh",name:"National Institute of Mental Health",url:"https://www.nimh.nih.gov/",kind:"official",agents:["wellness"],description:"Mental-health research and education.",access:"public-web",update:"on-demand"},
  {id:"rbi",name:"Reserve Bank of India",url:"https://www.rbi.org.in/",kind:"official",agents:["finance","market"],description:"Indian financial, banking and monetary information; official RBI material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"sebi",name:"SEBI Investor Education",url:"https://investor.sebi.gov.in/",kind:"official",agents:["finance","market"],description:"Investor education and securities-market awareness; official SEBI investor material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"nism",name:"National Institute of Securities Markets",url:"https://www.nism.ac.in/",kind:"education",agents:["finance","market"],description:"Financial and securities-market education.",access:"public-web",update:"on-demand"},
  {id:"ncbi",name:"National Center for Biotechnology Information",url:"https://www.ncbi.nlm.nih.gov/",kind:"research",agents:["study","health","diet","wellness","skincare"],description:"Biomedical literature and research databases; PubMed retrieval is enabled for health, nutrition and study queries.",access:"public-web",update:"on-demand"},
  {id:"coursera",name:"Coursera",url:"https://www.coursera.org/",kind:"education",agents:["study","career"],description:"Courses and professional learning pathways.",access:"public-web",update:"on-demand"},
  {id:"mit-ocw",name:"MIT OpenCourseWare",url:"https://ocw.mit.edu/",kind:"education",agents:["study"],description:"Open course materials and learning resources.",access:"public-web",update:"on-demand"},
  {id:"un-careers",name:"United Nations",url:"https://www.un.org/en/",kind:"official",agents:["career"],description:"UN programmes, institutions and career information.",access:"public-web",update:"on-demand"},
  {id:"ilo",name:"International Labour Organization",url:"https://www.ilo.org/",kind:"official",agents:["career"],description:"Labour-market, employment and skills resources.",access:"public-web",update:"on-demand"},
  {id:"biblegateway",name:"Bible Gateway",url:"https://www.biblegateway.com/",kind:"reference",agents:["spiritual"],description:"Bible text reference; Phase 2 retrieves explicit KJV passage references from a public-domain text endpoint. Malayalam translation retrieval remains a later integration.",access:"public-web",update:"on-demand"},
  {id:"youversion",name:"YouVersion Bible",url:"https://www.bible.com/",kind:"reference",agents:["spiritual"],description:"Bible reading and devotional reference.",access:"public-web",update:"on-demand"},
  {id:"blueletter",name:"Blue Letter Bible",url:"https://www.blueletterbible.org/",kind:"reference",agents:["spiritual"],description:"Bible study tools and language references.",access:"public-web",update:"on-demand"},
  {id:"gottman",name:"The Gottman Institute",url:"https://www.gottman.com/",kind:"education",agents:["relationships"],description:"Relationship and communication education.",access:"public-web",update:"on-demand"},
  {id:"apa",name:"American Psychological Association",url:"https://www.apa.org/",kind:"professional",agents:["relationships","wellness"],description:"Psychology research and public education.",access:"public-web",update:"on-demand"},
  {id:"aad",name:"American Academy of Dermatology",url:"https://www.aad.org/",kind:"professional",agents:["skincare"],description:"Dermatology education and skin-care guidance.",access:"public-web",update:"on-demand"},
  {id:"dermnet",name:"DermNet",url:"https://dermnetnz.org/",kind:"reference",agents:["skincare"],description:"Dermatology reference and patient education.",access:"public-web",update:"on-demand"},
  {id:"google-calendar",name:"Google Calendar API",url:"https://developers.google.com/calendar/api",kind:"integration",agents:["routine"],description:"Calendar event integration, subject to user authorisation.",access:"api-planned",update:"integration"},
  {id:"google-tasks",name:"Google Tasks API",url:"https://developers.google.com/tasks",kind:"integration",agents:["routine"],description:"Task integration, subject to user authorisation.",access:"api-planned",update:"integration"},
  {id:"nse",name:"National Stock Exchange of India",url:"https://www.nseindia.com/",kind:"official",agents:["market"],description:"Indian exchange information; live data access requires a permitted provider.",access:"public-web",update:"on-demand"},
  {id:"bse",name:"BSE India",url:"https://www.bseindia.com/",kind:"official",agents:["market"],description:"Indian exchange and listed-company information.",access:"public-web",update:"on-demand"},
  {id:"crossref",name:"Crossref",url:"https://www.crossref.org/",kind:"research",agents:["documents","study"],description:"Scholarly metadata and DOI discovery.",access:"api-planned",update:"on-demand"},
  {id:"arxiv",name:"arXiv",url:"https://arxiv.org/",kind:"research",agents:["documents","study"],description:"Open research preprints; not all papers are peer reviewed.",access:"public-web",update:"on-demand"},
  {id:"owasp",name:"OWASP",url:"https://owasp.org/",kind:"professional",agents:["privacy"],description:"Application security standards and guidance.",access:"public-web",update:"on-demand"},
  {id:"nist",name:"NIST Cybersecurity Framework",url:"https://www.nist.gov/cyberframework",kind:"official",agents:["privacy"],description:"Cybersecurity risk-management guidance.",access:"public-web",update:"on-demand"},
  {id:"certin",name:"CERT-In",url:"https://www.cert-in.org.in/",kind:"official",agents:["privacy"],description:"Indian cybersecurity advisories and incident guidance.",access:"public-web",update:"on-demand"},
];

const GROUPS_BY_AGENT: Record<AgentId, Group[]> = {
  routine:["tasks"], health:["health"], medication:["health"], diet:["health"], sleep:["health"], wellness:["health"],
  finance:["money"], study:["study","tasks"], career:["study","personal"], spiritual:["personal"], relationships:["personal","tasks"],
  skincare:["health"], activity:["health","tasks"], market:["money"], digital:["tasks"], documents:["documents"], privacy:[],
};
const SAFETY: Partial<Record<AgentId,string>> = {
  health:"Provide general education, not diagnosis. Encourage professional care for concerning symptoms.",
  medication:"Never initiate, stop or alter medication or dosage. Refer to the prescription and a pharmacist or prescriber.",
  diet:"Avoid extreme restriction and unsupported supplement claims. Account for allergies and medical dietary advice.",
  wellness:"Be supportive, do not diagnose or act as a therapist. Escalate imminent safety concerns appropriately.",
  finance:"Provide education and calculations, disclose uncertainty and risk. Do not promise returns or execute trades.",
  spiritual:"Separate quoted scripture, translation, interpretation and personal application. Respect translation copyright.",
  market:"Do not invent live prices or financial facts. Timestamp data and distinguish analysis from verified facts.",
  skincare:"Do not diagnose skin disease. Flag severe reactions and recommend qualified clinical assessment.",
  privacy:"Never expose secrets, credentials or private user data in source queries or logs.",
};

export const AGENT_REGISTRY: AgentProfile[] = AGENTS.map(a => ({
  ...a, dataGroups: GROUPS_BY_AGENT[a.id],
  sourceIds: KNOWLEDGE_SOURCES.filter(s => s.agents.includes(a.id)).map(s => s.id),
  safety: SAFETY[a.id] || "Use reliable sources, state uncertainty and request approval before consequential actions.",
  capabilities: a.id === "routine" ? ["prioritise","schedule","reschedule"] : a.id === "documents" ? ["extract","summarise","cite"] : ["explain","recommend","plan","track"],
}));

export function getAgentProfile(id?: string) {
  return AGENT_REGISTRY.find(a => a.id === id) || null;
}
export function getAgentSources(id?: string) {
  return id ? KNOWLEDGE_SOURCES.filter(s => s.agents.includes(id as AgentId)) : KNOWLEDGE_SOURCES;
}
