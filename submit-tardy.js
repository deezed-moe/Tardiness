const {validSession,json,unauthorized}=require('../lib/auth');
const {callAppsScript,handleError}=require('../lib/apps-script');
exports.handler=async event=>{
  if(event.httpMethod!=='POST')return json(405,{error:'Kaedah tidak dibenarkan.'});
  if(!validSession(event))return unauthorized();
  let body;try{body=JSON.parse(event.body||'{}');}catch(_){return json(400,{error:'Permintaan tidak sah.'});}
  const dorm=String(body.dorm||'');
  if(!['Aspura','Aspuri'].includes(dorm))return json(400,{error:'Pilih Aspura atau Aspuri.'});
  const date=String(body.date||'');const time=String(body.time||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return json(400,{error:'Tarikh atau masa tidak sah.'});
  if(!Array.isArray(body.prefects)||body.prefects.length<1||body.prefects.length>10)return json(400,{error:'Masukkan antara 1 hingga 10 pengawas.'});
  const prefects=body.prefects.map(p=>({name:String(p.name||'').trim(),level:String(p.level||'').trim()}));
  if(prefects.some(p=>!p.name||p.name.length>120||!p.level||p.level.length>60))return json(400,{error:'Nama pengawas dan tingkatan diperlukan.'});
  if(!Array.isArray(body.students)||body.students.length<1||body.students.length>30)return json(400,{error:'Masukkan antara 1 hingga 30 pelajar.'});
  const students=body.students.map(s=>({name:String(s.name||'').trim(),className:String(s.className||'').trim()}));
  if(students.some(s=>!s.name||s.name.length>160||!s.className||s.className.length>80))return json(400,{error:'Nama dan kelas diperlukan bagi setiap pelajar.'});
  const pdfBase64=String(body.pdfBase64||'');
  if(pdfBase64.length>2500000)return json(413,{error:'Fail OPR terlalu besar.'});
  const pdf=Buffer.from(pdfBase64,'base64');
  if(pdf.length<100||pdf.length>1800000||pdf.subarray(0,5).toString()!=='%PDF-')return json(400,{error:'Fail OPR tidak sah.'});
  try{
    await callAppsScript({action:'submit',dorm,date,time,prefects,students,pdfBase64});
    return json(200,{ok:true,message:'Rekod berjaya disimpan ke Google Sheets dan Drive.'});
  }catch(error){return handleError(error);}
};
