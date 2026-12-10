const $ = (selector, root=document) => root.querySelector(selector);
const form = $('#tardy-form');
const studentList = $('#student-list');
const loginOverlay = $('#login-overlay');
const appContent = $('#app-content');
const loginError = $('#login-error');
const submitStatus = $('#submit-status');
const lookupStatus = $('#lookup-status');
const historyList = $('#history-list');
const prefects = [];
const students = [];
let records = [];
let studentNumber = 0;
let selectedDorm = 'Aspura';
const LOCAL_PREVIEW = location.hostname === 'localhost' && new URLSearchParams(location.search).has('preview');

function localDate(){
  const d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function escapeText(value){return String(value || '').trim();}
async function api(name, options={}){
  const response = await fetch('/.netlify/functions/'+name, {
    credentials:'same-origin', headers:{'Content-Type':'application/json', ...(options.headers||{})}, ...options
  });
  let body;
  try{body=await response.json();}catch(_){body={error:'Jawapan pelayan tidak sah.'};}
  if(!response.ok) throw new Error(body.error || 'Permintaan tidak berjaya.');
  return body;
}
function setLoggedIn(yes, loadData=true){
  loginOverlay.hidden = yes;
  appContent.inert = !yes;
  $('#logout-button').hidden = !yes;
  if(yes&&loadData){loadLookups();loadHistory();}
}

async function checkSession(){
  if(LOCAL_PREVIEW){
    setLoggedIn(true,false);
    $('#logout-button').hidden=true;
    lookupStatus.textContent='Pratonton sahaja · tiada sambungan Google Sheets';
    submitStatus.textContent='Pratonton sahaja · Hantar dinyahaktifkan';
    historyList.textContent='Pratonton sahaja · sambungan rekod belum disediakan';
    $('#submit-button').disabled=true;$('#pdf-button').disabled=false;
    return;
  }
  try{const state=await api('session');setLoggedIn(Boolean(state.authenticated));}
  catch(_){setLoggedIn(false);}
}

$('#login-form').addEventListener('submit', async event=>{
  event.preventDefault(); loginError.textContent='';
  const loginForm=event.currentTarget;
  const button=event.submitter; if(button)button.disabled=true;
  try{
    const values=new FormData(loginForm);
    await api('login',{method:'POST',body:JSON.stringify({username:values.get('username'),password:values.get('password')})});
    loginForm.reset(); setLoggedIn(true);
  }catch(error){loginError.textContent=error.message;}
  finally{if(button)button.disabled=false;}
});

$('#logout-button').addEventListener('click',async()=>{
  try{await api('logout',{method:'POST',body:'{}'});}catch(_){}
  setLoggedIn(false); historyList.textContent='Log masuk untuk memuatkan rekod.';
});
document.querySelectorAll('.dorm-choice').forEach(button=>button.addEventListener('click',()=>{
  selectedDorm=button.dataset.dorm;
  document.querySelectorAll('.dorm-choice').forEach(choice=>{
    const active=choice===button;choice.classList.toggle('active',active);choice.setAttribute('aria-pressed',String(active));
  });
  if(!loginOverlay.hidden)loadHistory();
}));
document.addEventListener('input',event=>{
  const input=event.target;
  if(!(input instanceof HTMLInputElement)||!['text','search'].includes(input.type))return;
  const caret=input.selectionStart;
  const upper=input.value.toLocaleUpperCase();
  if(input.value!==upper){input.value=upper;if(caret!==null)input.setSelectionRange(caret,caret);}
});

function addStudent(initial={}){
  studentNumber++;
  const card=document.createElement('div'); card.className='student-card';
  const title=document.createElement('p');title.className='student-title';title.textContent='Pelajar '+studentNumber;
  const fields=document.createElement('div');fields.className='student-fields';
  const nameLabel=document.createElement('label');nameLabel.textContent='Nama';
  const name=document.createElement('input');name.name='studentName';name.setAttribute('list','student-options');name.placeholder='CONTOH: FIRRAS BIN FADHILI';name.autocomplete='off';name.required=true;name.value=initial.name||'';
  const classLabel=document.createElement('label');classLabel.textContent='Kelas';
  const className=document.createElement('input');className.name='studentClass';className.setAttribute('list','class-options');className.placeholder='2 AL-KHAWARIZMI';className.autocomplete='off';className.required=true;className.value=initial.className||'';
  name.addEventListener('change',()=>{
    const matches=students.filter(s=>s.name.toLocaleLowerCase()===name.value.trim().toLocaleLowerCase());
    if(matches.length===1)className.value=matches[0].className;
    else if(matches.length>1){className.value='';className.placeholder='Nama sama ditemui; pilih kelas';}
    else if(name.value.trim())className.value='';
  });
  nameLabel.append(name);classLabel.append(className);fields.append(nameLabel,classLabel);
  const remove=document.createElement('button');remove.type='button';remove.className='remove-student';remove.textContent='Buang pelajar';
  remove.addEventListener('click',()=>{if(studentList.children.length>1)card.remove();});
  card.append(title,fields,remove);studentList.append(card);
}

$('#add-student').addEventListener('click',()=>addStudent());
function addPrefect(initial={}){
  const row=document.createElement('div');row.className='prefect-row';
  const nameLabel=document.createElement('label');nameLabel.textContent='Nama pengawas';
  const name=document.createElement('input');name.name='prefectName';name.setAttribute('list','prefect-options');name.placeholder='CONTOH: AMIRUL ZAKWAN BIN ZAIRI';name.autocomplete='off';name.required=true;name.value=initial.name||'';
  const levelLabel=document.createElement('label');levelLabel.textContent='Tingkatan';
  const level=document.createElement('input');level.name='prefectLevel';level.setAttribute('list','prefect-level-options');level.placeholder='TINGKATAN 5';level.autocomplete='off';level.required=true;level.value=initial.level||'';
  name.addEventListener('change',()=>{
    const exact=prefects.find(p=>p.name.toLocaleLowerCase()===name.value.trim().toLocaleLowerCase());
    if(exact)level.value=exact.level;
  });
  level.addEventListener('change',()=>{
    const exact=prefects.find(p=>p.name.toLocaleLowerCase()===name.value.trim().toLocaleLowerCase());
    if(exact)level.value=exact.level;
  });
  nameLabel.append(name);levelLabel.append(level);
  const action=document.createElement('button');action.type='button';
  if($('#prefect-list').children.length){action.className='remove-student';action.textContent='Buang';action.addEventListener('click',()=>row.remove());}
  else {action.className='add-prefect-button';action.textContent='+';action.setAttribute('aria-label','Tambah pengawas');action.addEventListener('click',()=>addPrefect());}
  row.append(nameLabel,levelLabel,action);
  $('#prefect-list').append(row);
}

async function loadLookups(){
  lookupStatus.textContent='Memuatkan senarai nama…';
  try{
    const data=await api('lookups');
    prefects.splice(0,prefects.length,...(data.prefects||[]));
    students.splice(0,students.length,...(data.students||[]));
    const studentOptions=$('#student-options');studentOptions.replaceChildren();
    [...new Set(students.map(s=>s.name).filter(Boolean))].sort().forEach(name=>{const o=document.createElement('option');o.value=name;studentOptions.append(o);});
    const classOptions=$('#class-options');classOptions.replaceChildren();
    [...new Set(students.map(s=>s.className).filter(Boolean))].sort().forEach(name=>{const o=document.createElement('option');o.value=name;classOptions.append(o);});
    const prefectOptions=$('#prefect-options');prefectOptions.replaceChildren();
    const levelOptions=$('#prefect-level-options');levelOptions.replaceChildren();
    [...new Set(prefects.map(p=>p.level).filter(Boolean))].sort().forEach(level=>{const o=document.createElement('option');o.value=level;levelOptions.append(o);});
    prefects.forEach(p=>{const o=document.createElement('option');o.value=p.name;prefectOptions.append(o);});
    lookupStatus.textContent=students.length+' pelajar dan '+prefects.length+' pengawas tersedia.';
  }catch(error){lookupStatus.textContent='Senarai nama tidak dapat dimuatkan: '+error.message;}
}

function formValues(){
  const data=new FormData(form);
  return {
    dorm:selectedDorm,date:data.get('date'),time:data.get('time'),
    prefects:[...$('#prefect-list').querySelectorAll('.prefect-row')].map(row=>({
      name:escapeText(row.querySelector('[name="prefectName"]').value),
      level:escapeText(row.querySelector('[name="prefectLevel"]').value)
    })).filter(p=>p.name||p.level),
    students:[...studentList.querySelectorAll('.student-card')].map(card=>({
      name:escapeText(card.querySelector('[name="studentName"]').value),
      className:escapeText(card.querySelector('[name="studentClass"]').value)
    })).filter(s=>s.name||s.className)
  };
}
function readableDate(value){
  if(!value)return '';
  const parts=value.split('-');return parts.length===3?parts[2]+'/'+parts[1]+'/'+parts[0]:value;
}
async function getCrestDataUrl(){
  const crest=document.querySelector('.crest');
  if(!crest.complete)await new Promise((resolve,reject)=>{crest.addEventListener('load',resolve,{once:true});crest.addEventListener('error',()=>reject(new Error('Logo sekolah tidak dapat dimuatkan.')),{once:true});});
  if(!crest.naturalWidth)throw new Error('Logo sekolah tidak dapat dimuatkan.');
  const canvas=document.createElement('canvas');canvas.width=crest.naturalWidth;canvas.height=crest.naturalHeight;
  canvas.getContext('2d').drawImage(crest,0,0);
  return canvas.toDataURL('image/png');
}
async function createPdf(values){
  if(!window.jspdf || !window.jspdf.jsPDF)throw new Error('Pustaka PDF tidak tersedia. Periksa sambungan internet dan cuba lagi.');
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  const pageWidth=doc.internal.pageSize.getWidth();
  const crestData=await getCrestDataUrl();
  doc.setFillColor(116,46,18);doc.rect(0,0,pageWidth,28,'F');
  doc.addImage(crestData,'PNG',15,4,15,20);
  doc.setTextColor(255,243,221);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('BIRO DISIPLIN ASRAMA',35,11);
  doc.setFontSize(18);doc.text('OPERASI PENGAWAS',35,21);
  doc.setTextColor(50,30,18);doc.setFontSize(14);doc.text('REKOD PELAJAR LEWAT',15,40);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('ASRAMA: '+values.dorm.toUpperCase(),15,47);
  doc.setDrawColor(244,119,34);doc.setLineWidth(1.1);doc.line(15,51,pageWidth-15,51);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('Tarikh:',15,62);doc.text('Masa tamat:',110,62);
  doc.setFont('helvetica','normal');doc.text(readableDate(values.date),34,62);doc.text(values.time||'',134,62);
  doc.setFont('helvetica','bold');doc.text('Pengawas bertugas:',15,73);doc.setFont('helvetica','normal');
  const prefectText=values.prefects.map(p=>p.name+' ('+p.level+')').join(', ');
  const prefectLines=doc.splitTextToSize(prefectText,pageWidth-65);doc.text(prefectLines,51,73);
  let y=73+prefectLines.length*5+8;doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('BIL.',15,y);doc.text('NAMA MURID',31,y);doc.text('KELAS',148,y);
  doc.setDrawColor(150,112,80);doc.line(15,y+3,pageWidth-15,y+3);y+=12;
  doc.setFont('helvetica','normal');doc.setFontSize(10);
  values.students.forEach((s,i)=>{
    const lines=doc.splitTextToSize(s.name,108);doc.text(String(i+1),15,y);doc.text(lines,31,y);doc.text(s.className,148,y);y+=Math.max(8,lines.length*5)+3;
    if(y>270){doc.addPage();y=22;}
  });
  doc.setFontSize(8);doc.setTextColor(105,87,69);doc.text('Dokumen rekod dalaman pengawas.',15,285);
  return doc;
}
$('#pdf-button').addEventListener('click',async()=>{
  const values=formValues();
  if(!form.reportValidity())return;
  try{const pdf=await createPdf(values);pdf.save('Rekod-Lewat-'+values.dorm+'-'+values.date+'.pdf');}
  catch(error){submitStatus.textContent=error.message;}
});

  form.elements.date.value=localDate();
  addPrefect();
addStudent();
form.addEventListener('submit',async event=>{
  event.preventDefault();submitStatus.textContent='';
  if(!form.reportValidity())return;
  const values=formValues();
  const button=$('#submit-button');button.disabled=true;button.textContent='Menghantar…';
  try{
    const pdf=await createPdf(values);
    const pdfBase64=pdf.output('datauristring').split(',')[1];
    const result=await api('submit-tardy',{method:'POST',body:JSON.stringify({...values,pdfBase64})});
    submitStatus.textContent=result.message||'Rekod berjaya disimpan.';
    await loadHistory();
  }catch(error){submitStatus.textContent=error.message;}
  finally{button.disabled=false;button.innerHTML='Hantar <span aria-hidden="true">→</span>';}
});

function renderHistory(){
  const query=$('#history-search').value.trim().toLocaleLowerCase();
  const filtered=records.filter(r=>[r.name,r.className,r.prefect,r.prefectLevel,r.date,readableDate(r.date),r.time].join(' ').toLocaleLowerCase().includes(query));
  $('#record-count').textContent=filtered.length+' rekod';historyList.replaceChildren();
  if(!filtered.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent=records.length?'Tiada rekod sepadan dengan carian.':'Belum ada rekod pelajar lewat.';historyList.append(empty);return;}
  filtered.slice(0,250).forEach(r=>{
    const row=document.createElement('article');row.className='history-item';
    const details=document.createElement('div');const name=document.createElement('strong');name.textContent=r.name+' · '+r.className;
    const meta=document.createElement('small');meta.textContent='Pengawas: '+r.prefect+' ('+r.prefectLevel+')';details.append(name,meta);
    const time=document.createElement('time');time.textContent=readableDate(r.date)+' · '+r.time;row.append(details,time);historyList.append(row);
  });
}
$('#history-search').addEventListener('input',renderHistory);
async function loadHistory(){
  historyList.textContent='Memuatkan rekod…';
  try{const data=await api('history?dorm='+encodeURIComponent(selectedDorm));records=data.records||[];renderHistory();}
  catch(error){historyList.textContent='Rekod tidak dapat dimuatkan: '+error.message;}
}
checkSession();

