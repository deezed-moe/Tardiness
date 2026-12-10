const {validSession,json}=require('../lib/auth');
exports.handler=async event=>{
  if(event.httpMethod!=='GET')return json(405,{error:'Kaedah tidak dibenarkan.'});
  return json(200,{authenticated:validSession(event)});
};
