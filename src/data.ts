import type {Data,AgentId} from "./types";
import {today} from "./dates";
import {createInitialOnboardingState,createInitialPersonalProfile} from "./onboarding";
export const AGENTS:{id:AgentId;name:string;area:string;description:string}[]=[
{id:"routine",name:"Routine & Planner",area:"Productivity",description:"Timetable, tasks, routines, reminders, deadlines and scheduling."},
{id:"study",name:"Study & Assignments",area:"Learning",description:"Study plans, notes, assignments, revision, exams and progress."},
{id:"career",name:"Career & Skills",area:"Learning",description:"Career plans, skills, courses, certifications, internships and jobs."},
{id:"health",name:"Health & Fitness",area:"Health",description:"Health records, fitness goals and physical activity."},
{id:"medication",name:"Medication Reminder",area:"Health",description:"Medicine schedules, reminders and taken or missed tracking."},
{id:"diet",name:"Diet & Nutrition",area:"Health",description:"Meals, calories, nutrients, protein and hydration."},
{id:"sleep",name:"Sleep Intelligence",area:"Health",description:"Sleep tracking, quality, bedtime routines and recovery."},
{id:"wellness",name:"Mental Wellness",area:"Wellness",description:"Mood, stress, emotional wellbeing and relaxation."},
{id:"skincare",name:"Skin Care",area:"Health",description:"Skincare routines, products, concerns and progress."},
{id:"activity",name:"Daily Activities Coach",area:"Lifestyle",description:"Exercise, meditation, breathing, walking, stretching, mobility and recovery, matched to your diet, sleep, energy and time."},
{id:"finance",name:"Finance & Budget",area:"Finance",description:"Expenses, income, savings, budgets, bills and reports."},
{id:"relationships",name:"Relationships",area:"Personal",description:"Important dates, relationship goals and communication."},
{id:"spiritual",name:"Spiritual Growth",area:"Personal",description:"Bible reading, prayer, devotionals and faith development."},
{id:"digital",name:"Digital Wellbeing & Social Media",area:"Personal",description:"Screen habits, focus and distraction management."},
{id:"market",name:"Market Research",area:"Research",description:"Market trends, company research, comparisons and investment research."},
{id:"documents",name:"Document Intelligence",area:"Research",description:"Document notes, organisation, summaries and searchable records."},
{id:"privacy",name:"Privacy & Security Guardian",area:"System",description:"Privacy, permissions, security checks and backup awareness."}];
const day=today();
export const initial:Data={personalProfile:createInitialPersonalProfile(),onboarding:createInitialOnboardingState(),brainRuns:[],conversations:[],autonomyPreferences:{enabled:false,topics:["youth conferences","global youth meetings","leadership summits","scholarships","volunteering","internships","nursing and healthcare conferences"],regions:["Global","India"],marketSymbols:[]},autonomyAlerts:[],tasks:[{id:"1",title:"Review today's priorities",area:"Personal",due:day,time:"08:00",priority:"high",done:false,repeat:"Daily"},{id:"2",title:"Focused learning session",area:"Study",due:day,time:"10:00",priority:"high",done:false,repeat:"None"}],checkins:[],expenses:[],income:[],budgets:[],bibleReadings:[],study:[],goals:[],prayers:[],journal:[],medications:[],meals:[],habits:[],documents:[],watchlist:[],chats:[],memory:[],feedback:[],log:[],findings:[],runs:[],automationRules:[],automationHistory:[],proactiveHistory:[],activityLogs:[],sleepLogs:[],hydration:[],actionRequests:[],actionHistory:[],socialDrafts:[],socialActivity:[],settings:{online:false,share:{tasks:false,study:false,health:false,money:false,personal:false,documents:false},profile:{about:"",tone:"Encouraging",length:"Short",language:"English",wake:"",sleep:"",focus:"",instructions:""},notifications:true,theme:"dark",name:"",adaptiveEnabled:true,voiceRate:1,voiceIndex:-1,voiceGender:"system",voiceInputLanguage:"auto",voiceOutputLanguage:"en",voicePitch:1,voiceVolume:1,voiceSilenceMs:1050,voiceContinueWhenBackground:false,saveVoiceTranscripts:true,reduceMotion:false,proactiveEnabled:true,morningTime:"07:30",eveningTime:"20:30",weeklyDay:0,weeklyTime:"18:00",voiceAutoStart:false,voiceAutoWelcome:true,manualWeatherCity:"",digitalWellbeingShare:false,continuousResearchEnabled:true}};
export const NAV: [string, string][] = [
  ["home", "AI Companion"],
  ["life", "My Life"],
  ["intelligence", "Central Brain"],
  ["agents", "Managers & Agents"],
  ["settings", "Settings"],
];
