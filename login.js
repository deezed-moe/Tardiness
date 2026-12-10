const {safeEqual,createCookie,json}=require('../lib/auth');
exports.handler=async event=>{
  if(event.httpMethod!=='POST')return json(405,{error:'Kaedah tidak dibenarkan.'});
  const username=process.env.APP_USERNAME||'';const password=process.env.APP_PASSWORD||'';const secret=process.env.SESSION_SECRET||'';
  if(!username||!password||secret.length<32)return json(503,{error:'Tetapan log masuk Netlify belum lengkap.'});
  let body;try{body=JSON.parse(event.body||'{}');}catch(_){return json(400,{error:'Permintaan tidak sah.'});}
  if(!safeEqual(body.username,username)||!safeEqual(body.password,password))return json(401,{error:'Nama pengguna atau kata laluan tidak betul.'});
  return json(200,{ok:true},{'Set-Cookie':createCookie()});
};
