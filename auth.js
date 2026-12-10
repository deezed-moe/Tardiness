const crypto = require('node:crypto');
const COOKIE_NAME = 'tardy_session';
const SESSION_HOURS = 8;

function safeEqual(a,b){
  const left=Buffer.from(String(a||''));const right=Buffer.from(String(b||''));
  return left.length===right.length && crypto.timingSafeEqual(left,right);
}
function signature(exp,secret){return crypto.createHmac('sha256',secret).update('v1.'+exp).digest('base64url');}
function cookieValue(headers={}){
  const raw=headers.cookie||headers.Cookie||'';
  const pair=raw.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE_NAME+'='));
  return pair?decodeURIComponent(pair.slice(COOKIE_NAME.length+1)):'';
}
function validSession(event){
  const secret=process.env.SESSION_SECRET||'';if(secret.length<32)return false;
  const token=cookieValue(event.headers||'').split('.');
  if(token.length!==3||token[0]!=='v1')return false;
  const exp=Number(token[1]);if(!Number.isFinite(exp)||exp<Date.now())return false;
  return safeEqual(token[2],signature(token[1],secret));
}
function createCookie(){
  const exp=String(Date.now()+SESSION_HOURS*60*60*1000);const secret=process.env.SESSION_SECRET||'';
  const value='v1.'+exp+'.'+signature(exp,secret);
  return COOKIE_NAME+'='+encodeURIComponent(value)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(SESSION_HOURS*60*60);
}
const clearCookie=()=>COOKIE_NAME+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
const json=(statusCode,body,headers={})=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...headers},body:JSON.stringify(body)});
const unauthorized=()=>json(401,{error:'Log masuk diperlukan.'});
module.exports={safeEqual,validSession,createCookie,clearCookie,json,unauthorized};
