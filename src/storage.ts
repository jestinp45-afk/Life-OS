import {initial} from "./data";import type {Data} from "./types";const KEY="life-os-data-v1";
export function load():Data{try{const raw=JSON.parse(localStorage.getItem(KEY)||"{}");return {...initial,...raw,settings:{...initial.settings,...(raw.settings||{})}} as Data;}catch{return initial;}}
export function save(d:Data){try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){console.error("LIFE OS local save failed",e);}}
export function backup(d:Data){const u=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="life-os-backup.json";a.click();URL.revokeObjectURL(u);}
export async function restore(f:File):Promise<Data>{const d=JSON.parse(await f.text());if(!d||typeof d!=="object"||!Array.isArray(d.tasks))throw Error("Invalid LIFE OS backup");return {...initial,...d,settings:{...initial.settings,...(d.settings||{})}} as Data;}
