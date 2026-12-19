(async()=>{
const $=id=>document.getElementById(id),capture=new URLSearchParams(location.search).has('capture');
if(window.BattleData)$('game').hidden=true;
if(capture)document.body.className='capture';
try{
 const T=THREE, pi=Math.PI,canvas=$('stage'),r=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
 const s=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,60);
 const lamp=(col,p,x,y,z)=>{const o=new T.DirectionalLight(col,p);o.position.set(x,y,z);s.add(o)};
 s.add(new T.HemisphereLight(0xfffaf4,0xe6e2f8,1.84));lamp(0xffefd9,1.79,-3,5,4);lamp(0xfbfaff,1.49,2,4,-4);
 function paint(size,fn){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');fn(x,size);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map}
 const back=paint(768,(x,m)=>{
  const g=x.createLinearGradient(0,0,0,m);g.addColorStop(0,'#bddfe7');g.addColorStop(.44,'#fff5dd');g.addColorStop(1,'#9ccfc9');x.fillStyle=g;x.fillRect(0,0,m,m);
  for(let i=0;i<70;i++){x.fillStyle=i%3?'#ffffff83':'#fffaddc9';x.beginPath();x.arc((i*337)%m,(i*499)%m,1+4*(i%9)/9,0,pi*2);x.fill()}
 });
 s.background=back;
 const ground=paint(1024,(x,m)=>{
  x.translate(512,512);const g=x.createRadialGradient(0,0,50,0,0,500);g.addColorStop(0,'#fff7df');g.addColorStop(.7,'#fffae9');g.addColorStop(1,'#b5dbce');x.fillStyle=g;x.beginPath();x.arc(0,0,511,0,pi*2);x.fill();
  for(const [d,c,w] of [[504,'#faffef',6],[490,'#639fa0',3],[448,'#789e98',2],[442,'#ffffff',2],[345,'#efce91',3],[335,'#f3deaa',2]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.arc(0,0,d,0,pi*2);x.stroke()}
  for(let j=0;j<48;j++){x.rotate(pi/24);x.fillStyle=j%4?'#fffde6':'#4a8988';const a=j%4?4:13;x.beginPath();x.moveTo(468-a,0);x.lineTo(468,a*.6);x.lineTo(468+a,0);x.lineTo(468,-a*.6);x.fill()}
 });
 function disk(y,m,tex){const o=new T.Mesh(new T.PlaneGeometry(m,m),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));o.rotation.x=-pi/2;o.position.y=y;o.renderOrder=-2;s.add(o);return o}
 disk(-.012,5.6,ground);
 const shadow=disk(-.004,2.5,paint(128,(x,n)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#3737499e');g.addColorStop(1,'#353b5300');x.fillStyle=g;x.fillRect(0,0,n,n)}));shadow.renderOrder=-1;
 const cast=await Battle.load(s),fx=new BattleFX(s);
 let key='gao',clip='Idle',clock=0,running=true,az=.51,el=.18,zoom=1,duration=4,last=0;
 const fit=()=>{const w=canvas.offsetWidth,h=canvas.offsetHeight;r.setPixelRatio(capture?1:Math.min(2,devicePixelRatio,Math.sqrt(2150000/(w*h))));r.setSize(w,h,false)};
 fit();addEventListener('resize',fit);
 const origin={};
 for(const name of ['Attack','AttackCombo','Special']){
  const a=cast.roji;a.set(0,0,0,0,1);a.pose(name,Battle.impacts('roji',name)[0]);origin[name]=a.palm.clone()
 }
 function draw(k,c,t,yaw=az,e=el,z=zoom,enabled=true,wave=null){
  const a=cast[k],g=k==='gao',ratio=canvas.width/canvas.height;
  cast[g?'roji':'gao'].hide();a.set(0,0,0,0,1);a.pose(c,t);
  shadow.scale.set(g?.86:.75,g?1:.69,1);shadow.material.opacity=.92-Battle.clamp(a.bones.root.position.y,0,.55);
  const h=Math.max(g?1.58:1.68,1.35/ratio)/z;
  cam.top=h;cam.bottom=-h;cam.left=-h*ratio;cam.right=h*ratio;
  const cy=(g?1.00:1.09)+Math.max(0,z-1)*.31;
  cam.position.set(-10*Math.sin(yaw)*Math.cos(e),cy+10*Math.sin(e),10*Math.cos(yaw)*Math.cos(e));cam.lookAt(0,cy,0);cam.updateProjectionMatrix();
  if(enabled)fx.show(a,c,t,{start:origin[c],waveAge:wave});else fx.clear();
  r.render(s,cam);
 }
 const clips=()=>cast[key].trackNames;
 function select(k,c){
  key=k;clip=cast[k].actions[c]?c:'AttackCombo';duration=cast[k].lengths[clip];
  $('clip').replaceChildren(...clips().map((v,i)=>new Option(String(i+1).padStart(2,0)+'   '+(k==='gao'&&v==='AttackCombo'?'3連撃':Battle.names[v])+'  /  '+v,v)));
  $('clip').value=clip;clock=0;toggle(true);
  $('kind').textContent=(k==='gao'?'GAO':'ROJI')+'   /   '+clip.toUpperCase();
  $('which').textContent=k==='gao'&&clip==='AttackCombo'?'3連撃':Battle.names[clip];
  document.documentElement.style.setProperty('--accent',k==='gao'?'#a84b21':'#185777');
  for(const name in cast)$(name).setAttribute('aria-pressed',String(k===name));
  $('extra').style.display=(k==='gao'&&clip==='AttackCombo')?'flex':'none';
 }
 function toggle(v){running=v;$('play').textContent=running?'Ⅱ 一時停止':'▶ 再生'}
 function frame(now){
  if(running){clock+=Math.min(.09,(now-(last||now))/1000)*Number($('speed').value);if(clock>=duration){if($('loop').checked)clock%=duration;else{clock=duration;toggle(false)}}}
  last=now;$('progress').value=clock/duration;$('time').textContent=clock.toFixed(2)+' / '+duration.toFixed(2)+' s';
  draw(key,clip,clock,az,el,zoom,$('fx').checked,key==='gao'&&clip==='AttackCombo'&&$('shock').checked?clock-.625:null);
  requestAnimationFrame(frame)
 }
 for(const k in cast)$(k).onclick=()=>select(k,clip);
 $('clip').onchange=()=>select(key,$('clip').value);
 $('play').onclick=()=>{if(clock>=duration)clock=0;toggle(!running)};
 $('progress').oninput=()=>{toggle(false);clock=$('progress').value*duration};
 const setzoom=z=>{zoom=Battle.clamp(z,.58,2.4);$('zoom').value=zoom};
 $('zoom').oninput=()=>setzoom(+$('zoom').value);
 $('reset').onclick=()=>{az=.51;el=.18;setzoom(1)};
 canvas.onwheel=e=>{e.preventDefault();setzoom(zoom*Math.exp(-e.deltaY*.001))};
 const points=new Map(),dist=()=>{const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e)};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId);
 canvas.onpointermove=e=>{
  const prev=points.get(e.pointerId);if(!prev)return;
  if(points.size>1){const old=dist();points.set(e.pointerId,e);if(old)setzoom(zoom*dist()/old)}
  else{az+=(e.x-prev.x)*.011;el=Battle.clamp(el+(e.y-prev.y)*.007,.018,1.34);points.set(e.pointerId,e)}
 };
 select(key,clip);$('wait').hidden=true;
 if(capture){window.stageShot={draw,cast,renderer:r}}else requestAnimationFrame(frame)
}catch(e){console.error(e);$('wait').textContent='3Dデータを読み込めません。WebGL とファイル配置をご確認ください。 '+e.message}
})();
