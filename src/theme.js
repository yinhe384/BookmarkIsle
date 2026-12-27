
// The device appearance stays out of HTML and JSON bookmark exports.
const appearanceKey='isle-appearance-1',nightMedia=matchMedia('(prefers-color-scheme: dark)');
const defaultLook={mode:'auto',photo:'',position:50,shade:42};
const systemRoles=['bg','paper','ink','muted','line','accent','onAccent','tint','onTint','secondary','onSecondary','tertiary','onTertiary'];
let appearance={...defaultLook},draft=null,usesMonet=false;
function initAppearance(){
 try{
  const saved=JSON.parse((native?.appearance?native.appearance():localStorage.getItem(appearanceKey))||'{}');
  if(['auto','day','night'].includes(saved.mode))appearance.mode=saved.mode;
  if(validPhoto(saved.photo))appearance.photo=saved.photo;
  for(const name of ['position','shade'])if(Number.isFinite(saved[name])&&saved[name]>=0&&saved[name]<=100)appearance[name]=saved[name]
 }catch{}
 applyTheme();
 if(nightMedia.addEventListener)nightMedia.addEventListener('change',applyTheme);
 else nightMedia.addListener(applyTheme);
 $('#chooseCover').onchange=readBrowserPhoto
}
function validPhoto(s){return typeof s==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(s)}
function applyTheme(){
 const a=draft||appearance,body=document.body;
 const dark=a.mode==='auto'?(native?.night?native.night():nightMedia.matches):a.mode==='night';
 body.classList.toggle('dark',dark);
 let colors={};
 try{colors=JSON.parse(native?.palette?.(dark)||'{}')}catch{}
 usesMonet=systemRoles.every(k=>/^#[0-9a-f]{6}$/i.test(colors[k]));
 for(const k of systemRoles){
  if(usesMonet)body.style.setProperty('--'+k,colors[k]);
  else body.style.removeProperty('--'+k)
 }
 if(native?.bars)native.bars(dark);
 body.classList.toggle('photo',!!a.photo);
 if(a.photo)body.style.setProperty('--cover','url("'+a.photo+'")');
 else body.style.removeProperty('--cover');
 setPosition(a)
}
function setPosition(a){
 document.body.style.setProperty('--pos',a.position+'%');
 document.body.style.setProperty('--shade',a.shade/100)
}
function previewPhoto(src){
 if(!draft)return;
 if(!validPhoto(src))return toast('无法读取图片，请换一张试试');
 draft.photo=src;draft.position=50;applyTheme();appearanceSheet()
}
async function readBrowserPhoto(event){
 const file=event.target.files[0],previous=draft;
 if(!file||!previous)return;
 try{
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
   const image=new Image();image.src=data;await image.decode();
   const ratio=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
   if(draft===previous)previewPhoto(canvas.toDataURL('image/jpeg',.85))
 }catch{toast('这张图片无法打开，请换一张')}
}
function appearanceSheet(){
 if(!draft)draft={...appearance};
 const d=draft;
 const modes=[['auto','跟随系统'],['day','浅色'],['night','深色']].map(([key,name])=>btn('setMode',name,d.mode===key?'on':'',key)).join('');
 const range=(k,s)=>'<label><span>'+s+' <output id="v-'+k+'">'+d[k]+'%</output></span><input type="range" data-range="'+k+'" min="0" max="100" value="'+d[k]+'"></label>';
 form('外观与背景',
  '<div class="coverPreview hero"><div class="grow"><h1>我的书签</h1><p>'+active.length+' 个书签 · '+db.folders.length+' 个文件夹</p></div></div>'+
  '<div class="row">'+btn('photoPick',icon('ImagePlus',18)+(d.photo?'替换图片':'选择图片'),'plain grow')+(d.photo?btn('removePhoto',icon('ImageOff',18)+'移除','plain grow'):'')+'</div>'+
  (d.photo?range('position','上下位置')+range('shade','遮罩深度'):'')+
  '<div class="bar modeTitle"><b>显示模式</b><small>'+(usesMonet?'莫奈 · 系统动态色':'默认紫色')+'</small></div><div class="modes">'+modes+'</div>'+
  '<p class="desc">所有页面共用顶部背景。图片仅保存在本机。</p>','保存',()=>{
   try{
    const data=JSON.stringify(draft);
    if(native?.setAppearance){if(!native.setAppearance(data))throw Error()}
    else localStorage.setItem(appearanceKey,data)
   }catch{return toast('保存失败，请换用较小的图片或检查可用空间')}
   appearance=draft;draft=null;closeSheet();render();toast('外观已保存')
  });
 document.querySelectorAll('[data-range]').forEach(el=>el.oninput=()=>{
  const k=el.dataset.range;draft[k]=Number(el.value);$('#v-'+k).textContent=el.value+'%';setPosition(draft)
 })
}
function themeAction(a,id){
 switch(a){
  case 'appearance':appearanceSheet();break;
  case 'setMode':draft.mode=id;applyTheme();appearanceSheet();break;
  case 'photoPick':if(native?.pickPhoto)native.pickPhoto();else{$('#chooseCover').value='';$('#chooseCover').click()}break;
  case 'removePhoto':draft.photo='';draft.position=50;draft.shade=42;applyTheme();appearanceSheet();break;
  default:return false
 }
 return true
}

