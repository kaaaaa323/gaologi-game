// Shared display-only effects. All meshes are allocated once, in model space.
window.BattleFX=(()=>{
const T=THREE, {clamp:C,smooth:S,impacts}=Battle,PI=Math.PI,tau=2*PI,cos=Math.cos,sin=Math.sin;
function glyph(type){
 const c=document.createElement('canvas');c.width=c.height=512;
 const x=c.getContext('2d');x.translate(256,256);
 const stroke=(r,w,color,n=0,a=0)=>{x.lineWidth=w;x.strokeStyle=color;x.beginPath();if(n)for(let j=0;j<=n;j++){const b=tau*j/n+a;x.lineTo(r*cos(b),r*sin(b))}else x.arc(0,0,r,0,tau);x.stroke()};
 if(type==='seal'){
  x.shadowColor='#21d5ff';x.shadowBlur=9;
  stroke(239,7,'#39c6ff');stroke(230,3,'white');stroke(191,5,'#95faff');stroke(121,3,'#dddfff');
  for(let j=0;j<2;j++)stroke(191,5,'#fffcd2',4,j*PI/4);
  for(let j=0;j<32;j++){x.rotate(PI/16);x.save();x.translate(211,0);stroke(j%4?5:14,j%4?3:5,j%4?'white':'#ffce54',4);x.restore()}
  for(let j=0;j<4;j++){x.rotate(PI/2);stroke(76,3,'#a6edff',3);}
 }else{
  const g=x.createRadialGradient(0,0,0,0,0,256);
  for(const [k,v] of (type==='wave'?[[0,'#ff6d1000'],[.64,'#ff6d1000'],[.86,'#ff8120aa'],[.90,'#ffbc1b'],[.93,'#fff8a9'],[.946,'#ffffff'],[1,'#ffcf0000']]:[[0,'#fff'],[.16,'#fffffff0'],[.45,'#ffffff55'],[1,'#ffffff00']]))g.addColorStop(k,v);
  x.fillStyle=g;x.fillRect(-256,-256,512,512);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
class FX{
 constructor(scene){
  const node=this.node=new T.Group();scene.add(node);
  this.halos=[];this.planes=[];this.rays=[];const glow=glyph('light'),wave=glyph('wave'),seal=glyph('seal');
  for(let j=0;j<6;j++){
   const o=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false}));node.add(o);this.halos.push(o);
  }
  for(const map of [seal,seal,wave,wave]){
   const o=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false}));node.add(o);this.planes.push(o);
  }
  for(let j=0;j<6;j++){
   const g=new T.BufferGeometry(),idx=[];
   for(let i=0;i<32;i++){const b=2*i;idx.push(b,b+1,b+2,b+2,b+1,b+3)}
   g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(new Float32Array(66*3),3));
   const o=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false}));
   o.frustumCulled=false;node.add(o);this.rays.push(o)
  }
  this.sparks=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial(),96);this.sparks.frustumCulled=false;node.add(this.sparks);
  this.obj=new T.Object3D();this.tint=new T.Color();this.clear()
 }
 clear(){this.node.visible=false;this.sparks.count=0;this.h=0;this.r=0;for(const arr of [this.rays,this.planes,this.halos])for(const o of arr)o.visible=false}
 dot(p,w,h,color,ang=0){
  const s=this.sparks,j=s.count;if(j>=96||w<.0005)return;
  this.obj.position.copy(p);this.obj.scale.set(w,h,w);this.obj.rotation.z=ang;this.obj.updateMatrix();
  s.setMatrixAt(j,this.obj.matrix);s.setColorAt(j,this.tint.set(color));s.count++;
 }
 glow(p,r,color,opacity=1){if(this.h>=6||opacity<=.001)return;const o=this.halos[this.h++];o.visible=true;o.material.color.set(color);o.material.opacity=opacity;o.position.copy(p);o.scale.setScalar(r)}
 circle(i,p,d,opacity,b,flat=true){
  const o=this.planes[i];if(opacity<=.002)return;o.position.copy(p);o.visible=true;o.material.opacity=opacity;
  o.scale.setScalar(d);o.rotation.set(flat?-PI/2:0,0,b);
 }
 swipe(p,dir,age,j,large){
  const o=this.rays[this.r++],a=o.geometry.attributes.position;
  const k=C((age+.073)/.247),fade=1-S((k-.42)/.58),s=large?1.27:1;
  for(let i=0;i<=32;i++){
   const u=i/32,b=(-1.1+2.2*u)*S(k*2.9)+1.3*(1-S(k*2.9));
   const x=p.x+s*dir*(sin(b)*.81+k*.29-.16),z=p.z+s*(cos(b)*.58-.13+j*.042);
   const y=p.y+s*(.13+j*.089-sin(b)*.49-k*.14);
   const w=sin(u*PI)**.72*.038*fade*(j?1:1.45);
   a.setXYZ(i*2,x,y-w,z);a.setXYZ(i*2+1,x,y+w,z+.031*fade);
  }
  a.needsUpdate=true;o.material.color.set(j===0?0xfffcd4:j>0?0xffb51b:0xff7723);o.material.opacity=fade;o.visible=true;
 }
 show(actor,clip,t,opt={}){
  this.clear();if(!clip||!actor)return;
  const g=actor.isGao,hit=impacts(actor.key,clip),special=clip==='Special',combo=clip==='AttackCombo',attack=clip.startsWith('Attack'),up=clip==='LevelUp'||clip==='Victory',sw=clip.startsWith('Switch');
  const n=this.node;n.visible=true;n.position.copy(actor.node.position);n.scale.copy(actor.node.scale);n.quaternion.copy(actor.node.quaternion);
  const point=(x,y,z)=>new T.Vector3(x,y,z),local=p=>p.clone().sub(n.position).divideScalar(n.scale.x).applyQuaternion(n.quaternion.clone().invert());
  const palm=local(actor.palm),other=local(actor.other),book=local(actor.book),base=point(0,.036,0),age=t-hit[0],warm=g?0xff9824:0x30caff;
  if(g&&attack){
   for(let i=0;i<hit.length;i++){
    const dt=t-hit[i];if(dt<-.073||dt>.174)continue;
    const origin=i===0?palm:i===1?other:point(0,.39,1.03);
    for(let j=-1;j<2&&this.r<6;j++)this.swipe(origin,i===1?1:-1,dt,j,i===2);
    this.glow(origin,.51,0xffbd44,C(1-Math.abs(dt)/.107)*.86);
   }
  }
  if(!g&&(special||attack)){
   const amp=S((t-.014)/(hit[0]*.71))*(1-S(age/.225));
   this.glow(book,.66,0x4fbbff,.71*amp);this.glow(book,.38,0xffed95,amp);
   if(amp>.001){
    this.glow(palm,.92*amp,0x22dbff);this.glow(palm,.44*amp,0xf7ffff);this.dot(palm,.124*amp,.13*amp,0xf7ffff);
    if(combo||special)this.circle(1,palm.clone().add(point(0,0,.097)),.88*amp,.9*amp,2.5*t,false);
    for(let j=0;j<(combo?16:9);j++){
     const a=j*2.39+t*5,r=.39*(1-(t*2+j*.213)%1),p=palm.clone().add(point(cos(a)*r,sin(a)*r,cos(a*3)*r));this.dot(p,.021*amp,.04*amp,j%3?0x35c1fc:0xffd861,a);
    }
   }
   if(!opt.game&&age>=0&&age<.42){
    const from=opt.start||palm;
    for(let j=0;j<(combo?3:1);j++){
     const offset=([0,-1,1])[j],z=age*7.7,r=(special?.24:.136)*(j?.73:1),p=from.clone().add(point(z*offset*.28,z*.16,z));
     this.glow(p,5*r,0x1bbbff,.75);this.dot(p,r,r,0xeaffff);
     for(let k=1;k<9;k++)this.dot(p.clone().add(point(-offset*k*.016,.05*sin(1.7*k),-.071*k)),r*(9-k)*.093,r*(9-k)*.1,k%2?0x32bcff:0xffdda6)
    }
   }
   if(combo)this.circle(0,base,1.88,.84*S(t/.14)*(1-S(age/.325)),t*1.7);
  }
  if(special||up||sw){
   const u=t/actor.lengths[clip],power=S(u*6)*(1-S((u-.55)/.45)),size=special?1.31:.8;
   this.circle(0,base,size*(2.35+u*.29),power*.92,-t*1.2);
   if(g||up)this.planes[0].material.color.set(0xffb239);else this.planes[0].material.color.set(0xffffff);
   for(let j=0;j<36;j++){
    const a=j*2.4+t*2.8,h=(j*.227+t*.78)%1,r=size*(1.1-h*.37);
    const p=point(r*cos(a),.05+2.26*h,r*sin(a)),w=.031*power*sin(h*PI);
    this.dot(p,w,w*(j%3?2:5),j%2?warm:0xffed83,.37*cos(a))
   }
  }else this.planes[0].material.color.set(0xffffff);
  if(special&&age>=0||opt.waveAge!=null){
   const k=(opt.waveAge??age)/.49;if(k>=0&&k<1){
    const d=.79+5.21*(1-(1-k)**2),amp=1-S(k);
    this.circle(2,base,d,amp,0);this.circle(3,point(0,.08,0),d*.8,.7*amp,0);
    for(const o of this.planes.slice(2))o.material.color.set(g?0xffffff:0x36ccff);
    for(let j=0;j<30;j++){const b=j*2.4,r=d*(.32+.14*cos(j*4));this.dot(point(cos(b)*r,.07+sin(PI*k)*(.35+.3*sin(j)),sin(b)*r),.038*amp,.11*amp,j%3?warm:0xffefb3,b)}
   }
  }
  if(this.sparks.count){this.sparks.instanceMatrix.needsUpdate=true;this.sparks.instanceColor.needsUpdate=true}
 }
}
return FX
})();
