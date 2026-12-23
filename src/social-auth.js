const enc = new TextEncoder();
const dec = new TextDecoder();
const COOKIE = "__Host-ilmu365_oauth_state";
const SESSION_COOKIE = "__Host-ilmu365_customer_session";
const SESSION_TTL = 604800;
const SITE_ORIGIN = "https://ilmu365.hellogomogie.com";
const b64 = bytes => {
  let value = "";
  for (const byte of bytes) value += String.fromCharCode(byte);
  return btoa(value).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const un64 = value => Uint8Array.from(
  atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4)),
  char => char.charCodeAt(0)
);
const json = (data, status=200, headers={}) => Response.json(data,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff",...headers}});
const random = (size=32) => b64(crypto.getRandomValues(new Uint8Array(size)));
const sha256 = async value => new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(value)));
const hmac = async (value,secret) => {
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(value)));
};
const safeEqual = (a,b) => {
  a=enc.encode(String(a));b=enc.encode(String(b));let diff=a.length^b.length;
  for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a[i]||0)^(b[i]||0);
  return diff===0;
};
const cookie = (request,name) => {
  const prefix=name+"=";
  const value=(request.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(prefix));
  return value?value.slice(prefix.length):"";
};
const clearState = COOKIE+"=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax";
const sessionCookie = token => SESSION_COOKIE+"="+token+"; Max-Age="+SESSION_TTL+"; Path=/; HttpOnly; Secure; SameSite=Lax";
async function makeState(payload,secret){
  const body=b64(enc.encode(JSON.stringify(payload)));
  return body+"."+b64(await hmac(body,secret));
}
async function readState(value,secret){
  try{
    const [body,signature]=String(value||"").split(".");
    if(!body||!signature||!safeEqual(b64(await hmac(body,secret)),signature))return null;
    const payload=JSON.parse(dec.decode(un64(body)));
    if(payload.exp<Date.now()/1000)return null;
    return payload;
  }catch{return null;}
}
function providerConfig(provider,env){
  if(provider==="google")return {clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET};
  if(provider==="facebook")return {clientId:env.FACEBOOK_APP_ID,clientSecret:env.FACEBOOK_APP_SECRET};
  return null;
}
function redirectUri(request,provider){return SITE_ORIGIN+"/api/customer/auth/"+provider+"/callback";}
function redirectToSite(request,status,message){
  const url=new URL("/",SITE_ORIGIN);
  url.searchParams.set("social_auth",status);
  if(message)url.searchParams.set("social_error",message);
  return new Response(null,{status:302,headers:{"location":url.toString(),"cache-control":"no-store","set-cookie":clearState}});
}
async function issueSession(customer,env){
  if(!env.JWT_SECRET||env.JWT_SECRET.length<32)throw new Error("Sesi pelanggan belum dikonfigurasi.");
  const head=b64(enc.encode(JSON.stringify({alg:"HS256",typ:"JWT"})));
  const now=Math.floor(Date.now()/1000);
  const body=b64(enc.encode(JSON.stringify({sub:customer.id,ver:Number(customer.session_version||0),iat:now,exp:now+SESSION_TTL,typ:"customer"})));
  const input=head+"."+body;
  return input+"."+b64(await hmac(input,env.JWT_SECRET));
}
async function fetchJson(url,options){
  const response=await fetch(url,options);
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error("Pengesahan dengan penyedia gagal. Sila cuba lagi.");
  return data;
}
async function googleProfile(request,code,state,config){
  const redirect=redirectUri(request,"google");
  const token=await fetchJson("https://oauth2.googleapis.com/token",{
    method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:redirect,grant_type:"authorization_code",code_verifier:state.verifier})
  });
  if(!token.access_token)throw new Error("Google tidak memulangkan token akses.");
  const profile=await fetchJson("https://openidconnect.googleapis.com/v1/userinfo",{headers:{authorization:"Bearer "+token.access_token}});
  if(!profile.sub||!profile.email||profile.email_verified!==true)throw new Error("Google tidak memberikan alamat e-mel yang disahkan.");
  return {providerId:String(profile.sub),email:String(profile.email).trim().toLowerCase(),name:String(profile.name||profile.given_name||"Pengguna ILMU365").trim()};
}
async function facebookProfile(request,code,config){
  const redirect=redirectUri(request,"facebook");
  const tokenUrl=new URL("https://graph.facebook.com/oauth/access_token");
  tokenUrl.search=new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:redirect,code}).toString();
  const token=await fetchJson(tokenUrl.toString());
  if(!token.access_token)throw new Error("Facebook tidak memulangkan token akses.");
  const profileUrl=new URL("https://graph.facebook.com/me");
  profileUrl.search=new URLSearchParams({fields:"id,name,email",access_token:token.access_token}).toString();
  const profile=await fetchJson(profileUrl.toString());
  if(!profile.id||!profile.email)throw new Error("Facebook tidak memberikan e-mel. Benarkan akses e-mel pada akaun Facebook anda atau gunakan kaedah e-mel.");
  return {providerId:String(profile.id),email:String(profile.email).trim().toLowerCase(),name:String(profile.name||"Pengguna ILMU365").trim()};
}
async function findOrCreateCustomer(env,provider,profile){
  const identity=await env.DB.prepare("SELECT customer_id FROM customer_identities WHERE provider=? AND provider_user_id=?").bind(provider,profile.providerId).first();
  if(identity){
    const linked=await env.DB.prepare("SELECT id,email,display_name,is_active,session_version,email_verified_at FROM customers WHERE id=?").bind(identity.customer_id).first();
    if(!linked||!linked.is_active)throw new Error("Akaun ILMU365 ini tidak aktif. Hubungi pentadbir.");
    return linked;
  }
  const existing=await env.DB.prepare("SELECT id,email,display_name,is_active,session_version,email_verified_at FROM customers WHERE email=?").bind(profile.email).first();
  let customer=existing;
  if(existing){
    if(!existing.is_active)throw new Error("Akaun ILMU365 ini tidak aktif. Hubungi pentadbir.");
    await env.DB.prepare("UPDATE customers SET email_verified_at=COALESCE(email_verified_at,?),display_name=CASE WHEN display_name='' THEN ? ELSE display_name END WHERE id=?")
      .bind(new Date().toISOString(),profile.name,existing.id).run();
  }else{
    const id=crypto.randomUUID();
    const randomPassword=random(48);
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const key=await crypto.subtle.importKey("raw",enc.encode(randomPassword),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:100000},key,256);
    const passwordHash="pbkdf2-sha256$100000$"+b64(salt)+"$"+b64(new Uint8Array(bits));
    await env.DB.prepare("INSERT INTO customers(id,email,display_name,password_hash,email_verified_at) VALUES(?,?,?,?,?)")
      .bind(id,profile.email,profile.name.slice(0,120)||"Pengguna ILMU365",passwordHash,new Date().toISOString()).run();
    customer={id,email:profile.email,display_name:profile.name,is_active:1,session_version:0,email_verified_at:new Date().toISOString()};
  }
  await env.DB.prepare("INSERT INTO customer_identities(id,customer_id,provider,provider_user_id,email) VALUES(?,?,?,?,?)")
    .bind(crypto.randomUUID(),customer.id,provider,profile.providerId,profile.email).run();
  return customer;
}
export async function socialAuthRoute(request,url,env){
  const path=url.pathname;
  if(path==="/api/customer/auth/providers"&&request.method==="GET"){
    return json({google:Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),facebook:Boolean(env.FACEBOOK_APP_ID&&env.FACEBOOK_APP_SECRET)});
  }
  const start=path.match(/^\/api\/customer\/auth\/(google|facebook)$/);
  const callback=path.match(/^\/api\/customer\/auth\/(google|facebook)\/callback$/);
  if(start&&request.method==="GET"){
    const provider=start[1],config=providerConfig(provider,env);
    if(!config?.clientId||!config?.clientSecret)return redirectToSite(request,"error","Log masuk "+provider+" belum diaktifkan.");
    if(!env.JWT_SECRET||env.JWT_SECRET.length<32)return redirectToSite(request,"error","Sesi akaun belum dikonfigurasi.");
    const state=random(32),verifier=random(48);
    const payload={provider,state,verifier,exp:Math.floor(Date.now()/1000)+600};
    const signed=await makeState(payload,env.JWT_SECRET);
    const headers={"set-cookie":COOKIE+"="+signed+"; Max-Age=600; Path=/; HttpOnly; Secure; SameSite=Lax","cache-control":"no-store","location":""};
    const redirect=redirectUri(request,provider);
    let target;
    if(provider==="google"){
      const challenge=b64(await sha256(verifier));
      const auth=new URL("https://accounts.google.com/o/oauth2/v2/auth");
      auth.search=new URLSearchParams({client_id:config.clientId,redirect_uri:redirect,response_type:"code",scope:"openid email profile",state,code_challenge:challenge,code_challenge_method:"S256",prompt:"select_account"}).toString();
      target=auth.toString();
    }else{
      const auth=new URL("https://www.facebook.com/dialog/oauth");
      auth.search=new URLSearchParams({client_id:config.clientId,redirect_uri:redirect,response_type:"code",scope:"email,public_profile",state}).toString();
      target=auth.toString();
    }
    headers.location=target;
    return new Response(null,{status:302,headers});
  }
  if(callback&&request.method==="GET"){
    const provider=callback[1],config=providerConfig(provider,env);
    const fail=url.searchParams.get("error");
    if(fail)return redirectToSite(request,"error","Log masuk "+provider+" dibatalkan atau tidak dibenarkan.");
    const signed=cookie(request,COOKIE),state=await readState(signed,env.JWT_SECRET||"");
    const returned=url.searchParams.get("state"),code=url.searchParams.get("code");
    if(!state||state.provider!==provider||!returned||!safeEqual(state.state,returned)||!code||!config?.clientId||!config?.clientSecret)
      return redirectToSite(request,"error","Sesi pengesahan tidak sah atau telah tamat tempoh. Cuba semula.");
    try{
      const profile=provider==="google"?await googleProfile(request,code,state,config):await facebookProfile(request,code,config);
      const customer=await findOrCreateCustomer(env,provider,profile);
      const token=await issueSession(customer,env);
      const responseHeaders=new Headers({"location":new URL("/?social_auth=success",SITE_ORIGIN).toString(),"cache-control":"no-store"});responseHeaders.append("set-cookie",clearState);responseHeaders.append("set-cookie",sessionCookie(token));return new Response(null,{status:302,headers:responseHeaders});
    }catch(error){
      console.error("ILMU365 social authentication failed",provider,error?.message||"unknown");
      return redirectToSite(request,"error",error?.message||"Log masuk tidak berjaya. Cuba lagi.");
    }
  }
  return null;
}
