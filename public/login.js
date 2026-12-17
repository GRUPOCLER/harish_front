'use strict';
const field=id=>document.getElementById(id);
field('form').onsubmit=async e=>{
  e.preventDefault();field('error').textContent='';field('submit').disabled=true;
  try{
    const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:field('username').value,password:field('password').value})});
    if(r.ok)return location.replace('/');
    const d=await r.json().catch(()=>({}));field('error').textContent=typeof d.detail==='string'?d.detail:'Unable to sign in. Try again in a moment.';field('password').select();
  }catch{field('error').textContent='No connection. Try again in a moment.'}
  field('submit').disabled=false;
};
