// Node 20+, sharp and lucide
const fs=require('fs'), sharp=require('sharp'),lucide=require('lucide')
const read=p=>fs.readFileSync('src/'+p,'utf8')
const names='ImagePlus ImageOff Images Sun Moon Monitor Search ArrowRightLeft Plus Bookmark BookmarkPlus BookOpen Folder FolderPlus Folders Tags Tag Wrench LayoutGrid List SlidersHorizontal ArrowDownWideNarrow Ellipsis Star Trash2 ChevronRight ChevronLeft ChevronDown Check X CheckCheck Square CheckSquare2 Copy ExternalLink Pencil FolderInput FileUp FileDown Download Upload History RefreshCcw Info AlertCircle CircleHelp ArrowUpRight Archive Restore RotateCcw ArrowLeft HardDrive Smartphone Laptop ListChecks Globe Compass Clock3 Share2 ArrowUpDown Inbox Database FileJson Layers3 CirclePlus CircleCheck CircleMinus Menu BookMarked Send HorizontalSquare Settings2 MousePointerClick Sparkles BriefcaseBusiness GraduationCap Palette Coffee FolderOpen MoreHorizontal Link2 CheckCircle2 CloudOff ShieldCheck ArrowDownToLine ArrowUpFromLine Import FileCode'.split(' ')
const icons={}
for(const name of names)if(lucide[name])icons[name]=lucide[name].map(([tag,obj])=>'<'+tag+' '+Object.entries(obj).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
const logo=read('logo.svg').trim()
;(async()=>{
  
  const page=read('page.html').replace('LOGO_URI',()=>encodeURIComponent(logo)).replace('LOGO_HTML',()=>JSON.stringify(logo))
   .replace('APP_STYLE',()=>read('style.css'))
   .replace('ICON_MAP',()=>JSON.stringify(icons)).replace('ICON_LICENSE',()=>read('lucide-LICENSE.txt'))
   .replace('APP_CODE',()=>read('core.js')+read('theme.js')+read('swipe.js')+read('app.js'))
  fs.writeFileSync('书签岛.html',page)
  fs.writeFileSync('app/src/main/assets/index.html',page)
  await sharp(Buffer.from(logo)).resize(192).png().toFile('app/src/main/res/drawable/isle.png')
})().catch(e=>{console.error(e);process.exitCode=1})

