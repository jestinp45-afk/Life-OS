import { AGENTS } from "../agents/catalog";
import type { AgentId, Group } from "../types";

export type SourceKind = "official" | "research" | "education" | "reference" | "integration" | "professional";
export type KnowledgeSource = {
  id: string; name: string; url: string; kind: SourceKind;
  agents: AgentId[]; description: string; access: "public-web" | "api-connected" | "api-key-required" | "api-planned" | "catalog-only" | "device-local";
  update: "on-demand" | "scheduled" | "integration";
};
export type AgentProfile = {
  id: AgentId; name: string; area: string; description: string;
  dataGroups: Group[]; sourceIds: string[]; availableSourceIds: string[]; safety: string;
  capabilities: string[];
};

// Curated provider directory. `access` describes the actual retrieval state: API-connected
// means a live adapter is implemented; catalog-only means the source is a vetted reference,
// not an active connector; api-planned requires OAuth/configuration work; device-local is
// obtained from Android permissions and is never fetched by the cloud research gateway.
export const KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  {id:"who",name:"World Health Organization",url:"https://www.who.int/",kind:"official",agents:["health","diet","sleep","wellness","activity"],description:"Recognised public-health authority. Its web publications are a curated reference; not every WHO page has a dedicated API connector.",access:"catalog-only",update:"on-demand"},
  {id:"medlineplus",name:"MedlinePlus",url:"https://medlineplus.gov/",kind:"official",agents:["health","medication","wellness"],description:"Patient-friendly health and medicine information.",access:"catalog-only",update:"on-demand"},
  {id:"cdc",name:"Centers for Disease Control and Prevention",url:"https://www.cdc.gov/",kind:"official",agents:["health","diet","sleep"],description:"Public-health and prevention guidance.",access:"catalog-only",update:"on-demand"},
  {id:"icmr-nin",name:"ICMR–National Institute of Nutrition",url:"https://www.nin.res.in/",kind:"official",agents:["diet","health"],description:"Indian nutrition research and dietary guidance; used as a curated authority alongside indexed nutrition research.",access:"catalog-only",update:"on-demand"},
  {id:"usda-fooddata",name:"USDA FoodData Central",url:"https://fdc.nal.usda.gov/",kind:"official",agents:["diet"],description:"Food composition and nutrient data through the API when USDA_FDC_API_KEY is configured.",access:"api-key-required",update:"on-demand"},
  {id:"dailymed",name:"DailyMed",url:"https://dailymed.nlm.nih.gov/",kind:"official",agents:["medication"],description:"Official medicine labeling information.",access:"catalog-only",update:"on-demand"},
  {id:"fda-drugs",name:"US FDA Drugs",url:"https://www.fda.gov/drugs",kind:"official",agents:["medication"],description:"Drug safety communications and regulatory information.",access:"catalog-only",update:"on-demand"},
  {id:"aasm",name:"American Academy of Sleep Medicine",url:"https://aasm.org/",kind:"professional",agents:["sleep"],description:"Sleep medicine education and clinical resources.",access:"catalog-only",update:"on-demand"},
  {id:"nimh",name:"National Institute of Mental Health",url:"https://www.nimh.nih.gov/",kind:"official",agents:["wellness"],description:"Mental-health research and education.",access:"catalog-only",update:"on-demand"},
  {id:"rbi",name:"Reserve Bank of India",url:"https://www.rbi.org.in/",kind:"official",agents:["finance","market"],description:"Indian financial, banking and monetary information; official RBI material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"sebi",name:"SEBI Investor Education",url:"https://investor.sebi.gov.in/",kind:"official",agents:["finance","market"],description:"Investor education and securities-market awareness; official SEBI investor material is included in finance-agent retrieval context.",access:"public-web",update:"on-demand"},
  {id:"nism",name:"National Institute of Securities Markets",url:"https://www.nism.ac.in/",kind:"education",agents:["finance","market"],description:"Financial and securities-market education.",access:"catalog-only",update:"on-demand"},
  {id:"ncbi",name:"National Center for Biotechnology Information / PubMed",url:"https://pubmed.ncbi.nlm.nih.gov/",kind:"research",agents:["study","health","diet","wellness","skincare","sleep","medication","activity","relationships"],description:"Live PubMed E-utilities search, summary and abstract retrieval.",access:"api-connected",update:"on-demand"},
  {id:"europepmc",name:"Europe PMC",url:"https://europepmc.org/",kind:"research",agents:["study","health","medication","diet","sleep","wellness","skincare","activity","relationships"],description:"Live Europe PMC REST search and abstract retrieval for biomedical literature.",access:"api-connected",update:"on-demand"},
  {id:"clinicaltrials",name:"ClinicalTrials.gov",url:"https://clinicaltrials.gov/",kind:"official",agents:["health","medication","diet","sleep","wellness","skincare","activity"],description:"Live study-registry search with brief study summaries and status. Registry records do not establish efficacy.",access:"api-connected",update:"on-demand"},
  {id:"openfda",name:"openFDA Drug Labels",url:"https://open.fda.gov/apis/drug/label/",kind:"official",agents:["health","medication"],description:"Live public FDA drug-label API search; regulatory labelling is not individual medical advice.",access:"api-connected",update:"on-demand"},
  {id:"coursera",name:"Coursera",url:"https://www.coursera.org/",kind:"education",agents:["study","career"],description:"Courses and professional learning pathways.",access:"catalog-only",update:"on-demand"},
  {id:"mit-ocw",name:"MIT OpenCourseWare",url:"https://ocw.mit.edu/",kind:"education",agents:["study"],description:"Open course materials and learning resources.",access:"catalog-only",update:"on-demand"},
  {id:"un-careers",name:"United Nations",url:"https://www.un.org/en/",kind:"official",agents:["career"],description:"UN programmes, institutions and career information.",access:"catalog-only",update:"on-demand"},
  {id:"ilo",name:"International Labour Organization",url:"https://www.ilo.org/",kind:"official",agents:["career"],description:"Labour-market, employment and skills resources.",access:"catalog-only",update:"on-demand"},
  {id:"biblegateway",name:"Bible Gateway",url:"https://www.biblegateway.com/",kind:"reference",agents:["spiritual"],description:"Public-domain KJV text lookup for explicit passage references. Malayalam translation retrieval is not currently connected.",access:"catalog-only",update:"on-demand"},
  {id:"youversion",name:"YouVersion Bible",url:"https://www.bible.com/",kind:"reference",agents:["spiritual"],description:"Bible reading and devotional reference.",access:"catalog-only",update:"on-demand"},
  {id:"blueletter",name:"Blue Letter Bible",url:"https://www.blueletterbible.org/",kind:"reference",agents:["spiritual"],description:"Bible study tools and language references.",access:"catalog-only",update:"on-demand"},
  {id:"gottman",name:"The Gottman Institute",url:"https://www.gottman.com/",kind:"education",agents:["relationships"],description:"Relationship and communication education.",access:"catalog-only",update:"on-demand"},
  {id:"apa",name:"American Psychological Association",url:"https://www.apa.org/",kind:"professional",agents:["relationships","wellness"],description:"Psychology research and public education.",access:"catalog-only",update:"on-demand"},
  {id:"aad",name:"American Academy of Dermatology",url:"https://www.aad.org/",kind:"professional",agents:["skincare"],description:"Dermatology education and skin-care guidance.",access:"catalog-only",update:"on-demand"},
  {id:"dermnet",name:"DermNet",url:"https://dermnetnz.org/",kind:"reference",agents:["skincare"],description:"Dermatology reference and patient education.",access:"catalog-only",update:"on-demand"},
  {id:"google-calendar",name:"Google Calendar API",url:"https://developers.google.com/calendar/api",kind:"integration",agents:["routine"],description:"Calendar event integration, subject to user authorisation.",access:"api-planned",update:"integration"},
  {id:"google-tasks",name:"Google Tasks API",url:"https://developers.google.com/tasks",kind:"integration",agents:["routine"],description:"Task integration, subject to user authorisation.",access:"api-planned",update:"integration"},
  {id:"nse",name:"National Stock Exchange of India",url:"https://www.nseindia.com/",kind:"official",agents:["market"],description:"Indian exchange information; live data access requires a permitted provider.",access:"catalog-only",update:"on-demand"},
  {id:"bse",name:"BSE India",url:"https://www.bseindia.com/",kind:"official",agents:["market"],description:"Indian exchange and listed-company information.",access:"catalog-only",update:"on-demand"},
  {id:"bible-api",name:"Bible API (KJV passage lookup)",url:"https://bible-api.com/",kind:"reference",agents:["spiritual"],description:"Live public-domain KJV passage lookup when a Bible reference is explicitly requested. Not a full Bible search or a translation provider for Malayalam/Hindi/Tamil.",access:"api-connected",update:"on-demand"},
  {id:"nist-nvd",name:"NIST National Vulnerability Database",url:"https://services.nvd.nist.gov/rest/json/cves/2.0",kind:"official",agents:["privacy"],description:"Live public CVE search by keyword. Descriptions and publication/update dates are retrieved from the NVD API; vulnerability records do not prove that a device is affected.",access:"api-connected",update:"on-demand"},
  {id:"digital-wellbeing",name:"Android Digital Wellbeing",url:"https://support.google.com/android/answer/9346420",kind:"official",agents:["digital"],description:"Screen-time and app-usage information is read locally only when Android Usage Access is granted; it is not an external cloud API.",access:"device-local",update:"integration"},
  {id:"brave-search",name:"Brave Search LLM Context",url:"https://api.search.brave.com/res/v1/llm/context",kind:"research",agents:AGENTS.map(agent => agent.id),description:"Optional universal web-research API for all 17 agents. Returns pre-extracted page snippets; Life-OS filters results to recognised public-source hosts. Requires BRAVE_SEARCH_API_KEY and may incur usage charges.",access:"api-key-required",update:"on-demand"},
  {id:"openalex",name:"OpenAlex",url:"https://openalex.org/",kind:"research",agents:AGENTS.map(agent => agent.id),description:"Live scholarly works search available to every specialist; abstracts are included where indexed, otherwise results are metadata only.",access:"api-connected",update:"on-demand"},
  {id:"crossref",name:"Crossref",url:"https://www.crossref.org/",kind:"research",agents:AGENTS.map(agent => agent.id),description:"Live Crossref Works API metadata and DOI discovery, available to every specialist through the shared gateway.",access:"api-connected",update:"on-demand"},
  {id:"arxiv",name:"arXiv",url:"https://arxiv.org/",kind:"research",agents:["study","career","documents"],description:"Live arXiv Atom API search for selected research and study agents. Preprints are not necessarily peer reviewed.",access:"api-connected",update:"on-demand"},
  {id:"owasp",name:"OWASP",url:"https://owasp.org/",kind:"professional",agents:["privacy"],description:"Application security standards and guidance.",access:"catalog-only",update:"on-demand"},
  {id:"nist",name:"NIST Cybersecurity Framework",url:"https://www.nist.gov/cyberframework",kind:"official",agents:["privacy"],description:"Cybersecurity risk-management guidance.",access:"catalog-only",update:"on-demand"},
  {id:"certin",name:"CERT-In",url:"https://www.cert-in.org.in/",kind:"official",agents:["privacy"],description:"Indian cybersecurity advisories and incident guidance.",access:"catalog-only",update:"on-demand"},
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
  // Only providers with an implemented public-web/API retrieval path are "available".
  // Catalog-only, API-key-gated, OAuth-planned and permission-gated local sources
  // remain discoverable through sourceIds but are not represented as live connectors.
  availableSourceIds: KNOWLEDGE_SOURCES.filter(s => s.agents.includes(a.id) && (s.access === "public-web" || s.access === "api-connected")).map(s => s.id),
  safety: SAFETY[a.id] || "Use reliable sources, state uncertainty and request approval before consequential actions.",
  capabilities: [...(a.id === "routine" ? ["prioritise","schedule","reschedule"] : a.id === "documents" ? ["extract","summarise","cite"] : ["explain","recommend","plan","track"]), "research-any-topic", "retrieve-approved-sources", "cross-verify-evidence", "share-collective-knowledge", "reuse-shared-research"],
}));

export function getAgentProfile(id?: string) {
  return AGENT_REGISTRY.find(a => a.id === id) || null;
}
/** Return the mapped sources for a specialist; without an id, return the full directory. */
export function getAgentSources(id?: string) {
  return id ? getPreferredAgentSources(id as AgentId) : KNOWLEDGE_SOURCES;
}

export function getPreferredAgentSources(id: AgentId) {
  return KNOWLEDGE_SOURCES.filter(source => source.agents.includes(id));
}
