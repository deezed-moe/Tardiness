const {validSession,json,unauthorized}=require('../lib/auth');
const {callAppsScript,handleError}=require('../lib/apps-script');
exports.handler=async event=>{
  if(event.httpMethod!=='GET')return json(405,{error:'Kaedah tidak dibenarkan.'});
  if(!validSession(event))return unauthorized();
  try{const result=await callAppsScript({action:'lookups'});return json(200,{students:result.students||[],prefects:result.prefects||[]});}
  catch(error){return handleError(error);}
};
