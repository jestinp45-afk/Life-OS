// LIFE OS AI gateway. Requires a real HS256 JWT from your authentication provider.
// Configure secrets: SUPABASE_JWT_SECRET, AI_PROVIDER_URL, AI_PROVIDER_KEY.
// Optional KV binding RATE_LIMIT_KV; set ALLOWED_ORIGIN to your exact app origin.
const enc = new TextEncoder();
const b64url = (s) => s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4);
const decode = (s) => Uint8Array.from(atob(b64url(s)), c => c.charCodeAt(0));
async function verifyJwt(token, secret) {
  if (!secret || !token || token.length > 12000) return false;
  const parts = token.split("."); if (parts.length !== 3) return false;
  try {
    const header = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(decode(parts[1])));
    if (header.alg !== "HS256" || !payload.sub || !payload.exp || payload.exp <= Math.floor(Date.now()/1000)) return false;
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${parts[0]}.${parts[1]}`)));
    const given = decode(parts[2]);
    if (signature.length !== given.length) return false;
    let diff=0; for(let i=0;i<signature.length;i++) diff |= signature[i]^given[i];
    return diff===0;
  } catch { return false; }
}
async function rateLimit(req, env) {
  if (!env.RATE_LIMIT_KV) return true; // Bind KV for enforced distributed rate limiting.
  const ip=req.headers.get("CF-Connecting-IP")||"unknown";
  const minute=Math.floor(Date.now()/60000);
  const key=`chat:${ip}:${minute}`;
  const count=Number(await env.RATE_LIMIT_KV.get(key)||0);
  if(count>=30) return false;
  await env.RATE_LIMIT_KV.put(key,String(count+1),{expirationTtl:90});
  return true;
}
export default { async fetch(req,env) {
  const origin=env.ALLOWED_ORIGIN||"";
  const cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Headers":"Content-Type,Authorization","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
  const out=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
  if(req.headers.get("Origin") && origin && req.headers.get("Origin")!==origin) return out({error:"Origin not allowed"},403);
  if(req.method==="OPTIONS") return new Response(null,{headers:cors});
  const u=new URL(req.url);
  if(u.pathname==="/health"&&req.method==="GET") return out({ok:true,auth:"required"});
  if(u.pathname!=="/api/chat"||req.method!=="POST") return out({error:"Not found"},404);
  if(!await rateLimit(req,env)) return out({error:"Rate limit exceeded"},429);
  const auth=req.headers.get("Authorization")||"";
  const token=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!await verifyJwt(token,env.SUPABASE_JWT_SECRET)) return out({error:"Valid signed session token required"},401);
  if(!env.AI_PROVIDER_URL||!env.AI_PROVIDER_KEY) return out({error:"AI provider is not configured"},503);
  let p; try{p=await req.json()}catch{return out({error:"Invalid JSON"},400)}
  if(typeof p.message!=="string"||!p.message.trim()||p.message.length>8000) return out({error:"Invalid message"},400);
  const provider=await fetch(env.AI_PROVIDER_URL,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${env.AI_PROVIDER_KEY}`},body:JSON.stringify({message:p.message,context:p.context||{}})});
  if(!provider.ok) return out({error:"AI provider error"},502);
  const j=await provider.json();
  return out({reply:j.reply||j.output_text||j.choices?.[0]?.message?.content||"No response returned."});
}};
