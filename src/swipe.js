
// Only one delete action may be exposed. The swipe itself never deletes a bookmark.
let revealed=null,drag=null,ignoreClick=false;
function positionRow(row,open){
 row.classList.remove('dragging');
 row.classList.toggle('revealed',open);
 row.style.removeProperty('--offset');
 row.querySelector('.swipeDelete').disabled=!open;
 revealed=open?row:null
}
function closeSwipe(){
 const row=drag?.row||revealed;
 drag=null;
 if(row)positionRow(row,false);
 return !!row
}
function startSwipe(e){
 if(!e.isPrimary){closeSwipe();return}
 ignoreClick=false;
 if(e.button!==0||e.target.closest('.swipeDelete'))return;
 const row=e.target.closest('.swipeable');
 const wasOpen=!!revealed;
 if(row!==revealed)closeSwipe();
 if(!row)return;
 drag={row,id:e.pointerId,x:e.clientX,y:e.clientY,width:row.querySelector('.swipeDelete').offsetWidth,
  open:row===revealed,wasOpen,sliding:false};
}
function moveSwipe(e){
 const d=drag;
 if(!d||e.pointerId!==d.id)return;
 const dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.sliding){
  if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
  ignoreClick=true;
  if(Math.abs(dx)<=Math.abs(dy)*1.25){closeSwipe();return}
  d.sliding=true;d.row.classList.add('dragging');
  if(d.row.hasPointerCapture(e.pointerId)===false)d.row.setPointerCapture(e.pointerId);
 }
 const offset=Math.min(0,Math.max(-d.width,dx-(d.open?d.width:0)));
 d.row.style.setProperty('--offset',offset+'px')
}
function endSwipe(e){
 const d=drag;
 if(!d||e.pointerId!==d.id)return;
 drag=null;
 if(e.type!=='pointerup'){positionRow(d.row,false);return}
 if(d.sliding){
  const dx=e.clientX-d.x;
  positionRow(d.row,d.open?dx<20:dx<=-Math.min(35,d.width*.44))
 }else if(d.wasOpen){
  ignoreClick=true;positionRow(d.row,false)
 }
}
document.addEventListener('pointerdown',startSwipe,true);
document.addEventListener('pointermove',moveSwipe,true);
document.addEventListener('pointerup',endSwipe,true);
document.addEventListener('pointercancel',endSwipe,true);
// Stop a horizontal fling consuming the first tap on Delete. Leave vertical scrolling native.
document.getElementById('content').addEventListener('touchmove',e=>{
 if(drag?.sliding&&e.cancelable)e.preventDefault()
},{passive:false});
document.addEventListener('click',e=>{
 if(ignoreClick&&e.detail!==0){
  ignoreClick=false;e.preventDefault();e.stopImmediatePropagation()
 }
},true);
window.addEventListener('scroll',()=>{if(revealed&&!drag)closeSwipe()},{passive:true});
window.addEventListener('blur',closeSwipe);

