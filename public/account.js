'use strict';
// Account menu for everyone; data editor, change history and users for the administrator.
// The server enforces every permission: hiding these pages is only for convenience.
let me, editTicker='WALMEX', editYear=2025;
const ADMIN_PAGES=['Data editor','Change history','Users'];
async function api(method,path,body){
  const r=await fetch('/api'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  if(r.status===401){location.replace('/login');throw Error('Signed out')}
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:Array.isArray(d.detail)?d.detail.map(e=>e.loc.slice(1).join(' ')+': '+e.msg).join('. '):'The server could not complete the request.');
  return d;
}
function toast(text){document.getElementById('toast')?.remove();const t=document.createElement('div');t.id='toast';t.role='status';t.textContent=text;document.body.append(t);setTimeout(()=>t.remove(),4500)}
const when=v=>v?new Date(v).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'}):'Never';
const input=(id,label,attrs='')=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" '+attrs+'></div>';
// Opens a form dialog. `run` gets the form; a thrown error stays visible in the dialog.
function ask(title,html,action,run,danger){
  const d=document.createElement('dialog');
  d.innerHTML='<h2>'+esc(title)+'</h2><form>'+html+'<p class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary">Cancel</button><button class="'+(danger?'danger':'primary')+'">'+esc(action)+'</button></div></form>';
  document.body.append(d);d.onclose=()=>d.remove();d.querySelector('.dialog-actions .secondary').onclick=()=>d.close();
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=e.submitter||d.querySelector('.dialog-actions button:last-child');b.disabled=true;try{await run(d);d.close()}catch(x){d.querySelector('.form-error').textContent=x.message}b.disabled=false};
  d.showModal();return d;
}
const PASSWORD='type="password" minlength="10" maxlength="200" required autocomplete="new-password"';
function accountMenu(){
  const d=ask('Change password',input('pCurrent','Current password','type="password" required autocomplete="current-password"')+input('pNew','New password (at least 10 characters)',PASSWORD)+input('pAgain','Repeat new password',PASSWORD),'Save password',async()=>{
    if(el('pNew').value!==el('pAgain').value)throw Error('The new passwords do not match.');
    await api('POST','/password',{current:el('pCurrent').value,new:el('pNew').value});toast('Password changed.')});
  return d;
}
function setupHeader(){
  const box=document.querySelector('.headright');
  box.insertAdjacentHTML('beforeend','<button class="secondary account" id="account" title="Change password">'+esc(me.username)+'<span class="who"> · '+(me.role==='admin'?'Administrator':'Viewer')+'</span></button><button class="secondary" id="signout">Sign out</button>');
  el('account').onclick=accountMenu;
  el('signout').onclick=async()=>{await api('POST','/logout');location.replace('/login')};
}

// ---- Users ----
async function usersPage(){
  el('main').innerHTML=heading('Users','One administrator edits the data. Every other account can only view and export.')+'<section class="card" style="margin-bottom:16px"><h2>Add a viewer</h2><form id="newUser"><div class="form-grid">'+input('uUser','Username','required minlength="2" maxlength="60" pattern="[A-Za-z0-9._@\\-]+" title="Letters, numbers, dot, dash, underscore or @" autocomplete="off" autocapitalize="none"')+input('uName','Full name','maxlength="120" autocomplete="off"')+input('uPass','Initial password (at least 10 characters)',PASSWORD)+'</div><p class="form-error" id="uError" role="alert"></p><button class="primary">Add viewer</button></form></section><section class="card"><h2>Accounts</h2><div id="uList"><p class="caption">Loading…</p></div></section>';
  el('newUser').onsubmit=async e=>{e.preventDefault();el('uError').textContent='';try{await api('POST','/users',{username:el('uUser').value,name:el('uName').value,password:el('uPass').value});toast('Viewer added.');e.target.reset();list()}catch(x){el('uError').textContent=x.message}};
  async function list(){
    const rows=await api('GET','/users');if(tab!=='Users')return;
    el('uList').innerHTML='<div class="tablewrap"><table class="left"><thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Access</th><th>Last sign-in</th><th></th></tr></thead><tbody>'+rows.map(u=>'<tr><td><b>'+esc(u.username)+'</b></td><td>'+esc(u.name||'—')+'</td><td>'+(u.role==='admin'?'Administrator':'Viewer')+'</td><td><span class="pill '+(u.active?'':'missing')+'">'+(u.active?'Active':'Blocked')+'</span></td><td>'+when(u.last_login)+'</td><td>'+(u.role==='admin'?'':'<div class="row-actions"><button class="secondary" data-act="password" data-id="'+u.id+'">Reset password</button><button class="secondary" data-act="access" data-id="'+u.id+'">'+(u.active?'Block':'Unblock')+'</button><button class="danger" data-act="delete" data-id="'+u.id+'">Delete</button></div>')+'</td></tr>').join('')+'</tbody></table></div>';
    el('uList').querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{
      const u=rows.find(x=>x.id===Number(b.dataset.id)),url='/users/'+u.id;
      if(b.dataset.act==='password')ask('Reset password · '+u.username,input('rPass','New password (at least 10 characters)',PASSWORD),'Save password',async()=>{await api('PATCH',url,{password:el('rPass').value});toast('Password reset. Open sessions were closed.')});
      if(b.dataset.act==='access'){try{await api('PATCH',url,{active:!u.active});toast(u.active?'Access blocked.':'Access restored.');list()}catch(x){toast(x.message)}}
      if(b.dataset.act==='delete')ask('Delete '+u.username+'?','<p>The account loses access immediately. This cannot be undone.</p>','Delete user',async()=>{await api('DELETE',url);toast('User deleted.');list()},true);
    });
  }
  list().catch(x=>{el('uList').innerHTML='<p class="form-error">'+esc(x.message)+'</p>'});
}

// ---- Change history ----
async function changesPage(){
  el('main').innerHTML=heading('Change history','Every edit to figures and accounts · latest 500 changes')+'<section class="card"><div id="cList"><p class="caption">Loading…</p></div></section>';
  try{
    const rows=await api('GET','/changes');if(tab!=='Change history')return;
    const value=(r,v)=>v===null?'—':/^User /.test(r.subject)||isNaN(v)?v:inputDisplay({key:r.field,value:Number(v)},'').replace(/ +M$/,' M');
    el('cList').innerHTML=rows.length?'<div class="tablewrap" style="margin-top:-22px"><table class="left"><thead><tr><th>Date</th><th>User</th><th>Record</th><th>Field</th><th>Before</th><th>After</th><th>Reason and source</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+when(r.at)+'</td><td>'+esc(r.username)+'</td><td><b>'+esc(r.subject)+'</b></td><td>'+esc(names[r.field]||r.field)+'</td><td>'+esc(value(r,r.before))+'</td><td>'+esc(value(r,r.after))+'</td><td class="wrap">'+esc(r.reason||'—')+'</td></tr>').join('')+'</tbody></table></div>':'<p>No changes yet.</p>';
  }catch(x){el('cList').innerHTML='<p class="form-error">'+esc(x.message)+'</p>'}
}

// ---- Data editor ----
const editScale=k=>['risk_free','erp','country_risk_premium'].includes(k)?100:['beta','apply_crp'].includes(k)?1:1e-6;
const editShown=(k,v)=>String(Number((v*editScale(k)).toPrecision(15)));
const editStored=(k,v)=>editScale(k)===1e-6?Math.round(v*1e6):Number((v/editScale(k)).toPrecision(15));
const editUnit=(k,c)=>editScale(k)===100?'%':k==='beta'?'ratio':k==='apply_crp'?'0 or 1':c+' millions';
function editRecord(){
  const r=db.results.find(x=>x.ticker===editTicker&&x.year===editYear);
  if(r)return{r,financial:r.inputs.financial,market:r.inputs.market,result:r};
  const h=historical().find(x=>x.ticker===editTicker&&x.year===editYear);
  return h&&{r:h,financial:h.financial,market:h.market_inputs,result:h.candidate_eva};
}
async function reloadData(){
  const [a,b]=await Promise.all(['data.json','historical.json'].map(f=>fetch(f).then(r=>{if(!r.ok)throw Error('The change was saved, but the page could not refresh. Reload it.');return r.json()})));
  db=a;historicalData=b;scenario=null;
}
function editorPage(){
  if(!historicalData){el('main').innerHTML=heading('Data editor','Loading…');return}
  const years=[...historical().filter(x=>x.ticker===editTicker).map(x=>x.year),...db.results.filter(x=>x.ticker===editTicker).map(x=>x.year)].sort();
  if(!years.includes(editYear))editYear=years.at(-1);
  const {r,financial,market,result}=editRecord();
  const table=(title,group,keys,records)=>'<section class="card" style="margin-bottom:16px"><h2>'+title+'</h2><div class="tablewrap"><table class="edit-table"><thead><tr><th>Input</th><th>Unit</th><th>Current value</th><th>New value</th></tr></thead><tbody>'+keys.map(k=>'<tr><td>'+esc(names[k])+'</td><td>'+editUnit(k,r.currency)+'</td><td>'+Number(editShown(k,records[k].value)).toLocaleString('en-US',{maximumFractionDigits:6})+'</td><td><input type="number" step="any" aria-label="New value for '+esc(names[k])+'" data-group="'+group+'" data-key="'+k+'" value="'+editShown(k,records[k].value)+'"></td></tr>').join('')+'</tbody></table></div></section>';
  el('main').innerHTML=heading('Data editor','Change the inputs of a company-year. EVA, WACC, returns and CSV exports are recalculated from the database.')+'<div class="filters">'+select('eTicker','Company',tickers(),editTicker)+select('eYear','Fiscal year',years,editYear)+'<button class="danger" id="eRestore">Restore original figures</button></div>'+
    '<div class="notice"><b>'+esc(r.name)+' · FY'+r.year+'</b> · Fiscal close '+esc(r.period_end)+' · '+esc(r.status)+'</div>'+
    metrics([['EVA ('+r.currency+' M)',money(result.eva),statusColor(result.eva),'Saved value'],['RONA',percent(result.rona),'','Return on net assets'],['WACC',percent(result.wacc),'','Weighted cost of capital'],['Balance difference',fmt(result.balance_difference/1e6,3),'','Investment − funding, '+r.currency+' M']])+
    table('Financial statement inputs','financial',hkeys,financial)+table('Market inputs','market',mkeys,market)+
    '<section class="card"><h2>Save changes</h2><form id="eForm"><div class="form-grid" style="grid-template-columns:1fr 1fr">'+input('eSource','Source (document, page or link)','required maxlength="500"')+input('eReason','Reason for the change','required maxlength="1000"')+'</div><p class="caption" id="ePreview">Edit a value to see its effect on EVA.</p><p class="form-error" id="eError" role="alert"></p><button class="primary" id="eSave" disabled>Save and recalculate</button></form></section>';
  const inputs=[...document.querySelectorAll('[data-group]')];let timer,version=0;
  const changed=()=>{const b={financial:{},market:{}};for(const i of inputs){const k=i.dataset.key,old=(i.dataset.group==='financial'?financial:market)[k].value,diff=i.value!==editShown(k,old);i.classList.toggle('changed',diff);if(!diff)continue;if(i.value===''||!Number.isFinite(Number(i.value)))throw Error('Enter a number for '+names[k]+'.');b[i.dataset.group][k]=editStored(k,Number(i.value))}return b};
  const size=b=>Object.keys(b.financial).length+Object.keys(b.market).length;
  const path='/records/'+encodeURIComponent(editTicker)+'/'+editYear;
  inputs.forEach(i=>i.oninput=()=>{clearTimeout(timer);const v=++version;el('eSave').disabled=true;timer=setTimeout(async()=>{
    el('eError').textContent='';el('ePreview').textContent='Edit a value to see its effect on EVA.';
    try{const b=changed();if(!size(b))return;const p=await api('PUT',path,{...b,preview:true});if(v!==version||!el('eSave'))return;
      el('ePreview').innerHTML='<b>'+size(b)+' change(s).</b> EVA '+money(p.before)+' → <b class="'+statusColor(p.after)+'">'+money(p.after)+'</b> '+p.currency+' M · RONA '+percent(p.rona)+' · WACC '+percent(p.wacc)+' · Balance difference '+fmt(p.balance_difference/1e6,3)+' M';el('eSave').disabled=false;
    }catch(x){if(v===version&&el('eError'))el('eError').textContent=x.message}},300)});
  el('eForm').onsubmit=async e=>{e.preventDefault();el('eSave').disabled=true;try{await api('PUT',path,{...changed(),source:el('eSource').value,reason:el('eReason').value});await reloadData();toast('Saved. '+editTicker+' FY'+editYear+' was recalculated.');if(tab==='Data editor'){render();window.scrollTo(0,0)}}catch(x){el('eError').textContent=x.message;el('eSave').disabled=false}};
  el('eTicker').onchange=e=>{editTicker=e.target.value;render()};el('eYear').onchange=e=>{editYear=Number(e.target.value);render()};
  el('eRestore').onclick=()=>ask('Restore '+editTicker+' FY'+editYear+'?','<p>All edited inputs return to the original figures. The change history is kept.</p>','Restore',async()=>{await api('POST',path+'/restore');await reloadData();toast('Original figures restored.');render()},true);
}

const previousAccountRender=render;
render=function(){
  if(ADMIN_PAGES.includes(tab)){const dl=el('download');dl.href='exports/IPADE_EVA_Results_2021_2026.csv';dl.download='IPADE_EVA_Results_2021_2026.csv';dl.textContent='Export all CSV';el('openCsv').href=dl.href;renderNav();({'Data editor':editorPage,'Change history':changesPage,Users:usersPage})[tab]();return}
  previousAccountRender();
  if(tab==='Data sources')document.querySelector('#main .notice').textContent='Figures are stored in this app’s database and only the administrator can edit them. Live connectors run in the separate Python platform.';
};
api('GET','/me').then(u=>{me=u;setupHeader();if(me.role==='admin'){pages.push(['Data editor','✎'],['Change history','↺'],['Users','◉']);if(db)renderNav()}}).catch(e=>console.error(e));
