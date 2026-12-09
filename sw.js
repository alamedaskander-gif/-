const C="hisab-shell";
const SHELL=["./","./index.html","./manifest.webmanifest","./icon.svg"];
/* أول تثبيت فقط يحفظ نسخة التطبيق. التحديثات اللاحقة لا تُنزَّل إلا بعد أن يضغط المستخدم "تحديث الآن". */
const clean=r=>r&&r.redirected?new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers}):r;
async function fetchShell(){
  const c=await caches.open(C);
  await Promise.all(SHELL.map(async u=>{try{const r=await fetch(u,{cache:"no-store"});if(r.ok)await c.put(u,clean(r))}catch(e){}}));
}
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.keys().then(k=>k.length?null:fetchShell())).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("message",e=>{
  if(e.data!=="UPDATE")return;
  e.waitUntil(fetchShell().then(async()=>{(await self.clients.matchAll()).forEach(x=>x.postMessage("UPDATED"))}).catch(()=>{}));
});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||u.search)return;
  const shell=r.mode==="navigate"||SHELL.some(x=>new URL(x,location.href).href===u.href);
  e.respondWith(caches.match(r).then(m=>m?clean(m):fetch(r).then(res=>{if(res.ok&&shell){const c=clean(res.clone());caches.open(C).then(x=>x.put(r,c))}return res}).catch(()=>caches.match("./index.html").then(clean))));
});
