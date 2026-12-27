
const $=s=>document.querySelector(s),native=window.Isle,storageKey='bookmark-isle-v1';
const palette=[
 ['#dff3ee','#137e70','#3fb9a6','#229b8c'],['#e4edfd','#3b6ead','#72a7ed','#4e8edf'],
 ['#ffefd9','#a5641a','#ffbb59','#ec9333'],['#eee9fc','#7656ae','#a893ea','#8a6cdb'],
 ['#ffe8eb','#b45064','#ef8590','#d95c6e'],['#e6f1d9','#597644','#96c55c','#7eac45']];
const tone=i=>'data-tone="'+i+'" style="--category:'+palette[i][0]+';--categoryText:'+palette[i][1]+'"';
const icon=(name,n=20,fill='none')=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
function folderIcon(i){
 const c=palette[i];
 return '<svg viewBox="0 0 48 40"><path fill="'+c[3]+'" d="M2 33V7Q2 2 7 2H18Q20 2 22 5L24 7H40Q45 7 45 12V33Q45 38 40 38H7Q2 38 2 33Z"/><rect x="6" y="10" width="35" height="23" rx="3" fill="white"/><path fill="'+c[2]+'" d="M2 33L1 18Q1 13 6 13H42Q47 13 47 18L46 33Q46 38 40 38H8Q2 38 2 33Z"/><path stroke="white" stroke-width="2.6" stroke-linecap="round" opacity=".88" d="M30 31H39"/></svg>'
}
const logoSVG=(body)=>'<svg viewBox="0 0 32 32">'+body+'</svg>';
const domainIcons=new Map([
 ['github.com',['#20242b','<path fill="white" d="M16 2a14 14 0 00-4.4 27.3c.7.1.9-.3.9-.7v-2.7c-3.9.8-4.7-1.6-4.7-1.6-.6-1.6-1.5-2-1.5-2-1.3-.9.1-.9.1-.9 1.4.1 2.2 1.5 2.2 1.5 1.3 2.2 3.3 1.6 4.1 1.3.1-.9.5-1.6.9-1.9-3.1-.4-6.4-1.6-6.4-7a5.4 5.4 0 011.5-3.8c-.2-.4-.7-1.8.1-3.8 0 0 1.1-.4 3.9 1.4a13 13 0 017.1 0c2.7-1.8 3.8-1.4 3.8-1.4.8 2 .3 3.4.1 3.8a5.6 5.6 0 011.4 3.8c0 5.4-3.2 6.6-6.4 7 .5.5 1 1.4 1 2.8v3.5c0 .4.2.8 1 .7A14 14 0 0016 2"/>']],
 ['figma.com',['#242426','<path fill="#f24e1e" d="M16 1H11A5 5 0 0011 11H16Z"/><path fill="#ff7262" d="M16 1H21A5 5 0 0121 11H16Z"/><path fill="#a259ff" d="M16 11H11A5 5 0 0011 21H16Z"/><circle cx="21" cy="16" r="5" fill="#1abcfe"/><path fill="#0acf83" d="M16 21H11A5 5 0 1016 26Z"/>']],
 ['zhihu.com',['#1772f6','知']],
 ['unsplash.com',['#121212','<path fill="white" d="M11 2H21V10H11ZM2 15H11V22H21V15H30V30H2Z"/>']],
 ['bilibili.com',['#fa7199','<path stroke="white" fill="none" stroke-width="2.8" stroke-linecap="round" d="M9 3l5 5m9-5-5 5M4 9h24q2 0 2 3v13q0 3-3 3H5q-3 0-3-3V12Q2 9 4 9M10 16v4m12-4v4"/>']],
 ['douban.com',['#16a462','豆']],
 ['developer.mozilla.org',['#182933','M']],
 ['sspai.com',['#d5443d','π']],
 ['icourse163.org',['#76ac3c','学']],
 ['zh.wikipedia.org',['#47505a','W']]
]);
function avatar(url){
 const h=host(url),r=domainIcons.get(h),letter=Array.from(h)[0].toUpperCase();
 const bg=r?r[0]:palette[h.charCodeAt(0)%6][1];
 return '<span class="avatar" style="background:'+bg+'">'+(r?(r[1].startsWith('<')?logoSVG(r[1]):r[1]):html(letter))+'</span>'
}
let db,locked=false,raw='',timer;
function toast(s,undoId){
 const el=$('#toast');clearTimeout(timer);el.textContent=s;
 if(undoId)el.insertAdjacentHTML('beforeend',btn('undoSwipe','撤销','undo',undoId));
 timer=setTimeout(()=>el.textContent='',undoId?5500:2900)
}
try{
 raw=native?native.readLibrary():localStorage.getItem(storageKey)||'';
 db=raw?checkData(JSON.parse(raw)):fresh()
}catch{db=fresh();locked=true}
function commit(d,msg,after,undoId){
 try{
   if(locked)throw Error('无法读取本地书签，为保护数据已暂停写入');
   checkData(d);
   const data=JSON.stringify(d);
   if(native){if(!native.writeLibrary(data))throw Error('保存失败，请检查可用空间或导出备份')}
   else{
     if((localStorage.getItem(storageKey)||'')!==raw)throw Error('其他窗口已更新，请刷新后重试');
     localStorage.setItem(storageKey,data)
   }
   raw=data;db=d
 }catch(e){toast(e.name==='QuotaExceededError'?'本地存储已满，请先备份再释放空间':e.message);return}
 closeSheet();selecting=false;selection.clear();if(after)after();render();toast(msg,undoId)
}
let page='home',arg='',historyStack=[],tab='recent',query='',sort='new',layout='list',selection=new Set(),selecting=false,shown=80,current=[],active=[],folders,counts,children,paths,countsDirect,tagNames;
function index(){
 active=db.items.filter(b=>!b.deleted);folders=new Map(db.folders.map(f=>[f.id,f]));children=groupBy(db.folders,f=>f.parent);
 counts=new Map();countsDirect=new Map();paths=new Map();tagNames=groupBy(active.flatMap(b=>b.tags),s=>s);
 for(const f of db.folders){const parts=[];for(let p=f;p;p=folders.get(p.parent))parts.unshift(p.name);paths.set(f.id,parts.join(' / '))}
 for(const b of active){countsDirect.set(b.folder,(countsDirect.get(b.folder)||0)+1);for(let id=b.folder;id;id=folders.get(id).parent)counts.set(id,(counts.get(id)||0)+1)}
 const rank=f=>counts.get(f.id)?0:f.starter?2:1;
 children.get('')?.sort((a,b)=>rank(a)-rank(b))
}
function go(p,a='',reset=false){
 if(reset)historyStack=[];else historyStack.push([page,arg,query,scrollY]);
 page=p;arg=a;query='';shown=80;selecting=false;selection.clear();closeSheet();render();window.scrollTo(0,0);enterPage()
}
function enterPage(){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   $('#content').animate?.([{opacity:.68,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'})
}
function back(){
 if(!$('#overlay').hidden){closeSheet();return true}
 if(closeSwipe())return true;
 if(selecting){cancelSelect();return true}
 if(historyStack.length){let y;[page,arg,query,y]=historyStack.pop();render();window.scrollTo(0,y);enterPage();return true}
 if(page!=='home'){go('home','',true);return true}
 return false
}
const btn=(a,label,cls='',id='',hint='')=>'<button type="button" data-a="'+a+'" data-id="'+html(id)+'" class="'+cls+'"'+(hint?' aria-label="'+html(hint)+'" title="'+html(hint)+'"':'')+'>'+label+'</button>';
const ic=(a,name,label,id='',cls='')=>btn(a,icon(name), 'ic '+cls,id,label);
const panel=(a,name,title,sub,id='',color=0)=>btn(a,'<span class="avatar" '+tone(color)+'>'+icon(name,22)+'</span><span class="grow"><b>'+html(title)+'</b><small>'+html(sub)+'</small></span>'+icon('ChevronRight',17),'panel',id);
const section=(title,action='')=>'<div class="section"><h2>'+html(title)+'</h2>'+action+'</div>';
function heading(s,sub='',action='',detail=false){
 return '<div class="hero'+(detail?' detail':'')+'">'+(detail?ic('back','ArrowLeft','返回'):'')+
 '<div class="grow"><h1 class="clip" title="'+html(s)+'">'+html(s)+'</h1>'+(sub?'<p class="clip">'+html(sub)+'</p>':'')+'</div>'+
 (action||(!detail?ic('appearance','ImagePlus','外观与背景','','coverEdit'):''))+'</div>'
}
const title=(s,action='',sub='')=>heading(s,sub,action,true);
const empty=(name,s,action='')=>'<div class="empty">'+icon(name,40)+'<span>'+html(s)+'</span>'+action+'</div>';
const addButton=()=>btn('add',icon('Plus',18)+'添加书签','primary');
const navs=[['home','Bookmark','收藏'],['folders','Folders','文件夹'],['add','Plus','添加书签'],['tags','Tag','标签'],['tools','Wrench','工具箱']];
const brand='<div class="brand">'+logo+'书签岛</div>';
const searchBox=(id)=>'<div class="search">'+icon('Search',19)+'<input id="'+id+'" placeholder="搜索标题、网址、标签、备注" value="'+html(query)+'" autocomplete="off">'+ic('clear','X','清除搜索')+'</div>';
function chromeUI(){
 const selected=({folder:'folders',loose:'folders',tag:'tags',star:'home',dupes:'tools',trash:'tools'})[page]||page;
 const nav=([p,i,s])=>btn(p,p==='add'?icon(i,28):icon(i,22,selected===p&&p==='home'?'currentColor':'none')+s,p==='add'?'new':p===selected?'on':'','',s);
 $('nav').innerHTML=navs.map(nav).join('');
 $('aside').innerHTML=brand+navs.filter(x=>x[0]!=='add').map(nav).join('')+'<div class="muted">快捷访问</div>'+[['star','Star','星标书签'],['loose','Inbox','未分类'],['dupes','Copy','重复书签'],['trash','Trash2','回收站']].map(([p,i,s])=>btn(p,icon(i)+s,page===p?'on':'')).join('')+'<div class="grow"></div>'+btn('help',icon('CircleHelp')+'迁移指南');
 $('header').innerHTML='<div class="grow mobile">'+brand+'</div><div class="desktop grow">'+searchBox('desktopSearch')+'</div>'+ic('search','Search','搜索','','mobile')+btn('transfer',icon('ArrowRightLeft',17)+'导入导出','transfer')+'<div class="desktop">'+addButton()+'</div>';
 $('#desktopSearch').parentElement.lastElementChild.hidden=!query
}
let folderPage=0;
function folderShelf(){
 const list=[...(children.get('')||[]),...db.folders.filter(f=>f.parent)];
 const pages=Math.ceil(list.length/4);
 folderPage=Math.max(0,Math.min(folderPage,pages-1));
 const controls=pages>1?'<div class="folderPager">'+
   ic('prevFolders','ChevronLeft','上一组文件夹')+'<span id="folderPage" aria-live="polite"></span>'+
   ic('nextFolders','ChevronRight','下一组文件夹')+'</div>':'';
 const head=section('文件夹','<div class="shelfActions">'+controls+btn('folders','全部'+(pages>1?'':icon('ChevronRight',15)),'muted')+'</div>');
 if(!pages)return head+btn('newFolder',icon('FolderPlus')+'新建文件夹','btn wide');
 const groups=[];
 for(let i=0;i<list.length;i+=4){
  const cards=list.slice(i,i+4).map(f=>{
   const parent=f.parent?'<span class="clip">'+html(folders.get(f.parent).name)+'</span> · ':'';
   const n=counts.get(f.id)||0;
   return btn('folder',folderIcon(f.color)+'<b class="clip">'+html(f.name)+'</b><small>'+parent+n+' 个</small>',
    'tile',f.id,paths.get(f.id)+'，'+n+' 个书签')
  }).join('');
  groups.push('<div class="foldergrid">'+cards+'</div>')
 }
 return head+'<div id="folderShelf" role="region" aria-label="文件夹，左右滑动切换">'+groups.join('')+'</div>'
}
function mountShelf(){
 const shelf=$('#folderShelf');
 if(!shelf||shelf.childElementCount<2)return;
 const last=shelf.childElementCount-1;
 const step=()=>shelf.scrollWidth/(last+1);
 const prev=$('[data-a=prevFolders]'),next=$('[data-a=nextFolders]');
 function indicate(){
  $('#folderPage').textContent=(folderPage+1)+' / '+(last+1);
  prev.disabled=folderPage===0;next.disabled=folderPage===last
 }
 function move(delta){
  const index=Math.min(last,Math.max(0,folderPage+delta));
  shelf.scrollTo({left:index*step(),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 }
 shelf.scrollLeft=folderPage*step();indicate();
 shelf.onscroll=()=>{
  if(!shelf.isConnected)return;
  const index=Math.max(0,Math.min(last,Math.round(shelf.scrollLeft/step())));
  if(index!==folderPage){folderPage=index;indicate()}
 };
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);
 shelf.onkeydown=e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  const index=folderPage+(e.key==='ArrowRight'?1:-1);
  const group=shelf.children[index];
  if(group){group.firstElementChild.focus({preventScroll:true});move(index-folderPage)}
 };
}
function toolbar(){
 return '<div class="actions">'+ic('select','ListChecks','批量管理')+ic('sort','ArrowDownWideNarrow','排序方式')+ic('layout',layout==='list'?'LayoutGrid':'List','切换视图')+'</div>'
}
function home(){
 return heading('我的书签',active.length+' 个书签  ·  '+db.folders.length+' 个文件夹')+
 folderShelf()+
 '<div class="section"><div class="tabs">'+[['recent','最近收藏'],['starred','星标']].map(([id,s])=>btn('tab',s,id===tab?'on':'',id)).join('')+'</div>'+toolbar()+'</div>'+
 bookmarks(tab==='starred'?active.filter(x=>x.star):active,tab==='starred'?'还没有星标书签，点书签右侧的 ··· 即可标星':'从浏览器导入，或点下方 ＋ 收藏第一个网页',tab==='recent'?btn('import',icon('FileUp')+'导入书签','primary'):'')
}
function info(s,url,a,id,sub,star){
 return btn(a,avatar(url)+'<span class="grow"><b class="clip">'+(star?'<span class="star">'+icon('Star',14,'currentColor')+'</span>':'')+html(s)+'</b><small class="clip">'+html(sub||host(url))+'</small></span>','info',id)
}
function bulk(){
 const all=current.length&&selection.size===current.length;
 return '<div class="bulk">'+ic('cancelSelect','X','取消选择')+btn('all',all?'全不选':'全选','link')+'<b class="grow">已选 '+selection.size+'</b>'+(page==='trash'?ic('restore','RotateCcw','恢复'):ic('move','FolderInput','移动')+ic('batchTag','Tags','添加标签')+ic('exportSome','FileDown','导出所选'))+ic('delete','Trash2','删除','','red')+'</div>'
}
function ordered(list,order){
 const copy=list.slice();
 if(order==='trash')copy.sort((a,b)=>b.deleted-a.deleted);
 else if(order==='new')copy.sort((a,b)=>b.created-a.created);
 else if(order==='old')copy.sort((a,b)=>a.created-b.created);
 else if(order==='title')copy.sort((a,b)=>a.title.localeCompare(b.title,'zh-CN'));
 else if(order==='site'){
   const hosts=new Map(copy.map(b=>[b.id,host(b.url)]));
   copy.sort((a,b)=>hosts.get(a.id).localeCompare(hosts.get(b.id)))
 }
 return copy
}
function bookmarks(list,msg='这里还没有书签',action=''){
 current=ordered(list,page==='trash'?'trash':sort);
 if(!list.length)return empty('Bookmark',msg,action);
 return (selecting?bulk():'')+'<div class="'+layout+'">'+current.slice(0,shown).map(b=>{
  const chosen=selection.has(b.id),f=folders.get(b.folder),id=b.id;
  const sub=page==='dupes'?host(b.url)+' · '+(paths.get(b.folder)||'未分类'):host(b.url);
  const swipe=!selecting&&!b.deleted;
  const remove=swipe?btn('swipeDelete',icon('Trash2',21)+'删除','swipeDelete',id,'删除 '+b.title):'';
  return '<div class="item'+(chosen?' selected':'')+(swipe?' swipeable':'')+'">'+remove+
    '<div class="face">'+info(b.title,b.url,selecting?'toggle':page==='trash'?'more':'open',id,sub,b.star)+
    (selecting?ic('toggle',chosen?'CheckSquare2':'Square','选择',id,'teal'):
     (f&&page!=='folder'?'<span class="badge clip" '+tone(f.color)+'>'+html(f.name)+'</span>':'')+ic('more','Ellipsis','更多',id))+'</div></div>'
 }).join('')+'</div>'+(list.length>shown?btn('moreRows','加载更多（剩余 '+(list.length-shown)+'）','btn wide spaced'):'')
}
function folderRows(id){
 return '<div class="stack panels">'+(children.get(id)||[]).map(f=>'<div class="panel">'+btn('folder',folderIcon(f.color).replace('viewBox','width="40" height="36" viewBox')+'<span class="grow"><b class="clip">'+html(f.name)+'</b><small>'+(counts.get(f.id)||0)+' 个书签</small></span>','grow row',f.id).replace('class="grow row"','style="justify-content:flex-start;text-align:left" class="grow row"')+ic('folderMenu','Ellipsis','管理文件夹',f.id)+'</div>').join('')+'</div>'
}
function toolPage(){
 const group=(name,items)=>section(name)+'<div class="stack panels">'+items+'</div>';
 return heading('工具箱','书签岛 1.3  ·  本地存储')+
 group('整理与外观',panel('appearance','Palette','外观与背景','更换背景图片和显示模式')+
  panel('dupes','Copy','重复书签',duplicateCopies(active).size+' 个多余副本')+
  panel('trash','Trash2','回收站',(db.items.length-active.length)+' 个已删除的书签'))+
 group('迁移与备份',panel('import','FileUp','导入书签','从浏览器 HTML 文件合并')+
  panel('export','FileDown','导出书签','保存为浏览器 HTML 文件')+
  panel('backup','Database','完整备份','含备注、标签、星标和回收站')+
  panel('recover','History','恢复备份','从书签岛 JSON 备份恢复')+
  panel('help','CircleHelp','迁移指南','手机与电脑互传书签'))
}
function tagPage(){
 const tags=[...tagNames.entries()].sort((a,b)=>b[1].length-a[1].length);
 return heading('标签',tags.length+' 个标签  ·  '+active.filter(b=>b.tags.length).length+' 个已标记书签')+
 section('全部标签')+(tags.length?'<div class="stack panels">'+tags.map(([s,arr])=>panel('tag','Tag',s,arr.length+' 个书签',s)).join('')+'</div>':empty('Tags','添加或编辑书签时，可以设置多个标签',addButton()))
}
function view(){
 switch(page){
  case 'home':return home();
  case 'folders':return heading('文件夹',db.folders.length+' 个文件夹  ·  '+(countsDirect.get('')||0)+' 个未分类书签')+section('全部文件夹',btn('newFolder',icon('Plus',17)+'新建','link'))+folderRows('')+'<div class="stack spaced">'+panel('loose','Inbox','未分类',(countsDirect.get('')||0)+' 个书签')+'</div>';
  case 'folder':return title(folders.get(arg).name,ic('newFolder','FolderPlus','新建子文件夹')+ic('folderMenu','Ellipsis','管理文件夹',arg),paths.get(folders.get(arg).parent)||'文件夹')+(children.has(arg)?section('子文件夹')+folderRows(arg):'')+section('书签 · '+(countsDirect.get(arg)||0),toolbar())+bookmarks(active.filter(b=>b.folder===arg),'这个文件夹里还没有书签',addButton());
  case 'tags':return tagPage();
  case 'tag':return title(arg,ic('renameTag','Pencil','修改标签'),'标签')+section('书签 · '+(tagNames.get(arg)?.length||0),toolbar())+bookmarks(active.filter(b=>b.tags.includes(arg)));
  case 'tools':return toolPage();
  case 'search':return '<div class="mobile">'+searchBox('q')+'</div><div id="results">'+searchResults()+'</div>';
  case 'star':return title('星标书签',toolbar(),'收藏')+bookmarks(active.filter(b=>b.star));
  case 'loose':return title('未分类',toolbar(),'文件夹')+bookmarks(active.filter(b=>!b.folder));
  case 'dupes':{
   const copies=duplicateCopies(active);
   return title('重复书签',toolbar(),'工具箱')+'<p class="tip spaced">仅列出多余副本。相同网址优先保留星标，其次保留最早收藏。可先查看各副本的备注和目录。</p>'+bookmarks(active.filter(b=>copies.has(b.id)),'没有重复的书签')
  }
  case 'trash':return title('回收站',ic('select','ListChecks','批量管理'),'工具箱')+bookmarks(db.items.filter(b=>b.deleted),'回收站是空的')
 }
}
function searchResults(){
 const words=query.trim().toLowerCase().split(/\s+/),items=active.filter(b=>{const s=[b.title,b.url,b.note,paths.get(b.folder),...b.tags].join(' ').toLowerCase();return words.every(w=>s.includes(w))});
 return title('搜索结果 · '+items.length,toolbar())+bookmarks(items,'没有符合条件的书签')
}
function render(){
 closeSwipe();
 index();chromeUI();$('#content').innerHTML=(locked?'<p class="tip red">读取数据失败，已暂停保存。请检查本机存储权限。</p>':'')+view();
 if(page==='home')mountShelf();
 if($('#q'))$('#q').parentElement.lastElementChild.hidden=!query
}


function closeSheet(){if(draft){draft=null;applyTheme()}$('#overlay').hidden=true;$('#overlay').innerHTML='';document.body.style.overflow=''}
function sheet(s,content){
 closeSwipe();
 const replacing=!$('#overlay').hidden;
 const overlay=$('#overlay');overlay.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="'+html(s)+'"><div class="bar"><h2 class="clip">'+html(s)+'</h2>'+ic('close','X','关闭')+'</div>'+content+'</div>';
 if(replacing)overlay.firstElementChild.style.animation='none';
 document.body.style.overflow='hidden';overlay.hidden=false
}
function form(s,body,ok,submit,danger=false){
 sheet(s,'<form>'+body+'<div class="foot">'+btn('close','取消','plain')+'<button type="submit" class="'+(danger?'danger':'primary')+'">'+ok+'</button></div></form>');
 $('.sheet form').onsubmit=e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.target)))}
}
const option=(a,i,label,id='',on=false)=>btn(a,icon(i)+'<span>'+html(label)+'</span>'+(on?icon('Check'):'') ,'option'+(on?' on':''),id);
const input=(name,s,value='',extra='')=>'<label>'+s+'<input name="'+name+'" value="'+html(value)+'" '+extra+'></label>';
function chooseFolder(id,caption='文件夹',base='未分类',exclude){
 return '<label>'+caption+'<select name="folder"><option value="">'+base+'</option>'+[...paths].filter(([p])=>!exclude||!below(p,exclude)).map(([p,path])=>'<option value="'+p+'" '+(id===p?'selected':'')+'>'+html(path)+'</option>').join('')+'</select></label>'
}
function below(child,id){for(let p=child;p;p=folders.get(p).parent)if(p===id)return true;return false}
function editBook(b={}){
 const isEdit=!!b.id;
 const folderId=b.folder??(page==='folder'?arg:'');
 const save=v=>{
  const url=(/^[a-z][\w+.-]*:/i.test(v.url.trim())&&!/^[\w.-]+:\d+/.test(v.url.trim())?'':'https://')+v.url.trim();
  if(!web(url))return toast('请输入有效的 HTTP 或 HTTPS 网址');
  const item={id:b.id||uid(),url,title:v.title.trim()||host(url),created:b.created||now(),folder:v.folder,star:!!v.star,note:v.note.trim(),tags:tagsOf(v.tags),deleted:0};
  const d={...db,items:isEdit?db.items.map(x=>x.id===b.id?item:x):db.items.concat(item)};
  commit(d,isEdit?'已保存修改':'已收藏到'+(folders.get(item.folder)?.name||'未分类'),()=>{if(!isEdit)tab='recent'})
 };
 form(isEdit?'编辑书签':'添加书签',
  input('url','网址',b.url,'type="text" inputmode="url" autocapitalize="off" placeholder="https://…" required')+
  '<p id="duplicateHint" class="desc" hidden></p>'+
  input('title','名称',b.title,'placeholder="留空使用网站域名"')+
  chooseFolder(folderId)+input('tags','标签',(b.tags||(page==='tag'?[arg]:[])).join('，'),'placeholder="用逗号分隔，例如 阅读，技术"')+
  '<label>备注<textarea name="note" placeholder="记下收藏理由">'+html(b.note||'')+'</textarea></label><label class="row"><input type="checkbox" name="star" '+(b.star||page==='star'||(!isEdit&&page==='home'&&tab==='starred')?'checked':'')+'>设为星标书签</label>',isEdit?'保存':'收藏',save);
 const u=$('[name=url]');
 u.oninput=()=>{const url=web(u.value.trim())||web('https://'+u.value.trim());const match=url&&active.find(x=>x.id!==b.id&&key(x.url)===url.href);
 $('#duplicateHint').hidden=!match;if(match)$('#duplicateHint').textContent='已收藏在「'+(paths.get(match.folder)||'未分类')+'」，继续保存将保留副本。'};
 u.oninput()
}
function editFolder(f){
 let color=f?f.color:db.folders.length%6;
 form(f?'编辑文件夹':'新建文件夹',input('name','名称',f?.name,'required placeholder="文件夹名称"')+
 chooseFolder(f?f.parent:page==='folder'?arg:'','上级文件夹','顶层',f?.id)+
 '<div class="row">'+palette.map((c,i)=>'<button type="button" data-color="'+i+'" class="color '+(i===color?'on':'')+'" style="background:'+c[2]+';--accent:'+c[2]+'" aria-label="颜色 '+(i+1)+'">'+(color===i?icon('Check'):'')+'</button>').join('')+'</div>',f?'保存':'新建',v=>{
   const name=v.name.trim();if(!name)return toast('请输入名称');
   if(db.folders.some(x=>x.name===name&&x.parent===v.folder&&x.id!==f?.id))return toast('该位置已有同名文件夹');
   const list=f?db.folders.map(x=>x===f?{...f,name,color,parent:v.folder,toolbar:!!f.toolbar&&name===f.name&&!v.folder,starter:false}:x):db.folders.concat(folder(name,v.folder,color));
   commit({...db,folders:list},f?'已更新文件夹':'已新建文件夹')
 });
 for(const el of document.querySelectorAll('[data-color]'))el.onclick=()=>{
  color=+el.dataset.color;for(const node of document.querySelectorAll('[data-color]')){node.classList.toggle('on',node===el);node.innerHTML=node===el?icon('Check'):''}
 }
}
function removeFolder(f){
 form('删除文件夹','<p>删除「'+html(f.name)+'」？书签与子文件夹将移至上一级，顶层书签将归入未分类。</p>','删除',()=>{
  const list=db.folders.filter(x=>x!==f),used=new Set(list.filter(x=>x.parent===f.parent).map(x=>x.name));
  const moved=list.map(x=>{if(x.parent!==f.id)return x;let n=x.name,i=2;while(used.has(n))n=x.name+' ('+(i++)+')';used.add(n);return {...x,parent:f.parent,name:n}});
  commit({...db,folders:moved,items:db.items.map(x=>x.folder===f.id?{...x,folder:f.parent}:x)},'已删除文件夹，内容已保留',()=>{page='folders';historyStack=[]})
 },true)
}
function menu(b){
 const info='<div class="desc">'+html(b.url)+'</div><p class="desc spaced">'+html(paths.get(b.folder)||'未分类')+'　'+new Date(b.created).toLocaleDateString()+'</p>'+
 (b.tags.length?'<div class="chips spaced">'+b.tags.map(t=>btn('tag','# '+html(t),'chip',t)).join('')+'</div>':'')+
 (b.note?'<p class="tip spaced" style="white-space:pre-wrap">'+html(b.note)+'</p>':'');
 sheet(b.title,info+(b.deleted?option('restore','RotateCcw','恢复书签',b.id)+option('delete','Trash2','永久删除',b.id):
  option('edit','Pencil','编辑书签',b.id)+option('starToggle','Star',b.star?'取消星标':'设为星标',b.id)+option('move','FolderInput','移动到文件夹',b.id)+option('copy','Copy','复制链接',b.id)+(native?option('share','Share2','分享链接',b.id):'')+option('select','ListChecks','批量管理',b.id)+option('delete','Trash2','移入回收站',b.id)))
}
function cancelSelect(){selecting=false;selection.clear();render()}
function batch(a,id){
 const set=id?new Set([id]):selection;
 if(!set.size)return toast('请先勾选书签');
 const patch=(fn,msg)=>commit({...db,items:db.items.map(b=>set.has(b.id)?fn(b):b)},msg);
 if(a==='move')form('移动 '+set.size+' 个书签',chooseFolder('','目标文件夹'),'移动',v=>patch(b=>({...b,folder:v.folder}),'已移动'));
 if(a==='batchTag')form('批量添加标签',input('tags','标签','','required placeholder="多个标签用逗号分开"'),'添加',v=>{const tags=tagsOf(v.tags);if(tags.length)patch(b=>({...b,tags:unique([...b.tags,...tags])}),'已添加标签');else toast('请输入标签')});
 if(a==='restore')patch(b=>({...b,deleted:0}),'已恢复书签');
 if(a==='delete'){
  const forever=page==='trash';
  form(forever?'永久删除':'移入回收站','<p>确定'+(forever?'永久删除':'移除')+'这 '+set.size+' 个书签？'+(forever?'此操作无法撤销。':'稍后可以在工具箱恢复。')+'</p>',forever?'永久删除':'移入回收站',()=>forever?commit({...db,items:db.items.filter(b=>!set.has(b.id))},'已永久删除'):patch(b=>({...b,deleted:now()}),'已移入回收站'),true)
 }
 if(a==='exportSome')exportBooks(set)
}
function transfer(){
 sheet('导入与导出','<div class="stack">'+panel('import','FileUp','导入书签','选择来自电脑浏览器的 HTML 文件')+panel('export','FileDown','导出书签','生成浏览器可导入的 HTML 文件','',1)+panel('backup','Database','完整备份','保存全部数据为 JSON 文件','',3)+panel('recover','History','恢复备份','用书签岛备份替换当前数据','',2)+btn('help','查看手机与电脑迁移指南 '+icon('ChevronRight',15),'link')+'</div>')
}
function help(){
 sheet('手机与电脑迁移指南','<div class="stack"><h3>电脑 → 书签岛</h3><p class="desc">在电脑 Chrome 的书签管理器选择「⋮ → 导出书签」，或在 Edge 收藏夹菜单导出。把 HTML 文件传到手机，在书签岛选择「导入导出 → 导入书签」，核对数量后合并。</p><h3>书签岛 → 电脑</h3><p class="desc">选「导出书签」，保存 HTML 文件并传到电脑。Chrome 在书签管理器的 ⋮ 菜单选择「导入书签」，Edge 在导入浏览器数据时选择收藏夹 HTML 文件，Firefox 在书签管理器选择「导入和备份 → 从 HTML 导入书签」。</p><p class="tip">导入通常会追加内容。请先备份原有书签，避免重复导入。手机和电脑之间不自动同步。</p><h3>在书签岛之间迁移</h3><p class="desc">使用完整备份和恢复可保留全部信息。备份为明文，请妥善保管。'+(native?'卸载前请先备份。':'本地版请使用同一浏览器和文件路径，换设备或清除浏览数据前请先备份。')+'</p>'+btn('transfer','导入与导出','primary wide')+'</div>')
}
let pickKind;
function pick(kind){
 pickKind=kind;closeSheet();
 if(native)return native.pick(kind);
 const el=$('#pick');el.accept=kind==='json'?'.json,application/json':'.html,.htm,text/html';el.value='';el.click()
}
$('#pick').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 if(file.size>32*1024*1024)return toast('请选择不超过 32 MB 的文件');
 try{receiveFile(pickKind,await file.text())}catch{toast('读取文件失败')}
};
function receiveFile(kind,source){
 try{
  source=source.replace(/^\uFEFF/,'');
  if(kind==='json'){
   const d=checkData(JSON.parse(source));
   return form('恢复完整备份','<p>备份中有 '+d.folders.length+' 个文件夹、'+d.items.filter(b=>!b.deleted).length+' 个书签。恢复会覆盖当前所有数据，包括回收站。</p><p class="tip">如需保留当前内容，请先取消并导出完整备份。</p>','覆盖恢复',()=>commit(d,'已恢复备份',()=>{historyStack=[];page='home';tab='recent'}),true)
  }
  const parsed=parseHTML(source);let next,count;
  form('导入书签','<p>识别到 <b>'+parsed.items.length+'</b> 个网页书签，<b>'+parsed.folders.length+'</b> 个文件夹。</p>'+
    (parsed.skipped?'<p class="desc">已跳过 '+parsed.skipped+' 个非网页或无效链接。</p>':'')+
    chooseFolder(page==='folder'?arg:'','导入位置','顶层（保留原目录）')+
    '<label>重复网址<select name="mode"><option value="folder">仅跳过同一文件夹内的重复网址</option><option value="any">全库跳过重复网址</option><option value="all">全部保留</option></select></label><p class="tip" id="summary"></p>','合并导入',()=>commit(next,'已导入 '+count+' 个书签',()=>{historyStack=[];page='home';tab='recent';window.scrollTo(0,0)}));
  const el=$('.sheet form');
  el.onchange=()=>{const v=Object.fromEntries(new FormData(el));next=merged(db,parsed,v.mode,v.folder);count=next.items.length-db.items.length;
   $('#summary').textContent='将新增 '+count+' 个书签、'+(next.folders.length-db.folders.length)+' 个文件夹，跳过 '+(parsed.items.length-count)+' 个重复网址。已有书签不会被删除。'};
  el.onchange()
 }catch(e){toast(kind==='json'?'无法识别备份，请选择书签岛的 JSON 文件':e.message)}
}
function saveFile(kind,text){
 const name='BookmarkIsle-'+new Date().toISOString().slice(0,10)+'.'+kind;
 if(native){native.save(name,text);closeSheet();return}
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([text],{type:kind==='json'?'application/json':'text/html;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);closeSheet();toast('已生成 '+name)
}
function exportBooks(scope=null){
 const n=scope?scope.size:active.length;
 if(!n)return toast('暂无可导出的书签');
 form('导出浏览器书签','<p>将导出 '+n+' 个书签和对应的文件夹层级。</p>'+
  '<label>各文件夹内的书签顺序<select name="order"><option value="source">原始顺序</option><option value="title">按名称排列</option><option value="site">按网站域名排列</option><option value="new">最新收藏在前</option><option value="old">最早收藏在前</option></select></label>'+
  '<p class="tip">保存 HTML 文件后传到电脑，在浏览器的书签管理器中选择导入。备注、星标和回收站不会导出，标签支持因浏览器而异。</p>'+btn('help','查看迁移指南','link'),'导出 HTML',v=>saveFile('html',browserHTML({...db,items:ordered(active,v.order)},scope)))
}
function openLink(url){
 if(!web(url))return;
 if(native)native.openLink(key(url));else window.open(key(url),'_blank','noopener,noreferrer')
}
function shared(text,s){
 const url=text.match(/https?:\/\/[^\s<>"“”]+/i)?.[0]?.replace(/[，。；！、】》）]+$/,'');
 if(!url||!web(url))return toast('分享内容中没有找到网页链接');
 editBook({url,title:s||text.replace(url,'').trim().slice(0,150)})
}
function searchFocus(){
 const input=matchMedia('(min-width:940px)').matches?$('#desktopSearch'):$('#q');
 input?.focus()
}
document.addEventListener('input',e=>{
 if(!['desktopSearch','q'].includes(e.target.id))return;
 closeSwipe();
 const s=e.target.value;
 if(page!=='search'){
  historyStack.push([page,arg,'',scrollY]);page='search';window.scrollTo(0,0);
  $('#content').innerHTML='<div class="mobile">'+searchBox('q')+'</div><div id="results"></div>'
 }
 query=s;shown=80;selecting=false;selection.clear();for(const el of [$('#q'),$('#desktopSearch')]){if(el!==e.target)el.value=s;el.parentElement.lastElementChild.hidden=!s}
 $('#results').innerHTML=searchResults()
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')back();if((e.ctrlKey||e.metaKey)&&e.key==='k'&&$('#overlay').hidden){e.preventDefault();go('search');searchFocus()}});
document.addEventListener('click',e=>{
 if(e.target===$('#overlay'))return closeSheet();
 const el=e.target.closest('[data-a]');if(!el)return;
 const {a,id}=el.dataset,b=id&&db.items.find(x=>x.id===id),f=folders.get(id);
 if(themeAction(a,id))return;
 switch(a){
  case 'home':case 'folders':case 'tags':case 'tools':go(a,'',true);break;
  case 'folder':case 'tag':case 'loose':case 'star':case 'trash':case 'dupes':go(a,id);break;
  case 'search':go('search');searchFocus();break;
  case 'clear':query='';cancelSelect();searchFocus();break;
  case 'tab':tab=id;shown=80;cancelSelect();break;
  case 'back':back();break;
  case 'close':closeSheet();break;
  case 'newFolder':editFolder();break;
  case 'folderMenu':sheet(f.name,option('editFolder','Pencil','编辑名称、上级和颜色',id)+option('sub','FolderPlus','新建子文件夹',id)+option('exportFolder','FileDown','导出此文件夹',id)+option('removeFolder','Trash2','删除文件夹',id));break;
  case 'sub':if(page!=='folder'||arg!==id)go('folder',id);editFolder();break;
  case 'editFolder':editFolder(f);break;
  case 'removeFolder':removeFolder(f);break;
  case 'exportFolder':exportBooks(new Set(active.filter(b=>below(b.folder,id)).map(b=>b.id)));break;
  case 'add':editBook();break;
  case 'edit':editBook(b);break;
  case 'open':openLink(b.url);break;
  case 'swipeDelete':
   if(b&&!b.deleted&&!selecting&&el.closest('.revealed'))
    commit({...db,items:db.items.map(x=>x===b?{...x,deleted:now()}:x)},'已移入回收站',null,id);
   break;
  case 'undoSwipe':
   if(b?.deleted)commit({...db,items:db.items.map(x=>x===b?{...x,deleted:0}:x)},'已恢复书签');
   break;
  case 'more':menu(b);break;
  case 'starToggle':commit({...db,items:db.items.map(x=>x===b?{...b,star:!b.star}:x)},b.star?'已取消星标':'已设为星标');break;
  case 'share':native.share(b.title,b.url);closeSheet();break;
  case 'copy':if(native){native.copy(b.url);toast('已复制链接')}else navigator.clipboard.writeText(b.url).then(()=>toast('已复制链接'),()=>toast('复制失败，请手动选择网址'));closeSheet();break;
  case 'renameTag':form('修改标签',input('tag','名称',arg,'required')+'<p class="desc">将更新使用该标签的全部书签。</p>','保存',v=>{
   const newName=v.tag.trim();if(!newName||/[,，]/.test(newName))return toast('请输入单个标签');
   commit({...db,items:db.items.map(x=>({...x,tags:unique(x.tags.map(t=>t===arg?newName:t))}))},'已更新标签',()=>arg=newName)
  });break;
  case 'select':if(!current.length)return toast('当前没有书签');closeSheet();selecting=true;if(id)selection.add(id);render();$('.bulk')?.scrollIntoView({block:'nearest'});break;
  case 'cancelSelect':cancelSelect();break;
  case 'toggle':if(selection.has(id))selection.delete(id);else selection.add(id);render();break;
  case 'all':selection=selection.size===current.length?new Set():new Set(current.map(b=>b.id));render();break;
  case 'move':case 'batchTag':case 'delete':case 'restore':case 'exportSome':batch(a,id);break;
  case 'layout':layout=layout==='list'?'blocks':'list';render();break;
  case 'sort':sheet('排序方式',[['new','最新收藏'],['old','最早收藏'],['title','书签名称'],['site','网站域名'],['source','原始顺序']].map(([v,s])=>option('sortBy','ArrowUpDown',s,v,sort===v)).join(''));break;
  case 'sortBy':sort=id;closeSheet();render();break;
  case 'moreRows':shown+=100;render();break;
  case 'transfer':transfer();break;
  case 'help':help();break;
  case 'import':pick('html');break;
  case 'recover':pick('json');break;
  case 'export':exportBooks();break;
  case 'backup':saveFile('json',JSON.stringify(db));break
 }
});
initAppearance();
render();
if(native)native.ready();

