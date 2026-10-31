/* Client-side document generation. Answers stay in the visitor's browser. */
(function(root){
  'use strict';
  const COLORS={ink:'#272921',muted:'#64685C',accent:'#B83C24',paper:'#F7F5EF',line:'#D8D7CC'};
  const text=v=>String(v??'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  function prepare(data,includeEmpty=false){
    return {...data,sections:data.sections.map(s=>{
      const blocks=[];let pending=[];
      for(const b of s.blocks){
        if(b.type==='group'){pending=[b];continue;}
        if(b.type==='question'&&(includeEmpty||text(b.answer).trim())){blocks.push(...pending,b);pending=[];}
      }
      return {...s,blocks};
    }).filter(s=>includeEmpty||s.blocks.some(b=>b.type==='question'))};
  }
  function cssRgb(PDFLib,hex){return PDFLib.rgb(...hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255));}
  async function pdf(raw,PDFLib,options={}){
    const data=prepare(raw,!!options.includeEmpty),{PDFDocument,StandardFonts}=PDFLib;
    const doc=await PDFDocument.create();
    doc.setTitle(`${data.year} Goal Workbook`);doc.setSubject('Personal answers from The 365-Day Goal System');doc.setCreator('365 Goal Workbook');doc.setProducer('365 Goal Workbook');
    if(!options.fontkit||!options.fonts)throw Error('The workbook fonts are not ready. Please try preparing your files again.');
    doc.registerFontkit({create:(...args)=>{const font=options.fontkit.create(...args);if(String.fromCharCode(...new Uint8Array(args[0]).slice(0,4))==='OTTO')Object.defineProperty(font,'cff',{value:true});return font;}});
    const [body,bold,serif,italic]=await Promise.all(['body','bold','serif','italic'].map(k=>doc.embedFont(options.fonts[k],{subset:false})));
    const unicode=options.fonts.unicode?await doc.embedFont(options.fonts.unicode,{subset:true}):body;
    const palette=Object.fromEntries(Object.entries(COLORS).map(([k,v])=>[k,cssRgb(PDFLib,v)]));
    const width=595.28,height=841.89,margin=54,maxWidth=width-2*margin,bottom=65;
    let page,y,chapterLabel='';
    const charset=new Map();
    function supports(value,font){if(!charset.has(font))charset.set(font,new Set(font.getCharacterSet()));return [...value].every(c=>charset.get(font).has(c.codePointAt(0)));}
    function canvas(){if(options.canvasFactory)return options.canvasFactory();if(typeof document==='undefined')throw Error('A canvas is required for international text.');return document.createElement('canvas');}
    let measuringCanvas,measure;
    function context(font,size){if(!measuringCanvas){measuringCanvas=canvas();measure=measuringCanvas.getContext('2d');}measure.font=`${font===bold?'bold ':font===italic?'italic ':''}${size}px ${font===serif||font===italic?'Editorial':'Workbook'}`;return measure;}
    function textWidth(value,font,size){const chosen=supports(value,font)?font:supports(value,unicode)?unicode:null;return chosen?chosen.widthOfTextAtSize(value,size):context(font,size).measureText(value).width;}
    function wrap(value,font,size,limit=maxWidth){
      const lines=[];
      for(const paragraph of text(value).split('\n')){
        if(!paragraph){lines.push('');continue;}
        let line='';
        for(const word of paragraph.split(/\s+/)){
          const candidate=line?line+' '+word:word;
          if(textWidth(candidate,font,size)<=limit){line=candidate;continue;}
          if(line){lines.push(line);line='';}
          if(textWidth(word,font,size)<=limit){line=word;continue;}
          for(const char of [...word]){if(line&&textWidth(line+char,font,size)>limit){lines.push(line);line='';}line+=char;}
        }
        lines.push(line);
      }
      return lines;
    }
    async function line(value,font,size,color=palette.ink,x=margin){
      if(!value)return;
      if(!supports(value,font)&&supports(value,unicode))font=unicode;
      if(supports(value,font)){page.drawText(value,{x,y,font,size,color});return;}
      // Preserve international scripts and emoji visually when a standard PDF font
      // has no glyph. Only those lines use a high-resolution transparent image.
      const measuredWidth=textWidth(value,font,size),c=canvas(),scale=3;
      c.width=Math.max(1,Math.ceil(measuredWidth*scale+12));c.height=Math.ceil(size*1.7*scale);
      const cx=c.getContext('2d');cx.scale(scale,scale);cx.font=`${font===bold?'bold ':font===italic?'italic ':''}${size}px ${font===serif||font===italic?'Editorial':'Workbook'}`;cx.fillStyle=color===palette.muted?COLORS.muted:color===palette.accent?COLORS.accent:COLORS.ink;cx.textBaseline='alphabetic';cx.fillText(value,2,size*1.1);
      const png=await doc.embedPng(c.toDataURL('image/png'));page.drawImage(png,{x:x-2,y:y-size*.6,width:c.width/scale,height:c.height/scale});
    }
    function newPage(cover=false){page=doc.addPage([width,height]);y=height-margin;if(!cover){page.drawText('365  /  '+data.year,{x:margin,y:height-35,size:8,font:bold,color:palette.muted});page.drawLine({start:{x:margin,y:height-45},end:{x:width-margin,y:height-45},thickness:.5,color:palette.line});y=height-78;}}
    async function paragraph(value,font=body,size=11,leading=17,color=palette.ink){for(const l of wrap(value,font,size)){if(y-leading<bottom){newPage();if(chapterLabel){await line(chapterLabel+' · continued',bold,9,palette.muted);y-=29;}}await line(l,font,size,color);y-=leading;}}
    newPage(true);page.drawRectangle({x:0,y:0,width,height,color:palette.paper});
    y=height-80;await line('THE 365-DAY GOAL SYSTEM',bold,10,palette.accent);y=height-205;
    await line(String(data.year),serif,88,palette.accent);y-=65;await line('My goal workbook',serif,34);y-=43;
    await paragraph('Personal reflections, plans and progress',italic,16,23,palette.muted);
    y-=45;await paragraph(`Prepared ${data.date}`,body,10,16,palette.muted);
    const summary=data.sections.length?`${data.sections.length} chapters with ${data.sections.reduce((n,s)=>n+s.blocks.filter(b=>b.type==='question').length,0)} questions and answers.`:'No answers recorded yet. Return to your workbook and add your first reflection.';
    await paragraph(summary,body,11,18);
    y=175;page.drawLine({start:{x:margin,y:y+20},end:{x:width-margin,y:y+20},color:palette.line,thickness:.7});
    await paragraph('Based on the participant workbook by Dr. Faith Mba.',body,10,16,palette.muted);
    await paragraph('Your answers are personal. Keep this copy somewhere you trust.',body,10,16,palette.muted);
    if(data.sections.length){
      newPage();await paragraph('Inside this workbook',serif,28,35);y-=14;
      for(const section of data.sections){await paragraph(`${String(section.number).padStart(2,'0')}   ${section.title}`,body,12,24);}
      y-=20;await paragraph(options.includeEmpty?'Unanswered questions are included and clearly marked.':'Only answered questions are included. Goals and reviews retain their original chapter order.',body,10,16,palette.muted);
    }
    for(const section of data.sections){
      chapterLabel=section.title;newPage();await line(String(section.number).padStart(2,'0'),serif,25,palette.accent);y-=42;
      await paragraph(section.title,serif,29,34);y-=5;await paragraph(section.description,body,10,16,palette.muted);y-=24;
      for(const b of section.blocks){
        if(b.type==='group'){if(y<bottom+105)newPage();else y-=10;await paragraph(b.label,serif,18,24,palette.accent);y-=9;continue;}
        const labelLines=wrap(b.label,bold,10.5),answer=text(b.answer).trim()||'Not answered yet';
        const answerLines=wrap(answer,body,11),needed=labelLines.length*16+Math.min(3,answerLines.length)*17+21;
        if(y-needed<bottom)newPage();
        await paragraph(b.label,bold,10.5,16);y-=7;
        await paragraph(answer,body,11,17,answer==='Not answered yet'?palette.muted:palette.ink);y-=24;
      }
    }
    const pages=doc.getPages();pages.forEach((p,i)=>{p.drawLine({start:{x:margin,y:45},end:{x:width-margin,y:45},color:palette.line,thickness:.5});p.drawText(`${data.year} Goal Workbook`,{x:margin,y:29,size:8,font:body,color:palette.muted});const label=`${i+1} / ${pages.length}`;p.drawText(label,{x:width-margin-body.widthOfTextAtSize(label,8),y:29,size:8,font:body,color:palette.muted});});
    await doc.flush();
    // Embed the raw CFF table declared by FontFile3, rather than its OTF wrapper.
    // This keeps font readers consistent across desktop and mobile PDF viewers.
    const subtype=PDFLib.PDFName.of('Subtype');
    for(const [ref,object] of doc.context.enumerateIndirectObjects()){
      if(!(object instanceof PDFLib.PDFRawStream)||object.dict.get(subtype)?.toString()!=='/CIDFontType0C')continue;
      const bytes=PDFLib.decodePDFRawStream(object).decode();
      if(String.fromCharCode(...bytes.slice(0,4))!=='OTTO')continue;
      const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=view.getUint16(4);
      for(let i=0;i<count;i++){const offset=12+i*16;if(String.fromCharCode(...bytes.slice(offset,offset+4))==='CFF '){const begin=view.getUint32(offset+8),length=view.getUint32(offset+12);doc.context.assign(ref,doc.context.flateStream(bytes.slice(begin,begin+length),{Subtype:'CIDFontType0C'}));break;}}
    }
    return doc.save();
  }
  async function word(raw,D,options={}){
    const data=prepare(raw,!!options.includeEmpty),{Document,Paragraph,TextRun,HeadingLevel,PageBreak,Footer,Header,PageNumber,AlignmentType,BorderStyle,Packer}=D;
    const run=(value,opts={})=>new TextRun({text:text(value),...opts});
    const p=(value,style='Normal',extra={})=>new Paragraph({style,children:text(value).split('\n').flatMap((l,i)=>[...(i?[new TextRun({break:1})]:[]),run(l)]),...extra});
    const children=[p('THE 365 DAY GOAL SYSTEM','Meta'),p(String(data.year),'Year'),p('My Goal Workbook','Title'),p('Personal reflections plans and progress','Subtitle'),p(`Prepared ${data.date}`,'Meta'),p('Based on the participant workbook by Dr. Faith Mba.','Meta'),p('Your answers are personal. Keep this copy somewhere you trust.','Meta')];
    if(data.sections.length){children.push(new Paragraph({children:[new PageBreak()]}),p('Inside This Workbook','Heading1'));data.sections.forEach(s=>children.push(p(`${String(s.number).padStart(2,'0')}   ${s.title}`,'Contents')));children.push(p(options.includeEmpty?'Unanswered questions are included and clearly marked.':'Only answered questions are included. Each goal and review stays in chapter order.','Meta'));}
    else children.push(p('No answers recorded yet. Return to your workbook and add your first reflection.'));
    for(const section of data.sections){
      children.push(new Paragraph({children:[new PageBreak()]}),p(`CHAPTER ${String(section.number).padStart(2,'0')}`,'Meta'),p(section.title,'Heading1'),p(section.description,'Intro'));
      for(const b of section.blocks){if(b.type==='group')children.push(p(b.label,'Heading2'));else children.push(p(b.label,'Question'),p(text(b.answer).trim()||'Not answered yet',text(b.answer).trim()?'Answer':'Unanswered'));}
    }
    const doc=new Document({creator:'365 Goal Workbook',title:`${data.year} Goal Workbook`,description:'Personal answers from The 365-Day Goal System',styles:{default:{document:{run:{font:'Arial',size:22,color:'272921'},paragraph:{spacing:{after:180,line:300}}}},paragraphStyles:[
      {id:'Title',name:'Title',basedOn:'Normal',next:'Subtitle',run:{font:'Georgia',size:64,color:'272921'},paragraph:{spacing:{before:160,after:230},keepNext:true}},
      {id:'Year',name:'Year',basedOn:'Normal',run:{font:'Georgia',size:144,color:'B83C24'},paragraph:{spacing:{before:1600,after:200},keepNext:true}},
      {id:'Subtitle',name:'Subtitle',basedOn:'Normal',run:{font:'Georgia',size:29,italics:true,color:'64685C'},paragraph:{spacing:{after:700},keepNext:true}},
      {id:'Meta',name:'Metadata',basedOn:'Normal',run:{size:19,color:'64685C'},paragraph:{spacing:{before:120,after:160},keepNext:true}},
      {id:'Heading1',name:'Heading 1',basedOn:'Normal',next:'Intro',run:{font:'Georgia',size:48,color:'272921'},paragraph:{outlineLevel:0,spacing:{before:120,after:240},keepNext:true}},
      {id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Question',run:{font:'Georgia',size:32,color:'B83C24'},paragraph:{outlineLevel:1,spacing:{before:330,after:180},keepNext:true}},
      {id:'Intro',name:'Introduction',basedOn:'Normal',run:{size:21,color:'64685C'},paragraph:{spacing:{after:420},keepNext:true}},
      {id:'Question',name:'Question',basedOn:'Normal',next:'Answer',run:{size:21,bold:true},paragraph:{spacing:{before:150,after:110},keepNext:true}},
      {id:'Answer',name:'Answer',basedOn:'Normal',run:{size:22},paragraph:{spacing:{after:340,line:320},widowControl:true}},
      {id:'Unanswered',name:'Unanswered',basedOn:'Answer',run:{size:21,italics:true,color:'64685C'},paragraph:{spacing:{after:340}}},
      {id:'Contents',name:'Contents',basedOn:'Normal',run:{size:23},paragraph:{spacing:{after:170}}}
    ]},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1080,right:1080,bottom:1080,left:1080,header:480,footer:480}}},headers:{default:new Header({children:[new Paragraph({children:[run(`365  /  ${data.year}`,{size:16,color:'64685C'})],spacing:{after:120},border:{bottom:{style:BorderStyle.SINGLE,size:3,color:'D8D7CC',space:8}}})]})},footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[run(`${data.year} Goal Workbook     `,{size:16,color:'64685C'}),new TextRun({children:[PageNumber.CURRENT],size:16,color:'64685C'}),run(' / ',{size:16,color:'64685C'}),new TextRun({children:[PageNumber.TOTAL_PAGES],size:16,color:'64685C'})]})]})},children}]});
    return Packer.toBlob(doc);
  }
  const api={prepare,pdf,word};root.WorkbookExport=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
