"use strict";
/* Moon — personal reader. Books, covers, place, bookmarks and settings are
   stored on-device in IndexedDB. No server, no account.
   Book FILES are stored as raw bytes in their own store ("files"), never as
   a File/Blob: iOS loses Blob objects kept in IndexedDB ("The object can
   not be found here"), which made added books impossible to open. Metadata
   (page, status…) lives apart, so saving your place never rewrites the
   book file itself. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const SHELVES=["assets/shelf-a.jpg","assets/shelf-b.jpg","assets/shelf-c.jpg"];
const STATUSES=["all","want","reading","finished","favorite"];
const svg=(paths,size=23,fill=false)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill?"currentColor":"none"}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const I={
 shelves:svg('<path d="M5 4v13M9.5 4v13M14 5.2l3.4 12.3"/><path d="M3 20.4h18"/>'),
 manage:svg('<path d="M14.5 5.5 18.5 9.5 9 19H5v-4z"/><path d="m12.8 7.2 4 4"/>'),
 saved:svg('<path d="M7 3.8h10V20.6l-5-3.5-5 3.5z"/>'),
 settings:svg('<path d="M7 4v6M7 14.5V20M12 4v2.5M12 11V20M17 4v9M17 17.5V20"/><circle cx="7" cy="12.2" r="2.1"/><circle cx="12" cy="8.7" r="2.1"/><circle cx="17" cy="15.2" r="2.1"/>'),
 globe:svg('<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6S9.6 5.8 12 3.4z"/>'),
 book:svg('<path d="M12 5.8C10.5 4.2 8.1 3.5 4.6 3.5v15.2c3.5 0 5.9.7 7.4 2.3 1.5-1.6 3.9-2.3 7.4-2.3V3.5c-3.5 0-5.9.7-7.4 2.3z"/><path d="M12 5.8V21"/>'),
 star:svg('<path d="m12 4 2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 9.5l5.2-.7z"/>',15,true),
 pencil:svg('<path d="M14.5 5.5 18.5 9.5 9 19H5v-4z"/><path d="m12.8 7.2 4 4"/>',15),
 check:svg('<path d="m5 12.6 4.4 4.4L19 7.4"/>',20),
 chevEnd:`<svg class="flipRtl" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 5 7 7-7 7"/></svg>`,
 back:`<svg class="flipRtl" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 5-7 7 7 7"/></svg>`,
 x:svg('<path d="m6 6 12 12M18 6 6 18"/>',18),
 trash:svg('<path d="M4.5 6.5h15M9.5 6V4.2h5V6M6.5 6.5l.9 13h9.2l.9-13M10 10.5v5.5M14 10.5v5.5"/>',19),
 camera:svg('<path d="M4 8.2A1.7 1.7 0 0 1 5.7 6.5h2l1.4-2h5.8l1.4 2h2A1.7 1.7 0 0 1 20 8.2v9.1a1.7 1.7 0 0 1-1.7 1.7H5.7A1.7 1.7 0 0 1 4 17.3z"/><circle cx="12" cy="12.6" r="3.4"/>',26),
 person:svg('<circle cx="12" cy="8" r="3.6"/><path d="M5.2 19.6c1.3-3.2 3.8-4.8 6.8-4.8s5.5 1.6 6.8 4.8"/>',30),
 alert:svg('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><circle cx="12" cy="17" r=".4" fill="currentColor"/>',20),
 plus:svg('<path d="M12 5v14M5 12h14"/>',20),
 bell:svg('<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.6 3H4.4z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>')};
/* First eight keep their old order so a saved choice stays the same colour;
   each now paints the top bar in its real colour, and new colours follow. */
const ACCENTS=[
 {name:"Cream",ar:"كريمي",top:"#faf6ee",ink:"#26221c",accent:"#1f7ae0",aInk:"#fff",soft:"#fffdf8"},
 {name:"Blue",ar:"أزرق",top:"#1f7ae0",ink:"#ffffff",accent:"#1f7ae0",aInk:"#fff",soft:"#eef5fd"},
 {name:"Green",ar:"أخضر",top:"#159a6c",ink:"#ffffff",accent:"#12805a",aInk:"#fff",soft:"#e9f6f0"},
 {name:"Yellow",ar:"أصفر",top:"#f5b301",ink:"#3a2d00",accent:"#c98f00",aInk:"#fff",soft:"#fff8e1"},
 {name:"Pink",ar:"وردي",top:"#e7548c",ink:"#ffffff",accent:"#d63d78",aInk:"#fff",soft:"#fdeef4"},
 {name:"Purple",ar:"بنفسجي",top:"#7b4fd0",ink:"#ffffff",accent:"#6d3fc4",aInk:"#fff",soft:"#f1ebfc"},
 {name:"Peach",ar:"خوخي",top:"#e97a3c",ink:"#ffffff",accent:"#d96524",aInk:"#fff",soft:"#fdf0e6"},
 {name:"White",ar:"أبيض",top:"#ffffff",ink:"#1c1c1e",accent:"#333333",aInk:"#fff",soft:"#ffffff"},
 {name:"Turquoise",ar:"فيروزي",top:"#0e9594",ink:"#ffffff",accent:"#0b7d7c",aInk:"#fff",soft:"#e6f5f5"},
 {name:"Navy",ar:"كحلي",top:"#1d3557",ink:"#ffffff",accent:"#26507f",aInk:"#fff",soft:"#eaf0f7"},
 {name:"Rose",ar:"أحمر وردي",top:"#d64550",ink:"#ffffff",accent:"#c23340",aInk:"#fff",soft:"#fdeeee"},
 {name:"Olive",ar:"زيتوني",top:"#6a994e",ink:"#ffffff",accent:"#57823d",aInk:"#fff",soft:"#eff5e9"},
 {name:"Burgundy",ar:"عنابي",top:"#8e2a4a",ink:"#ffffff",accent:"#7c2140",aInk:"#fff",soft:"#f8ecf0"},
 {name:"Sky",ar:"سماوي",top:"#8ecae6",ink:"#12394d",accent:"#1b8fb4",aInk:"#fff",soft:"#edf7fc"},
 {name:"Coffee",ar:"قهوة",top:"#7f5539",ink:"#ffffff",accent:"#6f4527",aInk:"#fff",soft:"#f6efe8"}];
/* App icon choices: the primary white icon (native name null) plus the
   two iOS alternate icons registered in the native project. The preview
   images are the real icons, small books centred on each background. */
const APP_ICONS=[
 {id:"white",native:null,img:"assets/icon-white.png",label:"appIconWhite"},
 {id:"orange",native:"AppIconOrange",img:"assets/icon-orange.png",label:"appIconOrange"},
 {id:"cream",native:"AppIconCream",img:"assets/icon-cream.png",label:"appIconCream"}];
const AR_FALLBACK=',"Geeza Pro","Segoe UI",Tahoma,sans-serif';
const FONTS=[
 {name:"System",css:'-apple-system,"SF Pro Text","Helvetica Neue",Arial'+AR_FALLBACK},
 {name:"Serif",css:'Georgia,"Times New Roman"'+AR_FALLBACK},
 {name:"Rounded",css:'ui-rounded,"SF Pro Rounded",-apple-system'+AR_FALLBACK},
 {name:"Classic",css:'"Palatino Linotype",Palatino,Georgia'+AR_FALLBACK}];

/* ---------- Language (English / العربية, full RTL flip) ---------- */
const STR={
en:{all:"All Books",want:"Want to Read",reading:"Reading",finished:"Finished",favorite:"Favorites",
 search:"Search your books…",cancel:"Cancel",settings:"Settings",menu:"Menu",filter:"Filter",
 addBook:"Add a book",manageBar:"Managing your library — tap a book to edit it.",done:"Done",
 myShelves:"My shelves",manageBooks:"Manage books",savedQuotes:"Saved quotes",
 morning:"Good morning",afternoon:"Good afternoon",evening:"Good evening",night:"Good night",
 stoppedAt:"Stopped at page {p}",stoppedOf:"Stopped at page {p} of {n}",resume:"Resume",
 emptyShelf:"Your shelves are waiting for their first book.",emptyShelfSub:"Tap the round book button to add one from your files.",
 noBooks:"No books here yet.",noBooksSub:"Try another shelf or search.",
 yourName:"Your name",changePhoto:"Change photo…",colour:"COLOUR",
 colourNote:"Colour changes the top bar, buttons and settings. The shelf always stays wooden.",
 font:"Font",language:"Language",addFont:"Add your own font…",nameSaved:"Name saved",
 notifications:"Notifications",dailyReminder:"Daily reading reminder",notifyTime:"Time",
 notifyDenied:"Allow notifications in iPhone Settings to receive the daily reminder.",
 notifyOn:"Daily reminder on",notifyOff:"Daily reminder off",
 appIcon:"APP ICON",appIconWhite:"White",appIconOrange:"Orange",appIconCream:"Cream",appIconChanged:"App icon changed",
 appIconUnavailable:"The app icon can be changed in the iPhone app.",
 appIconFailed:"Could not change the app icon. Please try again.",
 photoUpdated:"Photo updated",fontAdded:"Font added",saved:"Saved",
 bookDetails:"Book details",changeCover:"Change cover…",title:"Title",author:"Author",
 readingStatus:"Reading status",markFav:"Mark as favorite",saveChanges:"Save changes",
 openBook:"Open book",removeBook:"Remove from my shelves",coverUpdated:"Cover updated",
 pages:"{n} pages",stoppedPage:"stopped at page {p}",
 confirmRemove:"Remove “{t}” from your shelves?",bookRemoved:"Book removed",
 noShelves:"No shelves of your own yet. Create one below, then put books on it from Manage books → tap a book.",
 shelfNamePh:"Shelf name, e.g. رواياتي",create:"Create",booksCount:"{n} book",booksCountPl:"{n} books",
 confirmDelShelf:"Delete the shelf “{t}”? Your books stay in your library.",shelfCreated:"Shelf “{t}” created",
 savedPages:"{n} saved page",savedPagesPl:"{n} saved pages",page:"Page {p}",
 noSaved:"No saved pages yet. While reading, tap the bookmark to save a page here.",
 adding:"Adding “{t}”…",bookAdded:"Book added to your shelf",booksAdded:"{n} books added",
 couldNotAdd:"Could not add {t}",unsupported:"This file type is not supported. Add a PDF, EPUB, TXT or MD book.",
 damaged:"This file looks damaged, so it was not added. Try downloading it again.",
 verifyFailed:"The book could not be saved safely, so it was not added. Please try again.",
 opening:"Opening your book…",pageOf:"{p} of {n}",allPages:"All pages",savePage:"Save this page",back:"Back",
 gridNote:"{n} pages — tap one to jump to it.",pageSaved:"Page {p} saved",pageUnsaved:"Removed from saved quotes",
 didNotOpen:"This book did not open.",
 brokenCopy:"This copy was saved by an older version and its file is missing. Remove this copy, then add the book again from your files — new books are checked before they reach your shelf, so this will not happen again.",
 openFailed:"Something went wrong opening this book. Please try again.",
 tryAgain:"Try again",backShelves:"Back to shelves",removeCopy:"Remove this copy",
 storageUnavailable:"Storage is not available in this browser."},
ar:{all:"كل الكتب",want:"أريد قراءته",reading:"أقرأه الآن",finished:"أنهيته",favorite:"المفضلة",
 search:"ابحث في كتبك…",cancel:"إلغاء",settings:"الإعدادات",menu:"القائمة",filter:"تصفية",
 addBook:"أضف كتاباً",manageBar:"أنت ترتّب مكتبتك — اضغط على كتاب لتعديله.",done:"تم",
 myShelves:"رفوفي",manageBooks:"إدارة الكتب",savedQuotes:"الاقتباسات المحفوظة",
 morning:"صباح الخير",afternoon:"طاب يومك",evening:"مساء الخير",night:"ليلة سعيدة",
 stoppedAt:"توقفت عند الصفحة {p}",stoppedOf:"توقفت عند الصفحة {p} من {n}",resume:"أكمل",
 emptyShelf:"رفوفك تنتظر كتابها الأول.",emptyShelfSub:"اضغط على زر الكتاب الدائري لتضيف كتاباً من ملفاتك.",
 noBooks:"لا كتب هنا بعد.",noBooksSub:"جرّب رفاً آخر أو ابحث.",
 yourName:"اسمك",changePhoto:"غيّر الصورة…",colour:"اللون",
 colourNote:"اللون يغيّر الشريط العلوي والأزرار والإعدادات. الرف يبقى خشبياً دائماً.",
 font:"الخط",language:"اللغة",addFont:"أضف خطك الخاص…",nameSaved:"حُفظ الاسم",
 notifications:"الإشعارات",dailyReminder:"تذكير يومي بالقراءة",notifyTime:"الوقت",
 notifyDenied:"اسمح بالإشعارات من إعدادات الآيفون ليصلك التذكير اليومي.",
 notifyOn:"تم تفعيل التذكير اليومي",notifyOff:"تم إيقاف التذكير اليومي",
 appIcon:"أيقونة التطبيق",appIconWhite:"أبيض",appIconOrange:"برتقالي",appIconCream:"كريمي",appIconChanged:"تغيّرت أيقونة التطبيق",
 appIconUnavailable:"يمكن تغيير أيقونة التطبيق من داخل تطبيق الآيفون.",
 appIconFailed:"تعذّر تغيير أيقونة التطبيق. حاول مرة أخرى.",
 photoUpdated:"حُدّثت الصورة",fontAdded:"أُضيف الخط",saved:"حُفظ",
 bookDetails:"تفاصيل الكتاب",changeCover:"غيّر الغلاف…",title:"العنوان",author:"المؤلف",
 readingStatus:"حالة القراءة",markFav:"اجعله من المفضلة",saveChanges:"حفظ التغييرات",
 openBook:"افتح الكتاب",removeBook:"احذفه من رفوفي",coverUpdated:"حُدّث الغلاف",
 pages:"{n} صفحة",stoppedPage:"توقفت عند الصفحة {p}",
 confirmRemove:"هل تحذف «{t}» من رفوفك؟",bookRemoved:"حُذف الكتاب",
 noShelves:"ليس لديك رفوف خاصة بعد. أنشئ واحداً في الأسفل، ثم ضع الكتب فيه من إدارة الكتب ← اضغط على كتاب.",
 shelfNamePh:"اسم الرف، مثلاً: رواياتي",create:"أنشئ",booksCount:"كتاب واحد",booksCountPl:"{n} كتب",
 confirmDelShelf:"هل تحذف رف «{t}»؟ كتبك تبقى في مكتبتك.",shelfCreated:"أُنشئ رف «{t}»",
 savedPages:"صفحة محفوظة واحدة",savedPagesPl:"{n} صفحات محفوظة",page:"الصفحة {p}",
 noSaved:"لا صفحات محفوظة بعد. أثناء القراءة، اضغط على العلامة لحفظ صفحة هنا.",
 adding:"جارٍ إضافة «{t}»…",bookAdded:"أُضيف الكتاب إلى رفك",booksAdded:"أُضيفت {n} كتب",
 couldNotAdd:"تعذّرت إضافة {t}",unsupported:"هذا النوع من الملفات غير مدعوم. أضف كتاب PDF أو EPUB أو TXT أو MD.",
 damaged:"يبدو هذا الملف تالفاً، فلم يُضف. جرّب تنزيله من جديد.",
 verifyFailed:"تعذّر حفظ الكتاب بأمان، فلم يُضف. حاول مرة أخرى.",
 opening:"جارٍ فتح كتابك…",pageOf:"{p} من {n}",allPages:"كل الصفحات",savePage:"احفظ هذه الصفحة",back:"رجوع",
 gridNote:"{n} صفحة — اضغط على واحدة للانتقال إليها.",pageSaved:"حُفظت الصفحة {p}",pageUnsaved:"أُزيلت من الاقتباسات المحفوظة",
 didNotOpen:"لم يُفتح هذا الكتاب.",
 brokenCopy:"هذه النسخة حُفظت بنسخة قديمة وملفها مفقود. احذف هذه النسخة ثم أضف الكتاب من جديد من ملفاتك — الكتب الجديدة تُفحص قبل أن تصل إلى رفك، فلن يتكرر هذا.",
 openFailed:"حدث خطأ أثناء فتح هذا الكتاب. حاول مرة أخرى.",
 tryAgain:"حاول مرة أخرى",backShelves:"عودة إلى الرفوف",removeCopy:"احذف هذه النسخة",
 storageUnavailable:"التخزين غير متاح في هذا المتصفح."}};
const lang=()=>settings.lang==="ar"?"ar":"en";
function t(k,vars){ let s=(STR[lang()]&&STR[lang()][k])||STR.en[k]||k;
  if(vars) for(const key in vars) s=s.replace("{"+key+"}",vars[key]); return s; }
const plural=(n,one,many)=>n===1?t(one,{n}):t(many,{n});

/* ---------- IndexedDB (v2: files apart from metadata) ---------- */
let dbPromise=null;
function db(){ if(dbPromise) return dbPromise;
  dbPromise=new Promise((res,rej)=>{
    const r=indexedDB.open("moon-library",2);
    r.onupgradeneeded=()=>{const d=r.result;
      if(!d.objectStoreNames.contains("books")) d.createObjectStore("books",{keyPath:"id"});
      if(!d.objectStoreNames.contains("bookmarks")) d.createObjectStore("bookmarks",{keyPath:"id"});
      if(!d.objectStoreNames.contains("settings")) d.createObjectStore("settings",{keyPath:"key"});
      if(!d.objectStoreNames.contains("files")) d.createObjectStore("files",{keyPath:"id"});};
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);});
  return dbPromise; }
async function idb(stores,mode,fn){ const d=await db();
  return new Promise((res,rej)=>{ const tx=d.transaction(stores,mode);
    let req; try{ req=fn(tx); }catch(e){ rej(e); return; }
    tx.oncomplete=()=>res(req?req.result:undefined);
    tx.onerror=()=>rej(tx.error); tx.onabort=()=>rej(tx.error||new Error("aborted")); }); }
const getAll=s=>idb(s,"readonly",tx=>tx.objectStore(s).getAll());
const getOne=(s,k)=>idb(s,"readonly",tx=>tx.objectStore(s).get(k));
const put=(s,v)=>idb(s,"readwrite",tx=>tx.objectStore(s).put(v));
const del=(s,k)=>idb(s,"readwrite",tx=>tx.objectStore(s).delete(k));
/* Metadata only — never carries the book file, so page saves stay tiny. */
const metaOf=b=>{ const m={...b}; delete m.fileBlob; delete m.pages; delete m.data; return m; };
const putMeta=b=>put("books",metaOf(b));

/* ---------- State ---------- */
let books=[], bookmarks=[];
let settings={name:"Moon",accent:0,font:0,photo:null,customFont:null,customShelves:[],lang:"en",notify:true,notifyTime:"20:00",appIcon:"white"};
let filter="all", query="", manageMode=false;
const bookById=id=>books.find(b=>b.id===id);
let toastTimer=null;
function toast(msg,type="ok"){ const el=$("#toast");
  const icon=type==="loading"?'<span class="spin"></span>'
    :type==="error"?I.alert:I.check;
  el.className=type==="error"?"error":"";
  el.innerHTML=`<span class="ti">${icon}</span><span>${esc(msg)}</span>`;
  clearTimeout(toastTimer);
  if(type!=="loading") toastTimer=setTimeout(()=>el.classList.add("hidden"),2700); }
function hideToast(){ $("#toast").classList.add("hidden"); }

/* Instant synchronous backups for place + marked pages (a whole-record
   IndexedDB write can be lost if the app closes right after a page turn). */
const store={
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} } };
const savedPage=id=>{ const n=parseInt(store.get("moon-pos-"+id),10);
  return Number.isFinite(n)&&n>0?n:null; };
const rememberPage=(id,n)=>store.set("moon-pos-"+id,String(n));
const savedMarks=id=>{ try{ const a=JSON.parse(store.get("moon-marks-"+id)||"[]");
  return Array.isArray(a)?a.filter(n=>Number.isFinite(n)):[]; }catch(e){ return []; } };
const rememberMarks=(id,pages)=>store.set("moon-marks-"+id,JSON.stringify(pages));

async function loadSettings(){ const rows=await getAll("settings");
  const row=rows.find(r=>r.key==="main"); if(row) settings={...settings,...row.value};
  if(!Array.isArray(settings.customShelves)) settings.customShelves=[];
  if(!APP_ICONS.some(a=>a.id===settings.appIcon)) settings.appIcon="white"; }
async function saveSettings(){ await put("settings",{key:"main",value:settings}); }
function fitUserName(){ const el=$("#userName"), block=$("#titleBlock");
  if(!el||!block) return;
  let size=27; el.style.fontSize=size+"px";
  while(size>15 && el.scrollWidth>block.clientWidth){ size-=1; el.style.fontSize=size+"px"; } }
async function applySettings(){
  const a=ACCENTS[settings.accent]||ACCENTS[0], root=document.documentElement.style;
  root.setProperty("--topbar",a.top); root.setProperty("--topbar-ink",a.ink);
  root.setProperty("--accent",a.accent); root.setProperty("--accent-ink",a.aInk);
  root.setProperty("--sheet-bg",a.soft);
  root.setProperty("--ring",settings.accent===0?"#19b98a":a.accent);
  root.setProperty("--addbtn",settings.accent===0?"#ffffff":a.accent);
  root.setProperty("--addbtn-ink",settings.accent===0?"#222222":a.aInk);
  $("#userName").textContent=settings.name||"Moon";
  const pb=$("#profileBtn");
  if(settings.photo){ $("#profileImg").src=settings.photo; pb.classList.add("hasPhoto"); }
  else pb.classList.remove("hasPhoto");
  applyLanguage();
  if(settings.customFont && settings.font==="custom"){
    try{ const f=new FontFace("MoonCustomFont",`url(${settings.customFont.data})`);
      await f.load(); document.fonts.add(f);
      root.setProperty("--font",'"MoonCustomFont"'+AR_FALLBACK); fitUserName(); return;
    }catch(e){/* fall through */}
  }
  const f=FONTS[settings.font]||FONTS[0]; root.setProperty("--font",f.css);
  fitUserName();
}
function applyLanguage(){
  const ar=lang()==="ar";
  document.documentElement.lang=ar?"ar":"en";
  document.documentElement.dir=ar?"rtl":"ltr";
  $("#searchInput").placeholder=t("search");
  $("#searchClose").textContent=t("cancel");
  $("#manageText").textContent=t("manageBar");
  $("#manageDone").textContent=t("done");
  $("#profileBtn").setAttribute("aria-label",t("settings"));
  $("#searchBtn").setAttribute("aria-label",t("search"));
  $("#filterIconBtn").setAttribute("aria-label",t("filter"));
  $("#menuBtn").setAttribute("aria-label",t("menu"));
  $("#addBtn").setAttribute("aria-label",t("addBook"));
  $("#readerBack").setAttribute("aria-label",t("back"));
  $("#readerGrid").setAttribute("aria-label",t("allPages"));
  $("#readerBookmark").setAttribute("aria-label",t("savePage"));
}
window.addEventListener("resize",fitUserName);

/* ---------- Shelf ---------- */
/* The book you opened last comes first; a newly added book is first too. */
const shelfOrder=b=>Math.max(b.lastReadAt||0,b.addedAt||0);
function visibleBooks(){ return books.filter(b=>{
  if(filter==="favorite" && !b.favorite) return false;
  if(filter.startsWith("shelf:") && !(b.shelfIds||[]).includes(filter.slice(6))) return false;
  if(filter!=="all" && filter!=="favorite" && !filter.startsWith("shelf:") && b.status!==filter) return false;
  if(query && !(b.title+" "+(b.author||"")).toLowerCase().includes(query)) return false;
  return true; }).sort((a,b)=>shelfOrder(b)-shelfOrder(a)); }

function renderShelves(){
  const list=visibleBooks(), wrap=$("#shelves"); wrap.innerHTML="";
  const shelfH=window.innerWidth*330/672;
  const fillRows=Math.ceil((window.innerHeight-90)/shelfH)+1;
  const rows=Math.max(fillRows,Math.ceil(list.length/3)+(list.length%3===0?1:0));
  /* In Arabic the first book sits on the right. */
  const centers=lang()==="ar"?[81.5,50,18.5]:[18.5,50,81.5];
  for(let r=0;r<rows;r++){
    const shelf=document.createElement("div"); shelf.className="shelf";
    shelf.style.backgroundImage=`url(${SHELVES[r%SHELVES.length]})`;
    list.slice(r*3,r*3+3).forEach((b,i)=>{
      const btn=document.createElement("button"); btn.className="book";
      btn.style.left=centers[i]+"%"; btn.dataset.id=b.id;
      btn.setAttribute("aria-label",b.title);
      btn.innerHTML=(b.cover?`<img src="${b.cover}" alt="" draggable="false">`
        :`<div class="noCover"><div class="t">${esc(b.title)}</div>${b.author?`<div class="a">${esc(b.author)}</div>`:""}</div>`)
        +`<span class="spine"></span>`
        +(b.favorite?`<span class="fav">${I.star}</span>`:"")
        +(manageMode?`<span class="editBadge">${I.pencil}</span>`:"");
      /* A long press does nothing at all: no delete window, no iOS image
         menu. Deleting lives in Manage books → tap the book. */
      btn.addEventListener("contextmenu",e=>e.preventDefault());
      btn.addEventListener("dragstart",e=>e.preventDefault());
      btn.addEventListener("click",()=>{
        if(manageMode) openBookDetails(b.id); else openReader(b.id); });
      shelf.appendChild(btn);
    });
    if(r===0 && list.length===0){
      const note=document.createElement("div"); note.className="emptyNote";
      note.innerHTML=books.length===0
        ?`${esc(t("emptyShelf"))}<small>${esc(t("emptyShelfSub"))}</small>`
        :`${esc(t("noBooks"))}<small>${esc(t("noBooksSub"))}</small>`;
      shelf.appendChild(note);
    }
    wrap.appendChild(shelf);
  }
  $("#filterLabel").textContent=filter.startsWith("shelf:")
    ?((settings.customShelves.find(s=>s.id===filter.slice(6))||{}).name||t("all"))
    :t(STATUSES.includes(filter)?filter:"all");
  fitUserName();
}
async function confirmDelete(b){
  if(!confirm(t("confirmRemove",{t:b.title}))) return false;
  /* Stop the reader first, or closing it would save the place and
     resurrect the deleted book's metadata without its file. */
  if(R&&R.book.id===b.id){ clearTimeout(R.saveTimer); R=null;
    readerEl.classList.add("hidden"); }
  const markIds=bookmarks.filter(m=>m.bookId===b.id).map(m=>m.id);
  await idb(["books","files","bookmarks"],"readwrite",tx=>{
    tx.objectStore("books").delete(b.id);
    tx.objectStore("files").delete(b.id);
    markIds.forEach(id=>tx.objectStore("bookmarks").delete(id)); });
  books=books.filter(x=>x.id!==b.id);
  bookmarks=bookmarks.filter(m=>m.bookId!==b.id);
  try{ localStorage.removeItem("moon-pos-"+b.id);
       localStorage.removeItem("moon-marks-"+b.id); }catch(e){}
  renderShelves(); toast(t("bookRemoved"));
  return true;
}

/* ---------- Sheets (drag the little handle down to close) ---------- */
function closePanels(){ $("#mainMenu").classList.add("hidden");
  $("#filterMenu").classList.add("hidden");
  $("#panelBackdrop").classList.add("hidden"); }
/* opts.back: function for the back arrow, or null for no arrow (Settings). */
function openSheet(html,opts={}){
  const sheet=$("#sheet");
  $("#sheetBackdrop").style.opacity="";
  const back=opts.back===undefined?closeSheet:opts.back;
  sheet.className=back?"hasBack":"";
  sheet.style.transform="";
  sheet.innerHTML=`<div class="grabZone" id="grabZone"><div class="grab"></div></div>`
    +(back?`<div class="sheetBar"><button class="sheetBack" id="sheetBack" aria-label="${esc(t("back"))}">${I.back}</button></div>`:"")
    +html;
  sheet.scrollTop=0;
  sheet.classList.remove("hidden"); $("#sheetBackdrop").classList.remove("hidden");
  if(back) $("#sheetBack").addEventListener("click",back);
  attachSheetDrag();
}
function closeSheet(){ const sheet=$("#sheet");
  sheet.classList.add("hidden"); sheet.style.transform="";
  sheet.classList.remove("dragging","settling");
  const bd=$("#sheetBackdrop"); bd.classList.add("hidden"); bd.style.opacity=""; }
$("#sheetBackdrop").addEventListener("click",closeSheet);
function attachSheetDrag(){
  const sheet=$("#sheet"), zone=$("#grabZone"); if(!zone) return;
  let startY=null,dy=0,startT=0;
  zone.addEventListener("pointerdown",e=>{
    startY=e.clientY; dy=0; startT=Date.now();
    sheet.classList.remove("settling"); sheet.classList.add("dragging");
    $("#sheetBackdrop").style.transition="none";
    try{ zone.setPointerCapture&&zone.setPointerCapture(e.pointerId); }catch(err){} });
  zone.addEventListener("pointermove",e=>{
    if(startY===null) return;
    dy=Math.max(0,e.clientY-startY);
    sheet.style.transform=`translate3d(0,${dy}px,0)`;
    $("#sheetBackdrop").style.opacity=String(Math.max(.25,1-dy/420)); });
  const end=()=>{
    if(startY===null) return;
    const fast=dy>36 && Date.now()-startT<260;
    sheet.classList.remove("dragging"); sheet.classList.add("settling");
    const bd=$("#sheetBackdrop"); bd.style.transition="";
    if(dy>96||fast){ sheet.style.transform="translate3d(0,105%,0)";
      bd.style.opacity="0";
      setTimeout(closeSheet,270); }
    else { sheet.style.transform=""; bd.style.opacity=""; }
    startY=null; dy=0; };
  zone.addEventListener("pointerup",end);
  zone.addEventListener("pointercancel",end);
}

/* ---------- Menus ---------- */
function toggleFilterMenu(){ const m=$("#filterMenu");
  if(!m.classList.contains("hidden")){ closePanels(); return; }
  closePanels();
  m.innerHTML=`<h3>${esc(t("myShelves").toUpperCase())}</h3>`+STATUSES.map(v=>{
    const n=v==="all"?books.length:v==="favorite"?books.filter(b=>b.favorite).length
      :books.filter(b=>b.status===v).length;
    return `<button class="menuItem" data-f="${v}"><span>${esc(t(v))}</span><span class="count">${n}</span></button>`;}).join("")
    +settings.customShelves.map(s=>{
      const n=books.filter(b=>(b.shelfIds||[]).includes(s.id)).length;
      return `<button class="menuItem" data-f="shelf:${s.id}"><span>${esc(s.name)}</span><span class="count">${n}</span></button>`;}).join("");
  m.classList.remove("hidden"); $("#panelBackdrop").classList.remove("hidden");
  m.querySelectorAll("[data-f]").forEach(btn=>btn.onclick=()=>{
    filter=btn.dataset.f; closePanels(); renderShelves(); });
}

/* Continue card shows the clean book name only: no author in brackets,
   no download-site names (z-library, 1lib, domains…) from the file name.
   Display only — the book's stored title is never changed. */
function cleanTitle(book){
  let s=String((book&&book.title)||"").replace(/_/g," ").trim();
  const author=String((book&&book.author)||"").trim();
  const site=/z-?lib(?:rary)?|1lib|libgen|anna'?s archive|oceanofpdf|pdfdrive|manybooks|booksee|b-?ok\.|dokumen\.pub|vdoc\.pub|\b[\w-]+\.(?:sk|com|net|org|info|pub|cc|io|me|to)\b/i;
  /* Drop bracketed chunks that hold a site or the author, and a trailing
     bracketed chunk (the usual "(Author Name)" from download sites). */
  s=s.replace(/[\(\[]([^\)\]]*)[\)\]]/g,(m,inner)=>{
    if(site.test(inner)) return " ";
    if(author&&inner.trim().toLowerCase()===author.toLowerCase()) return " ";
    return m; });
  s=s.replace(/\s*[\(\[][^\)\]]*[\)\]]\s*$/," ");
  /* Site names/domains left bare in the title. */
  s=s.replace(/\b(?:z-?library|z-?lib|1lib|libgen|oceanofpdf|pdfdrive|manybooks|booksee)(?:\.(?:sk|com|net|org|info|pub|cc|io|me|to))?\b/gi," ");
  s=s.replace(/\b[\w-]+\.(?:sk|com|net|org|info|pub|cc|io|me|to)\b/gi," ");
  /* "Title - Author" / "Title | site" tails. */
  if(author){
    const escA=author.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    s=s.replace(new RegExp("\\s*[-–—|:·]\\s*"+escA+"\\s*$","i")," ");
    s=s.replace(new RegExp("\\s+by\\s+"+escA+"\\s*$","i")," ");
  }
  s=s.replace(/\s*[-–—|]\s*$/," ").replace(/\s{2,}/g," ").trim();
  s=s.replace(/^[-–—|·:,;\s]+|[-–—|·:,;\s]+$/g,"").trim();
  return s||String((book&&book.title)||"").trim();
}
function toggleMainMenu(){ const m=$("#mainMenu");
  if(!m.classList.contains("hidden")){ closePanels(); return; }
  closePanels();
  const cont=[...books].filter(b=>b.page>1||b.status==="reading")
    .sort((a,b)=>(b.lastReadAt||0)-(a.lastReadAt||0))[0];
  const hour=new Date().getHours();
  const greeting=hour>=5&&hour<12?t("morning")
    :hour>=12&&hour<17?t("afternoon")
    :hour>=17&&hour<21?t("evening"):t("night");
  m.innerHTML=`<div class="menuGreeting">${esc(greeting)}</div>
    <div class="menuQuote" dir="rtl">كلما قرأت أكثر، عرفت أشياء أكثر</div>`
    +(cont?`<button class="continueRow" id="contRow">
        ${cont.cover?`<img src="${cont.cover}" alt="" draggable="false">`:`<img alt="">`}
        <span><span class="ct">${esc(cleanTitle(cont))}</span>
        <span class="cs">${esc(cont.pageCount?t("stoppedOf",{p:cont.page||1,n:cont.pageCount}):t("stoppedAt",{p:cont.page||1}))}</span></span>
        <span class="resumeBtn">${esc(t("resume"))}</span></button>`:"")
    +`<button class="menuItem" id="mShelves"><span class="mi">${I.shelves}</span>${esc(t("myShelves"))}<span class="chevEnd">${I.chevEnd}</span></button>
      <button class="menuItem" id="mManage"><span class="mi">${I.manage}</span>${esc(t("manageBooks"))}<span class="chevEnd">${I.chevEnd}</span></button>
      <button class="menuItem" id="mSaved"><span class="mi">${I.saved}</span>${esc(t("savedQuotes"))}<span class="count">${bookmarks.length}</span></button>
      <button class="menuItem" id="mSettings"><span class="mi">${I.settings}</span>${esc(t("settings"))}<span class="chevEnd">${I.chevEnd}</span></button>`;
  m.classList.remove("hidden"); $("#panelBackdrop").classList.remove("hidden");
  if(cont){ /* Book title: one straight line, no ellipsis. The full clean
       name is kept and the font shrinks to fit; only when even a small
       font cannot fit it (long subtitle) is the part after the colon
       dropped so the main name shows whole on the one line. */
    const ct=m.querySelector(".continueRow .ct");
    if(ct){ const fit=min=>{ let fs=16; ct.style.fontSize=fs+"px";
        while(fs>min&&ct.scrollWidth>ct.clientWidth){ fs-=0.5; ct.style.fontSize=fs+"px"; }
        return ct.scrollWidth<=ct.clientWidth; };
      if(!fit(11)){ const full=ct.textContent, colon=full.indexOf(":");
        if(colon>2){ ct.textContent=full.slice(0,colon).trim(); fit(9); } } }
    $("#contRow").onclick=()=>{ closePanels(); openReader(cont.id); }; }
  $("#mShelves").onclick=()=>{ closePanels(); openMyShelves(); };
  $("#mManage").onclick=()=>{ closePanels(); manageMode=true;
    $("#manageBar").classList.remove("hidden"); renderShelves(); };
  $("#mSaved").onclick=()=>{ closePanels(); openSaved(); };
  $("#mSettings").onclick=()=>{ closePanels(); openSettings(); };
}
$("#panelBackdrop").addEventListener("click",closePanels);

function openMyShelves(){
  openSheet(`<h2>${esc(t("myShelves"))}</h2>`
    +(settings.customShelves.length
      ?settings.customShelves.map(s=>{
        const n=books.filter(b=>(b.shelfIds||[]).includes(s.id)).length;
        return `<div style="display:flex;align-items:center">
          <button class="shelfRow" data-shelf="${s.id}"><span>${esc(s.name)}</span>
            <span class="count">${esc(plural(n,"booksCount","booksCountPl"))}</span></button>
          <button class="shelfDel" data-del="${s.id}" aria-label="Delete shelf">${I.x}</button></div>`;}).join("")
      :`<p style="opacity:.65;line-height:1.65">${esc(t("noShelves"))}</p>`)
    +`<div class="newShelfRow">
        <input id="newShelfName" placeholder="${esc(t("shelfNamePh"))}" autocomplete="off">
        <button id="newShelfAdd">${esc(t("create"))}</button></div>`);
  $$("[data-shelf]").forEach(btn=>btn.onclick=()=>{
    filter="shelf:"+btn.dataset.shelf; closeSheet(); renderShelves(); });
  $$("[data-del]").forEach(btn=>btn.onclick=async()=>{
    const s=settings.customShelves.find(x=>x.id===btn.dataset.del);
    if(!confirm(t("confirmDelShelf",{t:s?s.name:""}))) return;
    settings.customShelves=settings.customShelves.filter(x=>x.id!==btn.dataset.del);
    if(filter==="shelf:"+btn.dataset.del) filter="all";
    await saveSettings(); renderShelves(); openMyShelves(); });
  const create=async()=>{
    const name=$("#newShelfName").value.trim(); if(!name) return;
    settings.customShelves.push({id:uid(),name});
    await saveSettings(); openMyShelves(); toast(t("shelfCreated",{t:name})); };
  $("#newShelfAdd").onclick=create;
  $("#newShelfName").addEventListener("keydown",e=>{ if(e.key==="Enter") create(); });
}
$("#menuBtn").onclick=e=>{e.stopPropagation();toggleMainMenu();};
$("#filterBtn").onclick=e=>{e.stopPropagation();toggleFilterMenu();};
$("#filterIconBtn").onclick=e=>{e.stopPropagation();toggleFilterMenu();};
$("#manageDone").onclick=()=>{ manageMode=false;
  $("#manageBar").classList.add("hidden"); renderShelves(); };
$("#searchBtn").onclick=()=>{ $("#searchRow").classList.remove("hidden");
  $("#searchInput").focus(); };
$("#searchClose").onclick=()=>{ $("#searchRow").classList.add("hidden");
  query=""; $("#searchInput").value=""; renderShelves(); };
$("#searchInput").addEventListener("input",e=>{
  query=e.target.value.trim().toLowerCase(); renderShelves(); });
$("#addBtn").onclick=()=>$("#bookFile").click();
$("#profileBtn").onclick=()=>openSettings();
document.addEventListener("contextmenu",e=>{
  if(!e.target.closest(".textPage,.textLayer,input,textarea")) e.preventDefault(); });

/* ---------- Adding books (verified before they reach the shelf) ---------- */
if(window.pdfjsLib){
  /* Real local worker file: a blob: worker silently hangs in the iOS webview. */
  pdfjsLib.GlobalWorkerOptions.workerSrc="vendor/pdf.worker.min.js";
}
function withTimeout(promise,ms,label){
  return Promise.race([promise,new Promise((_,rej)=>
    setTimeout(()=>rej(new Error(label||"Timed out")),ms))]); }
async function loadPdf(data){
  if(!window.pdfjsLib) throw new Error("PDF engine missing");
  return withTimeout(pdfjsLib.getDocument({data}).promise,30000,"pdf-timeout");
}
async function renderPdfPage(pdf,n,targetW){
  const page=await pdf.getPage(n);
  const base=page.getViewport({scale:1});
  const vp=page.getViewport({scale:targetW/base.width});
  const canvas=document.createElement("canvas");
  canvas.width=Math.floor(vp.width); canvas.height=Math.floor(vp.height);
  await page.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise;
  return canvas;
}
function paginateText(text){
  const clean=text.replace(/\r\n?/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  const pages=[]; let rest=clean;
  while(rest.length>1500){
    let cut=rest.lastIndexOf("\n\n",1500);
    if(cut<700) cut=rest.lastIndexOf(" ",1500);
    if(cut<700) cut=1500;
    pages.push(rest.slice(0,cut).trim()); rest=rest.slice(cut).trim();
  }
  if(rest) pages.push(rest);
  return pages.length?pages:[""];
}
async function parseEpub(buf){
  const zip=await JSZip.loadAsync(buf);
  const containerFile=zip.file("META-INF/container.xml");
  if(!containerFile) throw new Error("damaged");
  const container=await containerFile.async("string");
  const opfPath=(container.match(/full-path="([^"]+)"/)||[])[1];
  if(!opfPath||!zip.file(opfPath)) throw new Error("damaged");
  const opf=await zip.file(opfPath).async("string");
  const dir=opfPath.includes("/")?opfPath.slice(0,opfPath.lastIndexOf("/")+1):"";
  const doc=new DOMParser().parseFromString(opf,"application/xml");
  const title=doc.querySelector("metadata title")?.textContent?.trim();
  const author=doc.querySelector("metadata creator")?.textContent?.trim();
  const items={};
  doc.querySelectorAll("manifest item").forEach(it=>{
    items[it.getAttribute("id")]={href:it.getAttribute("href"),
      type:it.getAttribute("media-type")||"",
      props:it.getAttribute("properties")||""}; });
  let cover=null;
  const coverMeta=doc.querySelector('metadata meta[name="cover"]');
  const coverItem=(coverMeta&&items[coverMeta.getAttribute("content")])
    ||Object.values(items).find(i=>i.props.includes("cover-image"));
  if(coverItem&&coverItem.href){
    const f=zip.file(dir+decodeURIComponent(coverItem.href));
    if(f){ const blob=await f.async("blob");
      cover=await blobToDataUrl(new Blob([blob],{type:coverItem.type||"image/jpeg"})); }
  }
  const texts=[];
  for(const ref of doc.querySelectorAll("spine itemref")){
    const item=items[ref.getAttribute("idref")]; if(!item||!item.href) continue;
    const f=zip.file(dir+decodeURIComponent(item.href)); if(!f) continue;
    const html=await f.async("string");
    const d=new DOMParser().parseFromString(html,"text/html");
    d.querySelectorAll("script,style").forEach(n=>n.remove());
    const tx=(d.body?(d.body.innerText||d.body.textContent||""):"").replace(/[ \t]+/g," ").trim();
    if(tx) texts.push(tx);
  }
  if(!texts.length) throw new Error("damaged");
  return {title,author,cover,pages:paginateText(texts.join("\n\n"))};
}
function blobToDataUrl(blob){ return new Promise((res,rej)=>{
  const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej;
  r.readAsDataURL(blob); }); }
function looksLike(bytes,kind){
  const head=new TextDecoder("latin1").decode(bytes.slice(0,1024));
  if(kind==="pdf") return head.includes("%PDF-");
  if(kind==="epub") return bytes[0]===0x50&&bytes[1]===0x4b;
  return bytes.byteLength>0;
}

async function addBookFile(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  if(!["pdf","epub","txt","md"].includes(ext)) throw new Error("unsupported");
  /* Read the real bytes now, while the picked file is still reachable.
     These bytes — not the File object — are what gets stored. */
  const data=await file.arrayBuffer();
  if(!data||data.byteLength===0||!looksLike(new Uint8Array(data),ext))
    throw new Error("damaged");
  const book={id:uid(),title:file.name.replace(/\.[^.]+$/,""),author:"",
    kind:ext,status:"want",favorite:false,page:1,pageCount:0,cover:null,
    addedAt:Date.now(),lastReadAt:0,shelfIds:[],size:data.byteLength,broken:false};
  let pages=null;
  if(ext==="pdf"){
    const pdf=await loadPdf(data.slice(0));
    book.pageCount=pdf.numPages;
    try{ const c=await renderPdfPage(pdf,1,420);
      book.cover=c.toDataURL("image/jpeg",0.85); }catch(e){}
    try{ const meta=await pdf.getMetadata();
      if(meta.info&&meta.info.Title) book.title=meta.info.Title;
      if(meta.info&&meta.info.Author) book.author=meta.info.Author; }catch(e){}
    if(pdf.destroy) pdf.destroy();
  }else if(ext==="epub"){
    const parsed=await parseEpub(data.slice(0));
    if(parsed.title) book.title=parsed.title;
    if(parsed.author) book.author=parsed.author;
    book.cover=parsed.cover; pages=parsed.pages;
    book.pageCount=pages.length;
  }else{
    pages=paginateText(new TextDecoder().decode(data));
    book.pageCount=pages.length;
  }
  /* File + metadata in ONE transaction, then read the file back and check
     every byte count before the book is allowed onto the shelf. */
  await idb(["books","files"],"readwrite",tx=>{
    tx.objectStore("files").put({id:book.id,kind:ext,data,pages,size:data.byteLength});
    tx.objectStore("books").put(metaOf(book)); });
  const back=await getOne("files",book.id);
  const ok=back&&back.data&&back.data.byteLength===data.byteLength
    &&looksLike(new Uint8Array(back.data),ext)
    &&(ext==="pdf"||(Array.isArray(back.pages)&&back.pages.length===book.pageCount));
  if(!ok){
    await idb(["books","files"],"readwrite",tx=>{
      tx.objectStore("books").delete(book.id);
      tx.objectStore("files").delete(book.id); });
    throw new Error("verify");
  }
  books.push(book);
  return book;
}
$("#bookFile").addEventListener("change",async e=>{
  const files=[...e.target.files]; e.target.value="";
  if(!files.length) return;
  let added=0;
  for(const f of files){
    toast(t("adding",{t:f.name}),"loading");
    try{ await addBookFile(f); added++; renderShelves(); }
    catch(err){ console.error(err);
      const msg=err.message==="unsupported"?t("unsupported")
        :err.message==="verify"?t("verifyFailed")
        :err.message==="damaged"?t("damaged")
        :t("couldNotAdd",{t:f.name});
      toast(msg,"error");
      await new Promise(r=>setTimeout(r,1600)); }
  }
  renderShelves();
  if(added) toast(added===1?t("bookAdded"):t("booksAdded",{n:added}));
});

/* ---------- Book details ---------- */
let imageTarget=null;
function pickImage(target){ imageTarget=target; $("#imageFile").click(); }
$("#imageFile").addEventListener("change",async e=>{
  const file=e.target.files[0]; e.target.value="";
  if(!file||!imageTarget) return;
  const dataUrl=await blobToDataUrl(file);
  if(imageTarget.type==="photo"){ settings.photo=dataUrl;
    await saveSettings(); await applySettings(); openSettings(); toast(t("photoUpdated")); }
  else{ const b=bookById(imageTarget.id); if(!b) return;
    b.cover=dataUrl; await putMeta(b); renderShelves();
    openBookDetails(b.id); toast(t("coverUpdated")); }
  imageTarget=null;
});
function openBookDetails(id){ const b=bookById(id); if(!b) return;
  openSheet(`<h2>${esc(t("bookDetails"))}</h2>
   <div class="coverRow">${b.cover?`<img src="${b.cover}" alt="" draggable="false">`:`<img alt="">`}
     <div><button class="ghostBtn" id="dCover" style="margin:0">${esc(t("changeCover"))}</button>
     <div style="opacity:.6;font-size:14px;margin-top:8px">${b.pageCount?esc(t("pages",{n:b.pageCount})):""}${b.page>1?" · "+esc(t("stoppedPage",{p:b.page})):""}</div></div></div>
   <div class="field"><label>${esc(t("title"))}</label><input id="dTitle" value="${esc(b.title)}"></div>
   <div class="field"><label>${esc(t("author"))}</label><input id="dAuthor" value="${esc(b.author||"")}"></div>
   <div class="field"><label>${esc(t("readingStatus"))}</label><select id="dStatus">
     ${["want","reading","finished"].map(v=>`<option value="${v}"${b.status===v?" selected":""}>${esc(t(v))}</option>`).join("")}
   </select></div>
   <label class="checkRow"><input type="checkbox" id="dFav"${b.favorite?" checked":""}> ${esc(t("markFav"))}</label>
   ${settings.customShelves.length?`<div class="secLabel">${esc(t("myShelves").toUpperCase())}</div>
   ${settings.customShelves.map(s=>`<label class="checkRow"><input type="checkbox" class="dShelf" value="${s.id}"${(b.shelfIds||[]).includes(s.id)?" checked":""}> ${esc(s.name)}</label>`).join("")}`:""}
   <button class="primaryBtn" id="dSave">${esc(t("saveChanges"))}</button>
   <button class="ghostBtn" id="dOpen">${esc(t("openBook"))}</button>
   <button class="dangerBtn" id="dRemove">${I.trash}${esc(t("removeBook"))}</button>`);
  $("#dCover").onclick=()=>pickImage({type:"cover",id});
  $("#dSave").onclick=async()=>{ b.title=$("#dTitle").value.trim()||b.title;
    b.author=$("#dAuthor").value.trim(); b.status=$("#dStatus").value;
    b.favorite=$("#dFav").checked;
    b.shelfIds=$$(".dShelf").filter(c=>c.checked).map(c=>c.value);
    await putMeta(b); renderShelves(); closeSheet(); toast(t("saved")); };
  $("#dOpen").onclick=()=>{ closeSheet(); openReader(id); };
  $("#dRemove").onclick=async()=>{ if(await confirmDelete(b)) closeSheet(); };
}

/* ---------- Saved quotes: 3 books per row → that book's saved pages ---------- */
function savedGroups(){
  const byBook={};
  bookmarks.forEach(m=>{ if(bookById(m.bookId)) (byBook[m.bookId]=byBook[m.bookId]||[]).push(m); });
  return Object.entries(byBook)
    .sort((a,b)=>shelfOrder(bookById(b[0]))-shelfOrder(bookById(a[0]))); }
function openSaved(){
  const groups=savedGroups();
  openSheet(`<h2>${esc(t("savedQuotes"))}</h2>`+(groups.length
    ?`<div class="savedGrid">${groups.map(([id,marks])=>{
        const b=bookById(id);
        return `<button class="savedBookBtn" data-book="${id}">
          <span class="cov">${b.cover?`<img src="${b.cover}" alt="" draggable="false">`:I.book}<span class="spine"></span></span>
          <span class="bt">${esc(b.title)}</span>
          <span class="bc">${esc(plural(marks.length,"savedPages","savedPagesPl"))}</span></button>`;}).join("")}</div>`
    :`<div class="emptyState"><div class="ei">${I.saved}</div>${esc(t("noSaved"))}</div>`));
  $$(".savedBookBtn").forEach(btn=>btn.onclick=()=>openSavedBook(btn.dataset.book));
}
function openSavedBook(id){ const b=bookById(id); if(!b) return;
  const marks=bookmarks.filter(m=>m.bookId===id).sort((x,y)=>x.page-y.page);
  openSheet(`<h2>${esc(t("savedQuotes"))}</h2>
    <div class="savedHead">${b.cover?`<img src="${b.cover}" alt="" draggable="false">`:`<img alt="">`}
      <div><div class="st">${esc(b.title)}</div>
      <div class="ss">${esc(plural(marks.length,"savedPages","savedPagesPl"))}</div></div></div>
    <div class="savedPages">${marks.map(m=>
      `<button class="savedPage" data-page="${m.page}">
        <span class="sp">${m.thumb?`<img src="${m.thumb}" alt="" draggable="false">`:I.saved}</span>
        <span class="sn">${esc(t("page",{p:m.page}))}</span></button>`).join("")}</div>`,
    {back:openSaved});
  $$(".savedPage").forEach(btn=>btn.onclick=()=>{
    closeSheet(); openReader(id,parseInt(btn.dataset.page,10)); });
}


/* ---------- Daily reading reminder (native local notification) ----------
   Scheduled with iOS itself (UNCalendarNotificationTrigger, repeats daily
   at the chosen time), so it arrives even when Moon is closed — no push
   server. Layout, top to bottom, with no app-name line and no full
   stops: the reading line as the title, then the quote with ✨, then
   "تابع من حيث توقفت" as the body's second line. */
const NOTIFY_ID=1101;
const localNotifications=()=>window.Capacitor&&window.Capacitor.Plugins
  &&window.Capacitor.Plugins.LocalNotifications;
async function syncDailyNotification(requestPermission=false){
  const ln=localNotifications(); if(!ln) return "unavailable";
  try{
    if(!settings.notify){
      await ln.cancel({notifications:[{id:NOTIFY_ID}]}); return "off"; }
    let perm=await ln.checkPermissions();
    if(perm.display!=="granted"&&requestPermission)
      perm=await ln.requestPermissions();
    if(perm.display!=="granted") return perm.display;
    const parts=String(settings.notifyTime||"20:00").split(":");
    const hour=Math.min(23,Math.max(0,parseInt(parts[0],10)||0));
    const minute=Math.min(59,Math.max(0,parseInt(parts[1],10)||0));
    await ln.cancel({notifications:[{id:NOTIFY_ID}]});
    await ln.schedule({notifications:[{id:NOTIFY_ID,
      title:"حان وقت القراءة 📖",
      body:"كلما قرأت أكثر، عرفت أشياء أكثر ✨\nتابع من حيث توقفت",
      schedule:{on:{hour,minute},repeats:true}}]});
    return "granted";
  }catch(e){ console.error(e); return "error"; }
}

/* ---------- App icon (native iOS alternate icons) ----------
   Choosing a colour here calls the AppIcon native plugin, which uses
   UIApplication.setAlternateIconName, so the icon on the iPhone Home
   Screen itself changes. iOS keeps that choice; we also save it in
   settings, and re-read the real current icon whenever Settings opens. */
let appIconPluginCache=null;
function appIconPlugin(){
  if(appIconPluginCache) return appIconPluginCache;
  const cap=window.Capacitor;
  if(!cap||(cap.isNativePlatform&&!cap.isNativePlatform())) return null;
  try{ appIconPluginCache=cap.registerPlugin?cap.registerPlugin("AppIcon")
    :(cap.Plugins&&cap.Plugins.AppIcon); }catch(e){ appIconPluginCache=null; }
  return appIconPluginCache||null;
}
function markAppIconSelection(){
  $$(".appIconBtn").forEach(btn=>
    btn.classList.toggle("sel",btn.dataset.icon===settings.appIcon));
}
async function refreshAppIconSelection(){
  const plugin=appIconPlugin(); if(!plugin) return;
  try{
    const res=await plugin.getIcon();
    const found=APP_ICONS.find(a=>a.native===(res&&res.iconName||null));
    if(found&&found.id!==settings.appIcon){
      settings.appIcon=found.id; await saveSettings(); }
    else if(!found){
      /* A removed alternate is still showing: return to the white icon. */
      try{ await plugin.setIcon({iconName:null}); }catch(e){}
      if(settings.appIcon!=="white"){
        settings.appIcon="white"; await saveSettings(); } }
    markAppIconSelection();
  }catch(e){ /* keep the saved choice */ }
}

/* ---------- Settings (no back arrow; drag the handle down to leave) ---------- */
const currentFontName=()=>settings.font==="custom"&&settings.customFont
  ?settings.customFont.name:(FONTS[settings.font]||FONTS[0]).name;
function openSettings(){
  openSheet(`<h2>${esc(t("settings"))}</h2>
   <div class="settingsHead">
     ${settings.photo?`<img src="${settings.photo}" alt="" draggable="false">`:`<span class="ph">${I.camera}</span>`}
     <div><div class="sName">${esc(settings.name||"Moon")}</div>
     <button id="sPhoto" style="color:var(--accent);font-weight:600;font-size:15px;padding:4px 0">${esc(t("changePhoto"))}</button></div>
   </div>
   <div class="field"><label>${esc(t("yourName"))}</label>
     <div class="nameRow">
       <input id="sName" value="${esc(settings.name||"Moon")}" autocomplete="off">
       <button class="nameSave" id="sNameSave" aria-label="${esc(t("saveChanges"))}">${I.check}</button>
     </div></div>
   <div class="secLabel">${esc(t("colour"))}</div>
   <div class="swatches">${ACCENTS.map((a,i)=>
     `<button class="swatch${settings.accent===i?" sel":""}" data-a="${i}"
       title="${esc(lang()==="ar"?a.ar:a.name)}" aria-label="${esc(lang()==="ar"?a.ar:a.name)}"
       style="background:${a.top};box-shadow:inset 0 0 0 5px ${a.accent},0 2px 8px rgba(0,0,0,.22);color:${a.ink}">${settings.accent===i?I.check:""}</button>`).join("")}</div>
   <div class="colourNote">${esc(t("colourNote"))}</div>
   <div class="secLabel">${esc(t("appIcon"))}</div>
   <div class="appIcons">${APP_ICONS.map(a=>
     `<button class="appIconBtn${settings.appIcon===a.id?" sel":""}" data-icon="${a.id}"
       aria-label="${esc(t(a.label))}">
       <img src="${a.img}" alt="" draggable="false"><span>${esc(t(a.label))}</span>
     </button>`).join("")}</div>
   <div style="height:14px"></div>
   <button class="setRow" id="sFontRow"><span class="mi">Aa</span>${esc(t("font"))}
     <span class="val">${esc(currentFontName())}${I.chevEnd}</span></button>
   <button class="setRow" id="sLangRow"><span class="mi">${I.globe}</span>${esc(t("language"))}
     <span class="val">${lang()==="ar"?"العربية":"English"}${I.chevEnd}</span></button>
   <div class="secLabel">${esc(t("notifications").toUpperCase())}</div>
   <div class="setRow" style="cursor:default"><span class="mi">${I.bell}</span>${esc(t("dailyReminder"))}
     <label class="switch" style="margin-inline-start:auto">
       <input type="checkbox" id="sNotify"${settings.notify?" checked":""}>
       <span class="track"></span></label></div>
   <div class="setRow" style="cursor:default"><span class="mi" style="visibility:hidden">${I.bell}</span>${esc(t("notifyTime"))}
     <input type="time" id="sNotifyTime" class="timeInput" value="${esc(settings.notifyTime||"20:00")}"
       ${settings.notify?"":"disabled"}></div>
   <div class="colourNote hidden" id="sNotifyDenied">${esc(t("notifyDenied"))}</div>
   <div class="credits" dir="ltr"><div>Made with love by Moon</div><div>© 2026 iBooks</div></div>`,
   {back:null});
  $("#sPhoto").onclick=()=>pickImage({type:"photo"});
  const saveName=async()=>{ settings.name=$("#sName").value.trim()||"Moon";
    await saveSettings(); await applySettings(); renderShelves();
    openSettings(); toast(t("nameSaved")); };
  $("#sNameSave").onclick=saveName;
  $("#sName").addEventListener("keydown",e=>{ if(e.key==="Enter") saveName(); });
  $$(".swatch").forEach(sw=>sw.onclick=async()=>{
    settings.accent=parseInt(sw.dataset.a,10);
    await saveSettings(); await applySettings(); openSettings(); });
  $$(".appIconBtn").forEach(btn=>btn.onclick=async()=>{
    const choice=APP_ICONS.find(a=>a.id===btn.dataset.icon);
    if(!choice||choice.id===settings.appIcon) return;
    const plugin=appIconPlugin();
    if(!plugin){ toast(t("appIconUnavailable")); return; }
    try{
      await plugin.setIcon({iconName:choice.native});
      settings.appIcon=choice.id;
      await saveSettings(); markAppIconSelection();
      toast(t("appIconChanged"));
    }catch(e){ console.error(e); toast(t("appIconFailed")); } });
  refreshAppIconSelection();
  const showDenied=async()=>{
    const ln=localNotifications(); if(!ln||!settings.notify) return;
    try{ const perm=await ln.checkPermissions();
      const note=$("#sNotifyDenied");
      if(note) note.classList.toggle("hidden",perm.display==="granted");
    }catch(e){} };
  showDenied();
  $("#sNotify").addEventListener("change",async e=>{
    settings.notify=e.target.checked;
    await saveSettings();
    const time=$("#sNotifyTime"); if(time) time.disabled=!settings.notify;
    const res=await syncDailyNotification(settings.notify);
    if(settings.notify&&res==="denied") showDenied();
    else { const note=$("#sNotifyDenied"); if(note) note.classList.add("hidden"); }
    toast(t(settings.notify?"notifyOn":"notifyOff")); });
  $("#sNotifyTime").addEventListener("change",async e=>{
    settings.notifyTime=e.target.value||"20:00";
    await saveSettings();
    if(settings.notify) await syncDailyNotification(true); });
  $("#sFontRow").onclick=openFontSettings;
  $("#sLangRow").onclick=openLanguageSettings;
}
function openFontSettings(){
  openSheet(`<h2>${esc(t("font"))}</h2>
   <div class="choiceList">
     ${FONTS.map((f,i)=>`<button class="choice${settings.font===i?" sel":""}" data-f="${i}"
       style="font-family:${f.css}"><span>${esc(f.name)}</span>${settings.font===i?`<span class="tick">${I.check}</span>`:""}</button>`).join("")}
     ${settings.customFont?`<button class="choice${settings.font==="custom"?" sel":""}" data-f="custom">
       <span>${esc(settings.customFont.name)}</span>${settings.font==="custom"?`<span class="tick">${I.check}</span>`:""}</button>`:""}
     <button class="choice" id="sAddFont"><span style="display:flex;align-items:center;gap:9px">${I.plus}${esc(t("addFont"))}</span></button>
   </div>`,{back:openSettings});
  $$(".choice[data-f]").forEach(fc=>fc.onclick=async()=>{
    settings.font=fc.dataset.f==="custom"?"custom":parseInt(fc.dataset.f,10);
    await saveSettings(); await applySettings(); openFontSettings(); });
  $("#sAddFont").onclick=()=>$("#fontFile").click();
}
function openLanguageSettings(){
  openSheet(`<h2>${esc(t("language"))}</h2>
   <div class="choiceList">
     <button class="choice${lang()==="en"?" sel":""}" data-lang="en">
       <span>English</span>${lang()==="en"?`<span class="tick">${I.check}</span>`:""}</button>
     <button class="choice${lang()==="ar"?" sel":""}" data-lang="ar">
       <span>العربية</span>${lang()==="ar"?`<span class="tick">${I.check}</span>`:""}</button>
   </div>`,{back:openSettings});
  $$("[data-lang]").forEach(btn=>btn.onclick=async()=>{
    settings.lang=btn.dataset.lang;
    await saveSettings(); await applySettings(); renderShelves();
    openLanguageSettings(); });
}
$("#fontFile").addEventListener("change",async e=>{
  const file=e.target.files[0]; e.target.value=""; if(!file) return;
  const data=await blobToDataUrl(file);
  settings.customFont={name:file.name.replace(/\.[^.]+$/,""),data};
  settings.font="custom";
  await saveSettings(); await applySettings(); openFontSettings(); toast(t("fontAdded"));
});

/* ---------- Reader ---------- */
let R=null; /* {book,pdf,pages,page,total,rendered,thumbCache,...} */
const readerEl=$("#reader"), pagesEl=$("#pages");
async function openReader(id,startPage){
  const b=bookById(id); if(!b) return;
  closePanels(); closeSheet();
  R={book:b,pdf:null,pages:null,page:startPage||savedPage(b.id)||b.page||1,
     total:b.pageCount||1,rendered:new Set(),thumbCache:new Map(),
     saveTimer:null,ready:false,navTarget:null,navUntil:0};
  $("#readerTitle").textContent=b.title;
  $("#gridView").classList.add("hidden");
  $("#readerMsg").classList.add("hidden");
  readerEl.classList.remove("hidden","chromeHidden");
  pagesEl.innerHTML=`<div class="page"><div class="loading">${esc(t("opening"))}</div></div>`;
  $("#thumbStrip").innerHTML=""; updatePill();
  try{
    const content=await getOne("files",b.id);
    const hasData=content&&content.data&&content.data.byteLength>0;
    const hasPages=content&&Array.isArray(content.pages)&&content.pages.length>0;
    if(!hasData&&!hasPages){
      const err=new Error("missing"); err.missing=true; throw err; }
    if(b.kind==="pdf"){
      R.pdf=await loadPdf(content.data.slice(0));
      R.total=R.pdf.numPages; b.pageCount=R.total;
    }else{
      R.pages=Array.isArray(content.pages)&&content.pages.length?content.pages
        :b.kind==="epub"?(await parseEpub(content.data.slice(0))).pages
        :paginateText(new TextDecoder().decode(content.data));
      R.total=R.pages.length; b.pageCount=R.total;
    }
    if(b.broken){ b.broken=false; }
  }catch(err){ console.error(err); showReaderError(b,err); return; }
  R.page=Math.min(Math.max(1,R.page),R.total);
  b.page=R.page; rememberPage(b.id,R.page);
  /* Opening a book makes it the first on the shelf when you come back. */
  b.lastReadAt=Date.now(); if(b.status==="want") b.status="reading";
  putMeta(b).catch(e=>console.error(e));
  buildPages(); buildThumbs(); updateBookmarkBtn();
  requestAnimationFrame(()=>{ if(!R) return; goToPage(R.page,false); R.ready=true; });
}
function showReaderError(b,err){
  const m=$("#readerMsg"), missing=!!(err&&err.missing);
  m.innerHTML=`<div class="ei">${I.book}</div>
    <div><strong>${esc(t("didNotOpen"))}</strong><br>${esc(missing?t("brokenCopy"):t("openFailed"))}</div>
    ${missing?"":`<button class="primaryBtn" style="width:auto;padding:13px 34px" id="rRetry">${esc(t("tryAgain"))}</button>`}
    <button class="ghostBtn" style="width:auto;padding:12px 30px" id="rClose">${esc(t("backShelves"))}</button>
    ${missing?`<button class="dangerBtn" style="width:auto" id="rRemove">${I.trash}${esc(t("removeCopy"))}</button>`:""}`;
  m.classList.remove("hidden");
  const retry=$("#rRetry"); if(retry) retry.onclick=()=>openReader(b.id);
  $("#rClose").onclick=closeReader;
  const rem=$("#rRemove");
  if(rem) rem.onclick=async()=>{ if(await confirmDelete(b)) closeReader(); };
}
function buildPages(){
  pagesEl.innerHTML="";
  const marked=new Set([...bookmarks.filter(m=>m.bookId===R.book.id).map(m=>m.page),
    ...savedMarks(R.book.id)]);
  for(let n=1;n<=R.total;n++){
    const p=document.createElement("div"); p.className="page"; p.dataset.n=n;
    p.innerHTML=(marked.has(n)?`<span class="ribbon"></span>`:"")
      +(R.pdf?`<div class="loading">${esc(t("page",{p:n}))}</div>`
             :`<div class="textPage">${esc(R.pages[n-1]||"")}</div>`);
    pagesEl.appendChild(p);
  }
}
function updatePill(){ if(R) $("#pagePill").textContent=t("pageOf",{p:R.page,n:R.total}); }
function goToPage(n,smooth=true){ if(!R) return;
  n=Math.min(Math.max(1,n),R.total);
  R.navTarget=smooth?n:null; R.navUntil=Date.now()+900;
  pagesEl.scrollTo({left:(n-1)*pagesEl.clientWidth,behavior:smooth?"smooth":"auto"});
  setPage(n);
}
function persistPosition(book,page,total){
  if(!books.some(x=>x.id===book.id)) return Promise.resolve();
  book.page=page; book.lastReadAt=Date.now();
  if(total&&page>=total) book.status="finished";
  rememberPage(book.id,page);
  return putMeta(book).catch(e=>console.error(e));
}
function setPage(n){ if(!R) return;
  const changed=n!==R.page;
  R.page=n; updatePill(); markCurrentThumb(); updateBookmarkBtn();
  R.book.page=n; rememberPage(R.book.id,n);
  renderAround(n);
  if(!changed) return;
  clearTimeout(R.saveTimer);
  const book=R.book,page=n,total=R.total;
  R.saveTimer=setTimeout(()=>persistPosition(book,page,total),400);
}
function updateBookmarkBtn(){ if(!R) return;
  const marked=bookmarks.some(m=>m.bookId===R.book.id&&m.page===R.page)
    ||savedMarks(R.book.id).includes(R.page);
  $("#readerBookmark").classList.toggle("marked",marked); }
let scrollTick=false;
pagesEl.addEventListener("scroll",()=>{ if(!R||!R.ready||scrollTick) return;
  scrollTick=true; requestAnimationFrame(()=>{ scrollTick=false;
    if(!R||!R.ready) return;
    const n=Math.round(pagesEl.scrollLeft/pagesEl.clientWidth)+1;
    if(R.navTarget&&Date.now()<R.navUntil){
      if(n===R.navTarget) R.navTarget=null;
      return; }
    R.navTarget=null;
    if(n!==R.page) setPage(n); }); });

async function renderAround(n){
  if(!R||!R.pdf) return;
  for(const k of [n,n-1,n+1,n+2]){
    if(k<1||k>R.total||R.rendered.has(k)) continue;
    R.rendered.add(k);
    try{
      const page=await R.pdf.getPage(k);
      const base=page.getViewport({scale:1});
      const fit=Math.min(pagesEl.clientWidth/base.width,
                         pagesEl.clientHeight/base.height);
      const dispW=Math.floor(base.width*fit), dispH=Math.floor(base.height*fit);
      const targetW=Math.min(1600,pagesEl.clientWidth*2);
      const canvas=await renderPdfPage(R.pdf,k,targetW);
      const slot=pagesEl.children[k-1]; if(!slot||!R) continue;
      const ribbon=slot.querySelector(".ribbon");
      const wrap=document.createElement("div"); wrap.className="pageWrap";
      wrap.style.width=dispW+"px"; wrap.style.height=dispH+"px";
      wrap.appendChild(canvas);
      slot.innerHTML=""; if(ribbon) slot.appendChild(ribbon);
      slot.appendChild(wrap);
      buildTextLayer(page,wrap,fit).catch(e=>console.error(e));
    }catch(e){ R.rendered.delete(k); console.error(e); }
  }
}
/* Invisible selectable text over the PDF page, so a long press on a word
   selects it, so the iPhone menu offers Copy / Look Up / Translate. */
async function buildTextLayer(page,wrap,fit){
  const viewport=page.getViewport({scale:fit});
  const tc=await page.getTextContent();
  const layer=document.createElement("div"); layer.className="textLayer";
  const measure=document.createElement("canvas").getContext("2d");
  for(const item of tc.items){
    if(!item.str) continue;
    const tx=pdfjsLib.Util.transform(viewport.transform,item.transform);
    const fontSize=Math.hypot(tx[2],tx[3]);
    if(!fontSize) continue;
    const span=document.createElement("span");
    span.textContent=item.str;
    span.style.left=tx[4]+"px";
    span.style.top=(tx[5]-fontSize)+"px";
    span.style.fontSize=fontSize+"px";
    const angle=Math.atan2(tx[1],tx[0]);
    measure.font=fontSize+"px sans-serif";
    const natural=measure.measureText(item.str).width;
    const wanted=item.width*fit;
    const scaleX=natural>0&&wanted>0?wanted/natural:1;
    span.style.transform=`rotate(${angle}rad) scaleX(${scaleX})`;
    layer.appendChild(span);
  }
  wrap.appendChild(layer);
}
async function thumbDataUrl(n){
  if(R.thumbCache.has(n)) return R.thumbCache.get(n);
  let url=null;
  if(R.pdf){ try{ const c=await renderPdfPage(R.pdf,n,110);
    url=c.toDataURL("image/jpeg",0.75); }catch(e){} }
  R.thumbCache.set(n,url); return url;
}
function buildThumbs(){
  const strip=$("#thumbStrip"); strip.innerHTML="";
  for(let n=1;n<=R.total;n++){
    const th=document.createElement("button"); th.className="thumb"; th.dataset.n=n;
    th.innerHTML=`<span class="tn">${n}</span>`;
    th.onclick=()=>goToPage(n);
    strip.appendChild(th);
  }
  markCurrentThumb();
  const io=new IntersectionObserver(async entries=>{
    for(const en of entries){ if(!en.isIntersecting) continue;
      io.unobserve(en.target);
      const url=await thumbDataUrl(parseInt(en.target.dataset.n,10));
      if(url&&en.target.isConnected)
        en.target.innerHTML=`<img src="${url}" alt="" draggable="false">`;
    } },{root:strip,rootMargin:"200px"});
  strip.querySelectorAll(".thumb").forEach(th=>io.observe(th));
}
function markCurrentThumb(){ if(!R) return;
  $$("#thumbStrip .thumb").forEach(th=>
    th.classList.toggle("current",parseInt(th.dataset.n,10)===R.page));
  const cur=$("#thumbStrip .thumb.current");
  if(cur) cur.scrollIntoView({block:"nearest",inline:"center",behavior:"smooth"});
}
function closeReader(){
  if(R){ clearTimeout(R.saveTimer);
    persistPosition(R.book,R.page,R.total);
    if(R.pdf&&R.pdf.destroy) R.pdf.destroy(); }
  R=null;
  readerEl.classList.add("hidden"); renderShelves();
}
$("#readerBack").addEventListener("click",closeReader);
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden"&&R) persistPosition(R.book,R.page,R.total); });
window.addEventListener("pagehide",()=>{
  if(R) persistPosition(R.book,R.page,R.total); });

/* Long-press selects the word; the iPhone's own Copy / Look Up /
   Translate menu is the only menu shown. */
function wordAtPoint(x,y){
  let node=null,offset=0;
  if(document.caretRangeFromPoint){ const r=document.caretRangeFromPoint(x,y);
    if(r){ node=r.startContainer; offset=r.startOffset; } }
  else if(document.caretPositionFromPoint){
    const p=document.caretPositionFromPoint(x,y);
    if(p){ node=p.offsetNode; offset=p.offset; } }
  if(!node||node.nodeType!==3) return null;
  if(!node.parentElement||!node.parentElement.closest(".textPage,.textLayer")) return null;
  const text=node.textContent;
  const isWord=ch=>/[\p{L}\p{N}'’\-]/u.test(ch||"");
  let a=offset,b=offset;
  while(a>0&&isWord(text[a-1])) a--;
  while(b<text.length&&isWord(text[b])) b++;
  if(b<=a){ /* pressed on a space: take the next word */
    while(b<text.length&&!isWord(text[b])) b++;
    a=b; while(b<text.length&&isWord(text[b])) b++;
    if(b<=a) return null; }
  const range=document.createRange();
  range.setStart(node,a); range.setEnd(node,b);
  const sel=window.getSelection();
  sel.removeAllRanges(); sel.addRange(range);
  return text.slice(a,b);
}
/* Tap page = show/hide chrome; long press = select the word. */
let tapStart=null,pressTimer=null,longPressed=false;
pagesEl.addEventListener("pointerdown",e=>{
  tapStart={x:e.clientX,y:e.clientY,t:Date.now()}; longPressed=false;
  clearTimeout(pressTimer);
  const x=e.clientX,y=e.clientY;
  pressTimer=setTimeout(()=>{
    const word=wordAtPoint(x,y);
    if(word){ longPressed=true;
      if(navigator.vibrate) navigator.vibrate(8); }
  },480);
});
pagesEl.addEventListener("pointermove",e=>{
  if(tapStart&&(Math.abs(e.clientX-tapStart.x)>12||Math.abs(e.clientY-tapStart.y)>12))
    clearTimeout(pressTimer); });
pagesEl.addEventListener("pointerup",e=>{
  clearTimeout(pressTimer);
  if(!tapStart) return;
  const dx=Math.abs(e.clientX-tapStart.x), dy=Math.abs(e.clientY-tapStart.y);
  const sel=window.getSelection();
  if(!longPressed&&dx<8&&dy<8&&Date.now()-tapStart.t<350
     &&(!sel||sel.isCollapsed)){
    readerEl.classList.toggle("chromeHidden"); }
  tapStart=null; });
pagesEl.addEventListener("pointercancel",()=>{ clearTimeout(pressTimer); tapStart=null; });

$("#readerBookmark").addEventListener("click",async()=>{ if(!R) return;
  const book=R.book,page=R.page;
  const existing=bookmarks.find(m=>m.bookId===book.id&&m.page===page);
  const slot=pagesEl.children[page-1];
  persistPosition(book,page,R.total);
  if(existing||savedMarks(book.id).includes(page)){
    bookmarks=bookmarks.filter(m=>!(m.bookId===book.id&&m.page===page));
    rememberMarks(book.id,savedMarks(book.id).filter(n=>n!==page));
    const r=slot&&slot.querySelector(".ribbon"); if(r) r.remove();
    updateBookmarkBtn(); toast(t("pageUnsaved"));
    if(existing&&!String(existing.id).startsWith("local-"))
      del("bookmarks",existing.id).catch(e=>console.error(e));
  }else{
    if(slot&&!slot.querySelector(".ribbon")){
      const r=document.createElement("span"); r.className="ribbon";
      slot.appendChild(r); }
    rememberMarks(book.id,[...savedMarks(book.id),page]);
    updateBookmarkBtn(); toast(t("pageSaved",{p:page}));
    const thumb=await thumbDataUrl(page);
    const mark={id:uid(),bookId:book.id,page,thumb,createdAt:Date.now()};
    bookmarks.push(mark);
    put("bookmarks",mark).catch(e=>console.error(e));
  }
});
$("#readerGrid").onclick=()=>{ if(!R) return;
  const g=$("#gridView");
  g.innerHTML=`<div style="display:flex;align-items:center;gap:6px">
      <button class="rBtn" id="gridBack" aria-label="${esc(t("back"))}">${I.back}</button>
      <h2 style="margin:0">${esc(R.book.title)}</h2></div>
    <p style="opacity:.6;margin:6px 0 16px">${esc(t("gridNote",{n:R.total}))}</p>
    <div class="gridPages">${Array.from({length:R.total},(_,i)=>i+1).map(n=>
      `<button class="gridCell" data-n="${n}"><span class="gc" data-cell="${n}">${n}</span>
       <span class="gn">${n}</span></button>`).join("")}</div>`;
  g.classList.remove("hidden");
  $("#gridBack").addEventListener("click",()=>g.classList.add("hidden"));
  g.querySelectorAll(".gridCell").forEach(c=>c.onclick=()=>{
    g.classList.add("hidden"); goToPage(parseInt(c.dataset.n,10),false); });
  const io=new IntersectionObserver(async entries=>{
    for(const en of entries){ if(!en.isIntersecting) continue;
      io.unobserve(en.target);
      const url=await thumbDataUrl(parseInt(en.target.dataset.cell,10));
      if(url&&en.target.isConnected)
        en.target.innerHTML=`<img src="${url}" alt="" draggable="false">`;
    } },{root:g,rootMargin:"300px"});
  g.querySelectorAll("[data-cell]").forEach(c=>io.observe(c));
};

/* ---------- No overscroll bounce ---------- */
function noBounce(el){
  let startY=null;
  el.addEventListener("touchstart",e=>{ startY=e.touches[0].clientY; },{passive:true});
  el.addEventListener("touchmove",e=>{
    if(startY===null) return;
    const dy=e.touches[0].clientY-startY;
    const atTop=el.scrollTop<=0;
    const atBottom=el.scrollTop+el.clientHeight>=el.scrollHeight-1;
    if((atTop&&dy>0)||(atBottom&&dy<0)) e.preventDefault();
  },{passive:false});
  el.addEventListener("touchend",()=>{ startY=null; },{passive:true});
}
noBounce($("#shelfScroll")); noBounce($("#sheet")); noBounce($("#gridView"));

/* ---------- Migration from the old Blob storage ----------
   Books saved by the old version carry their File inside the metadata
   record. Move the bytes into the files store while they are still
   readable; a copy iOS has already lost is marked broken so opening it
   explains itself instead of showing a raw system error. */
async function migrateLegacyBooks(){
  for(const b of books){
    const legacyBlob=b.fileBlob, legacyPages=b.pages;
    if(!legacyBlob&&!legacyPages) continue;
    const existing=await getOne("files",b.id);
    if(!existing){
      let data=null;
      if(legacyBlob){
        try{ data=await legacyBlob.arrayBuffer();
          if(!data||data.byteLength===0) data=null;
          if(data&&legacyBlob.size&&data.byteLength!==legacyBlob.size) data=null;
        }catch(e){ data=null; }
      }
      if(data||legacyPages){
        await put("files",{id:b.id,kind:b.kind,data:data||new ArrayBuffer(0),
          pages:legacyPages||null,size:data?data.byteLength:0});
        b.broken=!data&&!legacyPages;
      }else b.broken=true;
    }
    delete b.fileBlob; delete b.pages;
    await putMeta(b);
  }
}

/* ---------- Init ---------- */
(async function init(){
  try{
    if(navigator.storage&&navigator.storage.persist)
      navigator.storage.persist().catch(()=>{});
    await loadSettings(); await applySettings();
    books=await getAll("books");
    bookmarks=await getAll("bookmarks");
    await migrateLegacyBooks();
    for(const b of books){
      const p=savedPage(b.id); if(p) b.page=p;
      for(const n of savedMarks(b.id))
        if(!bookmarks.some(m=>m.bookId===b.id&&m.page===n))
          bookmarks.push({id:"local-"+b.id+"-"+n,bookId:b.id,page:n,thumb:null,createdAt:0});
    }
  }catch(e){ console.error(e); toast(t("storageUnavailable"),"error"); }
  renderShelves();
  const ln=localNotifications();
  if(ln&&ln.addListener)
    ln.addListener("localNotificationActionPerformed",()=>{});
  syncDailyNotification(true);
})();
