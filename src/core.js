'use strict';
const now=()=>Date.now(), uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');
const unique=a=>Array.from(new Set(a));
function tagsOf(s){return unique(s.split(/[,，\n]+/).map(t=>t.trim()).filter(Boolean))}
function html(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])}
function web(value){
  try{const u=new URL(value);return /^https?:$/.test(u.protocol)&&u.hostname?u:null}catch{return null}
}
function host(url){return web(url).hostname.replace(/^www\./,'')}
function key(url){return web(url).href}
function folder(name,parent='',color=0){return {id:uid(),name,parent,color,created:now()}}
function fresh(){return {format:'shuqiandao-1',folders:['工作效率','学习成长','设计灵感','日常生活'].map((s,i)=>({...folder(s,'',i),starter:true})),items:[]}}
function groupBy(list,fn){
  const m=new Map();
  for(const item of list){const k=fn(item);if(!m.has(k))m.set(k,[]);m.get(k).push(item)}
  return m
}
function checkData(d){
  const bad=()=>{throw Error('备份结构有误，请选择书签岛导出的 JSON 文件')};
  if(!d||d.format!=='shuqiandao-1'||!Array.isArray(d.items)||!Array.isArray(d.folders))bad();
  const ids=new Set(),parents=new Map(),str=s=>typeof s==='string',date=t=>Number.isSafeInteger(t)&&t>=0&&t<=8640000000000000;
  function base(x){if(!x||!str(x.id)||!/^[\w-]{1,100}$/.test(x.id)||ids.has(x.id)||!date(x.created))bad();ids.add(x.id)}
  for(const f of d.folders){
    base(f);if(!str(f.name)||!f.name.trim()||!str(f.parent)||!Number.isInteger(f.color)||f.color<0||f.color>5)bad();
    parents.set(f.id,f.parent)
  }
  for(const f of d.folders){
    let n=0;for(let p=f.parent;p;p=parents.get(p))if(!parents.has(p)||++n>=100)bad()
  }
  for(const b of d.items){
    base(b);if(!str(b.title)||!str(b.url)||!web(b.url)||!str(b.note)||!Array.isArray(b.tags)||!b.tags.every(str)||typeof b.star!=='boolean'||!date(b.deleted)||!str(b.folder)||(b.folder&&!parents.has(b.folder)))bad()
  }
  return d
}
function duplicateCopies(items){
  const groups=groupBy(items,b=>key(b.url)),copies=new Set();
  for(const list of groups.values()){
    list.sort((a,b)=>Number(b.star)-Number(a.star)||a.created-b.created);
    for(const b of list.slice(1))copies.add(b.id)
  }
  return copies
}
// A template keeps imported HTML inert. Only read explicit bookmark fields.
function parseHTML(source){
  const t=document.createElement('template');t.innerHTML=source;
  const folders=[],items=[],stack=[];let parent='',pending=null,skipped=0;
  const date=e=>{const v=Number(e.getAttribute('add_date'));return v>0&&v<8640000000000?Math.floor(v*1000):now()};
  function visit(root,depth){
    if(depth>400)throw Error('HTML 嵌套层级过深');
    for(const el of root.children){
      const tag=el.tagName;
      if(['SCRIPT','STYLE','SVG','TEMPLATE','IFRAME','NOSCRIPT'].includes(tag))continue;
      if(tag==='H3'){
        pending=folder(el.textContent.trim()||'未命名文件夹',parent,folders.length%6);
        pending.created=date(el);
        if(!parent&&el.getAttribute('personal_toolbar_folder')?.toLowerCase()==='true')pending.toolbar=true;
        folders.push(pending);
      }else if(tag==='DL'){
        if(stack.length>=100)throw Error('文件夹层级过深');
        stack.push(parent);if(pending)parent=pending.id;pending=null;
        visit(el,depth+1);parent=stack.pop();pending=null
      }else if(tag==='A'&&el.hasAttribute('href')){
        pending=null;
        const url=el.getAttribute('href').trim();
        if(!web(url)){skipped++;continue}
        items.push({id:uid(),url,title:el.textContent.trim()||host(url),folder:parent,
          created:date(el),tags:tagsOf(el.getAttribute('tags')||''),star:false,note:'',deleted:0})
      }else visit(el,depth+1)
    }
  }
  visit(t.content,0);
  if(!items.length&&!folders.length)throw Error(skipped?'没有可导入的 HTTP 或 HTTPS 书签':'未找到书签，请选择浏览器导出的 HTML 文件');
  return {folders,items,skipped}
}
function merged(db,parsed,mode='folder',target=''){
  const d={...db,folders:db.folders.slice(),items:db.items.slice()},paths=new Map(),map=new Map([['',target]]);
  const path=(p,n)=>p+'|'+n;
  for(const f of d.folders)paths.set(path(f.parent,f.name),f.id);
  for(const f of parsed.folders){
    const parent=map.get(f.parent),k=path(parent,f.name);
    if(!paths.has(k)){
      d.folders.push({...f,parent});paths.set(k,f.id)
    }
    map.set(f.id,paths.get(k))
  }
  const seen=new Set(),identify=b=>(mode==='folder'?b.folder+'|':'')+key(b.url);
  for(const b of d.items)if(!b.deleted)seen.add(identify(b));
  for(const item of parsed.items){
    const b={...item,folder:map.get(item.folder)},k=identify(b);
    if(mode!=='all'&&seen.has(k))continue;
    d.items.push(b);seen.add(k)
  }
  return d
}
function browserHTML(db,scope=null){
  const live=db.items.filter(b=>!b.deleted&&(!scope||scope.has(b.id)));
  const child=groupBy(db.folders,f=>f.parent),inside=groupBy(live,b=>b.folder);
  const line=s=>html(s.replace(/[\r\n\t]+/g,' ')).replace(/&#39;/g,"'");
  const stamp=n=>Math.floor(n/1000);
  const out=['<!DOCTYPE NETSCAPE-Bookmark-file-1>','<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">','<TITLE>Bookmarks</TITLE>','<H1>Bookmarks</H1>','<DL><p>'];
  function write(id,indent){
    for(const f of child.get(id)||[]){
      const start=out.length;
      const toolbar=f.toolbar&&!id?' PERSONAL_TOOLBAR_FOLDER="true"':'';
      out.push(indent+'<DT><H3 ADD_DATE="'+stamp(f.created)+'"'+toolbar+'>'+line(f.name)+'</H3>',indent+'<DL><p>');
      write(f.id,indent+'    ');
      if((scope||f.starter)&&out.length===start+2)out.length=start;
      else out.push(indent+'</DL><p>')
    }
    for(const b of inside.get(id)||[]){
      const tags=b.tags.length?' TAGS="'+line(b.tags.join(','))+'"':'';
      out.push(indent+'<DT><A HREF="'+line(key(b.url))+'" ADD_DATE="'+stamp(b.created)+'"'+tags+'>'+line(b.title)+'</A>')
    }
  }
  write('','    ');out.push('</DL><p>','');return out.join('\r\n')
}
