import { readFile, writeFile } from "node:fs/promises";

const accountId=process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token=process.env.CLOUDFLARE_API_TOKEN?.trim();
if(!accountId||!token) throw new Error("Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN.");
if(!/^[a-f0-9]{32}$/i.test(accountId)) throw new Error("CLOUDFLARE_ACCOUNT_ID must be a 32-character account ID.");
const apiBase=`https://api.cloudflare.com/client/v4/accounts/${accountId}`;
async function cf(path,options={}){
 const response=await fetch(apiBase+path,{...options,headers:{authorization:`Bearer ${token}`,"content-type":"application/json",...(options.headers||{})}});
 const payload=await response.json();
 if(!response.ok||!payload.success) throw new Error(`Cloudflare API ${options.method||"GET"} ${path} failed: ${(payload.errors||[]).map(e=>e.message).join("; ")||response.statusText}`);
 return payload.result;
}
const databaseName="ilmu365-staging-db",bucketName="ilmu365-staging-private-books";
const databases=await cf("/d1/database?per_page=1000");
let database=databases.find(x=>x.name===databaseName);
if(!database){database=await cf("/d1/database",{method:"POST",body:JSON.stringify({name:databaseName})});console.log("Created isolated staging D1 database.");}
else console.log("Reusing isolated staging D1 database.");
const bucketPayload=await cf("/r2/buckets?per_page=1000");
const buckets=bucketPayload.buckets||[];
if(!buckets.some(x=>x.name===bucketName)){await cf("/r2/buckets",{method:"POST",body:JSON.stringify({name:bucketName,locationHint:"apac"})});console.log("Created isolated private staging R2 bucket.");}
else console.log("Reusing isolated private staging R2 bucket.");
const config=JSON.parse(await readFile("wrangler.staging.jsonc","utf8"));
config.account_id=accountId;
config.d1_databases=config.d1_databases.map(x=>x.binding==="DB"?{...x,database_id:database.uuid}:x);
await writeFile("wrangler.staging.jsonc",JSON.stringify(config,null,2)+"\n");
console.log("Prepared staging Worker config. Production D1/R2 resources were not modified.");
