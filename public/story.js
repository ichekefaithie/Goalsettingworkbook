'use strict';
// Reading is a presentation of the original data, never a generated rewrite.
let editingBookPage=false;
let renderedEdition=state.year;
const filled=v=>typeof v==='number'?Number.isFinite(v):typeof v==='string'&&v.trim().length>0;
function pageEntries(d,w=workbook()){
 const entry=(label,path)=>({label,value:get(w,path),path});
 if(d.type==='answer')return [entry(d.label,d.path)];
 if(d.type==='baseline')return w.baseline.flatMap((r,n)=>filled(r.goal)?[{label:r.goal,value:r.status||'',path:`baseline.${n}.goal`,lead:true}]:[]);
 if(d.type==='domain')return ['satisfaction','importance','change'].map((k,n)=>entry(['Satisfaction','Importance','One desired change'][n],`domains.${d.domain}.${k}`));
 if(d.type==='priorities')return [0,1,2].map(n=>entry(`Priority ${n+1}`,`priorities.${n}`));
 if(d.type==='quarter')return ['Milestone / deliverable','Evidence of completion','Risks / dependencies'].map((label,n)=>entry(label,`goals.${activeGoal(w)}.milestones.${d.quarter}.${n}`));
 if(d.type==='scoreboard')return w.scoreboard.filter(r=>filled(r.measure)).map(r=>({label:r.measure,value:[r.target&&`Target: ${r.target}`,r.current&&`Current: ${r.current}`,r.status,r.adjustment&&`Next adjustment: ${r.adjustment}`,r.date&&niceDate(r.date)].filter(Boolean).join('\n'),lead:true}));
 return [];
}
function pageHasWriting(d,w=workbook()){return pageEntries(d,w).some(e=>e.lead||filled(e.value));}
function pageIsWritten(d,w=workbook()){
 if(['foldout','new-goal','new-review'].includes(d.type))return false;
 if(d.type==='baseline')return w.baseline.some(r=>filled(r.goal))&&w.baseline.filter(r=>filled(r.goal)).every(r=>filled(r.status));
 if(d.type==='scoreboard')return w.scoreboard.some(r=>filled(r.measure))&&w.scoreboard.filter(r=>filled(r.measure)).every(r=>filled(r.target));
 if(d.type==='quarter')return pageEntries(d,w).slice(0,2).every(e=>filled(e.value));
 return pageEntries(d,w).length>0&&pageEntries(d,w).every(e=>filled(e.value));
}
function unitCopies(unit,w){
 if([3,4,5].includes(unit))return w.goals.map(g=>({...w,activeGoal:g.id}));
 if(unit===7||unit===8){const key=unit===7?'weekly':'resets',active=unit===7?'activeWeekly':'activeReset';return w[key].map(r=>({...w,[active]:r.id}));}
 return [w];
}
function unitWritten(unit,w){const copies=unitCopies(unit,w);return copies.length>0&&copies.every(copy=>bookPagesFor(unit,copy).filter(d=>d.type!=='foldout').every(d=>pageIsWritten(d,copy)));}
function partStatus(part,w=workbook()){
 const units=BOOK_CHAPTERS[part].units;
 // Recurring reviews complete individually; they never close the annual chapter.
 const core=part===3?[9,10]:units;
 if(core.every(unit=>unitWritten(unit,w)))return part===3?'Plans written':'Written';
 return units.some(unit=>unitCopies(unit,w).some(copy=>bookPagesFor(unit,copy).some(d=>pageHasWriting(d,copy))))?'Taking shape':'';
}
function readingTitle(d){const titles={'reflection.0':'What helped me','reflection.1':'What got in the way','reflection.2':'What I learned about myself','reflection.3':'What I’ll carry forward','purpose.0':`My values for ${state.year}`,'purpose.1':'My contribution','purpose.2':'Who I’m becoming','purpose.3':'My boundaries','purpose.4':'My current season'};return titles[d.path]||d.label;}
function prose(value){return String(value??'').trim().split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${esc(p).replaceAll('\n','<br>')}</p>`).join('');}
function readingBody(d,w=workbook()){
 const entries=pageEntries(d,w).filter(e=>e.lead||filled(e.value));
 if(d.type==='answer')return `<div class="story-prose ${String(entries[0]?.value||'').length<130?'short-passage':''}">${prose(entries[0]?.value)}</div>`;
 if(d.type==='priorities')return `<ol class="story-priorities">${entries.map(e=>`<li>${esc(e.value)}</li>`).join('')}</ol>`;
 return `<div class="story-records">${entries.map(e=>`<section><h3>${esc(e.label)}</h3><div class="story-prose">${prose(d.type==='domain'&&typeof e.value==='number'?e.value+' / 10':e.value)}</div></section>`).join('')}</div>`;
}
function rememberPlace(unit){const w=workbook(),part=chapterFor(unit);w.bookmarks||={};w.bookmarks[part]={unit,page:pageIndex(unit),goal:w.activeGoal,weekly:w.activeWeekly,reset:w.activeReset};w.bookmarkPart=part;}
function validBookmark(part,w=workbook()){const b=w.bookmarks?.[part];return b&&BOOK_CHAPTERS[part]?.units.includes(b.unit)?b:null;}
function resumePart(part){const b=validBookmark(part);if(!b){openOriginalPart(part);return;}const w=workbook();if(w.goals.some(g=>g.id===b.goal))w.activeGoal=b.goal;if(w.weekly.some(r=>r.id===b.weekly))w.activeWeekly=b.weekly;if(w.resets.some(r=>r.id===b.reset))w.activeReset=b.reset;pagesFor()[b.unit]=Math.min(Math.max(0,Number(b.page)||0),bookPagesFor(b.unit,w).length-1);go(b.unit);}
const openOriginalPart=openPart;openPart=resumePart;
const storyBaseGo=go;
go=function(value,focus=true){if(typeof route==='number'&&Number(renderedEdition)===Number(state.year))rememberPlace(route);editingBookPage=false;if(value==='story'){save();route='story';closeDrawer();render();history.replaceState(null,'','#read');window.scrollTo({top:0,behavior:'instant'});if(focus)$('#main').focus({preventScroll:true});return;}storyBaseGo(value,focus);if(typeof route==='number'){rememberPlace(route);save();}};
const storyBaseChapter=chapter;
chapter=function(unit){const w=workbook(),pages=bookPagesFor(unit,w),index=Math.min(pageIndex(unit),pages.length-1),d=pages[index],part=chapterFor(unit),written=pageHasWriting(d,w);if(!written||editingBookPage){let html=storyBaseChapter(unit);return html.replace('<div class="page-save-row">',`<div class="finish-writing"><button class="text-action" data-story-action="finish">${icon('check')}Done writing</button></div><div class="page-save-row">`);}
 return `<article class="book-page reading-page ${BOOK_CHAPTERS[part].color}"><span class="ribbon" aria-hidden="true"></span><header class="chapter-heading"><h1><button data-action="chapter-menu" aria-label="Explore pages in ${BOOK_CHAPTERS[part].title}">${BOOK_CHAPTERS[part].title}${icon('chevron')}</button></h1><span class="folio-number">${String(part+1).padStart(2,'0')}</span></header>${bookToolbar(unit,d,w)}<section class="finished-page"><div class="reading-actions"><span>${pageIsWritten(d,w)?'Written':'Taking shape'}</span><button class="text-action" data-story-action="edit">Edit</button></div><h2>${esc(readingTitle(d))}</h2>${readingBody(d,w)}<div class="page-save-row"><span id="pageSaved" role="status">Saved</span></div></section>${bookFooter(unit,index,pages.length)}</article>`;
};
const storyBaseContents=bookContents;
bookContents=function(){const w=workbook();let html=storyBaseContents();const part=Number(w.bookmarkPart),b=validBookmark(part,w);if(b){const d=bookPagesFor(b.unit,w)[Math.min(b.page,bookPagesFor(b.unit,w).length-1)];html=html.replace('<div class="chapter-leaves">',`<button class="resume-bookmark" data-resume-part="${part}"><span class="bookmark-tab" aria-hidden="true"></span><span><small>Your bookmark · ${esc(BOOK_CHAPTERS[part].title)}</small><strong>Continue where you left off</strong><span>${esc(d.label)}</span></span>${icon('arrow')}</button><div class="chapter-leaves">`);}
 html=html.replace(/data-book-part="(\d)"/g,(match,i)=>`${match} aria-label="${BOOK_CHAPTERS[i].title}${partStatus(Number(i),w)?', '+partStatus(Number(i),w):''}"`);
 html=html.replace(/<strong>(Looking back|Purpose and values|My goals|The year ahead)<\/strong>/g,(match,title)=>{const i=BOOK_CHAPTERS.findIndex(c=>c.title===title),status=partStatus(i,w);return match+(status?`<small class="chapter-state">${status==='Written'?icon('check'):''}${status}</small>`:'');});
 return html.replace('<button class="library-link"',`<button class="read-book-link" data-story-action="read">${icon('book')}Read my book${icon('arrow')}</button><button class="library-link"`);
};
const storyBaseHome=home;
home=function(){return storyBaseHome().replace('<button class="contents-link" data-nav="contents">',`<button class="contents-link read-cover-link" data-story-action="read">Read my book</button><button class="contents-link" data-nav="contents">`);};
function storyGroup(unit,copy){const pages=bookPagesFor(unit,copy),pieces=pages.map((d,page)=>pageHasWriting(d,copy)?`<section class="story-passage ${d.type==='answer'&&d.path?.startsWith('purpose.0')?'values-passage':''}"><div class="passage-heading"><h3>${esc(readingTitle(d))}</h3><button class="text-action" data-story-edit="${unit}" data-story-page="${page}" data-goal="${esc(copy.activeGoal)}" data-review="${esc(unit===7?copy.activeWeekly:copy.activeReset)}">Edit</button></div>${readingBody(d,copy)}</section>`:'').join('');if(!pieces)return '';
 let title=UNIT_TITLES[unit],meta='';if([3,4,5].includes(unit))meta=copy.goals[activeGoal(copy)]?.canvas?.[0]||'Untitled goal';if(unit===7||unit===8){const key=unit===7?'weekly':'resets',active=unit===7?copy.activeWeekly:copy.activeReset,r=copy[key].find(r=>r.id===active);meta=[r?.title,r?.date&&niceDate(r.date)].filter(Boolean).join(' · ');}
 return `<section class="story-unit ${unit===2?'single-unit':''}"><header><h2>${esc(title)}</h2>${meta?`<p>${esc(meta)}</p>`:''}${unit===7||unit===8?`<span class="chapter-state">${pages.every(d=>pageIsWritten(d,copy))?'Review written':'Taking shape'}</span>`:''}</header>${pieces}</section>`;
}
function readMyBook(){const w=workbook();const parts=BOOK_CHAPTERS.map((c,part)=>({c,part,body:c.units.map(unit=>unitCopies(unit,w).map(copy=>storyGroup(unit,copy)).join('')).join('')})).filter(p=>p.body);return `<div class="story-reader"><header class="reader-title"><img src="/assets/botanical.webp" alt=""><h1>The book of my life</h1><p>${state.year} edition</p><div class="reader-tools"><button class="text-action" data-nav="contents">${icon('left')}Keep writing</button><button class="text-action" data-action="story-download">Download ${icon('download')}</button></div></header>${parts.length?`<nav class="reader-contents" aria-label="Chapters in your book">${parts.map(p=>`<button data-story-scroll="story-part-${p.part}">${p.c.title}${icon('arrow')}</button>`).join('')}</nav>${parts.map(({c,part,body})=>`<article class="story-chapter ${c.color}" id="story-part-${part}"><header class="story-opening"><span class="folio-number">${String(part+1).padStart(2,'0')}</span><h1>${c.title}</h1><span class="chapter-state">${partStatus(part,w)}</span><img src="/assets/botanical.webp" alt=""></header>${body}<footer><button class="text-action" data-resume-part="${part}">Keep writing this chapter ${icon('arrow')}</button></footer></article>`).join('')}`:`<section class="reader-empty"><h2>Your first words belong here.</h2><p>As you write, your reflections and plans will become the pages of this book.</p><button class="book-primary" data-nav="0">Begin writing ${icon('arrow')}</button></section>`}</div>`;}
const storyBaseRender=render;
render=function(){if(route!=='story'){storyBaseRender();return;}sidebar();document.body.classList.add('inside-book');document.body.classList.add('reading-book');document.body.classList.remove('contents-open');$('.breadcrumb').dataset.nav='contents';$('.breadcrumb').innerHTML=icon('left')+'<span>Chapters</span>';$('.breadcrumb').setAttribute('aria-label','Chapters');$('#exportButton').innerHTML=icon('download')+'<span>Download</span>';$('#main').innerHTML=readMyBook();showSave();};
// Clear the reader-only class whenever leaving the volume.
const storyRender=render;render=function(){renderedEdition=state.year;document.body.classList.toggle('reading-book',route==='story');storyRender();};
document.addEventListener('click',event=>{
 const resume=event.target.closest('[data-resume-part]');if(resume){resumePart(Number(resume.dataset.resumePart));return;}
 const edit=event.target.closest('[data-story-edit]');if(edit){const unit=Number(edit.dataset.storyEdit),w=workbook();if([3,4,5].includes(unit))w.activeGoal=edit.dataset.goal;if(unit===7)w.activeWeekly=edit.dataset.review;if(unit===8)w.activeReset=edit.dataset.review;pagesFor()[unit]=Number(edit.dataset.storyPage);go(unit);editingBookPage=true;render();$('#main').focus({preventScroll:true});return;}
 const scroll=event.target.closest('[data-story-scroll]');if(scroll){document.getElementById(scroll.dataset.storyScroll)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
 const action=event.target.closest('[data-story-action]')?.dataset.storyAction;
 if(action==='read')go('story');
 if(action==='edit'){editingBookPage=true;render();$('#main .page-writing, #main input')?.focus();}
 if(action==='finish'){save();const pages=bookPagesFor(route),d=pages[Math.min(pageIndex(route),pages.length-1)];if(!pageHasWriting(d)){go('contents');return;}editingBookPage=false;render();$('#main').focus({preventScroll:true});}
 if(event.target.closest('[data-action="story-download"]'))$('#exportButton').click();
},false);
// Restore bookmark before the older resume handler receives the click.
document.addEventListener('click',event=>{if(event.target.closest('[data-action="resume-book"]')&&validBookmark(Number(workbook().bookmarkPart))){event.stopImmediatePropagation();resumePart(Number(workbook().bookmarkPart));}},true);
window.addEventListener('hashchange',()=>{if(location.hash==='#read'&&route!=='story')go('story');});
if(location.hash==='#read')route='story';render();
