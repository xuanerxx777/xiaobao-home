import { createMobileScene } from './scene.js?v=3d-1';

const $ = (selector,root=document) => root.querySelector(selector);
const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const button=(label,action,variant='primary',extra='')=>`<button type="button" class="button button-${variant}" data-action="${action}" ${extra}>${label}</button>`;
const option=(symbol,title,description,action,extra='')=>`<button class="list-option" data-action="${action}" ${extra}><span class="option-icon">${icon(symbol)}</span><span><strong>${title}</strong><small>${description}</small></span>${icon('chevron')}</button>`;
const STORAGE='xiaobao-mobile-home-v2';
const DEFAULT={pet:{name:'布丁',age:2,weight:12.5},leaves:32,theme:'wood',night:false,walked:false,collar:true,camera:true,water:true,feeder:false,notifications:true,zone:300,memories:[],records:[],events:[],rewards:[],displayed:null};
let data;
try{data={...structuredClone(DEFAULT),...JSON.parse(localStorage.getItem(STORAGE)||'{}')};}catch{data=structuredClone(DEFAULT);}
let engine,route='home',scenario='active',modalCleanup=null,modalReturnFocus=null,toastTimer,speechTimer,pendingCapture=null,stickerColor='#fffdf1',memoryFilter='all',momentFilter='all';
const art=[];
const seedMemories=[
  {id:'seed-0',title:'阳光下的小耳朵',kind:'photo',date:'今天 10:42',bg:'#eee1bd'},
  {id:'seed-1',title:'今天也要开心呀',kind:'sticker',date:'今天 09:16',bg:'#d9e4cb'},
  {id:'seed-2',title:'听到你喊我啦',kind:'photo',date:'昨天 18:20',bg:'#e9d3c7'},
  {id:'seed-3',title:'一只软软的小面包',kind:'sticker',date:'昨天 14:08',bg:'#d5e3df'},
  {id:'seed-4',title:'最喜欢和你一起',kind:'photo',date:'12月9日 17:32',bg:'#e9dfc9'},
  {id:'seed-5',title:'收藏这一刻的快乐',kind:'sticker',date:'12月9日 10:12',bg:'#e1d9e7'}
];
const seededEvents=[
  {id:'event-sun',title:'晒了一个暖暖的太阳',note:'在小屋里走了走，又去窗边发了一会儿呆。',time:'10:42',category:'daily',symbol:'sun',memoryId:'seed-0'},
  {id:'event-call',title:'听到你的声音，耳朵竖起来啦',note:'一次小小的呼唤，也能让不在身边的时间更近一些。',time:'09:30',category:'daily',symbol:'sound'},
  {id:'event-sticker',title:'又收集到一只可爱的布丁',note:'把今天的开心，变成一张小贴纸。',time:'09:16',category:'memory',symbol:'image',memoryId:'seed-1'}
];
const themes={wood:['暖阳原木','暖阳与原木，都是喜欢的样子','#e7dfc9'],mint:['薄荷森林','把一小片森林，搬进布丁的家','#d3e3d5'],peach:['奶油蜜桃','软软的奶油色，装得下所有温柔','#eddbcf']};
const names={active:['☀','睡醒啦，正在溜达','小小的脚步，也是好好生活的证据。','在家 · 正在小屋散步'],sleep:['☾','正在安静地休息','让它睡一个香香的午觉吧。','在家 · 安静休息中'],outdoor:['✧','在家附近散步','和家人一起，闻闻今天的新鲜空气。','外出 · 家附近散步'],offline:['◌','等一等它的小消息','当前展示的是最后一次同步状态。','设备离线 · 最后同步 11:28']};

function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(data));return true;}catch{toast('本机存储空间不足，本次内容已暂存在当前页面');return false;}}
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3300);}
function timeNow(){return new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});}
function reward(key,amount=3){if(data.rewards.includes(key))return false;data.rewards.push(key);data.leaves+=amount;persist();$('#leaf-count').textContent=data.leaves;return true;}
function addEvent(event){data.events.unshift({id:crypto.randomUUID(),time:timeNow(),...event});data.events=data.events.slice(0,40);persist();renderDaily();if(route==='moments')renderMoments();}
function isOffline(){return scenario==='offline'||!data.collar;}
function allMemories(){return [...data.memories,...seedMemories.map((m,i)=>({...m,url:m.kind==='photo'?'assets/cozy-room.jpg':'assets/buding-sticker.png'}))];}
function findMemory(id){return allMemories().find(m=>m.id===id);}
function allEvents(){return [...data.events,...seededEvents];}

function openModal(title,subtitle,body,{wide=false,onClose=null}={}){
  closeModal(false);modalReturnFocus=document.activeElement;
  $('#modal-root').innerHTML=`<div class="modal-overlay"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-head"><div><h2 id="modal-title">${title}</h2>${subtitle?`<p>${subtitle}</p>`:''}</div><button class="close-button" data-action="close-modal" aria-label="关闭弹窗">${icon('close')}</button></header><div class="modal-body">${body}</div></section></div>`;
  document.body.style.overflow='hidden';$('.app-device').inert=true;modalCleanup=onClose;
  $('.modal-overlay').addEventListener('click',e=>{if(e.target===$('.modal-overlay'))closeModal();});
  requestAnimationFrame(()=>$('.close-button')?.focus({preventScroll:true}));
}
function closeModal(restore=true){const callback=modalCleanup;modalCleanup=null;if(callback)callback();$('#modal-root').replaceChildren();document.body.style.overflow='';$('.app-device').inert=false;if(restore&&modalReturnFocus?.isConnected)modalReturnFocus.focus({preventScroll:true});}
document.addEventListener('keydown',e=>{
  const dialog=$('[role=dialog]');if(!dialog)return;
  if(e.key==='Escape'){e.preventDefault();closeModal();}
  if(e.key==='Tab'){const nodes=$$('button:not([disabled]),input,textarea,select,a[href]',dialog).filter(n=>n.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
});

function setRoute(value){
  if(!['home','moments','mine'].includes(value))return;
  closeModal();route=value;
  $$('.page-view').forEach(p=>p.hidden=p.id!==`${value}-page`);
  engine?.setVisible(value==='home');
  $$('[data-route]').forEach(b=>{const active=b.dataset.route===value;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});
  if(value==='moments')renderMoments();if(value==='mine')renderMine();window.scrollTo({top:0,behavior:'instant'});
}
function updateStatus(){
  const offline=isOffline();const title=offline?'等一等，布丁的小消息':scenario==='sleep'?`${data.pet.name}正在安静地休息`:`${data.pet.name}在小屋里慢慢溜达`;
  $('#pet-state-title').textContent=title;
  $('#pet-state-subtitle').textContent=offline?'小屋保留着最近的样子，等它重新连上。':scenario==='sleep'?'睡得很安心，像一只软软的小面包。':'左右拖动看看小屋，点点地面陪它走走。';
  $('#room-name').textContent=`${data.pet.name}的小屋`;
  $('#room-status-copy').textContent=offline?'项圈离线 · 最后同步 11:28':scenario==='sleep'?'在家 · 正在休息':'在家 · 日常活动';
  $('#live-label').textContent=offline?'项圈离线':'项圈在线';$('#live-dot').style.background=offline?'#b89d76':'#8ca26a';
  $('#sync-note').textContent=offline?'11:28 最后同步':'刚刚同步';
  $('#offline-banner').hidden=!offline;$('#pet-location-copy').textContent=offline?'最后位置：家中':'在家，安心窝着';
  $('#leaf-count').textContent=data.leaves;$('#device-tag-copy').textContent=data.water?'饮水器 · 已连接':'饮水器 · 待连接';$('.device-tag>i').style.background=data.water?'#8eaa60':'#b2a28a';
  $('#room-stage').classList.toggle('night',data.night);$('#room-stage').classList.toggle('theme-mint',data.theme==='mint');$('#room-stage').classList.toggle('theme-peach',data.theme==='peach');
  $('[data-action="toggle-light"]').innerHTML=icon(data.night?'moon':'sun');
  engine?.setMode(offline?'offline':scenario);engine?.setNight(data.night);engine?.setTheme(data.theme);
}
function renderDaily(){}

function showPet(){
  const p=names[isOffline()?'offline':scenario];
  openModal(`此刻的${esc(data.pet.name)}`,'它的小日常，都在这里。',`<div class="modal-hero" style="background:#ecedda"><img src="${art[0]||''}" alt="布丁的三维形象"></div><div class="status-bubble">${p[0]} ${p[1]}</div><div class="detail-metrics"><div class="detail-metric"><strong>42<small>分钟</small></strong><span>今日活动</span></div><div class="detail-metric"><strong>8.3<small>小时</small></strong><span>今日休息</span></div><div class="detail-metric"><strong>${esc(data.pet.weight)}<small>kg</small></strong><span>最近记录体重</span></div></div><p class="detail-note">${isOffline()?'设备离线，以下为最后一次同步数据。':'活动与休息由项圈传感器估计，小屋动作是状态的可视化表达。'} 当前均为演示数据。</p><div class="modal-footer">${button(`${icon('eye')} 看一眼`,'camera')}${button(`${icon('location')} 查看位置`,'location','cream')}</div>`);
}
function showCompanion(){
  if(isOffline()){openModal('小消息，等连上再送达','项圈现在离线',`<p class="modal-intro">先连接演示设备，再给布丁一个小小的回应吧。</p><div class="modal-footer">${button('管理设备','devices')}${button('看看回忆','memories','cream')}</div>`);return;}
  openModal('陪伴，可以很轻很轻','留一点时间，给你的小宝贝。',`<img class="companion-photo" src="assets/cozy-room.jpg" alt="在暖阳中休息的布丁">${option('sound','轻轻喊一声','用熟悉的声音，打个小小的招呼','react','data-kind="call"')}${option('heart','送一个云抱抱','睡觉的时候，也有人悄悄爱着它','react','data-kind="hug"')}${option('paw','留一个陪玩约定','记下下班后，想一起做的小事','react','data-kind="play"')}<p class="companion-message">当前为场景互动演示。</p>`);
}

function react(kind,fromCamera=false){
  if(isOffline()){toast('项圈离线，请先连接演示设备');return;}
  
  const copy={call:'给布丁留了一声温柔的招呼 ♡',hug:'收到你的云抱抱啦 ♡',play:'说好啦，回家一起玩 ♡'}[kind];
  if(!fromCamera)closeModal();engine?.react(kind);
  const speech=$('#scene-speech');speech.textContent=copy;speech.classList.add('show');clearTimeout(speechTimer);speechTimer=setTimeout(()=>speech.classList.remove('show'),4500);
  for(let i=0;i<7;i++){const heart=document.createElement('span');heart.className='heart-particle';heart.textContent=i%2?'♡':'✦';heart.style.left=`${45+Math.random()*15}%`;heart.style.top='55%';heart.style.setProperty('--drift',`${(Math.random()-.5)*120}px`);heart.style.animationDelay=`${i*.09}s`;$('#room-particles').append(heart);setTimeout(()=>heart.remove(),2200);}
  const earned=reward(`companion-${kind}`);addEvent({title:{call:'你轻轻喊了一声，布丁回应啦',hug:'一个云抱抱，轻轻落在小屋里',play:'陪布丁玩了一小会儿'}[kind],note:'留给你们的陪伴时刻。虚拟小屋互动演示。',category:'daily',symbol:kind==='call'?'sound':'heart'});
  toast(`${copy}${earned?' · 收到 3 片小叶子':''}`);
}

function showCamera(source='home'){
  const offline=!data.camera||(source==='pet'&&isOffline());
  engine?.setCameraSource(source);
  openModal('悄悄看它一眼','你的牵挂，有了一个小小的窗口。',`<div class="camera-source-tabs tabs"><button class="tab ${source==='home'?'active':''}" data-action="camera-source" data-source="home">${icon('home')} 家中视角</button><button class="tab ${source==='pet'?'active':''}" data-action="camera-source" data-source="pet">${icon('paw')} 宠物视角</button></div><div class="camera-view ${source==='pet'?'pet-perspective':''}">${offline?`<div class="camera-offline">${icon('wifi')}<h3>这个视角暂时离线</h3><p>连接设备之后，再来看看它。</p>${button('管理设备','devices','cream')}</div>`:`<canvas id="camera-feed" class="camera-feed-canvas" aria-label="${source==='home'?'家中三维场景视角':'跟随布丁的三维宠物视角'}"></canvas><span class="camera-watermark"><i></i> 画面演示</span><span class="camera-timestamp">12月11日 ${timeNow()}</span><span class="camera-caption">${source==='home'?'布丁的小屋，今天也很温柔':'从布丁的高度，看看它的小世界'}</span>`}</div><div class="camera-bottom">${button(`${icon('camera')} 抓拍瞬间`,'capture','primary',offline?'disabled':'')}${button(`${icon('sound')} 轻声呼唤`,'camera-call','cream',offline||isOffline()?'disabled':'')}</div><p class="camera-controls-note">三维场景演示 · 尚未连接真实摄像头</p>`,{onClose:()=>engine?.closeCamera()});
  if(!offline&&engine)engine.openCamera($('#camera-feed'),source);
}
async function compressPhoto(url,max=900){
  const img=new Image();img.src=url;await img.decode();const ratio=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*ratio);c.height=Math.round(img.height*ratio);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.84);
}
function showCapture(){
  if(!engine){toast('3D 小屋正在准备，请稍等');return;}
  pendingCapture={url:engine.capture(),kind:'photo',title:'今天，也在好好陪伴'};
  showCapturePreview();
}
function showCapturePreview(){
  openModal('把这一刻，留下来','一张照片，就是一段小小的陪伴。',`<img class="snapshot-image" src="${pendingCapture.url}" alt="刚刚抓拍的小屋画面"><label class="form-field"><span>给这个瞬间取个名字</span><input id="capture-title" maxlength="30" value="${esc(pendingCapture.title)}" placeholder="今天发生了什么可爱？"></label><div class="modal-footer">${button(`${icon('image')} 收进回忆墙`,'save-capture')}${button('做成纪念贴纸','make-sticker','cream')}</div><p class="snapshot-description">保存在当前浏览器，并同步展示到小屋回忆墙。</p>`);
}
async function addMemory(kind,url,title){
  if(kind==='photo')url=await compressPhoto(url);
  const memory={id:crypto.randomUUID(),kind,url,title:title||'和布丁的小小瞬间',date:`今天 ${timeNow()}`,bg:kind==='sticker'?'#e4ead4':'#e7dfcb'};
  data.memories.unshift(memory);data.memories=data.memories.slice(0,14);data.displayed=memory.id;
  addEvent({title:kind==='sticker'?'又收集到一只布丁贴纸':'把一个新瞬间挂进小屋',note:memory.title,category:'memory',symbol:'image',memoryId:memory.id});
  persist();engine?.setMemoryPhoto(url);reward('first-memory',5);closeModal();setRoute('home');toast(kind==='sticker'?'纪念贴纸已挂上回忆墙 ♡':'这个瞬间，已经住进回忆墙啦 ♡');
}
function outlinedSticker(url,color){
  return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=c.height=420;const ctx=c.getContext('2d');const mask=document.createElement('canvas');mask.width=mask.height=420;const m=mask.getContext('2d');m.drawImage(img,18,18,384,384);m.globalCompositeOperation='source-in';m.fillStyle=color;m.fillRect(0,0,420,420);for(let angle=0;angle<Math.PI*2;angle+=.25)ctx.drawImage(mask,Math.cos(angle)*8,Math.sin(angle)*8);ctx.drawImage(img,18,18,384,384);resolve(c.toDataURL('image/png'));};img.onerror=reject;img.src=url;});
}
async function showSticker(color=stickerColor){
  if(!engine)return;stickerColor=color;
  if($('#capture-title'))pendingCapture.title=$('#capture-title').value.trim()||pendingCapture.title;
  const url=await outlinedSticker(engine.makeSticker(1),color);pendingCapture={...pendingCapture,sticker:url};
  openModal('收集一只，今天的布丁','把软软的布丁，收进口袋里。',`<div class="sticker-preview"><img src="${url}" alt="透明背景、带描边的布丁异形贴纸"></div><div class="sticker-colors">${['#fffdf1','#edcbaf','#bdcfb1','#bfd6d5','#dbcfdf'].map((c,i)=>`<button class="sticker-color ${c===color?'selected':''}" style="--color:${c}" data-action="sticker-color" data-color="${c}" aria-label="${['奶油白','蜜桃色','鼠尾草绿','浅湖蓝','淡丁香'][i]}描边"></button>`).join('')}</div><p class="sticker-caption">透明轮廓 + 自选描边，收藏一只属于你的布丁。</p><div class="modal-footer">${button('收藏到回忆墙','save-sticker')}${button(`${icon('download')} 下载 PNG`,'download-sticker','cream')}</div><p class="snapshot-description">示例贴纸使用透明宠物素材，真实照片抠图不在本版演示范围内。</p>`);
}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();toast('已经为你准备好下载');}

function showMemories(filter=memoryFilter){
  memoryFilter=filter;const list=allMemories().filter(m=>filter==='all'||m.kind===filter);
  openModal('小小回忆墙','把喜欢的瞬间，挂在每天都能看见的地方。',`<div class="tabs">${[['all','全部'],['photo','照片'],['sticker','贴纸']].map(([id,label])=>`<button class="tab ${filter===id?'active':''}" data-action="memory-filter" data-filter="${id}">${label}</button>`).join('')}</div><div class="gallery-summary"><span>${list.length} 份小小的喜欢</span>${button(`${icon('camera')} 留一个新瞬间`,'camera','cream')}</div><div class="memory-grid">${list.map(m=>`<button class="memory-card" data-action="memory-detail" data-id="${m.id}"><span class="memory-art ${m.kind==='sticker'?'sticker-art':''}" style="--art-bg:${m.bg}"><img src="${m.url||''}" alt="${esc(m.title)}"><i class="art-star">${m.kind==='sticker'?'✦':'♡'}</i></span><strong>${esc(m.title)}</strong><small>${esc(m.date)} · ${m.kind==='sticker'?'纪念贴纸':'小屋照片'}${data.displayed===m.id?' · 已挂上墙':''}</small></button>`).join('')}</div><div class="memory-collection-note">点击任意回忆，可以挂到小屋相框。新抓拍和新贴纸会自动出现在这里。</div>`,{wide:true});
}
function showMemory(id){
  const m=findMemory(id);if(!m){toast('这段回忆已不在当前浏览器中');return;}
  openModal(esc(m.title),`${esc(m.date)} · ${m.kind==='sticker'?'纪念贴纸':'小屋照片'}`,`<div class="sticker-preview" style="background:${m.bg}"><img src="${m.url}" alt="${esc(m.title)}"></div><div class="modal-footer">${button(`${icon('image')} ${data.displayed===id?'已经挂在回忆墙':'挂到回忆墙'}`,'display-memory','primary',`data-id="${id}"`)}${button(`${icon('download')} 下载`,'download-memory','cream',`data-id="${id}"`)}</div>${option('back','回到全部回忆','继续看看其他小瞬间','memories')}`);
}

function showCare(tab='overview'){
  const records=data.records.filter(r=>tab==='overview'||r.kind===tab);
  openModal('温柔照护角','好好生活的小事，一件一件陪它完成。',`<div class="health-summary"><div><strong>${esc(data.pet.weight)}<small> kg</small></strong><small>最近记录体重</small></div><div><strong>7<small> 天</small></strong><small>距离下一针疫苗</small></div><div><strong>${data.records.length+2}</strong><small>照护记录</small></div></div><div class="tabs">${[['overview','照护概览'],['vaccine','疫苗记录'],['observation','日常观察']].map(([key,text])=>`<button class="tab ${key===tab?'active':''}" data-action="care-tab" data-tab="${key}">${text}</button>`).join('')}</div>${tab!=='observation'?`<article class="health-record"><div class="record-top"><h3>犬四联加强 · 待接种</h3><small>12月18日</small></div><p>已安排在 7 天后。接种计划请以宠物医生的实际建议为准。</p><button data-action="vaccine">查看计划 ${icon('chevron')}</button></article>`:''}${records.map(r=>`<article class="health-record"><div class="record-top"><h3>${esc(r.title)}</h3><small>${esc(r.date)}</small></div><p>${esc(r.note)}</p>${r.photo?`<img class="care-photo" src="${r.photo}" alt="${esc(r.title)}的记录图片">`:''}</article>`).join('')}${tab!=='vaccine'?`<article class="health-record"><div class="record-top"><h3>今天食欲不错，精神很好</h3><small>今天 08:30</small></div><p>早餐吃完了，也有正常喝水。主人手动记录 · 示例。</p></article>`:`<article class="health-record"><div class="record-top"><h3>狂犬疫苗 · 已接种</h3><small>2026-06-18</small></div><p>接种记录示例。疫苗凭证可在添加记录时上传。</p></article>`}<div class="modal-footer">${button(`${icon('plus')} ${tab==='vaccine'?'添加疫苗记录':'记录今日状态'}`,tab==='vaccine'?'add-vaccine':'add-observation')}${button(data.walked?'散步已完成':'记录散步','walk','cream')}</div><p class="detail-note">示例记录 · 接种与健康安排请以宠物医生建议为准。</p>`,{wide:true});
}
function showVaccine(){
  openModal('下一针，记得陪它去','犬四联加强 · 演示计划',`<div class="health-summary"><div><strong>12 / 18</strong><small>2026年12月18日</small></div><div><strong>7<small> 天后</small></strong><small>已开启接种提醒</small></div></div><div class="value-line"><span>宠物</span><strong>${esc(data.pet.name)}</strong></div><div class="value-line"><span>疫苗名称</span><strong>犬四联加强</strong></div><div class="value-line"><span>提醒方式</span><strong>${data.notifications?'应用内提醒已开启':'应用内提醒已关闭'}</strong></div><p class="detail-note">本版为示例计划，实际接种日期请由宠物医生确认。</p><div class="modal-footer">${button('添加已接种记录','add-vaccine')}${button('查看全部记录','care-vaccines','cream')}</div>`);
}
function showRecordForm(kind){
  openModal(kind==='vaccine'?'记下这次接种':'记下今天的状态','文字和图片，都能留作以后的小参考。',`<form id="care-form" data-kind="${kind}"><label class="form-field"><span>${kind==='vaccine'?'疫苗名称':'记录标题'}</span><input name="title" maxlength="50" required placeholder="${kind==='vaccine'?'例如：犬四联加强':'例如：前爪状态观察'}"></label><label class="form-field"><span>记录日期</span><input name="date" type="date" value="2026-12-11" required max="2026-12-11"></label><label class="form-field"><span>补充说明</span><textarea name="note" maxlength="500" placeholder="写下你观察到的情况…"></textarea></label><label class="file-label">${icon('image')}<span id="upload-label">添加记录图片（可选）</span><input id="record-photo" type="file" accept="image/*"></label><div id="record-photo-preview"></div><button class="button button-primary form-submit" type="submit">${icon('check')} 保存照护记录</button></form>`);
  $('#record-photo').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){toast('请选择图片文件');e.target.value='';return;}const r=new FileReader();r.onload=async()=>{try{const url=await compressPhoto(r.result,800);$('#record-photo-preview').innerHTML=`<img class="care-photo" src="${url}" alt="待保存的照护图片">`;$('#upload-label').textContent='图片已添加，点击可更换';}catch{toast('图片无法读取，请换一张试试');}};r.readAsDataURL(f);});
}
function walk(){data.walked=!data.walked;if(data.walked){const earned=reward('today-walk',5);addEvent({title:'今天的散步约定，完成啦',note:'留了一段只属于你们的时间。主人手动确认。',category:'care',symbol:'paw'});toast(`散步已记录${earned?' · 收到 5 片小叶子':' ♡'}`);}else toast('已恢复为待完成，随时再约一场散步');persist();updateStatus();if($('#modal-title')?.textContent==='温柔照护角')showCare();}

function showDecor(){
  let selected=data.theme;
  openModal('小屋里，换一点心情','每一种温柔，都很适合你们。',`<div class="decor-grid">${Object.entries(themes).map(([key,[name,,color]])=>`<button class="decor-option ${key===selected?'selected':''}" data-theme="${key}"><div class="decor-room" style="--swatch:${color}"><img src="assets/cozy-room.jpg" alt="${name}氛围" style="filter:${key==='wood'?'none':key==='mint'?'saturate(.7) hue-rotate(10deg)':'sepia(.2)'}"></div><strong>${name}</strong><small>免费使用</small></button>`).join('')}</div><div class="theme-note">切换小屋的光影色调，找一个最舒服的样子。</div><div class="modal-footer">${button('就用这个氛围','apply-theme')}${button('保持原样','close-modal','cream')}</div>`,{onClose:()=>{engine?.setTheme(data.theme);updateStatus();}});
  $$('.decor-option').forEach(b=>b.onclick=()=>{selected=b.dataset.theme;$$('.decor-option').forEach(x=>x.classList.toggle('selected',x===b));engine?.setTheme(selected);});
  $('[data-action="apply-theme"]').onclick=()=>{data.theme=selected;persist();closeModal();updateStatus();toast(`已经换成「${themes[selected][0]}」啦`);};
}

function showLocation(){
  const outdoor=scenario==='outdoor'&&!isOffline();
  openModal('它在的地方，就有牵挂','位置与路线为示意数据，尚未连接 GPS 硬件。',`<div class="map-art"><svg viewBox="0 0 460 260" role="img" aria-label="宠物安全区域与示例散步路线图"><rect width="460" height="260" fill="#e7eddb"/><path d="M0 198Q120 110 247 191T490 159" fill="none" stroke="#c5dcd9" stroke-width="43"/><path d="M10 63L460 63M123 0L123 260M340 0L340 260" stroke="#faf7e9" stroke-width="24"/><path d="M10 63L460 63M123 0L123 260M340 0L340 260" stroke="#dddcc8" stroke-width="1" stroke-dasharray="5 8"/><g fill="#b5c79b"><circle cx="49" cy="119" r="20"/><circle cx="64" cy="103" r="17"/><circle cx="407" cy="213" r="24"/><circle cx="427" cy="198" r="18"/><circle cx="270" cy="26" r="17"/></g><rect x="177" y="100" width="65" height="52" rx="9" fill="#ddbc94"/><path d="m168 104 42-32 43 32" fill="#a5b995"/><rect x="204" y="122" width="14" height="30" rx="4" fill="#f0e4c6"/><circle id="zone-ring" cx="210" cy="128" r="${data.zone/6}" fill="#91b48a21" stroke="#91af86" stroke-width="1.5" stroke-dasharray="5 5"/><path d="M211 156Q260 167 283 121T324 94" fill="none" stroke="#b6a175" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 7"/><circle cx="${outdoor?318:210}" cy="${outdoor?96:158}" r="18" fill="#789976" stroke="#fffbed" stroke-width="5"/><text x="${outdoor?318:210}" y="${outdoor?102:164}" text-anchor="middle" fill="#fffbed" font-size="17">♡</text><text x="19" y="240" fill="#9da98c" font-size="10">DEMO MAP · 示意地图</text><text x="365" y="35" fill="#9da98c" font-size="11">小叶子公园</text></svg></div><div class="map-title">${icon('location')} ${isOffline()?'最后位置：家中':outdoor?'家附近 · 小叶子公园':'在家 · 安全区域内'}<small>${isOffline()?'11:28 最后同步':'演示位置'}</small></div><p class="detail-note">${isOffline()?'设备离线，位置不会继续更新。':'项圈 GPS 用于室外定位；室内具体位置需要额外定位设备。本页不将活动推断视为精确位置。'}</p><label class="form-field"><span>安全区域范围 <b id="zone-value">${data.zone}</b> 米</span><input id="zone-radius" type="range" min="200" max="600" step="50" value="${data.zone}" aria-label="安全区域半径"></label><div class="location-track"><span>11:28</span><span>${outdoor?'在小叶子公园附近活动':'回到家中，进入安全区域'}</span></div><div class="location-track"><span>09:42</span><span>和家人完成一次短途散步</span></div><div class="modal-footer">${button('保存安全区域','save-zone')}</div>`);
  $('#zone-radius').oninput=e=>{$('#zone-value').textContent=e.target.value;$('#zone-ring').setAttribute('r',Number(e.target.value)/6);};
}
function showDevices(){
  const devices=[['collar','paw','布丁的智能项圈','电量 82% · 活动与位置'],['camera','camera','小屋摄像头','家中画面 · 远程呼唤'],['water','wifi','小小饮水器','饮水情况 · 设备状态'],['feeder','home','智能喂食器','进食记录 · 设备状态']];
  openModal('连接你们的小日常','设备连接为演示，可切换在线与离线。',`<div class="device-list">${devices.map(([key,symbol,title,note])=>`<article class="device-tile"><span class="device-art">${icon(symbol)}</span><div><h3>${title}</h3><p>${data[key]?'已连接':'待连接'} · ${note}</p></div><button class="toggle ${data[key]?'on':''}" data-action="toggle-device" data-device="${key}" role="switch" aria-checked="${!!data[key]}" aria-label="连接${title}"></button></article>`).join('')}</div>${option('location','安全区域',`家的附近 ${data.zone} 米，圈起一份安心`,'location')}`);
}

function showStats(type){
  const sleep=type==='sleep';const values=sleep?[74,82,76,87,79,82,83]:[53,72,45,83,62,70,58];
  openModal(sleep?'好好休息，也是一件大事':'今天，迈了多少小步子？','来自项圈活动估计 · 示例趋势',`<div class="detail-metrics"><div class="detail-metric"><strong>${sleep?'8.3':'42'}<small>${sleep?'小时':'分钟'}</small></strong><span>今日${sleep?'休息':'活动'}</span></div><div class="detail-metric"><strong>${sleep?'8.0':'46'}<small>${sleep?'小时':'分钟'}</small></strong><span>过去7天平均</span></div><div class="detail-metric"><strong>7<small>天</small></strong><span>已记录时光</span></div></div><div class="stat-chart">${values.map((n,i)=>`<div style="--height:${n}%" title="12月${i+5}日：${sleep?(n/10).toFixed(1)+'小时':Math.round(n*.73)+'分钟'}"><span>12/${i+5}</span></div>`).join('')}</div><p class="detail-note">${sleep?'休息与睡眠仅根据活动传感器估计，不能替代医学级睡眠监测。':'日常活动时间根据项圈传感器估计，不直接判断宠物的情绪与健康。'} 本版所有数值为示例。</p>`);
}

function renderMoments(){
  const list=allEvents().filter(e=>momentFilter==='all'||e.category===momentFilter);
  $('#moments-page').innerHTML=`<header class="page-heading"><div><span class="eyebrow">LITTLE MOMENTS</span><h1>小小时光</h1><p>把每一个平常，收成一份喜欢。</p></div><button class="round-button" data-action="camera" aria-label="留一个新瞬间">${icon('camera')}</button></header><button class="collection-banner" data-action="memories" style="width:100%;text-align:left"><span><h2>你们的回忆墙</h2><p>${allMemories().length} 份喜欢，慢慢住进小屋里。</p></span>${icon('image')}</button><div class="tabs">${[['all','全部'],['daily','小日常'],['memory','贴纸回忆'],['care','温柔照护']].map(([key,label])=>`<button class="tab ${momentFilter===key?'active':''}" data-action="moment-filter" data-filter="${key}">${label}</button>`).join('')}</div><div class="timeline-date">12月11日，星期五</div>${list.map(e=>`<button class="timeline-item" data-action="event-detail" data-id="${esc(e.id)}"><span class="event-orb">${icon(e.symbol||'heart')}</span><span class="timeline-copy"><h3>${esc(e.title)}</h3><time>${esc(e.time)} · ${e.category==='care'?'温柔照护':e.category==='memory'?'回忆收藏':'小屋日常'}</time><p>${esc(e.note)}</p>${e.memoryId&&findMemory(e.memoryId)?.url?`<span class="event-picture"><img src="${findMemory(e.memoryId).url}" alt="${esc(e.title)}" style="object-fit:${findMemory(e.memoryId).kind==='sticker'?'contain':'cover'}"></span>`:''}</span></button>`).join('')||`<div class="empty-state">${icon('leaf')}今天的第一份温柔，<br>还等着你来记录。</div>`}`;
}
function renderMine(){
  $('#mine-page').innerHTML=`<header class="page-heading"><div><span class="eyebrow">OUR LITTLE WORLD</span><h1>我们的日常</h1><p>熟悉的偏爱，都好好放在这里。</p></div><button class="round-button" data-action="notifications" aria-label="查看提醒">${icon('bell')}</button></header><section class="profile-banner"><img src="assets/buding-sticker.png" alt="布丁的柯基头像" style="object-fit:contain"><div><h2>${esc(data.pet.name)}的小档案</h2><p>${esc(data.pet.age)}岁 · 威尔士柯基 · ${esc(data.pet.weight)} kg</p></div><button class="round-button" data-action="edit-profile" aria-label="编辑宠物档案">${icon('pen')}</button></section><section class="page-card setting-section"><h2>把陪伴，连接好</h2>${option('wifi','我的设备',`${data.collar?'智能项圈在线':'智能项圈离线'} · 管理连接`,'devices')}${option('location','安全区域',`家的附近 ${data.zone} 米`,'location')}${option('health','照护档案','疫苗、观察、图片记录','care')}${option('leaf','我的小叶子',`${data.leaves} 片陪伴的心意`,'leaves')}</section><section class="page-card setting-section"><h2>小屋的习惯</h2><div class="setting-row"><span>${icon('bell')}<span><strong>照护提醒</strong><small>轻轻记住要紧的小事</small></span></span><button class="toggle ${data.notifications?'on':''}" data-action="toggle-notifications" role="switch" aria-checked="${data.notifications}" aria-label="开启照护提醒"></button></div>${option('pen','小屋氛围',themes[data.theme][0],'decorate')}${option('sun','演示情境','试试休息、活动和设备离线','scenarios')}${option('heart','关于这个小世界','小宝的家 · 视觉交互 Demo','about')}</section><p class="mine-note">你的牵挂，在这里有了一个小小的家。</p>`;
}

function showEvent(id){const e=allEvents().find(e=>e.id===id);if(!e)return;if(e.memoryId){showMemory(e.memoryId);return;}openModal(esc(e.title),`今天 ${esc(e.time)} · ${e.category==='care'?'温柔照护':'小屋日常'}`,`<p class="modal-intro">${esc(e.note)}</p><div class="modal-footer">${button(e.category==='care'?'去照护角看看':'回到小屋',e.category==='care'?'care':'go-home')}${button('更多小小时光','go-moments','cream')}</div>`);}
function showProfile(){
  openModal('认识一下，你的小宝贝','把最熟悉的名字，写进小屋里。',`<form id="profile-form"><label class="form-field"><span>宠物名字</span><input name="name" maxlength="10" required value="${esc(data.pet.name)}"></label><div class="form-row"><label class="form-field"><span>年龄（岁）</span><input name="age" type="number" min="0" max="30" step="0.5" value="${esc(data.pet.age)}" required></label><label class="form-field"><span>体重（kg）</span><input name="weight" type="number" min="0.1" max="100" step="0.1" value="${esc(data.pet.weight)}" required></label></div><button class="button button-primary form-submit" type="submit">保存小档案</button></form>`);
}
function showNotifications(){
  $('.notification-button i')?.remove();openModal('今天的小提醒','牵挂的事，帮你轻轻记着。',`${data.notifications?`${option('health','12月18日 · 犬四联加强','距离下一次接种还有 7 天','vaccine')}${option('paw',data.walked?'散步约定，今天完成啦':'今天也要出去走走',data.walked?'谢谢你留给它的时间':'点这里，记下一次你们的散步','walk')}`:`<div class="empty-state">照护提醒已关闭。<br>你可以在「我的」里重新开启。</div>`}<p class="detail-note">此处为应用内演示提醒，没有开启系统推送或后台定时任务。</p>`);
}
function showLeaves(){openModal('陪伴，在悄悄发芽','小叶子，记录你们一起度过的小日常。',`<div class="leaf-big">${icon('leaf')}${data.leaves}<small>片小叶子</small></div><p class="pet-bubble-quote">每一次出现，<br>都会变成一片温柔。</p><div class="value-line"><span>轻轻呼唤 / 云抱抱 / 玩一会儿</span><strong>每种首次 +3</strong></div><div class="value-line"><span>第一次收进新回忆</span><strong>+5 片</strong></div><div class="value-line"><span>完成今天的散步约定</span><strong>+5 片</strong></div><p class="detail-note">小叶子用于记录陪伴，不会因为忙碌、离开或漏签而扣除。本版奖励每项仅领取一次。</p>`);}

async function act(action,element={dataset:{}}){
  const d=element.dataset||{};
  switch(action){
    case 'close-modal':closeModal();break;
    case 'pet':showPet();break;
    case 'camera':showCamera();break;
    case 'camera-source':showCamera(d.source);break;
    case 'camera-call':react('call',true);break;
    case 'capture':showCapture();break;
    case 'save-capture':{const title=$('#capture-title').value.trim()||pendingCapture.title;element.disabled=true;await addMemory('photo',pendingCapture.url,title);break;}
    case 'make-sticker':await showSticker();break;
    case 'sticker-color':await showSticker(d.color);break;
    case 'save-sticker':element.disabled=true;await addMemory('sticker',pendingCapture.sticker,pendingCapture.title);break;
    case 'download-sticker':download(pendingCapture.sticker,'布丁的纪念贴纸.png');break;
    case 'companion':showCompanion();break;
    case 'react':react(d.kind);break;
    case 'memories':showMemories();break;
    case 'memory-filter':showMemories(d.filter);break;
    case 'memory-detail':showMemory(d.id);break;
    case 'display-memory':{const m=findMemory(d.id);if(!m)break;data.displayed=m.id;persist();engine?.setMemoryPhoto(m.url);closeModal();setRoute('home');toast('喜欢的回忆，已经挂在小屋里啦');break;}
    case 'download-memory':{const m=findMemory(d.id);if(m)download(m.url,`${m.title}.${m.kind==='sticker'?'png':'jpg'}`);break;}
    case 'care':showCare();break;
    case 'care-tab':showCare(d.tab);break;
    case 'care-vaccines':showCare('vaccine');break;
    case 'vaccine':showVaccine();break;
    case 'add-vaccine':showRecordForm('vaccine');break;
    case 'add-observation':showRecordForm('observation');break;
    case 'walk':walk();break;
    case 'decorate':showDecor();break;
    case 'toggle-light':data.night=!data.night;persist();updateStatus();if(route==='mine')renderMine();toast(data.night?'夜晚啦，留一盏小灯陪它':'暖暖的阳光，又照进小屋啦');break;
    case 'reset-room':engine?.reset();toast('回到最熟悉的小屋角度');break;
    case 'location':showLocation();break;
    case 'save-zone':data.zone=Number($('#zone-radius').value);persist();closeModal();if(route==='mine')renderMine();toast(`安全区域已设为 ${data.zone} 米（演示）`);break;
    case 'devices':showDevices();break;
    case 'toggle-device':data[d.device]=!data[d.device];if(data.collar&&scenario==='offline'){scenario='sleep';}persist();updateStatus();showDevices();if(route==='mine')renderMine();toast(`${({collar:'智能项圈',camera:'摄像头',water:'饮水器',feeder:'喂食器'})[d.device]}${data[d.device]?'已连接':'已断开'}（演示）`);break;
    case 'activity':showStats('activity');break;
    case 'sleep':showStats('sleep');break;
    case 'event-detail':showEvent(d.id);break;
    case 'moment-filter':momentFilter=d.filter;renderMoments();break;
    case 'edit-profile':showProfile();break;
    case 'leaves':showLeaves();break;
    case 'notifications':showNotifications();break;
    case 'toggle-notifications':data.notifications=!data.notifications;persist();renderMine();toast(data.notifications?'照护提醒已开启':'照护提醒已关闭');break;
    case 'weather':openModal('小屋里，永远有个晴天','跟随心情，换一束光。',`<p class="pet-bubble-quote">阳光慢慢落下来，<br>小屋和你，都很温柔。</p><p class="modal-intro">小屋天气是场景氛围设定，本版不代表所在地的真实天气。</p><div class="modal-footer">${button(data.night?'让阳光照进来':'给小屋留一盏夜灯','weather-light')}</div>`);break;
    case 'weather-light':closeModal();await act('toggle-light');break;
    case 'go-home':setRoute('home');break;
    case 'go-moments':setRoute('moments');break;
    case 'more':showMore();break;
    case 'scenarios':showScenarios();break;
    case 'set-scenario':scenario=d.scenario;data.collar=scenario!=='offline';persist();updateStatus();closeModal();setRoute('home');toast('演示情境已切换');break;
    case 'pet-touch':react('hug');break;
    case 'about':openModal('一个能回应牵挂的小世界','小宝的家 · 手机视觉交互 Demo',`<p class="modal-intro">打开小屋，看看它的日常。把牵挂变成回应，把回忆留在身边。</p><div class="theme-note">小屋现在使用实时三维渲染。左右拖动换角度，轻点空地让布丁走过去；布丁也会自己走走、停下来看看。项圈与定位仍为示例数据。</div><p class="detail-note">新回忆、照护图片与设置只保存在当前浏览器。真实硬件与实拍照片 AI 抠图尚未接入。三维柯基模型：<a href="https://vinish.dev/free-3d-models/dogs" target="_blank" rel="noopener noreferrer">Corgi by vinish.dev</a>，CC BY 4.0；三维引擎：Three.js，MIT。</p>`);break;
  }
}
document.addEventListener('click',e=>{const routeButton=e.target.closest('[data-route]');if(routeButton){setRoute(routeButton.dataset.route);return;}const actionButton=e.target.closest('[data-action]');if(actionButton&&!actionButton.disabled)act(actionButton.dataset.action,actionButton).catch(err=>{console.error(err);toast('这一步暂时没有完成，请再试一次');});});
document.addEventListener('submit',e=>{
  if(e.target.id==='profile-form'){e.preventDefault();const f=new FormData(e.target);data.pet={name:f.get('name').trim()||'布丁',age:Number(f.get('age')),weight:Number(f.get('weight'))};persist();updateStatus();closeModal();renderMine();toast('小档案已经更新啦');}
  if(e.target.id==='care-form'){e.preventDefault();const f=new FormData(e.target);const record={id:crypto.randomUUID(),kind:e.target.dataset.kind,title:f.get('title').trim(),date:f.get('date'),note:f.get('note').trim(),photo:$('#record-photo-preview img')?.src||null};if(!record.title)return;data.records.unshift(record);data.records=data.records.slice(0,20);addEvent({title:`记下了${record.kind==='vaccine'?'一次疫苗接种':'一条照护观察'}`,note:record.title,category:'care',symbol:'health'});persist();showCare(record.kind);toast('照护记录和图片，已经收好啦');}
});

function showMore(){openModal('小屋里的小设置','让陪伴，变得刚刚好。',`${option('pen','布置小屋','挑一个喜欢的光影氛围','decorate')}${option('wifi','管理设备','项圈、摄像头与小屋设备','devices')}${option('location','看看它在哪里','位置与安全区域','location')}${option('sun','切换演示情境','体验在线、离线与状态变化','scenarios')}${option('heart','关于这版 Demo','场景与设备能力说明','about')}`);}
function showScenarios(){openModal('它的小日常','选择一个状态，看看小屋怎样回应。',`<div class="scenario-options">${[['sleep','安静休息','做一个软软的梦'],['active','日常活动','今天也在好好生活'],['offline','设备离线','看看断连后的反馈']].map(([key,title,note])=>`<button class="scenario-option ${scenario===key?'active':''}" data-action="set-scenario" data-scenario="${key}"><strong>${title}</strong><small>${note}</small></button>`).join('')}</div><p class="detail-note">场景为视觉示意，状态由演示数据切换。</p>`);}
updateStatus();
$('#room-stage').addEventListener('room-action',e=>act(e.detail.action));
try {
engine=createMobileScene({stage:$('#room-stage'),image:$('#room-art'),onStateChange:value=>{scenario=value;updateStatus();}});
} catch(error) {
  console.error(error);
  $('#room-stage').classList.add('webgl-error');
  const warning=document.createElement('button');warning.className='scene-loading scene-load-error';warning.textContent='3D 未能打开，点击重新加载';warning.onclick=()=>location.reload();$('#room-stage').append(warning);
}
updateStatus();
art.push('assets/buding-sticker.png');
const displayed=findMemory(data.displayed);if(displayed?.url)engine.setMemoryPhoto(displayed.url);
