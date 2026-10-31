'use strict';
const cloud={ready:false,revision:0,saving:false,pending:false,timer:null,message:'Saved on this device',baseSignature:'',conflict:null};
const META_KEY=KEY+'-account';
let cloudMeta={};try{cloudMeta=JSON.parse(localStorage.getItem(META_KEY)||'{}');}catch{}
function signature(value){return JSON.stringify(Object.fromEntries(Object.entries(value.years).map(([year,w])=>[year,Object.fromEntries(Object.entries(w).filter(([k])=>!['activeGoal','activeWeekly','activeReset','lastChapter','completed','bookPages','bookmarks','bookmarkPart'].includes(k)))])));}
function userHasNotes(value){return Object.values(value.years).some(w=>CHAPTERS.some((_,i)=>draft(i,w)));}
function rememberCloud(sig){cloud.baseSignature=sig;try{localStorage.setItem(META_KEY,JSON.stringify({revision:cloud.revision,signature:sig}));}catch{}cloudMeta={revision:cloud.revision,signature:sig};}
const deviceSave=save;
save=function(){deviceSave();if(cloud.ready&&!cloud.conflict&&signature(state)!==cloud.baseSignature){cloud.pending=true;clearTimeout(cloud.timer);cloud.timer=setTimeout(syncNow,1400);showSave();}};
showSave=function(){const status=$('#saved');if(!status)return;const label=storageError?'Couldn’t save on this device':cloud.conflict?'Two saved copies to choose from':cloud.saving||cloud.pending?'Saving to your account…':cloud.message;status.innerHTML=icon(storageError||cloud.conflict?'info':cloud.saving||cloud.pending?'save':'check')+label;status.classList.toggle('error',storageError||!!cloud.conflict);status.title=label;status.setAttribute('aria-label',label);const pageStatus=$('#pageSaved');if(pageStatus){pageStatus.textContent=storageError?'Not saved':cloud.saving||cloud.pending?'Saving…':'Saved';pageStatus.title=label;}};
async function requestJSON(url,options={}){const response=await fetch(url,{credentials:'same-origin',cache:'no-store',...options});let result;try{result=await response.json();}catch{throw Error('Your connection was interrupted. Please try again.');}if(!response.ok){const err=Error(result.error||'Please try again.');err.status=response.status;err.code=result.code;throw err;}return result;}
function holdRecovery(){try{localStorage.setItem(KEY+'-recovery-'+Date.now(),JSON.stringify(state));Object.keys(localStorage).filter(k=>k.startsWith(KEY+'-recovery-')).sort().slice(0,-5).forEach(k=>localStorage.removeItem(k));}catch{}}
function loadAccountCopy(content){state=content;Object.keys(state.years).forEach(year=>state.years[year]={...fresh(),...state.years[year]});if(!state.years[state.year])state.year=Number(Object.keys(state.years)[0]);deviceSave();render();}
function explainConflict(remote){cloud.conflict=remote;cloud.pending=false;showSave();if(!$('#cloudConflictBanner'))$('#main').insertAdjacentHTML('afterbegin',`<div id="cloudConflictBanner" class="storage-alert">Another device has a different saved copy. <button class="text-link" data-action="review-conflict">Choose which notes to continue with ${icon('arrow')}</button></div>`);if($('#dialog').open)return;dialog('You have two saved copies.','This device has notes that differ from the copy saved to your account. Neither copy has been replaced.',`<p class="dialog-description">Choose which one you want to keep working from. We’ll keep a recovery copy on this device before changing anything.</p><div class="conflict-actions"><button class="btn" data-action="use-account-copy">Use the account copy</button><button class="btn secondary" data-action="use-device-copy">Keep this device’s copy</button><button class="text-link" data-action="close-dialog">Decide later</button></div>`);}
async function connectAccount(){
 if(cloud.saving)return;
 const initialSignature=signature(state);
 try{
  const remote=await requestJSON('/api/workbook');cloud.revision=remote.revision;cloud.ready=true;cloud.message='Saved to your account';
  if(!remote.content){cloud.baseSignature='';cloud.pending=true;await syncNow();return;}
  if(!validStore(remote.content))throw Error('The account copy could not be read. Your device copy is safe.');
  const localSignature=signature(state),remoteSignature=signature(remote.content),locallyEditedDuringLoad=localSignature!==initialSignature;
  if(localSignature===remoteSignature){rememberCloud(localSignature);cloud.pending=false;showSave();return;}
  if(!locallyEditedDuringLoad&&(!userHasNotes(state)||cloudMeta.signature===localSignature)){holdRecovery();loadAccountCopy(remote.content);rememberCloud(remoteSignature);cloud.pending=false;showSave();return;}
  if(cloudMeta.revision===remote.revision&&cloudMeta.signature){cloud.baseSignature=remoteSignature;cloud.pending=true;await syncNow();return;}
  explainConflict(remote);
 }catch(error){cloud.ready=false;cloud.message=error.status===401?'Saved on this device · sign in to sync':'Saved on this device · waiting to sync';showSave();}
}
async function syncNow(){
 clearTimeout(cloud.timer);if(!cloud.ready||cloud.saving||cloud.conflict)return;
 const snapshot=JSON.parse(JSON.stringify(state)),sig=signature(snapshot);if(sig===cloud.baseSignature){cloud.pending=false;showSave();return;}
 cloud.saving=true;cloud.pending=false;showSave();
 try{const result=await requestJSON('/api/workbook',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:cloud.revision,content:snapshot})});cloud.revision=result.revision;rememberCloud(sig);cloud.message='Saved to your account';}
 catch(error){if(error.status===409){try{explainConflict(await requestJSON('/api/workbook'));}catch{cloud.ready=false;}}else{cloud.ready=false;cloud.message='Saved on this device · waiting to sync';}}
 finally{cloud.saving=false;showSave();if(cloud.ready&&!cloud.conflict&&signature(state)!==cloud.baseSignature){cloud.pending=true;cloud.timer=setTimeout(syncNow,1400);}}
}
async function historyDialog(){
 closeDrawer();dialog('Earlier versions of your notes','Each account save keeps an earlier version. You can look back before choosing to restore one.',`<p id="historyStatus" class="dialog-description" role="status">Finding your saved versions…</p><div id="historyVersions"></div>`);
 try{const result=await requestJSON('/api/history');if(!$('#historyVersions'))return;$('#historyStatus').textContent=result.versions.length?'Choose a saved version to see what’s inside.':'No earlier versions yet. They’ll appear after your notes have been saved to your account and changed.';$('#historyVersions').innerHTML=result.versions.map(v=>`<button class="history-row" data-version="${v.revision}"><span>${esc(new Date(v.updated_at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</span>${icon('arrow')}</button>`).join('');}
 catch(error){if($('#historyStatus'))$('#historyStatus').innerHTML=error.status===401?'Sign in with ChatGPT to save across devices and keep earlier versions. <a href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in</a>':esc(error.message);}
}
let historyCandidate=null;
document.addEventListener('click',async event=>{
 const action=event.target.closest('[data-action]')?.dataset.action;
 if(action==='review-conflict'&&cloud.conflict){explainConflict(cloud.conflict);return;}
 if(action==='history'){await historyDialog();return;}
 if(action==='use-account-copy'&&cloud.conflict){holdRecovery();const remote=cloud.conflict;cloud.conflict=null;$('#cloudConflictBanner')?.remove();cloud.revision=remote.revision;loadAccountCopy(remote.content);rememberCloud(signature(state));$('#dialog').close();showSave();toast('You’re working from your account copy.');}
 if(action==='use-device-copy'&&cloud.conflict){holdRecovery();cloud.revision=cloud.conflict.revision;cloud.conflict=null;$('#cloudConflictBanner')?.remove();cloud.baseSignature='';$('#dialog').close();await syncNow();toast('This device’s notes have been kept.');}
 if(action==='restore-version'&&historyCandidate){holdRecovery();loadAccountCopy(historyCandidate.content);$('#dialog').close();cloud.baseSignature='';cloud.pending=true;await syncNow();toast('Earlier notes restored. Your newer copy stays in saved versions.');historyCandidate=null;}
 const version=event.target.closest('[data-version]');if(version){try{const result=await requestJSON('/api/history/'+version.dataset.version);historyCandidate=result;const years=Object.keys(result.content.years).join(', ');$('#dialog').close();dialog('Return to these notes?',`Saved ${new Date(result.updatedAt).toLocaleString('en-GB')}. Workbooks included: ${years}.`,`<p class="dialog-description">Restoring this version will replace your current workbook answers. Your current account copy will remain in earlier versions.</p><div class="reading-preview">${Object.values(result.content.years).flatMap(w=>w.goals.map(g=>g.canvas?.[0]).filter(Boolean)).map(name=>`<p>${esc(name)}</p>`).join('')||'<p>No named goals in this version.</p>'}</div><div class="conflict-actions"><button class="btn" data-action="restore-version">Restore these notes</button><button class="btn secondary" data-action="close-dialog">Keep my current notes</button></div>`);}catch(error){toast(error.message);}}
});
window.addEventListener('online',connectAccount);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!cloud.saving){if(cloud.pending)syncNow();else connectAccount();}});
connectAccount();
