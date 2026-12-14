'use strict';
(() => {
 if(!window.MerryPorts||window.MerryPorts.running)return;window.MerryPorts.running=true;
 const $=q=>document.querySelector(q), each=(q,fn)=>document.querySelectorAll(q).forEach(fn);
 const show=(q,state)=>{const e=typeof q==='string'?$(q):q;if(e.hidden===!!state)e.hidden=!state};
 function text(e,s){if(typeof e==='string')e=$(e);if(e.textContent!==String(s))e.textContent=s}
 const params=new URLSearchParams(location.search);
 const touch=params.has('touch')?params.get('touch')==='1':matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches) || (innerWidth<755&&innerHeight>innerWidth);
 const canvas=$('#deck'),root=$('#game'),showTools=$('#tools');
 const shared=true;
 const rooms=['羊首舵杆','主甲板','船首','餐厅','橘子园','锚缆室','储藏室','浴室','吊床舱','绘图室'];
 const ports=['橘灯港','回声拱门','翡翠瀑布','日晷花园','藏红花港','珊瑚浅湾','风车岬'];
 let unity=null,ready=false,first=true,failed=false,mode='',last={},opened=0,timer=0,toast=0,photoUrl=null;
 let input={x:0,y:0,lookX:0,lookY:0,boost:false},stickId=null,lookId=null,boostId=null,px=0,py=0;
 const target='前进梅利号 • 游戏入口';
 const send=what=>{if(unity&&ready)unity.SendMessage(target,'FromBrowser',String(what));};
 const refocus=()=>{if(document.activeElement!==canvas)canvas.focus({preventScroll:true})};
 const n=v=>v.toFixed(3);
 function note(s,ms=2700){text('#status',s);show('#status',true);clearTimeout(toast);toast=setTimeout(()=>show('#status',false),ms)}
 function elapsed(t){return Math.floor(t/600)+':'+String(Math.floor((t%600)/10)).padStart(2,'0')+'.'+t%10;}
 function drawPanel(s){
   const scene=s.page;
   let cap='',label='',hint='',panel=$('#panels');
   panel.textContent='';$('#tab').className='sheet '+scene.toLowerCase();
   const btn=(msg,action,style='',parent=panel,num=null)=>{
    const b=document.createElement('button');b.type='button';b.dataset.act=action;b.className=style;
    if(num!==null){const tag=document.createElement('em');text(tag,num);b.append(tag)}
    b.append(document.createTextNode(msg));parent.append(b);
   };
   if(scene==='Cabins'){
     cap='ON BOARD';label='想去哪里？';hint='轻点目的地自动带路，拨动摇杆就能自己走。';
     rooms.forEach((name,i)=>btn(name,'go '+i,'stop '+(s.place===name?'main':''),panel,String(i+1).padStart(2,'0')));
   }else if(scene==='Map'){
     cap='THE SEVEN ISLES';label=s.record?'计时航线':'七岛海图';
     hint=s.record?'通过下一道旗门。查看海图时暂停计时。':'已收 '+s.laps+' / 7 封岛信。选一座岛，向金色信标航行。';
     const chart=document.createElement('div');chart.className='atlas';
     function mark(cls,x,z,a=0){
       const el=document.createElement('div');el.className=cls;
       el.style.left=(50+(x-49)/9.24)+'%';el.style.top=(50-(z-19)/9.24)+'%';el.style.setProperty('--turn',a+'deg');chart.append(el)
     }
     mark('dot',s.gx,s.gz);mark('oar',s.x,s.z,s.angle);panel.append(chart);
     const list=document.createElement('div');list.className='ports';panel.append(list);
     if(s.record){btn('回到航线','back','main',list)}
     else ports.forEach((name,i)=>btn((s.letters&(1<<i)?'✓  ':'')+name,'port '+i,(i===s.port?'main':''),list));
   }else if(scene==='Pause'){
     cap='GOING MERRY';label='暂停航行';hint=s.record?'本次用时 '+elapsed(s.clock):s.place;
     btn('继续航行','back','main span');btn('查看海图','map');btn(s.mute?'开启声音':'关闭声音','listen');
     if(!s.walking)btn('回到航线','resetAndBack');
     if(!s.record)btn('重新出发','start');else btn('再跑一圈','race');
     btn('玩法说明','tips');btn('返回标题','home');
   }else if(scene==='Finished'){
     cap='13 / 13';label='顺利抵达终点';hint='本次 '+elapsed(s.clock)+'　最佳 '+elapsed(s.best);
     btn('再跑一圈','race','main span');btn('自由航行','start');btn('返回标题','home');
   }
   text('#cap',cap);text('#subject',label);text('#detail',hint);
   $('#tab .surface').scrollTop=0;
 }
 function clearPad(notify=true){
    stickId=lookId=boostId=null;input={x:0,y:0,lookX:0,lookY:0,boost:false};
    $('#lever').style.transform='none';$('#boost').classList.remove('down');
    if(notify)send('still');
 }
 function hint(top,body='',ms=3300){
   clearTimeout(timer);text('#tip b',top);text('#tip span',body);show('#tip',true);
   timer=setTimeout(()=>show('#tip',false),ms);
 }
 function renderUi(s){
   const now=s.page==='Play'?s.walking?'Walk':s.record?'Race':'Sail':s.page;
   if(mode!==now){
     clearPad();show('#tools',s.page==='Home');
     if(touch){
       show('#welcome',s.page==='Home');show('#play',s.page==='Play');
       const panel=s.page!=='Home'&&s.page!=='Play';show('#tab',panel);
       if(panel)drawPanel(s);
       if(now==='Walk'&&mode!=='Cabins'&&mode!=='Pause'&&mode!=='Map'){
         if(mode==='Sail')hint('回到餐厅','轻点直航，离舵也可以乘风。',2100);
         else hint('欢迎登上梅利号','左手拨摇杆走动，右手滑看四周。想出海，点「去舵旁」再点「掌舵」。',5300);
       }
       if(now==='Sail'&&mode==='Walk')hint('已接手船舵','摇杆向上推加帆，左右转舵。长按乘风加速。',3000);
       if(now==='Race'&&mode!=='Map'&&mode!=='Pause')hint('通过 13 道旗门','推摇杆转舵，长按乘风加速。',2900);
     }
     mode=now;document.body.dataset.mode=mode;
   }
   if(!touch){last=s;return}
   if(s.page==='Home'){
      each('.music',e=>text(e,s.mute?'声音已关':'声音已开'));
      each('.light',e=>text(e,s.night?'回到白天':'看日落'));
      text('#records','岛信 '+s.laps+' / 7　 · 　'+(s.best?'最佳 '+elapsed(s.best):'十三道旗门'));
   }else if(s.page==='Pause'&&s.mute!==last.mute){drawPanel(s)}
   if(s.page==='Play'){
      text('#place',s.place);
      text('#travel',s.walking?(s.coast?'直航中':'船上漫游')+'  ·  海图':s.record?elapsed(s.clock):'岛信  '+s.laps+' / 7    ·  海图');
      $('#needle').style.transform='rotate('+(s.walking?0:s.turn-45)+'deg)';
      show('#tram',s.walking);show('#sail',!s.walking);show('#speed',!s.walking);
      show('#release',!s.record);
      if(s.walking){
        text('#drift',s.coast?'收帆':'直航');
        const act=$('#use');text(act,s.button||'环顾');act.disabled=!s.button||s.climbing;
        show(act,!!s.button);
        each('#tram button:not(#use)',e=>{e.disabled=s.climbing});
        $('#tram').classList.toggle('empty',!s.button);
      }else{
        text('#speed b',(s.kn/10).toFixed(1)+' kn');text('#speed span','帆力 '+s.strength+'%');
        $('#boost').style.setProperty('--energy',Math.round(s.boost)+'%');
      }
      const label=s.walking?(s.guide?'正在前往'+s.location:''):(Math.abs(s.turn)<10?'正前方':s.turn<0?'向左 '+Math.round(-s.turn)+'°':'向右 '+Math.round(s.turn)+'°')+'　'+s.distance+' m';
      show('#route',!!label);text('#route',label);
      if(s.lead&&s.lead!==last.lead&&s.stamp>=0){hint(s.lead,s.text,4300);}
      else if(s.lead&&s.lead!==last.lead&&!s.text.includes('按 ')&&!s.text.includes('WASD')&&!s.lead.includes('掌舵')&&!s.lead.includes('欢迎'))hint(s.lead,s.text,2600);
      else if(s.lead&&s.lead!==last.lead&&/收帆|浅|太窄/.test(s.lead))hint(s.lead,'回到羊首舵杆旁，调整航向。',2600);
      if(s.helm&&!last.helm&&!s.guide)hint('小羊就是舵杆','轻点「掌舵」出海',2150);
   }
   last=s;
 }
 function setupControls(){
   const stick=$('#stick'),look=$('#look'),boost=$('#boost');
   const press=(el,e)=>{e.preventDefault();el.setPointerCapture(e.pointerId)};
   function movePad(e){
     const r=stick.getBoundingClientRect(),radius=r.width*.342;
     let x=(e.clientX-r.left-r.width*.5)/radius,y=(e.clientY-r.top-r.height*.5)/radius;
     const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}
     $('#lever').style.transform='translate('+x*radius+'px,'+y*radius+'px)';
     if(d<.13)x=y=0;
     if(Math.abs(x)<.17)x=0;if(Math.abs(y)<.16)y=0;
     input.x=x;input.y=-y;send('joystick '+n(x)+' '+n(-y));
   }
   stick.onpointerdown=e=>{if(stickId!==null)return;press(stick,e);stickId=e.pointerId;movePad(e)};
   stick.onpointermove=e=>{if(e.pointerId===stickId)movePad(e)};
   function freeStick(e){if(e.pointerId!==stickId)return;stickId=null;input.x=input.y=0;$('#lever').style.transform='none';send('joystick 0 0')}
   stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=freeStick;
   look.onpointerdown=e=>{if(lookId!==null)return;press(look,e);lookId=e.pointerId;px=e.clientX;py=e.clientY};
   look.onpointermove=e=>{if(e.pointerId!==lookId)return;
      const sensitivity=144/Math.min(780,Math.max(330,innerWidth));
      input.lookX+=(e.clientX-px)*sensitivity;input.lookY+=(e.clientY-py)*sensitivity;px=e.clientX;py=e.clientY};
   look.onpointerup=look.onpointercancel=look.onlostpointercapture=e=>{if(e.pointerId===lookId)lookId=null};
   boost.onpointerdown=e=>{if(boostId!==null)return;press(boost,e);boostId=e.pointerId;boost.classList.add('down');send('boost 1')};
   boost.onpointerup=boost.onpointercancel=boost.onlostpointercapture=e=>{if(e.pointerId!==boostId)return;boostId=null;boost.classList.remove('down');send('boost 0')};
   function sync(){
     if(input.lookX||input.lookY){send('look '+n(input.lookX)+' '+n(input.lookY));input.lookX=input.lookY=0}
     requestAnimationFrame(sync)
   }
   if(touch)requestAnimationFrame(sync);
 }
 function displayHelp(){
    const lines=touch?[
     ['上船','用左侧摇杆走动，在右侧滑动环顾。轻点「逛船舱」可以沿通道自动带路。'],
     ['开船','点「去舵旁」再点「掌舵」。摇杆向前加帆、往后收帆、左右转向。长按「乘风」加速。'],
     ['看风景','松舵后点「直航」，去橘子园看海。浅滩前会自动收帆。相机按钮可以拍照。'],
     ['玩一圈','点左上角海图挑一座岛收信，或从标题进入 13 道旗门的计时航线。']
    ]:[
     ['上船','空格登船。W A S D 移动，鼠标拖动环顾。Q 选舱室，E 爬梯或互动。'],
     ['开船','R 到舵杆旁，E 掌舵。W 加帆，S 收帆，A 和 D 转舵，按住空格乘风。'],
     ['看风景','C 切换机位。E 松舵，G 维持直航。L 切换日暮，P 拍照，H 隐藏界面。'],
     ['探岛','M 打开海图，选岛收信。T 挑战 13 道旗门。V 开关声音，Esc 暂停。']
    ];
    $('#help').textContent='';for(const [title,content] of lines){const p=document.createElement('p'),b=document.createElement('b');text(b,title+'　');p.append(b,document.createTextNode(content));$('#help').append(p)}
    show('#tips',true);
 }
 async function act(action){
   if(action==='tips'){displayHelp();return}
   if(action==='closeHelp'){show('#tips',false);refocus();return}
   if(action==='fullscreen'){
     try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen({navigationUI:'hide'})}
     catch{note('当前浏览器不支持全屏')};refocus();return
   }
   if(action==='share'){
      const url=location.origin+location.pathname;
      try{if(navigator.share&&touch)await navigator.share({title:'前进梅利号 · 登船远航',url});else{await navigator.clipboard.writeText(url);note('已复制游戏链接')}}
      catch(err){if(err.name!=='AbortError')note('可以直接复制地址栏里的链接')}
      finally{refocus()}return
   }
   if(action==='closePhoto'){show('#picture',false);if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;refocus();return}
   if(!unity||!ready)return;
   clearPad();
   if(action==='resetAndBack'){send('back');send('reset');return}
   send(action);refocus();
 }
 function fail(reason){
   if(ready||failed)return;failed=true;clearTimeout(opened);show('#launch',true);
   text('#loadingTitle','没能登船');text('#progressNumber','');text('#memo',reason);show('#meter',false);show('#retry',true);
 }
 function loadProgress(value){
   if(failed||ready)return;
   let p=Math.min(99,Math.max(1,Math.round(value*99)));
   $('#meter>div').style.width=p+'%';$('#meter').setAttribute('aria-valuenow',String(p));
   text('#progressNumber',p+'%');text('#loadingTitle',p<15?'准备登船':p<78?'装载船舱和海岛':p<96?'升起船帆':'准备起航');
 }
 function reveal(){
    if(!unity||!first||!ready)return;
    first=false;failed=false;clearTimeout(opened);clearInterval(progressTimer);clearTimeout(startTimer);
    show('#touchUi',touch);show('#tools',true);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{show('#launch',false);refocus()}));
 }
 window.MerrySea={
    isTouch:()=>touch,
    update:raw=>{try{const d=JSON.parse(raw);ready=true;renderUi(d);reveal()}catch(e){console.error('Merry UI',e)}},
    photo:bytes=>{
      if(photoUrl)URL.revokeObjectURL(photoUrl);
      photoUrl=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));$('#print').src=photoUrl;$('#download').href=photoUrl;
      show('#picture',true);clearPad();
    }
 };
 $('#retry').onclick=()=>location.reload();
 document.addEventListener('click',e=>{const button=e.target.closest('button[data-act]');if(button){e.preventDefault();act(button.dataset.act)}});
 addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('#tips').hidden){e.preventDefault();e.stopImmediatePropagation();act('closeHelp')}
    else if(e.key==='Escape'&&!$('#picture').hidden){e.preventDefault();e.stopImmediatePropagation();act('closePhoto')}
    if(e.key==='Tab'&&document.activeElement===canvas&&!touch&&ready&&mode!=='Home')e.preventDefault();
 },true);
 document.addEventListener('contextmenu',e=>{if(e.target!==$('#print')&&e.target!==$('#wxURL'))e.preventDefault()});
 window.addEventListener('blur',()=>clearPad());
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearPad();if(ready&&last.page==='Play')send('pause')}});
 window.addEventListener('orientationchange',()=>clearPad());
 each('.share',e=>show(e,shared));each('.full',e=>show(e,!!document.fullscreenEnabled));
 setupControls();

// Keep checked chunks from earlier builds. Fetch the missing bytes over either public origin.
 const gateway=window.MerryPorts, tick=performance.now();
 const groups={"data":[{"url":"packs/data-cc70561ea346e1d3.bin","sha":"cc70561ea346e1d348d05f32710b6d9e8a8476d41d9b9e3177e9f0a7ed8b7139","size":983040},{"url":"packs/data-36d286c8ffd71a9d.bin","sha":"36d286c8ffd71a9d587d959bb424c80a4568af065d27481c17a27cb484119f4b","size":983040},{"url":"packs/data-224d27d0af77f4e1.bin","sha":"224d27d0af77f4e15f9718ed03d2dde463f3dc484a025075548a5f1d47b60db5","size":983040},{"url":"packs/data-5e81fd8968b01efb.bin","sha":"5e81fd8968b01efb01ad78807cab16f69ad79ce4a5676fe08ab38e09ba83d70e","size":983040},{"url":"packs/data-c097a798e90c65a0.bin","sha":"c097a798e90c65a0655a44125d6d2bea6bf40b231efda249510d0c450902ef7c","size":983040},{"url":"packs/data-b0cf47a38b20aa6f.bin","sha":"b0cf47a38b20aa6fae460de6861cef31952afc87c3be5bff71f3fcf2dda0c69f","size":983040},{"url":"packs/data-0e04b01c2a576498.bin","sha":"0e04b01c2a5764986091a415b9621ab4687654a322cf41794719b6aeca3bcb6e","size":983040},{"url":"packs/data-86fa5f4fec04047b.bin","sha":"86fa5f4fec04047b2f117f0ebff5588266111df6a9f216f5868fb0d21a6a549b","size":983040},{"url":"packs/data-2b1b57239bfa8f20.bin","sha":"2b1b57239bfa8f2009adeb4ac563cee63b12b8d67c56205e0751ce3657db1c4b","size":983040},{"url":"packs/data-6997a250406ab86b.bin","sha":"6997a250406ab86b8826524b3320eafc18851d6d51b319a2954f87dc8cca0fef","size":983040},{"url":"packs/data-262aeb370d042baf.bin","sha":"262aeb370d042baf117a0642eeb2dee2162e4684571198c9f52401e46379a390","size":983040},{"url":"packs/data-136247f3f375c6cb.bin","sha":"136247f3f375c6cb01fbf3e26e84da887ad90fc9c12db2696a982c2ef916b615","size":983040},{"url":"packs/data-5fae714af211933d.bin","sha":"5fae714af211933d085a0b3c7692e00ce257971c12fe69c2346a30d4b3389424","size":983040},{"url":"packs/data-a8c70b4cf0684f88.bin","sha":"a8c70b4cf0684f88340ad7cff864032e851ed34852883f2393890582f4113111","size":825811}],"wasm":[{"url":"packs/wasm-2f18ceffea9ac182.bin","sha":"2f18ceffea9ac182f0d0ec87d678ba369ba089ee8fe7cb21f4f7de21fd03f58b","size":983040},{"url":"packs/wasm-e7f781192c3c0529.bin","sha":"e7f781192c3c052920a9972726c047a4c6eebbcf4dd7fab54a0ddbc1ce47c2fe","size":983040},{"url":"packs/wasm-9bc15b6ded0bf88f.bin","sha":"9bc15b6ded0bf88f93c2f60aa562fd05d54709a3c05ce44e187b1d6ee9528a95","size":983040},{"url":"packs/wasm-271e9984a565c5db.bin","sha":"271e9984a565c5db691273cf53ad9853ef473667cb0cc0e453d9e71ed39a0f6f","size":983040},{"url":"packs/wasm-5e52646fbd44fa65.bin","sha":"5e52646fbd44fa653ce457e8e9401b1a362e9c3a53fba0f93d6cc61615d12bed","size":983040},{"url":"packs/wasm-599205308c220550.bin","sha":"599205308c220550bf0828292e3519d51aa25e17d689a98a23651ca24b244bb9","size":983040},{"url":"packs/wasm-cc4544fd42bc85b0.bin","sha":"cc4544fd42bc85b0fb6e2b30d481b99937c78a0c3ca9ac18c6cc4777b9f14b33","size":983040},{"url":"packs/wasm-70dbe95f4f94d6d0.bin","sha":"70dbe95f4f94d6d0ebef7904505e8a78d36501cfa9132f66d92ea5cce70801a9","size":983040},{"url":"packs/wasm-e59dcba53ca0177f.bin","sha":"e59dcba53ca0177fa4886abe25d366b0625b3d424332ef7ddb4a0790379faeb3","size":642961}]},engine={"loader":{"url":"engine/loader-bb566db51ee1cb53.js","sri":"sha384-53IZFhlF7ovV9waYJ9JzSmGv1TGQLrSlBX12AF/qDFO9p+fIIqwUfKjaWkXJ4RNU"},"framework":{"url":"engine/framework-bc03bb5764f5c1c1.js","sri":"sha384-9iHoXaXb+gEgiIUXD62HA3h/kNSORR0Ljdg7l7lSZGOsHLn2XwyIkR5nNEwpwSrE"}},expanded={"data": 20785671, "wasm": 30850054};
 const jobs=[...groups.data,...groups.wasm],total=jobs.reduce((n,j)=>n+j.size,0);
 const here=new URL('./',location.href).href;
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const remote=local&&!location.search.includes('verifyBackup')?here:gateway.backup;
 const routes=[here,remote],urls=new Map(),faults=[0,0];
 const mb=x=>(x/1048576).toFixed(1),hold=t=>new Promise(ok=>setTimeout(ok,t));
 let got=0,index=0,reused=0,retries=0,resumes=0,lastByte=tick,problems=0,modeText='',lastRedraw=-999;
 let storage=null,progressTimer=0,startTimer=0,stage='checks',slowLink=false;
 let scriptFailures=0;
 const inflight=new Map(),requests=new Set();
 function checkUnityWasm(){try{return window.WebAssembly?WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,3,1,0,1,10,13,1,11,0,65,0,65,0,65,1,252,11,0,11]))?WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,11,1,9,1,1,125,32,0,252,0,26,11]))?WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,10,1,8,1,1,126,32,0,194,26,11]))?WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11]))?!!WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,10,1,8,0,6,64,1,25,1,11,11]))||"wasm-exceptions":"wasm-simd128":"sign-extend":"non-trapping fp-to-int":"bulk-memory":"WebAssembly"}catch(e){return"Exception: "+e}}
 function stop(code,why){
    if(failed||ready)return;
    clearTimeout(opened);clearInterval(progressTimer);clearTimeout(startTimer);
    document.body.dataset.failure=code;
    requests.forEach(ctrl=>ctrl.abort());
    fail(why);
    text('#progressNumber',code);
    text('#loadingTitle',code.startsWith('NET')?'下载暂时中断':'暂时无法登船');
    show('#otherPort',true);
    if(gateway.inApp){
      text('#retry','查看打开方法');$('#retry').onclick=()=>gateway.guide();
    }
    console.info('Merry feature',code);
 }
 function engineFailure(error){
    const t=String(error||'');
    if(/memory|allocation|out of bounds|buffer size/i.test(t))return stop('MEM','可用内存不足。关闭其他标签页，再用系统浏览器打开。');
    if(/webgl|graphics|context lost/i.test(t))return stop('GL-2','3D 画面启动失败。请在开启图形加速的浏览器中重试。');
    if(/webassembly|wasm-exceptions|wasm-simd/i.test(t))return stop('WASM','当前浏览器无法运行游戏。请更新系统浏览器，或用电脑打开。');
    if(/inflate|gzip|decompress/i.test(t))return stop('PACK','游戏数据解压失败，请重新加载。');
    stop('START','游戏已下载，启动 3D 画面失败。请关闭其他标签页，在系统浏览器重试。');
 }
 const wasmFeature=checkUnityWasm();
 if(wasmFeature!==true||!window.WebAssembly||typeof WebAssembly.compile!=='function'){
   console.warn('Merry feature',String(wasmFeature));
   stop('WASM','当前浏览器缺少游戏所需的功能。请升级系统浏览器，或在电脑上打开。');return;
 }
 let gl=false;
 try{
   const probe=document.createElement('canvas');probe.width=probe.height=2;
   const context=probe.getContext('webgl2');
   gl=!!context;if(context){const lose=context.getExtension('WEBGL_lose_context');if(lose)lose.loseContext()}
 }catch{}
 if(!gl){stop('GL-2','当前浏览器无法开启 3D 画面。请在支持 WebGL 2 的浏览器中打开。');return}
 if(!window.fetch||!window.AbortController){stop('WEB','浏览器版本较旧，请升级后再打开。');return}
 const valid=async(ab,job)=>{
   if(!ab||ab.byteLength!==job.size)return false;
   if(!window.crypto||!window.crypto.subtle)throw Error('verify-unavailable');
   const hash=await crypto.subtle.digest('SHA-256',ab);
   return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')===job.sha;
 };
 if(!window.crypto||!window.crypto.subtle){stop('CHECK','浏览器无法校验游戏文件。请使用安全链接在系统浏览器打开。');return}
 function progress(force=false){
   if(failed||ready||stage!=='loading')return;
   const now=performance.now();
   if(!force&&now-lastRedraw<140)return;
   lastRedraw=now;
   let value=got;inflight.forEach(x=>value+=x);value=Math.min(total,value);
   loadProgress(.86*value/total);
   const stalled=(now-lastByte)>6000;
   if(stalled||problems>=2||now-tick>19000)show('#otherPort',true);
   const hint=stalled?'线路慢，可换手机流量或点「换条线路」':modeText||'正在下载';
   text('#memo',hint+'　'+mb(value)+' / '+mb(total)+' MB');
 }
 function healthy(i,n){
   if(n>0){inflight.set(i,n);lastByte=performance.now();modeText=slowLink?'小段续传':'正在下载';progress()}
 }
 async function withLimit(promise,ms){
   let timer;
   try{return await Promise.race([promise,new Promise(resolve=>timer=setTimeout(resolve,ms))])}
   catch{return null}finally{clearTimeout(timer)}
 }
 const read=async(job,num)=>{
    const uri=new URL(job.url,here).href;
    if(storage){
      const cached=await withLimit(storage.match(uri).then(r=>r?r.arrayBuffer():null),1200);
      if(cached&&await valid(cached,job)){reused++;return cached}
      if(cached)await withLimit(storage.delete(uri),500);
    }
    const bytes=new Uint8Array(job.size);
    let offset=0,errors=0,misses=0,block=slowLink?65536:job.size;
    // Give GitHub most new downloads to preserve the free site allowance.
    let route=gateway.isMirror?0:(num%4===0?0:1);
    if(faults[route]>faults[1-route]+1)route=1-route;
    while(offset<job.size){
      if(failed)throw Error('stopped');
      const from=offset,range=from>0||block<job.size,end=Math.min(job.size-1,from+block-1);
      const ctrl=new AbortController();requests.add(ctrl);
      let alarm,reader;
      const reset=()=>{clearTimeout(alarm);alarm=setTimeout(()=>ctrl.abort(),errors?11500:8500)};
      reset();
      let target=new URL(job.url,routes[route]).href;
      try{
        const headers=range?{'Range':'bytes='+from+'-'+end}:{};
        const f=await fetch(target,{headers,cache:range||errors?'no-store':'default',credentials:'omit',signal:ctrl.signal,redirect:'error'});
        if(f.status!==200&&f.status!==206)throw Error('HTTP '+f.status);
        const span=f.headers.get('Content-Range');
        if(f.status===206&&(!range||(span&&span!=='bytes '+from+'-'+end+'/'+job.size)))throw Error('wrong range');
        const expected=f.status===206?end+1:job.size;
        // A host that ignores Range sends 200 and the whole object. Never mix offsets.
        if(f.status===200)offset=0;
        const consume=part=>{
          if(offset+part.length>expected)throw Error('size mismatch');
          if(part.length){bytes.set(part,offset);offset+=part.length;healthy(num,offset);reset()}
        };
        if(f.body&&f.body.getReader){
          reader=f.body.getReader();
          while(true){const part=await reader.read();if(part.done)break;consume(part.value)}
        }else consume(new Uint8Array(await f.arrayBuffer()));
        if(offset!==expected)throw Error('incomplete');
        if(offset===job.size&&!(await valid(bytes.buffer,job))){
          offset=0;inflight.set(num,0);throw Error('integrity')
        }
        if(from>0&&f.status===206)resumes++;
        faults[route]=Math.max(0,faults[route]-1);misses=0;
        if(range&&!slowLink)block=Math.min(262144,block*2);
      }catch(e){
        if(failed)throw e;
        if(reader)try{reader.cancel().catch(()=>{})}catch{}
        ctrl.abort();retries++;errors++;faults[route]++;problems++;
        if(offset>=job.size||offset-from<8192){offset=from>=job.size?0:Math.min(from,offset);misses++}else misses=0;
        if(misses>=5||errors>=12)throw e;
        route=1-route;
        if(offset>0||errors>=2||problems>=4){block=65536;slowLink=true}
        modeText=offset?'正在接着下载':'正在切换线路';progress(true);
        if(errors>1)await hold(Math.min(1800,180*errors)+Math.random()*135);
      }finally{clearTimeout(alarm);requests.delete(ctrl)}
    }
    if(storage)try{await withLimit(storage.put(uri,new Response(bytes.buffer,{headers:{'Content-Type':'application/octet-stream'}})),1200)}catch{}
    return bytes.buffer;
 };
 async function batch(){
    while(index<jobs.length&&!failed){
      const num=index++,job=jobs[num];job.ab=await read(job,num);
      inflight.delete(num);got+=job.size;lastByte=performance.now();progress(true);
    }
 }
 function directScript(which,exists){
    const meta=engine[which];
    return new Promise((resolve,reject)=>{
      let attempt=0,done=false;
      function next(){
        if(done||failed)return;
        if(exists()){done=true;resolve();return}
        if(attempt>=4){done=true;reject(Error('script '+which));return}
        const tag=document.createElement('script');
        let used=false;
        const no=()=>{
          if(done||used)return;
          used=true;clearTimeout(timeout);tag.remove();scriptFailures++;
          if(exists()){done=true;resolve();return}
          setTimeout(next,100*attempt);
        };
        const timeout=setTimeout(no,attempt<2?11000:18000);
        tag.async=true;tag.crossOrigin='anonymous';tag.integrity=meta.sri;
        tag.src=new URL(meta.url,routes[attempt++%2]).href;
        tag.onload=()=>{if(done||used)return;if(!exists()){no();return}clearTimeout(timeout);done=true;resolve()};
        tag.onerror=no;document.body.appendChild(tag);
      }
      next()
    })
 }
 async function expand(name,gzip){
    const key=name==='merry.data'?'data':'wasm';
    if(!urls.has(key)){
      const file=new Blob(groups[key].map(x=>x.ab));
      groups[key].forEach(x=>delete x.ab);
      urls.set(key,(async()=>{
        let out;
        if(typeof DecompressionStream==='function'&&typeof file.stream==='function'){
          try{
            const stream=file.stream().pipeThrough(new DecompressionStream('gzip'));
            out=new Uint8Array(await new Response(stream).arrayBuffer());
          }catch{}
        }
        if(!out||out.byteLength!==expanded[key]){
          const packed=new Uint8Array(await file.arrayBuffer());
          out=gzip.decompress(packed);
        }
        if(!out||out.byteLength!==expanded[key])throw Error('inflate '+key);
        return out;
      })())
    }
    return urls.get(key);
 }
 async function start(){
   stage='loading';loadProgress(.01);text('#memo','首次登船约 22 MB，网络中断会自动续传。');
   progressTimer=setInterval(()=>progress(true),1000);
   opened=setTimeout(()=>{if(!ready&&!failed){show('#retry',true);show('#otherPort',true)}},44000);
   try{
     const scripts=[directScript('loader',()=>typeof window.createUnityInstance==='function'),directScript('framework',()=>typeof window.unityFramework==='function')];
     const files=(async()=>{
       try{if(window.caches)storage=await withLimit(caches.open('merry-build-7isles-v1'),1050)}catch{}
       await Promise.all([batch(),batch(),batch()]);
     })();
     await Promise.all([...scripts,files]);
     if(got!==total)throw Error('incomplete');
     console.info('MER PACK ok',jobs.length,got,'reused',reused,'retried',retries,'resumed',resumes,'scriptRetries',scriptFailures);
     stage='starting';clearInterval(progressTimer);clearTimeout(opened);
     show('#retry',false);show('#otherPort',false);text('#memo','正在准备海面和船舱');
   }catch(e){
     console.warn('Merry connection',String(e));
     stop(String(e).includes('script ')?'NET-JS':'NET-DATA','连接不稳定。切换 Wi-Fi 和手机流量后重试，或点「换条线路」。');return;
   }
   try{
     const cfg={dataUrl:'merry.data',codeUrl:'merry.wasm',frameworkUrl:engine.framework.url,merryRead:expand,
  companyName:'Windward Studio',productName:'前进梅利号',productVersion:'1.0.0',streamingAssetsUrl:'StreamingAssets',
  autoSyncPersistentDataPath:true,devicePixelRatio:Math.min(window.devicePixelRatio||1,gateway.inApp?1.15:touch?1.65:1.55,Math.sqrt((gateway.inApp?690000:touch?1250000:2530000)/(innerWidth*innerHeight))),
  showBanner:(msg,kind)=>{if(kind==='error'){console.error('Merry engine',msg);engineFailure(msg)}}
     };
     startTimer=setTimeout(()=>{if(!ready&&!failed){
       text('#memo','游戏已经下载，正在启动 3D 画面。如等待过久，请关闭其他标签页再试。');
       show('#retry',true);
       if(gateway.inApp){text('#retry','查看打开方法');$('#retry').onclick=()=>gateway.guide()}
     }},30000);
     unity=await createUnityInstance(canvas,cfg,p=>loadProgress(.86+.14*p));
     urls.clear();reveal();console.info('MER WEB loaded '+Math.round(performance.now()-tick)+'ms');
     if(!slowLink&&!gateway.inApp){
       const enhance=(name,apply)=>{const pic=new Image();pic.onload=()=>apply(pic.src);pic.src='art/'+name+'.webp'};
       enhance('title',s=>document.documentElement.style.setProperty('--letter','url("'+s+'")'));
     }
   }catch(e){urls.clear();console.error('Merry WebGL',String(e));engineFailure(e)}
 }
 start();
})();
