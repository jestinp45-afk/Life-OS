import { AGENTS } from "../data";
import type { AgentId, Group } from "../types";

export type SourceKind = "official" | "research" | "education" | "reference" | "integration" | "professional";
export type KnowledgeSource = {
  id: string; name: string; url: string; kind: SourceKind;
  agents: AgentId[]; description: string; access: "public-web" | "api-connected" | "api-key-required" | "api-planned" | "catalog-only";
  update: "on-demand" | "scheduled" | "integration";
};
export type AgentProfile = {
  id: AgentId; name: string; area: string; description: string;
  dataGroups: Group[]; sourceIds: string[]; availableSourceIds: string[]; safety: string;
  capabilities: string[];
};

// Curated source directory. The catalogue describes trusted/reviewed providers; it is not
// a claim that every provider already has a dedicated live adapter. All agents can request
// any approved source through the authenticated shared research gateway. Agent-specific
// mappings are relevance hints, not access-control boundaries.
export const KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  {id:"who",name:"World Health Organization",url:"https://www.who.int/",kind:"official",agents:["health","diet","sleep","wellness","activity"],description:"Recognised public-health authority. Its web publications are a curated reference; not every WHO page has a dedicated API connector.",access:"catalog-only",update:"on-demand"},
  {id:"medlineplus",name:"MedlinePlus",url:"https://medlineplus.gov/",kind:"official",agents:["health","medication","wellness"],description:"Patient-friendly health and medicine information.",access:"public-web",update:"on-demand"},
  {id:"cdc",name:"Centers for Disease Control and Prevention",url:"https://www.cdc.gov/",kind:"official",agents:["health","diet","sleep"],description:"Public-health and prevention guidance.",access:"public-web",update:"on-demand"},
  {id:"icmr-nin",name:"ICMR–National Institute of Nutrition",url:"https://www.nin.res.in/",kind:"official",agents:["diet","health"],description:"Indian nutrition research and dietary guidance; used as a curated authority alongside indexed nutrition research.",access:"public-web",update:"on-demand"},
  {id:"usda-fooddata",name:"USDA FoodData Central",url:"https://fdc.nal.usda.gov/",kind:"official",agents:["diet"],description:"Food composition and nutrient data through the API when USDA_FDC_API_KEY is configured.",access:"api-key-required",update:"on-demand"},
  {id:"dailymed",name:"DailyMed",url:"https://dailymed.nlm.nih.gov/",kind:"official",agents:["medication"],description:"Official medicine labeling information.",access:"public-web",update:"on-demand"},
  {id:"fda-drugs",name:"US FDA Drugs",url:"https://www.fda.gov/drugs",kind:"official",agents:["medication"],description:"Drug safety communications and regulatory information.",access:"public-web",update:"on-demand"},
  {id:"aasm",name:"American Academy of Sleep Medicine",url:"https://aasm.org/",kind:"professional",agents:["sleep"],description:"Sleep medicine education and clinical resources.",access:"public-web",update:"on-demand"},
  {id:"nimh",name:"National Institute of Mental Health",url:"https://www.nimh.nih.gov/",kind:"official",agents:["wellness"],description:"Mental-health research and education.",access:"public-web",update:"on-demand"},
  {id:"rbi",name:"Reserve Bank of India",url:"https://www.rbi.org.in/",kind:"official",agents:["finance","market"],description:"Indian financial, banking and monetary information; official RBI material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"sebi",name:"SEBI Investor Education",url:"https://investor.sebi.gov.in/",kind:"official",agents:["finance","market"],description:"Investor education and securities-market awareness; official SEBI investor material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"nism",name:"National Institute of Securities Markets",url:"https://www.nism.ac.in/",kind:"education",agents:["finance","market"],description:"Financial and securities-market education.",access:"public-web",update:"on-demand"},
  {id:"ncbi",name:"National Center for Biotechnology Information / PubMed",url:"https://pubmed.ncbi.nlm.nih.gov/",kind:"research",agents:["study","health","diet","wellness","skincare","sleep","medication","activity"],description:"Live PubMed E-utilities search, summary and abstract retrieval.",access:"api-connected",update:"on-demand"},
  {id:"europepmc",name:"Europe PMC",url:"https://europepmc.org/",kind:"research",agents:["study","health","medication","diet","sleep","wellness","skincare","activity"],description:"Live Europe PMC REST search and abstract retrieval for biomedical literature.",access:"api-connected",update:"on-demand"},
  {id:"clinicaltrials",name:"ClinicalTrials.gov",url:"https://clinicaltrials.gov/",kind:"official",agents:["health","medication","diet","sleep","wellness","skincare","activity"],description:"Live study-registry search with brief study summaries and status. Registry records do not establish efficacy.",access:"api-connected",update:"on-demand"},
  {id:"openfda",name:"openFDA Drug Labels",url:"https://open.fda.gov/apis/drug/label/",kind:"official",agents:["health","medication"],description:"Live public FDA drug-label API search; regulatory labelling is not individual medical advice.",access:"api-connected",update:"on-demand"},
  {id:"coursera",name:"Coursera",url:"https://www.coursera.org/",kind:"education",agents:["study","career"],description:"Courses and professional learning pathways.",access:"public-web",update:"on-demand"},
  {id:"mit-ocw",name:"MIT OpenCourseWare",url:"https://ocw.mit.edu/",kind:"education",agents:["study"],description:"Open course materials and learning resources.",access:"public-web",update:"on-demand"},
  {id:"un-careers",name:"United Nations",url:"https://www.un.org/en/",kind:"official",agents:["career"],description:"UN programmes, institutions and career information.",access:"public-web",update:"on-demand"},
  {id:"ilo",name:"International Labour Organization",url:"https://www.ilo.org/",kind:"official",agents:["career"],description:"Labour-market, employment and skills resources.",access:"public-web",update:"on-demand"},
  {id:"biblegateway",name:"Bible Gateway",url:"https://www.biblegateway.com/",kind:"reference",agents:["spiritual"],description:"Public-domain KJV text lookup for explicit passage references. Malayalam translation retrieval is not currently connected.",access:"public-web",update:"on-demand"},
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
  {id:"brave-search",name:"Brave Search LLM Context",url:"https://api.search.brave.com/res/v1/llm/context",kind:"research",agents:AGENTS.map(agent => agent.id),description:"Optional universal web-research API for all 17 agents. Returns pre-extracted page snippets; Life-OS filters results to recognised public-source hosts. Requires BRAVE_SEARCH_API_KEY and may incur usage charges.",access:"api-key-required",update:"on-demand"},
  {id:"crossref",name:"Crossref",url:"https://www.crossref.org/",kind:"research",agents:["documents","study"],description:"Live Crossref Works API metadata and DOI discovery, available to every specialist through the shared gateway.",access:"api-connected",update:"on-demand"},
  {id:"arxiv",name:"arXiv",url:"https://arxiv.org/",kind:"research",agents:["documents","study"],description:"Live arXiv Atom API search for selected research and study agents. Preprints are not necessarily peer reviewed.",access:"api-connected",update:"on-demand"},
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
  availableSourceIds: KNOWLEDGE_SOURCES.map(s => s.id),
  safety: SAFETY[a.id] || "Use reliable sources, state uncertainty and request approval before consequential actions.",
  capabilities: [...(a.id === "routine" ? ["prioritise","schedule","reschedule"] : a.id === "documents" ? ["extract","summarise","cite"] : ["explain","recommend","plan","track"]), "research-any-topic", "retrieve-approved-sources", "cross-verify-evidence", "share-collective-knowledge", "reuse-shared-research"],
}));

export function getAgentProfile(id?: string) {
  return AGENT_REGISTRY.find(a => a.id === id) || null;
}
/**
 * Every specialist can access the complete approved source catalogue through the shared
 * gateway. The `agents` field on each source remains a relevance hint for ranking and UI,
 * not a restriction on which specialist may research it.
 */
export function getAgentSources(_id?: string) {
  return KNOWLEDGE_SOURCES;
}

export function getPreferredAgentSources(id: AgentId) {
  return KNOWLEDGE_SOURCES.filter(source => source.agents.includes(id));
}
