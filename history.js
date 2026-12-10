const {validSession,json,unauthorized}=require('../lib/auth');
const {callAppsScript,handleError}=require('../lib/apps-script');
exports.handler=async event=>{
  if(event.httpMethod!=='GET')return json(405,{error:'Kaedah tidak dibenarkan.'});
  if(!validSession(event))return unauthorized();
  const dorm=String(event.queryStringParameters?.dorm||'');
  if(!['Aspura','Aspuri'].includes(dorm))return json(400,{error:'Pilih Aspura atau Aspuri.'});
  try{const result=await callAppsScript({action:'history',dorm});return json(200,{records:result.records||[]});}
  catch(error){return handleError(error);}
};
