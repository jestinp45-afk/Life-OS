import type {Data,AgentId} from "./types";
import {today} from "./dates";
export const AGENTS:{id:AgentId;name:string;area:string;description:string}[]=[
{id:"routine",name:"Routine & Planner",area:"Productivity",description:"Daily timetable, routines, task priorities, reminders and schedule adjustments."},
{id:"health",name:"Health & Fitness",area:"Health",description:"Health habits, activity logs, check-ins and general wellness observations."},
{id:"medication",name:"Medication Reminder",area:"Health",description:"Prescription-based medicine schedules, and taken status."},
{id:"diet",name:"Diet & Nutrition",area:"Health",description:"Meal diary, calorie estimates, hydration and nutrition goals."},
{id:"sleep",name:"Sleep Intelligence",area:"Health",description:"Sleep duration, consistency and sleep habit pattern analysis."},
{id:"wellness",name:"Mental Wellness",area:"Wellness",description:"Mood awareness, journaling, stress-management and healthy breaks."},
{id:"finance",name:"Finance & Budget",area:"Finance",description:"Income, expenses, budgets, bills and savings goals."},
{id:"study",name:"Study & Assignments",area:"Learning",description:"Assignments, subjects, revision, exams and study planning."},
{id:"career",name:"Career & Skills",area:"Learning",description:"Career milestones, skill gaps, learning roadmaps and interview preparation."},
{id:"spiritual",name:"Spiritual Growth",area:"Personal",description:"Bible reading, Scripture reflection, prayer and spiritual discipline."},
{id:"relationships",name:"Relationships",area:"Personal",description:"Communication reflection, important dates, boundaries and commitments."},
{id:"skincare",name:"Skin Care",area:"Health",description:"Skincare routines, product notes and irritation observations."},
{id:"market",name:"Market Research",area:"Research",description:"Market research notes, watchlists, trends and risk explanations."},
{id:"digital",name:"Digital Wellbeing & Social",area:"Personal",description:"Screen habits, focus sessions, social media use and digital balance."},
{id:"documents",name:"Document Intelligence",area:"Research",description:"Document notes, summaries, deadlines and action-item organisation."},
{id:"privacy",name:"Privacy & Security Guardian",area:"System",description:"Permissions, data-sharing choices, backup awareness and privacy reviews."}];
const day=today();
export const initial:Data={tasks:[{id:"1",title:"Review today's priorities",area:"Personal",due:day,time:"08:00",priority:"high",done:false,repeat:"Daily"},{id:"2",title:"Focused learning session",area:"Study",due:day,time:"10:00",priority:"high",done:false,repeat:"None"}],checkins:[],expenses:[],income:[],budgets:[],bibleReadings:[],study:[],goals:[],prayers:[],journal:[],medications:[],meals:[],habits:[],documents:[],watchlist:[],chats:[],memory:[],log:[],findings:[],runs:[],settings:{online:false,share:{tasks:false,study:false,health:false,money:false,personal:false,documents:false},profile:{about:"",tone:"Encouraging",length:"Short",language:"English",wake:"",sleep:"",focus:"",instructions:""},notifications:true,theme:"dark",name:""}};
export const NAV=[["home","Overview"],["today","Daily Brief"],["more","Money, Social & Care"],["brain","AI Central Brain"],["agents","AI Agents"],["day","My Day"],["health","Health"],["finance","Finance"],["study","Study & Career"],["spiritual","Spiritual Growth"],["personal","Personal Life"],["research","Research & Documents"],["reports","Reports"],["settings","Settings & Privacy"]];