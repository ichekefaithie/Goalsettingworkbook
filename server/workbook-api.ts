type Bindings = { DB?: D1Database; BUCKET?: R2Bucket };
const json = (data:unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function validContent(value:any){
  if(!value||value.version!==1||!value.years||Array.isArray(value.years)||!Object.keys(value.years).length)return false;
  return Object.entries(value.years).every(([year,w]:[string,any])=>/^\d{4}$/.test(year)&&w&&typeof w==='object'&&Array.isArray(w.goals)&&Array.isArray(w.domains)&&w.domains.length===7&&Array.isArray(w.weekly)&&Array.isArray(w.resets));
}
export async function workbookAPI(request:Request,env:Bindings):Promise<Response>{
  const user=request.headers.get('oai-authenticated-user-id');
  if(!user)return json({error:'Sign in with ChatGPT to save across devices.',code:'sign_in_required'},401);
  const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');
  if(!['GET','HEAD'].includes(request.method)&&request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({error:'Please reopen the workbook and try again.'},403);
  try{
    if(path==='/api/workbook'){
      if(!env.DB)return json({error:'Account saving is temporarily unavailable.'},503);
      const current=await env.DB.prepare('SELECT content, revision, updated_at FROM user_workbooks WHERE user_id = ?').bind(user).first<{content:string;revision:number;updated_at:string}>();
      if(request.method==='GET')return json({content:current?JSON.parse(current.content):null,revision:current?.revision||0,updatedAt:current?.updated_at||null});
      if(request.method!=='PUT')return json({error:'Method not allowed.'},405);
      const raw=await request.text();if(raw.length>2_000_000)return json({error:'This workbook is too large to sync. Download a backup to keep your answers.'},413);
      let payload:any;try{payload=JSON.parse(raw,(key,value)=>{if(['__proto__','prototype','constructor'].includes(key))throw Error();return value;});}catch{return json({error:'The workbook could not be read.'},400);}
      if(!validContent(payload.content)||!Number.isInteger(payload.revision)||payload.revision<0)return json({error:'The workbook could not be saved. Please reload and try again.'},400);
      const content=JSON.stringify(payload.content),now=new Date().toISOString();let revision=0;
      if(payload.revision===0){
        const result=await env.DB.prepare('INSERT OR IGNORE INTO user_workbooks (user_id, content, revision, updated_at) VALUES (?, ?, 1, ?)').bind(user,content,now).run();
        if(result.meta.changes!==1)return json({error:'A newer copy is saved on another device.',code:'conflict'},409);revision=1;
      }else{
        const result=await env.DB.batch([
          env.DB.prepare('INSERT OR IGNORE INTO workbook_history (user_id, revision, content, updated_at) SELECT user_id, revision, content, updated_at FROM user_workbooks WHERE user_id = ? AND revision = ?').bind(user,payload.revision),
          env.DB.prepare('UPDATE user_workbooks SET content = ?, revision = revision + 1, updated_at = ? WHERE user_id = ? AND revision = ? RETURNING revision').bind(content,now,user,payload.revision),
          env.DB.prepare('DELETE FROM workbook_history WHERE user_id = ? AND revision NOT IN (SELECT revision FROM workbook_history WHERE user_id = ? ORDER BY revision DESC LIMIT 20)').bind(user,user)
        ]);
        revision=(result[1].results[0] as any)?.revision||0;
        if(!revision)return json({error:'A newer copy is saved on another device.',code:'conflict'},409);
      }
      return json({revision,updatedAt:now});
    }
    if(path==='/api/history'&&request.method==='GET'){
      if(!env.DB)return json({error:'Saved versions are temporarily unavailable.'},503);
      const rows=await env.DB.prepare('SELECT revision, updated_at FROM workbook_history WHERE user_id = ? ORDER BY revision DESC LIMIT 20').bind(user).all();return json({versions:rows.results});
    }
    if(/^\/api\/history\/\d+$/.test(path)&&request.method==='GET'){
      if(!env.DB)return json({error:'Saved versions are temporarily unavailable.'},503);
      const row=await env.DB.prepare('SELECT content, revision, updated_at FROM workbook_history WHERE user_id = ? AND revision = ?').bind(user,Number(path.split('/').at(-1))).first<{content:string;revision:number;updated_at:string}>();
      return row?json({content:JSON.parse(row.content),revision:row.revision,updatedAt:row.updated_at}):json({error:'This saved version is no longer available.'},404);
    }
    if(path==='/api/exports'&&request.method==='POST'){
      if(!env.BUCKET)return json({error:'File downloads are temporarily unavailable. Please try again shortly.'},503);
      const format=url.searchParams.get('format'),year=url.searchParams.get('year');
      if(!['pdf','docx','json','html'].includes(format||'')||!/^\d{4}$/.test(year||''))return json({error:'Choose PDF or Word to download your workbook.'},400);
      const bytes=await request.arrayBuffer();if(bytes.byteLength>8_000_000)return json({error:'This file is too large. Try exporting answered questions only.'},413);
      const prefix=new Uint8Array(bytes.slice(0,5));if((format==='pdf'&&String.fromCharCode(...prefix)!=='%PDF-')||(format==='docx'&&(prefix[0]!==80||prefix[1]!==75)))return json({error:'The document could not be prepared. Please try again.'},400);
      if(format==='json'){try{if(!validContent(JSON.parse(new TextDecoder().decode(bytes))))return json({error:'The backup could not be read.'},400);}catch{return json({error:'The backup could not be read.'},400);}}
      const id=crypto.randomUUID(),name=format==='json'?'365-workbook-all-years-backup.json':`My-${year}-Goal-Workbook.${format}`,key=`exports/${encodeURIComponent(user)}/${id}.${format}`;
      await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:format==='pdf'?'application/pdf':format==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':format==='json'?'application/json':'application/octet-stream',contentDisposition:`attachment; filename="${name}"`},customMetadata:{filename:name,createdAt:new Date().toISOString()}});
      return json({url:`/api/exports/${id}?format=${format}`,name});
    }
    if(/^\/api\/exports\/[a-f0-9-]{36}$/.test(path)&&['GET','HEAD'].includes(request.method)){
      if(!env.BUCKET)return json({error:'File downloads are temporarily unavailable.'},503);
      const format=url.searchParams.get('format');if(!['pdf','docx','json','html'].includes(format||''))return json({error:'File not found.'},404);
      const file=await env.BUCKET.get(`exports/${encodeURIComponent(user)}/${path.split('/').at(-1)}.${format}`);if(!file)return json({error:'This file is no longer available. Prepare a new copy from your workbook.'},404);
      const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});file.writeHttpMetadata(headers);headers.set('Content-Length',String(file.size));
      return new Response(request.method==='HEAD'?null:file.body,{headers});
    }
    return json({error:'Not found.'},404);
  }catch(error){console.error('Workbook request failed',error instanceof Error?error.message:'Unknown error');return json({error:'We couldn’t finish that request. Your answers are still saved on this device. Please try again.'},500);}
}
