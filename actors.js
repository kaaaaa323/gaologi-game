// Shared by the game, motion studio and local capture. All times in seconds.
window.Battle=(()=>{
'use strict';
const T=THREE, V=T.Vector3, Q=T.Quaternion, tau=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const names={Idle:'待機',Walk:'歩行',Attack:'通常攻撃',AttackDouble:'2連撃',AttackCombo:'強化攻撃',Special:'必殺技',Damage:'被ダメージ',LevelUp:'レベルアップ',Victory:'勝利',Down:'戦闘不能',SwitchIn:'登場',SwitchOut:'退場'};
const limits={Attack:.62,AttackDouble:.62,AttackCombo:.8};
function impacts(key,clip){
 if(clip==='Special')return key==='gao'?[23/24]:[27/24];
 if(!clip.startsWith('Attack'))return [];
 return key==='roji'?[7/24]:clip==='AttackCombo'?[6/24,10/24,15/24]:clip==='AttackDouble'?[6/24,10/24]:[6/24];
}
function attackName(a){return a.lvl>=30?'AttackCombo':a.hero==='gao'&&a.lvl>=2?'AttackDouble':'Attack'}
function combatTime(key,clip,t,end){
 const a=key==='roji'?[0,.30,.62]:clip==='AttackCombo'?[0,.24,.43,.61,.80]:clip==='AttackDouble'?[0,.24,.43,.62]:[0,.24,.62];
 const b=[0,...impacts(key,clip),end];
 for(let i=1;i<a.length;i++)if(t<=a[i])return b[i-1]+(b[i]-b[i-1])*clamp((t-a[i-1])/(a[i]-a[i-1]));
 return end;
}
async function fetchModel(key){
 const file=(key==='gao'?'Gao':'Roji')+'-Animation.glb';
 const loader=new T.GLTFLoader();
 if(window.BattleData){
  const src=atob(window.BattleData[key]),bytes=new Uint8Array(src.length);
  for(let i=0;i<src.length;++i)bytes[i]=src.charCodeAt(i);
  return loader.parseAsync(bytes.buffer,'');
 }
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),18000);
 try{
  const res=await fetch('./'+file+'?v=2.1.0.0',{signal:abort.signal});
  if(!res.ok)throw Error(file+' '+res.status);
  return await loader.parseAsync(await res.arrayBuffer(),'');
 }finally{clearTimeout(timer)}
}
// Produce a compact low-load buffer, including all joints, expressions, UVs and weights.
// Existing vertices stay in their original bind positions. Never simplify the studio model.
function lightGeometry(src,data){
 const bin=atob(data),map=new Map(),idx=new Uint16Array(bin.length/2);
 for(let i=0;i<idx.length;i++){
   const id=bin.charCodeAt(2*i)+(bin.charCodeAt(2*i+1)<<8);
   if(id>=src.attributes.position.count)return src;
   if(!map.has(id))map.set(id,map.size);
   idx[i]=map.get(id);
 }
 const geometry=new T.BufferGeometry(),copy=a=>{
  if(a.isInterleavedBufferAttribute)throw Error('interleaved data');
  const n=a.itemSize,b=new a.array.constructor(n*map.size);
  for(const [from,to] of map)for(let j=0;j<n;j++)b[n*to+j]=a.array[n*from+j];
  return new T.BufferAttribute(b,n,a.normalized)
 };
 geometry.setIndex(new T.BufferAttribute(idx,1));
 for(const [k,v] of Object.entries(src.attributes))geometry.setAttribute(k,copy(v));
 geometry.morphTargetsRelative=src.morphTargetsRelative;
 for(const [k,arr]of Object.entries(src.morphAttributes))geometry.morphAttributes[k]=arr.map(copy);
 geometry.boundingSphere=src.boundingSphere;geometry.boundingBox=src.boundingBox;
 return geometry
}
class Actor{
 constructor(key,gltf,scene){
  this.key=key;this.isGao=key==='gao';this.node=new T.Group();scene.add(this.node);this.root=gltf.scene;this.node.add(this.root);
  this.detail=[];this.bones={};this.actions={}; this.lengths={};this.mixer=new T.AnimationMixer(this.root);
  this.root.traverse(o=>{
   if(o.isBone)this.bones[o.name]=o;
   if(o.isMesh){
    o.frustumCulled=false;o.castShadow=false;
    const g=o.geometry,d=window.BattleDetail?.[key+':'+g.attributes.position.count+':'+g.index?.count+(o.material.name.includes('EyeR')?'R':'')];
    if(d){
     try{this.detail.push([o,g,lightGeometry(g,d)])}catch(e){console.warn('Using full model',e)}
    }
    if(o.material.map){o.material.map.anisotropy=2}
    if(o.material.isMeshStandardMaterial){o.material.envMapIntensity=.48}
   }
  });
  for(const clip of gltf.animations){
   const act=this.mixer.clipAction(clip);
   act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.weight=0;act.play();act.paused=true;
   this.actions[clip.name]=act;this.lengths[clip.name]=clip.duration;
  }
  this.all=Object.values(this.actions);this.trackNames=Object.keys(names).filter(k=>this.actions[k]);
  const b=this.bones;
  for(const key of ['root','pelvis','head',this.isGao?'footforeL':'handL'])if(!b[key])throw Error(key+' joint missing');
  this.chains=[];
  for(const type of this.isGao?['fore','hind']:[''])for(const side of ['L','R']){
    const a=b['thigh'+type+side],shin=b['shin'+type+side],foot=b['foot'+type+side];
    this.chains.push({a,shin,foot,fore:type==='fore',l:side==='L',s:side==='L'?1:-1,bx:foot.getWorldPosition(new V()),joints:[a,shin,foot].map(x=>[x,new Q(),new V()])});
  }
  this.sampled=false;
  this.home=new V();this.palm=new V();this.book=new V();this.other=new V();this.worldScale=1;
 }
 set(x,y,z,yaw,size){this.node.position.set(x,y,z);this.node.scale.setScalar(size);this.worldScale=size;this.node.rotation.y=yaw;this.node.visible=true}
 low(v){if(v===this.minimal)return;this.minimal=v;for(const [o,full,low] of this.detail)o.geometry=v?low:full}
 hide(){this.node.visible=false}
 request(key,t,w){const a=this.actions[key];if(!a||w<1e-6)return;a.weight+=w;a.time=clamp(t,0,Math.max(0,a.getClip().duration-.000001))}
 // Weights are driven by the live hit clock. Indicators and damage never originate here.
 pose(key,t,opt={}){
  if(this.aimed){this.bones.spine.quaternion.copy(this.preAim);this.aimed=false}
  if(this.sampled)for(const leg of this.chains)for(const [j,q,v] of leg.joints){j.quaternion.copy(q);j.position.copy(v)}
  for(const a of this.all)a.weight=0;
  const walk=opt.move||0,phase=(opt.phase||0)%1,w=opt.weight??1;
  let available=1;
  if(opt.reaction){const [r,rt,rw]=opt.reaction;this.request(r,rt,rw);available-=rw}
  const isAttack=key.startsWith('Attack');
  const main=available*clamp(w)*(1-(isAttack?.102:0)*walk);
  this.request(key,t,main);
  this.request('Walk',phase*this.lengths.Walk,(available-main)*walk);
  this.request('Idle',(opt.idle||0)%4,(available-main)*(1-walk));
  this.mixer.update(0);
  this.node.updateMatrixWorld(true);
  if(opt.aim&&this.bones.spine){
   const b=this.bones.spine,q=b.parent.getWorldQuaternion(new Q()).invert();
   this.preAim=b.quaternion.clone();this.aimed=true;
   b.quaternion.premultiply(new Q().setFromAxisAngle(new V(0,1,0).applyQuaternion(q),opt.aim*(1-(opt.reaction?.[2]||0))));
   b.updateMatrixWorld(true);
  }
  this.sampled=false;
  if(walk>.002 && opt.plant){
   this.sampled=true;
   for(const leg of this.chains)for(const [j,q,v] of leg.joints){q.copy(j.quaternion);v.copy(j.position)}
   this.step(phase,walk,key,t,opt);
  }
  this.anchor(this.palm,this.isGao?'footforeL':'handL',this.isGao?.117:.068);
  this.anchor(this.other,this.isGao?'footforeR':'handR',this.isGao?.117:.069);
  if(!this.isGao)this.anchor(this.book,'book',.123);
  this.anchor(this.home,'pelvis',0);
 }
 anchor(out,name,d){const b=this.bones[name];out.set(0,d,0).applyMatrix4(b.matrixWorld);return out}
 // Preserve a moving base under the torso. Solve two-link legs without feeding the result back to the mixer.
 step(phase,weight,key,t,opt){
  const moving=new V(opt.dx??0,0,opt.dz??1),rate=opt.rate||2.46;
  const speed=clamp(moving.length()),local=moving.normalize().applyQuaternion(this.node.quaternion.clone().invert());
  const stride=(opt.speed||4.9)*speed/rate,stance=clamp(.485/Math.max(.1,stride),.205,.61);
  const tw=key.startsWith('Attack')?1:0,combo=key==='AttackCombo';
  const parent=this.node,inv=parent.matrixWorld.clone().invert();
  const get=b=>new V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
  const orient=(bone,oldDir,newDir)=>{
   const localQ=bone.parent.getWorldQuaternion(new Q()).invert().multiply(parent.quaternion);
   const r=new Q().setFromUnitVectors(oldDir.normalize().applyQuaternion(localQ),newDir.normalize().applyQuaternion(localQ));
   bone.quaternion.premultiply(r);bone.updateMatrixWorld(true);
  };
  for(const leg of this.chains){
   const {a,shin,foot,bx,fore,l,s}=leg;
   const lifted=fore&&tw?Math.max(0,...impacts(this.key,key).map((at,i)=>((i===2||l===(i===0))?smooth(1-Math.abs((t-at+.048)/.141)):0))):0;
   const alpha=weight*(1-lifted);
   if(alpha<.002)continue;
   const step=(phase+(l?0:.5)+(fore?.53:0))%1,u=clamp((step-stance)/(1-stance));
   const span=Math.min(.485,stride*stance);
   const travel=step<=stance?.5-step/stance:smooth(u)-.5;
   const raise=Math.sin(Math.PI*u)**3.2*(this.isGao?.133:.113)*Math.min(1,speed*2.5);
   const A=get(a),B=get(shin),F=get(foot);
   const free=F.clone(),target=bx.clone().addScaledVector(local,span*travel);
   target.y+=raise;
   // The airborne phase of the combo is a whole-body motion.
   if(combo&&this.isGao)target.y+=Math.max(0,get(this.bones.root).y+.023);
   const E=free.lerp(target,alpha);
   const len=A.distanceTo(B),len2=B.distanceTo(F),axis=E.clone().sub(A),dist=clamp(axis.length(),.04,len+len2-.0001);axis.normalize();
   const dx=(len*len-len2*len2+dist*dist)/(2*dist);
   const perp=new V(s*.15,0,fore?-1:1);perp.addScaledVector(axis,-perp.dot(axis)).normalize();
   const knee=A.clone().addScaledVector(axis,dx).addScaledVector(perp,Math.sqrt(Math.max(.00001,len*len-dx*dx)));
   const beforeQ=foot.getWorldQuaternion(new Q());
   orient(a,B.clone().sub(A),knee.clone().sub(A));
   const newB=get(shin);orient(shin,get(foot).sub(newB),E.clone().sub(newB));
   // Resolve the last few millimetres of stance error without stretching a swinging leg.
   const contact=(1-smooth(raise/.016))*alpha;
   if(contact>.001){
     const desired=E.clone().applyMatrix4(parent.matrixWorld);
     const correction=shin.worldToLocal(desired).sub(foot.position).clampLength(0,.042);
     foot.position.addScaledVector(correction,contact);
   }
   foot.quaternion.copy(shin.getWorldQuaternion(new Q()).invert().multiply(beforeQ));foot.updateMatrixWorld(true);
  }
 }
}
async function load(scene){const a=await Promise.all(['gao','roji'].map(fetchModel));return {gao:new Actor('gao',a[0],scene),roji:new Actor('roji',a[1],scene)}}
return {load,clamp,smooth,names,impacts,attackName,combatTime};
})();
