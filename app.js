const $=id=>document.getElementById(id);
let ws,me,code,token,ice,info,ctx,bus,stuGain,recDest,mic,micGain,sysGain,monitor,rec,chunks=[],script=[],marks=[],history=[];
const peers={}, say=e=>alert(e.message||e);
const show=id=>['home','create','join','studio'].forEach(x=>$(x).classList.toggle('hide',x!==id));
async function api(url,body){const r=await fetch(url,body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.detail);return j}
const tx=o=>ws&&ws.readyState===1&&ws.send(JSON.stringify(o));
const on=(id,f)=>$(id).onclick=async()=>{try{await f()}catch(e){say(e)}};
function el(box,text,...btns){const d=document.createElement('div');d.textContent=text;for(const[l,f]of btns){const b=document.createElement('button');b.textContent=l;b.onclick=f;d.append(b)}$(box).append(d);return d}
function save(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()}
const text=(name,s)=>save(name,new Blob([s],{type:'text/plain'}));
const stamp=t=>new Date(t*1000).toLocaleTimeString();

on('burger',()=>$('menu').classList.toggle('hide'));on('mCreate',()=>show('create'));on('mJoin',()=>show('join'));
document.querySelectorAll('.up').forEach(i=>i.oninput=()=>i.value=i.value.toUpperCase());
on('doCreate',async()=>{const r=await api('/api/create',{teacher:$('teacher').value,name:$('cname').value,topic:$('topic').value,reqId:$('reqId').checked,reqPhoto:$('reqPhoto').checked});enter(r.code,r.token,true)});
on('check',async()=>{const c=await api('/api/class/'+encodeURIComponent($('code').value.trim()));if(c.end)throw Error('This class has ended');code=c.code;$('about').textContent=`${c.name}: ${c.topic} (${c.teacher})`;$('sid').classList.toggle('hide',!c.reqId);$('photoL').classList.toggle('hide',!c.reqPhoto);$('reg').classList.remove('hide')});
async function shrink(file){if(!file)return'';const i=await createImageBitmap(file),c=document.createElement('canvas');c.width=240;c.height=300;const s=Math.max(240/i.width,300/i.height);c.getContext('2d').drawImage(i,(240-i.width*s)/2,(300-i.height*s)/2,i.width*s,i.height*s);return c.toDataURL('image/jpeg',.8)}
on('doJoin',async()=>{const r=await api('/api/join',{code,name:$('sname').value,sid:$('sid').value,photo:await shrink($('photo').files[0]),consent:$('consent').checked,token:localStorage['s'+code]});localStorage['s'+code]=r.token;enter(code,r.token,false)});

async function enter(c,t,teacher){code=c;token=t;ice=(await api('/api/config')).ice;show('studio');
 document.querySelectorAll(teacher?'.s':'.t').forEach(e=>e.classList.add('hide'));
 if(teacher){sessionStorage.teach=JSON.stringify([c,t]);setupStudio()}
 $('notes').value=localStorage['n'+c]||'';connect();
 api('/api/models').then(l=>l.forEach(m=>$('model').add(new Option(m,m)))).catch(e=>el('aiLog',e.message))}
function connect(){ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws/${code}?token=${token}`);
 ws.onmessage=e=>handle(JSON.parse(e.data)).catch(console.error);
 ws.onclose=e=>{$('status').textContent='Disconnected';if(e.code<4000&&!info?.end)setTimeout(connect,2000);else if(e.code===4002)say('You were removed from the class')}}
setInterval(()=>tx({t:'ping'}),25000);

async function handle(m){
 if(m.t==='init'){me=m.me;info=m.info;$('status').textContent=info.end?'Ended':'● Live';$('title').textContent=info.name;$('meta').textContent=`${info.topic}. ${info.teacher}. Code ${code}`;script=[];marks=[];$('script').textContent=$('marks').textContent=$('chat').textContent='';m.script.forEach(addLine);m.marks.forEach(addMark);m.chat.forEach(addChat);perm(info)}
 else if(m.t==='roster')roster(m.list);
 else if(m.t==='ready')offer(m.from);
 else if(m.t==='rtc')await signal(m);
 else if(m.t==='chat')addChat(m.m);
 else if(m.t==='delete')$('m'+m.id)?.remove();
 else if(m.t==='script')addLine(m.m);
 else if(m.t==='mark')addMark(m.m);
 else if(m.t==='like')$('likes').textContent='👍 '+(window.likes=(window.likes||0)+1);
 else if(m.t==='hand'&&me==='T'){const d=el('chat',m.name+' raised a hand ',['Approve',()=>{tx({t:'allow',to:m.from});d.remove()}],['Decline',()=>{tx({t:'deny',to:m.from});d.remove()}])}
 else if(m.t==='allow'){await startMic();say('You may speak now')}
 else if(m.t==='deny')say('The teacher declined your request');
 else if(m.t==='mute'&&mic){mic.enabled=false;$('status').textContent='Muted by teacher'}
 else if(m.t==='perm')perm(m);
 else if(m.t==='end'){info.end=true;$('status').textContent='Ended';if(rec&&rec.state!=='inactive')rec.stop();mic?.stop();window.sr?.stop();window.sttOn=false;
  say(me==='T'?`Class ended after ${Math.round((Date.now()/1000-window.began)/60)||0} minutes in this session. Download the attendance PDF, CSV, transcript and notes now.`:'The class has ended')}
}
function perm(p){info.allowRec=p.allowRec;info.private=p.private;if(me!=='T')['rec','pause','stop'].forEach(i=>$(i).disabled=!p.allowRec);else{$('allowRec').checked=p.allowRec;$('private').checked=p.private}}
function roster(list){$('people').textContent='';const to=$('to').value;$('to').length=0;$('to').add(new Option('Everyone',''));if(me!=='T')$('to').add(new Option('Teacher (private)','T'));
 $('count').textContent=list.filter(p=>p.on).length;
 for(const p of list){if(p.id!==me&&(me==='T'||info.private))$('to').add(new Option(p.name+' (private)',p.id));
  const btns=me==='T'?[['Allow mic',()=>tx({t:'allow',to:p.id})],['Mute',()=>tx({t:'mute',to:p.id})],['Remove',()=>confirm('Remove '+p.name+'?')&&tx({t:'remove',to:p.id})]]:[];
  const d=el('people',`${p.on?'🟢':'⚪'} ${p.name} ${p.sid||''} `,...btns);if(p.photo){const i=new Image();i.src=p.photo;d.prepend(i)}}
 $('to').value=to}
function addChat(c){const d=el('chat',`${c.name}${c.to?' (private)':''}: ${c.text} `,...(me==='T'?[['Delete',()=>tx({t:'delete',id:c.id})]]:[]));d.id='m'+c.id}
function addLine(x){script.push(x);el('script',`[${stamp(x.at)}] ${x.name}: ${x.text}`)}
function addMark(x){marks.push(x);const near=script.filter(s=>Math.abs(s.at-x.at)<30).map(s=>s.text).join(' ');el('marks',`[${stamp(x.at)}] ${x.name}: ${x.text}${near?' | '+near:''}`)}

// WebRTC: teacher offers to each student; each student gets a mix without their own voice
async function offer(id){peers[id]?.pc.close();peers[id]?.src?.disconnect();
 const pc=new RTCPeerConnection({iceServers:ice}),dest=ctx.createMediaStreamDestination(),p=peers[id]={pc,dest};
 bus.connect(dest);for(const[o,q]of Object.entries(peers))if(o!==id&&q.src)q.src.connect(dest);
 pc.addTrack($('pgm').captureStream(25).getVideoTracks()[0],dest.stream);pc.addTrack(dest.stream.getAudioTracks()[0],dest.stream);
 pc.ontrack=e=>{if(e.track.kind!=='audio')return;const s=new MediaStream([e.track]),a=new Audio();a.srcObject=s;a.muted=true;a.play();
  p.src=ctx.createMediaStreamSource(s);p.src.connect(stuGain);p.src.connect(recDest);for(const[o,q]of Object.entries(peers))if(o!==id)p.src.connect(q.dest)};
 pc.onicecandidate=e=>e.candidate&&tx({t:'rtc',to:id,data:{ice:e.candidate}});
 await pc.setLocalDescription(await pc.createOffer());tx({t:'rtc',to:id,data:{sdp:pc.localDescription}})}
async function signal({from,data}){let p=peers[from];
 if(data.sdp?.type==='offer'){p?.pc.close();const pc=new RTCPeerConnection({iceServers:ice});p=peers[from]={pc,wait:p?.wait||[]};
  pc.ontrack=e=>{$('remote').srcObject=e.streams[0];$('remote').play().catch(()=>$('remote').controls=true)};
  pc.onicecandidate=e=>e.candidate&&tx({t:'rtc',data:{ice:e.candidate}});
  await pc.setRemoteDescription(data.sdp);const a=pc.getTransceivers().find(x=>x.receiver.track.kind==='audio');a.direction='sendrecv';if(mic)await a.sender.replaceTrack(mic);
  await pc.setLocalDescription(await pc.createAnswer());tx({t:'rtc',data:{sdp:pc.localDescription}})}
 else if(data.sdp)await p.pc.setRemoteDescription(data.sdp);
 else if(data.ice){if(!p)p=peers[from]={wait:[]};if(!p.pc?.remoteDescription)return(p.wait||=[]).push(data.ice);await p.pc.addIceCandidate(data.ice)}
 if(data.sdp&&p.wait)for(const c of p.wait.splice(0))await p.pc.addIceCandidate(c)}

async function startMic(){const n=$('ns').checked;const s=await navigator.mediaDevices.getUserMedia({audio:{deviceId:$('mics').value||undefined,noiseSuppression:n,echoCancellation:n,autoGainControl:n}});
 mic?.stop();mic=s.getAudioTracks()[0];
 (await navigator.mediaDevices.enumerateDevices()).forEach(d=>{const box=d.kind==='audioinput'?$('mics'):d.kind==='audiooutput'?$('outs'):null;if(box&&![...box.options].some(o=>o.value===d.deviceId))box.add(new Option(d.label||d.kind,d.deviceId))});
 ctx||=new AudioContext();await ctx.resume();const src=ctx.createMediaStreamSource(s),an=ctx.createAnalyser(),buf=new Float32Array(2048);src.connect(an);
 clearInterval(window.mt);window.mt=setInterval(()=>{an.getFloatTimeDomainData(buf);$('meter').value=mic.enabled?Math.min(1,Math.max(...buf)*2):0},100);
 if(me==='T'){window.micSrc?.disconnect();window.micSrc=src;src.connect(micGain);src.connect(monitor)}
 else for(const p of Object.values(peers))await p.pc?.getTransceivers().find(x=>x.receiver.track.kind==='audio')?.sender.replaceTrack(mic)}
on('micOn',startMic);on('mute',()=>{if(mic)mic.enabled=!mic.enabled;else throw Error('Start the mic first')});
$('outs').onchange=()=>(me==='T'?ctx:$('remote')).setSinkId?.($('outs').value).catch(say);

// Studio: a layer list is drawn on the preview; "live" copies it to program
let preview=[],live=[],old=null,fx='cut',at=0,drag,pdf,page=1,pdfLayer;
function paint(g,layers){g.fillStyle='#0d1528';g.fillRect(0,0,1280,720);for(const l of layers){if(l.hide)continue;if(l.text){g.fillStyle='#fff';g.font='56px sans-serif';g.textAlign='center';g.fillText(l.text,640,360,1200)}else{const w=l.el.videoWidth||l.el.width,h=l.el.videoHeight||l.el.height;if(w)g.drawImage(l.el,l.x,l.y,l.w,l.w*h/w)}}}
function draw(){paint($('pre').getContext('2d'),preview);const g=$('pgm').getContext('2d'),k=Math.min(1,(Date.now()-at)/600);paint(g,k<1&&old?old:live);
 if(k<1&&old){const c=window.off||=Object.assign(document.createElement('canvas'),{width:1280,height:720});paint(c.getContext('2d'),live);g.globalAlpha=fx==='fade'?k:1;g.drawImage(c,fx==='slide'?1280*(1-k):0,0);g.globalAlpha=1}}
for(const f of['cut','fade','slide'])on(f,()=>{old=f==='cut'?null:live;fx=f;at=Date.now();live=preview.map(l=>({...l}))});
function add(name,l){preview.push({name,x:0,y:0,w:1280,...l});list()}
function list(){$('sources').textContent='';preview.forEach((l,i)=>el('sources',l.name+' ',[l.hide?'Show':'Hide',()=>{l.hide=!l.hide;list()}],['Up',()=>{preview.splice(i,1);preview.splice(i+1,0,l);list()}],['✕',()=>{preview.splice(i,1);list()}]))}
function video(stream){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.srcObject=stream;v.play();return v}
on('screen',async()=>{const s=await navigator.mediaDevices.getDisplayMedia({video:{cursor:$('cursor').checked?'always':'never'},audio:true});if(s.getAudioTracks()[0])ctx.createMediaStreamSource(s).connect(sysGain);add('Screen',{el:video(s)})});
on('cam',async()=>add('Webcam',{el:video(await navigator.mediaDevices.getUserMedia({video:true})),x:920,y:500,w:340}));
$('file').onchange=async()=>{try{const f=$('file').files[0],url=URL.createObjectURL(f);await ctx.resume();
 if(f.type.startsWith('image'))add(f.name,{el:await createImageBitmap(f)});
 else if(f.type.startsWith('video')){const v=document.createElement('video');v.src=url;v.loop=true;await v.play();const s=ctx.createMediaElementSource(v);s.connect(sysGain);s.connect(ctx.destination);add(f.name,{el:v})}
 else{pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';pdf=await pdfjsLib.getDocument(url).promise;page=1;pdfLayer={el:document.createElement('canvas')};await render();add(f.name,pdfLayer);
  let s='';for(let i=1;i<=pdf.numPages;i++)s+=(await(await pdf.getPage(i)).getTextContent()).items.map(x=>x.str).join(' ')+'\n';tx({t:'material',text:s})}}catch(e){say(e)}};
async function render(){const p=await pdf.getPage(page),b=p.getViewport({scale:1}),v=p.getViewport({scale:720/b.height}),c=pdfLayer.el;c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;for(const l of preview)if(l.el===c)l.w=Math.min(1280,v.width)}
on('prev',()=>{if(pdf&&page>1){page--;return render()}});on('next',()=>{if(pdf&&page<pdf.numPages){page++;return render()}});
function scene(n,layers){el('scenes','',[n,()=>{preview=layers.map(l=>({...l}));list()}])}
function setupStudio(){window.began=Date.now()/1000;ctx=new AudioContext();const G=()=>ctx.createGain();bus=G();micGain=G();sysGain=G();stuGain=G();monitor=G();monitor.gain.value=0;recDest=ctx.createMediaStreamDestination();
 micGain.connect(bus);sysGain.connect(bus);bus.connect(recDest);stuGain.connect(ctx.destination);monitor.connect(ctx.destination);
 for(const n of['Welcome','Discussion','Questions and answers','Class closing'])scene(n,[{name:n,text:n}]);
 // worker timer keeps drawing when the teacher switches tabs
 new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)']))).onmessage=draw;
 const c=$('pre'),pos=e=>[e.offsetX*1280/c.clientWidth,e.offsetY*720/c.clientHeight];
 c.onpointerdown=e=>{const l=preview.at(-1),[x,y]=pos(e);if(l&&!l.text)drag=[l,x-l.x,y-l.y]};c.onpointermove=e=>{if(drag){const[x,y]=pos(e);drag[0].x=x-drag[1];drag[0].y=y-drag[2]}};onpointerup=()=>drag=null;
 c.onwheel=e=>{e.preventDefault();const l=preview.at(-1);if(l)l.w=Math.max(100,l.w-e.deltaY)};
 document.body.addEventListener('click',()=>ctx.resume())}
on('addScene',()=>{const n=prompt('Scene name');if(n)scene(n,preview.map(l=>({...l})))});
$('vMic').oninput=e=>micGain.gain.value=e.target.value;$('vSys').oninput=e=>sysGain.gain.value=e.target.value;$('vStu').oninput=e=>stuGain.gain.value=e.target.value;
$('monitor').onchange=e=>monitor.gain.value=e.target.checked?1:0;

on('rec',()=>{if(rec&&rec.state!=='inactive')return;const s=me==='T'?new MediaStream([...$('pgm').captureStream(25).getVideoTracks(),...recDest.stream.getAudioTracks()]):$('remote').srcObject;if(!s)throw Error('No live video yet');
 chunks=[];rec=new MediaRecorder(s);let sec=0;const timer=setInterval(()=>{if(rec.state==='recording')$('timer').textContent=`● ${++sec}s`},1000);
 rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>{clearInterval(timer);save(`class-${code}.${rec.mimeType.includes('mp4')?'mp4':'webm'}`,new Blob(chunks,{type:rec.mimeType}))};rec.start(1000);
 if(me==='T')tx({t:'chat',text:'Recording has started.'})});
on('pause',()=>rec?.state==='recording'?rec.pause():rec?.state==='paused'&&rec.resume());on('stop',()=>rec?.state!=='inactive'&&rec?.stop());
on('stt',()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)throw Error('Transcription needs Chrome or Edge');
 if(window.sttOn){window.sttOn=false;window.sr.stop();$('stt').textContent='Transcribe my speech';return}
 const r=window.sr=new R();r.continuous=true;window.sttOn=true;$('stt').textContent='Stop transcribing';
 r.onresult=e=>{if(!mic||mic.enabled)tx({t:'script',text:e.results[e.results.length-1][0].transcript})};r.onend=()=>window.sttOn&&r.start();r.start()});
$('find').oninput=()=>[...$('script').children].forEach(d=>d.classList.toggle('hide',!d.textContent.toLowerCase().includes($('find').value.toLowerCase())));
on('saveT',()=>text('transcript.txt',$('script').innerText));
on('sendMsg',()=>{if($('msg').value)tx({t:'chat',to:$('to').value,text:$('msg').value});$('msg').value=''});
on('hand',()=>tx({t:'hand'}));on('like',()=>tx({t:'like'}));on('leave',()=>{tx({t:'leave'});info.end=true;ws.close();mic?.stop();for(const p of Object.values(peers))p.pc?.close();show('home')});
on('addMark',()=>{if($('mark').value)tx({t:'mark',text:$('mark').value});$('mark').value=''});
$('notes').oninput=()=>localStorage['n'+code]=$('notes').value;
on('saveN',()=>text('notes.txt',$('notes').value+'\n\nHIGHLIGHTS\n'+$('marks').innerText));
on('ask',async()=>{const q=$('q').value;if(!q)return;$('q').value='';history.push({role:'user',content:q});el('aiLog','You: '+q);const r=await api('/api/ai',{code,token,model:$('model').value,messages:history});history.push({role:'assistant',content:r.text});el('aiLog','AI: '+r.text)});
on('clear',()=>{history=[];$('aiLog').textContent=''});
on('copy',()=>navigator.clipboard.writeText(`${location.origin}/?code=${code}`));
for(const k of['allowRec','private'])$(k).onchange=()=>tx({t:'perm',allowRec:$('allowRec').checked,private:$('private').checked});
on('muteAll',()=>tx({t:'mute'}));on('end',()=>confirm('ARE YOU SURE YOU WANT TO END THIS LIVE CLASS?')&&tx({t:'end'}));
for(const k of['pdf','csv'])on(k,()=>open(`/api/report/${code}.${k}?token=${token}`));
on('full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());
const q=new URLSearchParams(location.search).get('code');
if(q){show('join');$('code').value=q;$('check').click()}else if(sessionStorage.teach)enter(...JSON.parse(sessionStorage.teach),true);
