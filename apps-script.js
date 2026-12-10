const {json}=require('./auth');

async function callAppsScript(payload){
  const url=process.env.APPS_SCRIPT_URL;const token=process.env.APPS_SCRIPT_SHARED_TOKEN;
  if(!url||!token)throw new Error('Pentadbir belum melengkapkan sambungan Google Sheets.');
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,token}),signal:AbortSignal.timeout(20000)});
  let result;
  try{result=await response.json();}catch(_){throw new Error('Apps Script tidak memulangkan jawapan JSON. Semak URL /exec dan akses web app.');}
  if(!response.ok||!result.ok)throw new Error(result.error||'Apps Script tidak dapat memproses permintaan.');
  return result;
}
function handleError(error){
  console.error(error);
  return json(500,{error:error.message||'Ralat pelayan. Cuba lagi.'});
}
module.exports={callAppsScript,handleError};
