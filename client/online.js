'use strict';
const T=THREE,PI=Math.PI,TAU=2*PI,{sin,cos,pow,sqrt,abs,min,max,atan2}=Math;
const clamp=(x,l=0,h=1)=>min(h,max(l,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>clamp(x)**2*(3-2*clamp(x)),V=(...p)=>new T.Vector3(...p);
let seed=778;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const root=document.getElementById('game'),ui=document.getElementById('ui'),err=document.getElementById('err');
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})}
catch(e){throw Error('Ative a aceleração gráfica e abra o jogo em um navegador com WebGL.')}
root.appendChild(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(47,1,.065,156);
const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g};
const shade=new Map(),colors=new Map();
function mat(c){if(c?.isMaterial)return c;
 if(!shade.has(c))shade.set(c,new T.MeshPhongMaterial({color:c,flatShading:false,shininess:28,specular:0x383340,side:T.DoubleSide}));return shade.get(c)}
const solid=(color,opt={})=>new T.MeshBasicMaterial({color,side:T.DoubleSide,...opt});
function mesh(p,geo,c,x=0,y=0,z=0){let m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);p.add(m);return m}
const cube=new T.BoxGeometry(),spheres=[0,1,2].map(i=>new T.IcosahedronGeometry(1,i+1));
function box(p,c,x,y,z,w,h,d,a=0,b=0,r=0){let m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,d);m.rotation.set(a,b,r);return m}
function ball(p,c,x,y,z,w,h,d,n=1){let m=mesh(p,spheres[n],c,x,y,z);m.scale.set(w,h,d);return m}
function cyl(p,c,x,y,z,t,b,h,n=12){return mesh(p,new T.CylinderGeometry(t,b,h,n===12?20:n),c,x,y,z)}
function rim(p,c,x,y,z,r,w,n=36){return mesh(p,new T.TorusGeometry(r,w,6,n),c,x,y,z)}
function geo(v,uv){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
function sweep(p,c,pts,n=8){
 const rows=[],v=[];let prev;
 pts.forEach(([x,y,z,r,h],i)=>{
 let dir=V(...pts[min(i+1,pts.length-1)].slice(0,3)).sub(V(...pts[max(0,i-1)].slice(0,3))).normalize();
 let right=prev|| (abs(dir.x)<.88?V(1,0,0):V(0,0,1));
 let up=dir.clone().cross(right).normalize();right=prev=up.clone().cross(dir).normalize();
 let row=[];for(let k=0;k<n;k++){let a=TAU*k/n;row.push(V(x,y,z).addScaledVector(right,cos(a)*r).addScaledVector(up,sin(a)*(h??r)).toArray())}
 if(i)for(let k=0;k<n;k++){let j=(k+1)%n,o=rows[i-1];v.push(...o[k],...o[j],...row[j],...o[k],...row[j],...row[k])}rows.push(row)
 });
 for(let i=1;i<n-1;i++)v.push(...rows[0][0],...rows[0][i+1],...rows[0][i],...rows.at(-1)[0],...rows.at(-1)[i],...rows.at(-1)[i+1]);
 const surface=geo(v),points=surface.attributes.position,normals=surface.attributes.normal,shared=new Map(),keys=[];
 for(let i=0;i<points.count;i++){const key=points.getX(i)+','+points.getY(i)+','+points.getZ(i);keys.push(key);if(!shared.has(key))shared.set(key,V());shared.get(key).add(V().fromBufferAttribute(normals,i))}
 for(let i=0;i<keys.length;i++){const o=shared.get(keys[i]).normalize();normals.setXYZ(i,o.x,o.y,o.z)}return mesh(p,surface,c)
}
const bolt=(p,c,a,b,r,r2=r,n=8)=>sweep(p,c,[[...a,r],[...b,r2]],n);
function plate(p,c,points,peak){let v=[];points.forEach((o,i)=>v.push(...o,...points[(i+1)%points.length],...peak));return mesh(p,geo(v),c)}
// Unify rigid surfaces, keeping the joints independent.
const batchMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:false,specular:0x3b3643,shininess:25,side:T.DoubleSide});
function batch(p){
 const targets=p.children.filter(m=>m.isMesh&&m.material.isMeshPhongMaterial&&!m.material.map&&!m.material.transparent&&!m.material.vertexColors);
 if(targets.length<2)return;
 let xyz=[],rgb=[],normals=[];const v=V(),normalMatrix=new T.Matrix3();
 for(const m of targets){
 let g=m.geometry,a=g.attributes.position,idx=g.index,c=m.material.color;m.updateMatrix();normalMatrix.getNormalMatrix(m.matrix);
 for(let j=0;j<(idx?idx.count:a.count);j++){v.fromBufferAttribute(a,idx?idx.getX(j):j).applyMatrix4(m.matrix);xyz.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);v.fromBufferAttribute(g.attributes.normal,idx?idx.getX(j):j).applyNormalMatrix(normalMatrix);normals.push(v.x,v.y,v.z)}
 p.remove(m)}
 let g=geo(xyz);g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));mesh(p,g,batchMat)
}
function flatten(p){for(let m of [...p.children])if(m.isGroup)flatten(m);batch(p)}
const ink=0x15172a,night=0x282941,plum=0x443045,scale=0x343850,edge=0x686075,brass=0xad6234,gold=0xeeb459,ivory=0xffdda0,bone=0xe6b477,red=0x9d2535,ruby=0x631e34,iron=0x627899,silver=0xb7cfe3,cloth=0x006481,deep=0x07354f;
const hot=solid(0xff671e),fire=solid(0xffcb52),white=solid(0xfff2b4),ice=solid(0x67f6ff),pale=solid(0xe1ffff);
function radial(stops,size=128){
 let c=document.createElement('canvas');c.width=c.height=size;let ctx=c.getContext('2d'),g=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 stops.forEach(([t,v])=>g.addColorStop(t,v));ctx.fillStyle=g;ctx.fillRect(0,0,size,size);return new T.CanvasTexture(c)
}
const glowTex=radial([[0,'#fff'],[.09,'#ffffffcd'],[.28,'#ffffff56'],[.6,'#ffffff16'],[1,'#ffffff00']]);
function glow(p,x,y,z,w,color,op=1){let m=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,opacity:op,depthWrite:false,blending:T.AdditiveBlending}));p.add(m);m.position.set(x,y,z);m.scale.set(w,w,1);return m}
function lamp(p,x,y,z,c,intensity,d){let l=new T.PointLight(c,intensity,d,1.6);l.position.set(x,y,z);p.add(l);return l}
const both=[-1,1];
function wing(p,s){
 let w=group(p,s*.82,3.05,-.46);w.scale.x=s;
 const a=[0,0,0],b=[1.18,1.09,-.35],k=[2.66,3.22,-.69],end=[6.47,1.61,-1.41];
 const tips=[end,[5.94,.12,-1.71],[5.31,-1.26,-1.3],[4.16,-1.9,-1.28],[2.82,-1.58,-1.67],[1.35,-1.42,-1.93],[.18,-1.25,-1.68]];
 let v=[],rgb=[],colors=[0x4c152e,0xb42a38,0xde4635,0x66162e].map(c=>new T.Color(c));
 function point(i,u,t){let tip=V(...tips[i]).lerp(V(...tips[i+1]),u);
 tip.y+=sin(u*PI)*(.26+i*.032);tip.x-=sin(u*PI)*.09;
 let pos=V(...k).lerp(tip,t);
 pos.z-=sin(u*PI)*sin(t*PI)*.33;pos.y+=sin(t*PI)*(.36-i*.053);pos.x+=sin(t*PI)*.18;
 const color=colors[0].clone().lerp(colors[1],smooth(t*1.8)).lerp(colors[2],sin(t*PI)*sin(u*PI)*.64).lerp(colors[3],t**5*.75);color.multiplyScalar(.65+.42*sin(u*PI)+.06*cos(u*26+t));
 return [pos.toArray(),color.toArray()]}
 for(let i=0;i<6;i++){
 for(let u=0;u<8;u++)for(let t=0;t<8;t++){let quad=[[u,t],[u+1,t],[u+1,t+1],[u,t+1]].map(([x,y])=>point(i,x/8,y/8));
 for(let q of [0,1,2,0,2,3]){v.push(...quad[q][0]);rgb.push(...quad[q][1])}}
 let arr=[0,.28,.6,1].map(t=>[...point(i,0,t)[0],mix(i?.119:.2,.028,t)]);
 sweep(w,ink,arr);let tip=tips[i];bolt(w,bone,tip,[tip[0]+.13,tip[1]-.29,tip[2]],.07,.004);
 for(let j of [.26,.72]){let from=point(i,j,.19)[0],to=point(i,j,.9)[0];bolt(w,ruby,from,to,.024,.002,4)}
 }
 const g=geo(v);g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));mesh(w,g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x421626,shininess:9}));
 sweep(w,night,[[...a,.49],[...b,.31],[1.92,2.47,-.6,.23],[...k,.19],[3.57,3.31,-.87,.124],[5.22,2.85,-1.17,.105],[...end,.01]]);
 sweep(w,ink,[[...k,.13],[2.75,3.69,-.6,.075],[2.94,4.03,-.51,.002]]);
 for(let i=0;i<4;i++)bolt(w,brass,[2.58+i*.71,3.29-i*i*.056,-.69-i*.16],[2.82+i*.71,3.71-i*i*.056,-.69-i*.16],.115,.003);
 for(let [x,y,z,r] of [[1.18,1.1,-.35,.38],[2.65,3.22,-.69,.27]]){ball(w,scale,x,y,z,r,r,r);bolt(w,bone,[x,y,z],[x+.18,y+.16,z+.54],r*.5,.006)}
 return w
}
function dragonModel(){
 const base=group(scene),body=group(base),trunk=group(body),head=group(trunk,0,2.97,2.18),jaw=group(head,0,-.29,.17),feet=[],wings=both.map(s=>wing(trunk,s));
 sweep(trunk,night,[[0,2,-2.75,.55],[0,2.05,-1.78,1.18,1.04],[0,2.35,-.52,1.54,1.3],[0,2.26,.67,1.3,1.36],[0,2.45,1.36,1,1.08],[0,2.88,2.26,.75,.78]],12);
 for(let i=0;i<6;i++){
 const y=1.15+i*.26,z=1.17+i*.22,r=1.04-i*.055;
 plate(trunk,i%2?brass:0x86503d,[[-r,y+.26,z-.31],[0,y+.02,z+.2],[r,y+.26,z-.31],[r*.87,y+.49,z-.18],[0,y+.38,z+.27],[-r*.87,y+.49,z-.18]],[0,y+.21,z+.27]);
 for(let s of both){bolt(trunk,hot,[0,y+.024,z+.21],[s*r*.76,y+.2,z-.16],.025,.009,4)}
 }
 for(let i=0;i<9;i++){let z=1.68-.52*i,y=3.58-.05*(i-2)**2*.62;
 sweep(trunk,edge,[[0,y-.22,z,.26],[0,y+.35,z-.19,.18],[0,y+.83,z-.62,.003]],5)}
 const tail=group(body,0,2,-2.03);
 sweep(tail,scale,[[0,0,0,.83],[.64,-.66,-1.32,.63],[2.4,-1.35,-2,.49],[3.7,-1.63,-1.57,.35],[4.77,-1.65,-.53,.22],[4.65,-1.38,1.02,.135],[4.13,-1.09,1.75,.012]]);
 for(let i=0;i<8;i++){let u=i*.34,x=2.53+2.23*sin(u),z=.3-2.3*cos(u);bolt(tail,bone,[x,-1.48,z],[x+.38,-.56-i*.06,z],.19-i*.012,.006)}
 for(let s of both){
 for(let front of [false,true]){
 let f=group(body,s*(front?1.14:1.05),front?2.38:2.05,front?.51:-1.42);f.scale.x=s;
 let el=[.76,-.88,front?-.22:.57],hand=[.99,front?-2.06:-1.75,front?1.52:-.12];feet.push({f,front,s});
 sweep(f,plum,[[0,0,0,.58],[...el,.47],[.97,hand[1]+.48,hand[2]-.16,.34],[...hand,.28]]);
 ball(f,scale,.16,-.21,.1,.75,.79,.75);
 for(let i=0;i<3;i++){let x=.36+i*.22,y=.18-i*.36,z=.11-i*.13;
 ball(f,i===1?ink:night,x,y,z,.68-i*.07,.49,.62);
 bolt(f,i===0?bone:edge,[x+.29,y+.12,z],[x+.88,y+.66,z-.6],.225,.003)}
 for(let i=0;i<3;i++){let a=V(...el).lerp(V(...hand),.28+i*.23),b=V(...el).lerp(V(...hand),.49+i*.23);
 bolt(f,i===1?night:scale,a.toArray(),b.toArray(),.51-i*.044,.42-i*.05);
 bolt(f,i===1?brass:edge,a.toArray(),a.clone().lerp(b,.14).toArray(),.523-i*.046,.5-i*.046);
 bolt(f,ink,[a.x+.17,a.y+.05,a.z],[a.x+.68,a.y+.42,a.z-.29],.158,.004)}
 ball(f,night,...hand,.61,.32,.57);
 for(let d=-1;d<2;d++){let [x,y,z]=hand;x+=d*.37;z+=.35-.15*abs(d);ball(f,scale,x,y-.04,z,.237,.218,.42);
 sweep(f,bone,[[x,y,z+.21,.162],[x+.025*d,y-.05,z+.43,.111],[x+.09*d,y-.25,z+.66,.005]])}
 }
 }
 // Crown, split muzzle and hinged jaw.
 ball(head,night,0,.085,0,1.04,.84,.97,2);
 sweep(head,scale,[[0,.12,.03,.94,.69],[0,.09,.64,.81,.5],[0,-.052,1.18,.58,.34],[0,-.02,1.57,.63,.31],[0,-.08,1.74,.45,.22]],10);
 sweep(head,ink,[[0,.21,.34,.34,.4],[0,.13,.91,.23,.33],[0,.175,1.55,.145,.161]],6);
 sweep(jaw,night,[[0,-.1,-.18,.82,.43],[0,-.14,.62,.65,.22],[0,-.195,1.38,.48,.17],[0,-.12,1.61,.27,.08]]);
 ball(jaw,hot,0,-.015,.8,.53,.095,.77);
 const mouthGlow=glow(jaw,0,.13,1.32,1.66,0xff5112,.8);
 for(let s of both){
 const side=group(head);side.scale.x=s;
 sweep(side,brass,[[.52,.42,-.18,.36],[.98,.75,-.66,.316],[1.3,1.21,-.95,.2],[1.26,1.68,-1.32,.081],[1.13,1.98,-1.63,.006]],8);
 sweep(side,bone,[[1.21,1.079,-.88,.23],[1.32,1.27,-1,.17],[1.26,1.68,-1.32,.088],[1.13,1.98,-1.63,.002]]);
 for(let i=0;i<3;i++)bolt(side,ink,[.72+i*.15,.58+i*.146,-.38-i*.125],[.773+i*.15,.62+i*.146,-.42-i*.125],.369-i*.039,.37-i*.04);
 for(let i=0;i<4;i++){
 let y=.46-i*.29,x=.73+i*.012;
 sweep(side,i%2?night:scale,[[x-.15,y,.12,.38],[x+.29,y+.04,.02,.25],[x+.94-i*.112,y+.45-i*.2,-.71,.003]],5);
 bolt(side,brass,[x+.21,y,.19],[x+.89-i*.11,y+.42-i*.2,-.64],.087,.005)}
 let eye=ball(side,fire,.585,.201,.843,.32,.103,.113);eye.rotation.z=.33;eye.rotation.y=.47;
 ball(side,white,.53,.195,.923,.15,.043,.054).rotation.z=.32;
 ball(side,ink,.579,.21,.954,.02,.07,.016);
 glow(side,.54,.205,1,.9,0xff6303,.85);
 sweep(side,ink,[[.15,.18,.99,.1],[.51,.377,.844,.191],[.94,.66,.43,.18],[1.16,.99,-.18,.005]],5);
 bolt(side,brass,[.11,.256,1.045],[.975,.685,.65],.047,.084);
 ball(side,ink,.321,.107,1.61,.13,.098,.098);ball(side,hot,.326,.117,1.68,.07,.037,.04);
 bolt(side,brass,[.449,.06,1.44],[.53,.44,1.23],.128,.001);
 for(let i=0;i<7;i++){let z=1.64-i*.169,x=i===0?.276:.492+.03*(i-1),y=-.244-i*.011;
 bolt(side,ivory,[x,y,z],[x+.014,y-(i===2?.361:.157),z+.035],i===2?.102:.074,.003,6);
 bolt(jaw,bone,[x*s,-.167,z-.231],[s*(x+.03),.054,z-.19],.067,.004,6)}
 }
 plate(head,brass,[[0,.207,1.23],[-.39,.604,.59],[0,1.16,-.13],[.39,.604,.59]],[0,.812,.55]);
 plate(head,hot,[[0,.42,1.022],[-.113,.691,.775],[0,.947,.362],[.113,.691,.775]],[0,.76,.825]);
 bolt(head,bone,[0,-.52,.013],[0,-1.33,-.334],.241,.005);
 let flame=lamp(head,0,-.61,1.95,0xff580d,3.6,5);
 flatten(base);return {base,body,trunk,wings,head,jaw,tail,feet,flame,mouthGlow}
}
function knightModel(){
 let base=group(scene),roll=group(base,0,.93,0),hips=group(roll,0,-.93,0),chest=group(hips,0,.96,0),helm=group(chest,0,.711,0),legs=[],arms=[];
 // The knight looks toward local -Z.
 cyl(chest,night,0,.105,0,.295,.37,.36);
 cyl(chest,brass,0,.077,0,.316,.354,.112);
 box(chest,gold,0,.064,-.326,.173,.155,.047);
 for(let i=0;i<3;i++){cyl(chest,i%2?iron:night,0,-.035-i*.098,0,.334+i*.034,.38+i*.037,.122);
 cyl(chest,brass,0,-.093-i*.098,0,.373+i*.034,.382+i*.034,.022)}
 ball(chest,iron,0,.38,0,.399,.351,.292);
 for(let s of both)plate(chest,silver,[[0,.057,-.3],[.325*s,.222,-.155],[.41*s,.601,-.144],[0,.565,-.274]],[s*.15,.422,-.338]);
 cyl(chest,deep,0,.628,0,.259,.335,.154);
 ball(helm,iron,0,.173,0,.25,.298,.249,2);
 cyl(helm,silver,0,.126,0,.249,.267,.278);
 cyl(helm,ink,0,.188,0,.264,.26,.076);
 cyl(helm,gold,0,.23,0,.27,.277,.029);
 cyl(helm,brass,0,-.003,0,.261,.267,.046);
 box(helm,ice,0,.19,-.255,.298,.028,.021);
 for(let s of both){
 plate(helm,iron,[[0,-.069,-.311],[s*.218,.023,-.182],[s*.232,.19,-.132],[0,.133,-.34]],[s*.103,.059,-.29]);
 for(let i=0;i<3;i++)box(helm,ink,s*(.052+i*.045),.069,-.318+i*.033,.017,.082,.028,0,-s*.47);
 sweep(helm,gold,[[s*.22,.11,.005,.059],[s*.29,.29,.059,.072],[s*.367,.514,.216,.006]],5)}
 rim(helm,brass,0,.208,0,.26,.035,18).rotation.y=PI/2;
 sweep(helm,cloth,[[0,.413,0,.07],[0,.604,.068,.116],[0,.622,.296,.114],[0,.4,.587,.084],[0,.253,.694,.01]]);
 for(let s of both){
 let l=group(hips,s*.185,.839,0);legs.push(l);
 bolt(l,night,[0,0,0],[0,-.379,-.072],.147,.133);ball(l,silver,0,-.38,-.079,.154,.174,.145);
 bolt(l,iron,[0,-.376,-.06],[0,-.734,.015],.145,.106);
 cyl(l,brass,0,-.474,-.036,.16,.15,.065);
 ball(l,ink,0,-.735,-.083,.144,.106,.248);
 ball(l,iron,0,-.727,-.161,.145,.084,.172);
 let a=group(chest,s*.418,.491,0);arms.push(a);
 bolt(a,night,[0,0,0],[s*.106,-.324,.027],.143,.11);
 for(let i=0;i<3;i++){let p=group(a,s*.037*i,-i*.09,0);p.rotation.z=s*.198;
 cyl(p,i===0?silver:iron,0,0,0,.126+i*.024,.228,.137);cyl(p,i===0?gold:brass,0,-.067,0,.23,.228,.035)}
 ball(a,iron,0,.047,0,.19,.149,.219);
 bolt(a,iron,[s*.106,-.309,.027],[s*.165,-.512,-.291],.142,.103);
 bolt(a,gold,[s*.154,-.47,-.231],[s*.165,-.508,-.292],.13,.122);
 ball(a,night,s*.165,-.542,-.317,.119,.127,.135)}
 let shield=group(arms[0],-.195,-.399,-.406);shield.rotation.y=1.104;
 function crest(r,col,z){plate(shield,col,[[0,.531*r,z],[.355*r,.362*r,z],[.307*r,-.101*r,z],[0,-.566*r,z],[-.307*r,-.101*r,z],[-.355*r,.362*r,z]],[0,.051,z-.145*r])}
 crest(1,gold,0);crest(.909,deep,-.027);crest(.655,brass,-.063);crest(.557,ink,-.091);
 bolt(shield,ice,[0,.306,-.192],[0,-.237,-.21],.038,.006);
 let sword=group(arms[1],.174,-.543,-.335);sword.rotation.set(-1.496,1.154,0,'YXZ');
 cyl(sword,ink,0,0,0,.04,.039,.51);ball(sword,brass,0,-.278,0,.061,.086,.061);
 for(let s of both){bolt(sword,gold,[0,.204,0],[s*.268,.318,0],.072,.008);
 plate(sword,silver,[[0,.216,0],[s*.086,.368,0],[s*.062,1.307,0],[0,1.533,0]],[0,.537,.055])}
 sweep(sword,ice,[[0,.265,0,.063],[0,1.322,0,.065],[0,1.544,0,.002]]);
 bolt(sword,pale,[0,.35,.055],[0,1.494,.015],.013,.005);
 const tip=glow(sword,0,1.4,0,.79,0x45dfff),light=lamp(sword,0,.926,0,0x31ceff,1.9,2.8);
 const cape=group(chest,0,.607,.369);
 flatten(base);
 return {base,roll,hips,chest,helm,legs,arms,shield,sword,tip,light,cape}
}
const dragon=dragonModel(),hero=knightModel();

scene.fog=new T.FogExp2(0xa56f80,.023);
const sky=new T.Mesh(new T.SphereGeometry(130,48,28),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{sun:{value:V(.011,.196,-1).normalize()},time:{value:0}},
 vertexShader:`varying vec3 v;void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
 fragmentShader:`varying vec3 v;uniform vec3 sun;uniform float time;
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return ns(p)*.51+ns(p*2.1)*.26+ns(p*4.7)*.15+ns(p*10.2)*.08;}
 void main(){
 vec3 d=normalize(v);float h=max(d.y,0.),q=distance(d,sun);float w=max(.0,1.-q*1.12);
 vec3 c=mix(vec3(1.,.63,.415),vec3(.472,.289,.41),smoothstep(.0,.32,h));
 c=mix(c,vec3(.064,.065,.174),smoothstep(.24,.68,h));
 vec2 uv=d.xz/(.15+h)*1.92;uv.x+=time*.006;
 float n=fb(uv+fb(uv*.85)*1.33);
 c=mix(c,vec3(.13,.113,.236)+vec3(.64,.31,.207)*exp(-h*9.),smoothstep(.38,.74,n)*.78);
 c+=vec3(.58,.328,.112)*pow(w,2.)+vec3(.29,.312,.205)*pow(w,6.);
 float r=.084;float edge=abs(q-r);
 float a=atan(d.y-sun.y,d.x-sun.x);
 c+=vec3(1.,.67,.28)*(.7*exp(-edge*44.)+.69*exp(-edge*230.)+.15*exp(-edge*16.)*(1.+sin(31.*a)*.22+sin(79.*a)*.16));
 c=mix(vec3(.076,.055,.104)+vec3(.237,.077,.016)*pow(min(q/r,1.),4.),c,smoothstep(r-.002,r+.0008,q));
 c+=vec3(.14,.076,.025)*pow(max(0.,cos(a*2.)),12.)*exp(-q*6.)*step(r,q);
 gl_FragColor=vec4(c,1.);}`
}));sky.renderOrder=-5;scene.add(sky);
scene.add(new T.HemisphereLight(0xffedec,0xae7ea2,1.05));
function sunLight(c,x,y,z,i){let l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);return l}
sunLight(0xffab64,5,7,-9,3.4);sunLight(0x98caff,-6,4,4,1.33);sunLight(0xffdfae,6,4,3,.68);
function texture(n,fn){
 let c=document.createElement('canvas');c.width=c.height=n;let ctx=c.getContext('2d');fn(ctx,n);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());return t
}
function line(ctx,arr,c,w,fill=false){ctx.beginPath();arr.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.lineWidth=w;ctx.strokeStyle=ctx.fillStyle=c;fill?ctx.fill():ctx.stroke()}
function circle(ctx,r,c,w){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
function emblem(ctx,x,y,s){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);let c='#f9d38c';
 circle(ctx,27,c,2);circle(ctx,21,c,1);
 for(let f of both){ctx.save();ctx.scale(f,1);
 for(let i=0;i<3;i++)line(ctx,[[10+i*5,13-i*7],[44+i*4,-18-i*10],[38+i*5,-4-i*10],[10+i*5,17-i*7]],c,1,true);
 ctx.restore()}
 line(ctx,[[0,-49],[7,-8],[0,54],[-7,-8]],c,1,true);line(ctx,[[0,-18],[3,-7],[0,9],[-3,-7]],'#163854',1,true);ctx.restore()
}
const capeTex=texture(256,(c,n)=>{c.fillStyle='#08617a';c.fillRect(0,0,n,n);c.fillStyle='#004159';c.fillRect(9,0,238,244);c.fillStyle='#0c6581';c.fillRect(18,0,220,236);
 c.strokeStyle='#ecc77f';c.lineWidth=3;c.strokeRect(11,-9,234,252);c.lineWidth=1;c.strokeRect(16,-12,224,249);
 emblem(c,128,92,1.34);line(c,[[128,172],[129,212],[128,216],[127,212]],'#e6bf70',1,true)});
function fabric(p,w,h,mat,N=12){
 let g=new T.PlaneGeometry(w,h,N,N),m=mesh(p,g,new T.MeshPhongMaterial({map:mat,side:T.DoubleSide}));let a=g.attributes.position;
 return (t,run=0)=>{for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){let u=i/N-.5,v=j/N,k=j*(N+1)+i;
 a.setXYZ(k,w*(u*(.826+.44*v)+v*.056*sin(t*3-4*v)),-h*v*(1-.2*run-.13*abs(u)+.035*sin(11*u+t*3)*v),v*(.314+.64*run+.047*sin(t*5-v*5))+.055*sin(24*u+v*1.4)+.091*v*v)}
 a.needsUpdate=true;g.computeVertexNormals()}
}
const flutter=fabric(hero.cape,.814,1.365,capeTex);
const ground=texture(2048,(c,n)=>{
 c.translate(1024,1024);c.fillStyle='#312832';c.fillRect(-1024,-1024,n,n);
 let radii=[0,83,160,199,292,383,421,513,610,702,727,825,910,1024];
 for(let k=1;k<radii.length;k++){let r=radii[k-1],R=radii[k],num=k===1?1:Math.round(R/133+1)*6;
 for(let j=0;j<num;j++){
 c.save();c.rotate((j+(k%2)*.5)*TAU/num);let a=TAU/num-.002;
 c.beginPath();c.arc(0,0,R-1,0,a);c.arc(0,0,r+1,a,0,true);c.closePath();
 let l=24+random()*11+(k%3===0?-5:0);let gr=c.createLinearGradient(r,0,R,a*R);gr.addColorStop(0,'hsl(255,9%,'+(l+5)+'%)');gr.addColorStop(1,'hsl(270,6%,'+l+'%)');c.fillStyle=gr;c.fill();c.strokeStyle='#a18b7e';c.lineWidth=1.5;c.stroke();c.clip();
 for(let i=0;i<18;i++){let x=r+random()*(R-r),y=random()*R*a;line(c,[[x,y],[x+random()*45,y+random()*14],[x-11,y-3]],random()<.55?'#edcba912':'#210f2418',1,true)}
 if(random()<.47){let x=r,y=R*a*random(),pts=[];for(let i=0;i<9;i++){pts.push([x,y]);x+=random()*12;y+=random()*17-8}line(c,pts,'#3027348c',1.65)}
 c.restore()
 }}
 for(let r of [76,84,156,165,192,201,376,385,416,423,698,711,726,905,922,985,1008]){circle(c,r,'#392635',7);circle(c,r,'#c29a68',3);circle(c,r-1,'#f6ce92',1)}
 for(let i=0;i<32;i++){c.rotate(PI/16);
 let len=i%4===0?370:i%2===0?312:253;
 line(c,[[193,0],[222,-16],[len,0],[222,16],[193,0]],'#d1a772',2);
 line(c,[[201,0],[222,12],[len-8,0]],'#b28b58',1,true);
 line(c,[[88,0],[102,-9],[152,0],[102,9],[88,0]],'#e5bd7b',2);
 for(let j=0;j<3;j++){c.rotate(PI/48);
 line(c,[[389,0],[400,-7],[411,0],[400,7],[389,0]],'#deb684',2);
 line(c,[[931,-28],[969,0],[931,28]],'#c59759',3);
 line(c,[[978,-29],[945,0],[978,29]],'#c59759',2);
 }c.rotate(-PI/16)}
 emblem(c,0,0,1.375);
 let pix=c.getImageData(0,0,n,n),d=pix.data;
 for(let i=0;i<d.length;i+=4){let delta=(random()-.5)*24;for(let k=0;k<3;k++)d[i+k]+=delta}c.putImageData(pix,0,0)
});
const tiles=mesh(scene,new T.CircleGeometry(15.8,128),new T.MeshPhongMaterial({map:ground,specular:0x55403a,shininess:16}));tiles.rotation.x=-PI/2;
const distant=group(scene),city=group(scene),outer=group(scene),torches=[],flags=[];
function around(p,a,r){let g=group(p,sin(a)*r,0,-cos(a)*r);g.rotation.y=-a;return g}
function fuse(p){
 p.updateWorldMatrix(true,true);
 let inv=p.matrixWorld.clone().invert();for(let m of [...p.children])if(m.isGroup){let all=[];m.traverse(o=>{if(o.isMesh&&o.material.isMeshPhongMaterial&&!o.material.map)all.push(o)});
 for(let n of all){let mat=inv.clone().multiply(n.matrixWorld);n.removeFromParent();p.add(n);mat.decompose(n.position,n.quaternion,n.scale)}
 }batch(p)
}
for(let i=0;i<82;i++){
 let a=TAU*i/82,r=38+random()*32,h=5+random()**2*24,g=around(distant,a,r);
 if(cos(a+.204)>.912)h*=.172;let w=5+random()*11;cyl(g,random()<.5?0x523d60:0x2b2949,0,-11+h/2,0,.02,w,h+22,6).rotation.z=(random()-.5)*.65;
}
fuse(distant);
const windows=solid(0xffc57c);
function tower(p,h,w){
 cyl(p,0x3c3347,0,h*.5-3,0,w*.8,w*1.21,h+6,8);
 for(let y of [h*.48,h*.78,h]){cyl(p,0x594756,0,y,0,w*1.026,w,.34,8);cyl(p,brass,0,y+.21,0,w*1.08,w*1.08,.09,8)}
 cyl(p,0x2c233e,0,h+w*1.46,0,.012,w*1.14,w*2.9,8);
 bolt(p,brass,[0,h+w*2.51,0],[0,h+w*3.67,0],.141,.004);
 for(let s of both)for(let j=0;j<2;j++)box(p,windows,s*w*.25,h*(.62+j*.267),w*(1.01-.15*j),.11,h*.134,.055)
}
for(let i=0;i<22;i++){
 let a=(i+.52)*TAU/22,r=29+random()*6,g=around(city,a,r),h=5+random()*9;
 if(cos(a+.206)>.96)h*=.079;tower(g,h,1+random()*1.32);
 for(let s of both){let g2=group(g,s*1.676,0,.35);tower(g2,h*.64,.71)}
 let bridge=around(city,a+.138,28);box(bridge,0x443948,0,3.6,0,10,1.4,1.6);
 for(let s of both)box(bridge,0x433346,s*3,1.4,0,5,1.24,1.2,0,0,s*.834);
 for(let j=-4;j<=4;j++)box(bridge,0x4e3852,j,4.55,0,.63,.65,1.5)
}
fuse(city);
const foot=group(scene);cyl(foot,night,0,-.62,0,15.92,15.91,1.19,96);

for(let i=0;i<16;i++){
 let a=(i+.5)*TAU/16,g=around(outer,a,16.84);
 const ash=0x4d475a,slate=0x716171;
 if(i%4===1||i%4===2){
 for(let [y,top,bt,h,col] of [[.31,1.13,1.22,.62,ash],[.67,.93,1.16,.17,brass],[2.71,.62,.93,4,ash],[4.8,.95,.73,.31,slate],[5.09,1,.96,.15,brass],[5.43,.66,.82,.69,ash]]){
 cyl(g,col,0,y,0,top,bt,h,8)}
 for(let s of both){box(g,slate,s*.574,2.64,.554,.19,3.89,.29);
 bolt(g,brass,[s*.65,5.68,0],[s*.91,6.61,-.21],.204,.001)}
 let f=group(g,0,4.62,.858);flags.push(fabric(f,1.123,3.2,capeTex,7));
 bolt(g,gold,[-.821,4.63,.88],[.821,4.63,.88],.048);
 if(i%4===1){
 let stat=group(g,0,5.68,0);
 cyl(stat,slate,0,1,0,.428,.774,2,8);ball(stat,ash,0,2.35,0,.64,.701,.452);
 ball(stat,slate,0,3.117,0,.402,.56,.444);rim(stat,brass,0,3.08,-.287,.906,.078);
 for(let s of both){
 bolt(stat,slate,[s*.549,2.58,0],[s*.594,1.899,.459],.32,.248);
 bolt(stat,ash,[s*.594,1.899,.459],[0,2.154,.664],.225,.175);
 for(let j=0;j<4;j++)bolt(stat,j%2?slate:ash,[s*.36,2-j*.32,-.255],[s*(2.184-j*.26),3.95-j*.684,-.76],.41,.025,5)}
 bolt(stat,brass,[0,2.671,.725],[0,.223,.725],.127,.057);box(stat,brass,0,1.95,.72,1.23,.132,.132)
 }else cyl(g,night,0,6.439,0,.01,.689,1.754,8);
 }else{
 cyl(g,ash,0,.63,0,.481,.751,1.264,8);cyl(g,brass,0,1.381,0,.871,.46,.36,10);cyl(g,night,0,1.615,0,.9,.935,.145,10);
 cyl(g,hot,0,1.71,0,.769,.838,.072,10);
 let flames=group(g,0,1.72,0);for(let j=0;j<7;j++){let b=j*TAU/7;cyl(flames,j%2?fire:hot,sin(b)*.31,.445,cos(b)*.31,.01,.26,1+random()*.48,5).rotation.z=.21*sin(b)}
 glow(flames,0,.53,0,5.4,0xff6513,.92);glow(flames,0,.254,.412,2.618,0xffab20);
 torches.push(flames)
 }
 for(let s of both){box(g,ash,s*2.12,.179,-.25,2.36,.36,.94);box(g,brass,s*2.12,.365,-.25,2.39,.046,.96)}
}
for(let part of outer.children)batch(part);
const shadeTex=radial([[0,'#ffffffff'],[.4,'#ffffffb9'],[.72,'#ffffff60'],[1,'#ffffff00']]);
function shadow(w,d,opacity){let m=mesh(scene,new T.PlaneGeometry(w,d),solid(0x130c1c,{map:shadeTex,transparent:true,depthWrite:false,opacity}),0,.021,0);m.rotation.x=-PI/2;return m}
const dragonShade=shadow(10,9,.96),heroShade=shadow(2.44,1.651,.93);
const sparks=new T.BufferGeometry(),particles=[];
for(let i=0;i<472;i++)particles.push((random()-.5)*36,random()*10,(random()-.5)*36);
sparks.setAttribute('position',new T.Float32BufferAttribute(particles,3));const ashField=new T.Points(sparks,new T.PointsMaterial({size:.062,color:0xffbe71,transparent:true,map:glowTex,depthWrite:false,blending:T.AdditiveBlending}));scene.add(ashField);

let W,H,aspect;
function resize(){W=innerWidth;H=innerHeight;aspect=W/H;renderer.setPixelRatio(min(devicePixelRatio,1.55,([1000,1440,1920,2560][config.preset??1])/W)*(config.res||1));renderer.setSize(W,H);cam.aspect=aspect;cam.updateProjectionMatrix()}
window.addEventListener('resize',resize);
function aim(x,y,z,a,tilt,fov,offset=0){
 cam.position.set(x,y,z);cam.rotation.order='YXZ';cam.rotation.set(-tilt,a,0);cam.fov=fov;
 cam.setViewOffset(W,H,offset*W,0,W,H);sky.position.copy(cam.position);
}
function menuPose(t){
 let a=.244,dist=15.32;
 dragon.base.rotation.y=.184;
 hero.base.position.set(.49,0,8.16);hero.base.rotation.y=.094;
 heroShade.position.set(.49,.019,8.16);hero.arms[1].rotation.x=-.22;
 aim(sin(a)*dist,2.64,cos(a)*dist,a,.074,39.5,-.152);
 sky.material.uniforms.sun.value.set(-sin(a),.174,-cos(a)).normalize();flutter(t)
}
function breathe(t){dragon.trunk.position.y=.071*sin(t*2.54);dragon.head.rotation.x=.054+sin(t*2.54)*.052;dragon.jaw.rotation.x=.154+.085*sin(2.326*t);
 dragon.wings.forEach((w,i)=>{w.rotation.z=both[i]*sin(t*1.812)*.055;w.rotation.y=both[i]*sin(t*1.34)*.052});dragon.tail.rotation.y=.31*sin(t*1.35);
 sky.material.uniforms.time.value=t;torches.forEach((f,i)=>{f.scale.y=.99+.194*sin(13*t+i)+.084*sin(24*t+i);f.rotation.y=sin(t*5+i)*.35});flags.forEach((fn,i)=>fn(t*.6+i));ashField.rotation.y=t*.017;ashField.position.y=sin(.55*t)*1.7}
err.textContent='';
const inputs={keys:new Set(),padX:0,padY:0,touchX:0,touchY:0,queue:{}};
let S,config={level:1,volume:.55,music:true,shake:true,quality:1,hints:true},mode='menu',records=[],marks=[],saved=null,review=0,playing=true,rate=1,returnTo='menu',lastPhoto='pause',orbit=0,zoom=1,tilt=0;
try{Object.assign(config,JSON.parse(localStorage.getItem('ocaso.v1')||'{}'))}catch{}
function saveOptions(){try{localStorage.setItem('ocaso.v1',JSON.stringify(config))}catch{}}
const below=(a,b)=>atan2(sin(a-b),cos(a-b));
function press(k){inputs.keys.add(k);inputs.queue[k]=.173}
function release(k){inputs.keys.delete(k)}
function clearInput(){inputs.keys.clear();inputs.queue={};inputs.padX=inputs.padY=inputs.touchX=inputs.touchY=0}
let audio,mixNode,noise,nextNote=0,beat=0;
function unlock(){
 try{
 if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();mixNode=audio.createGain();mixNode.connect(audio.destination);
 noise=audio.createBuffer(1,Math.floor(audio.sampleRate*2),audio.sampleRate);let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 mixNode.gain.value=config.volume*.55;if(audio.state==='suspended')audio.resume().catch(()=>{})
 }catch{}
}
function tone(hz,end,duration,level,type='sine',delay=0){
 if(!audio||!mixNode||!config.volume)return;
 let start=audio.currentTime+delay,g=audio.createGain(),node;
 if(type==='noise'){
 node=audio.createBufferSource();node.buffer=noise;let f=audio.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(hz,start);f.frequency.exponentialRampToValueAtTime(end,start+duration);node.connect(f);f.connect(g)
 }else{node=audio.createOscillator();node.type=type;node.frequency.setValueAtTime(hz,start);node.frequency.exponentialRampToValueAtTime(end,start+duration);node.connect(g)}
 g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(level,start+min(duration*.21,.048));g.gain.exponentialRampToValueAtTime(.0001,start+duration);g.connect(mixNode);
 node.start(start);node.stop(start+duration+.04)
}
function sound(id){
 if(!audio)return;
 if(['win','loss','step','heal','parry','ult'].includes(id)){
 let notes={win:[196,294,392,494,587,784],loss:[196,165,123,98],step:[440,660],heal:[523,784,1046],parry:[1174,1760,2310],ult:[110,220,440,880]}[id];
 notes.forEach((n,i)=>tone(n,n*1.003,1.39,.23,'sine',i*(id==='parry'?.021:.122)))
 }
 if(['hit','hurt','flame','crash','roar','warn','guard','parry','ult'].includes(id)){
 let long=['flame','roar','warn'].includes(id);
 tone(long?112:179,long?37:53,long?1.38:.42,.68,'triangle');tone(long?485:1970,96,long?1.62:.346,.87,'noise');
 if(['guard','parry','hit'].includes(id))tone(1681,1640,.39,.119)
 }
 if(id==='swing'||id==='roll'){tone(id==='swing'?4000:860,158,.32,.49,'noise');tone(219,48,.153,.17)}
 if(id==='button')tone(511,659,.27,.097)
}
function score(){
 if(!audio||!config.music||!config.volume||mode==='pause'||document.hidden||nextNote>audio.currentTime)return;
 let n=[73.416,58.27,87.31,65.4][Math.floor(beat/8)%4],time=mode==='play'?.455:.69;
 if(beat%4===0){tone(n,n*.997,3.6,.195,'triangle');tone(n*1.5,n*1.497,3,.089)}
 if(beat%2===0)tone(n*[4,6,3,4.5,8,6,4,3][beat/2%8],n*[4,6,3,4.5,8,6,4,3][beat/2%8],1.97,.066);
 if(mode==='play'&&(beat%4===0||beat%4===3)){tone(99,42,.537,.291);tone(233,84,.31,.24,'noise')}
 nextNote=audio.currentTime+time;beat++
}

const icons={pair:'M2 5l5-2 5 2v6q0 5-5 9-5-4-5-9zM12 5l5-2 5 2v6q0 5-5 9-2-1-3-3M7 7v7M5 9h4M17 7v7M15 9h4',
 play:'M4 3l14 14m2 3-3-3m-3 1 5-5M3 3l5 1 9 10-3 3L4 7zM21 3l-5 1-3 4m-2 6-4 3-1-1 2-4M4 20l4-4m-3-3 6 6m6-8 3-4 1-4',
 train:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM7 10l5 5 5-5M12 6v9',
 book:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15M6 8h3M6 12h3M15 8h3M15 12h3',
 gear:'M10 2h4l1 3 3-1 2 2-1 3 3 1v4l-3 1 1 3-2 2-3-1-1 3h-4l-1-3-3 1-2-2 1-3-3-1v-4l3-1-1-3 2-2 3 1zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 volume:'M2 9h5l5-5v16l-5-5H2zm14-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 muted:'M2 9h5l5-5v16l-5-5H2zm14 0 6 6m0-6-6 6',full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 pause:'M6 4h3v16H6zm9 0h3v16h-3z',go:'M6 4v16l14-8z',replay:'M3 4v6h6M3.5 10a9 9 0 1 1 .8 7M12 7v5l4 2',
 photo:'M2 7h5l2-3h6l2 3h5v13H2zm14.5 6a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0',
 roll:'M7 12 13 6l6 6-6 6zM2 12l7-7M2 16l7 6M16 3l7 9-7 9',
 elixir:'M9 2h6v3H9zM10 5v4a6.5 6.5 0 1 0 4 0V5M6 14h12m-8 3h4m-2-2v4',
 bolt:'M14 1 4 14h7l-1 9 10-13h-7zM5 6l-3 5m17 7 3-5',attack:'M3 21l6-6m-4-4 8 8M7 13 17 3l5-1-1 5-10 10M9 15 19 5',
 back:'M10 5l-7 7 7 7M3 12h18',exit:'M5 5l14 14M5 19 19 5'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
const crestLogo='<svg aria-hidden="true" class="mark" viewBox="0 0 160 88" fill="none" stroke="currentColor"><circle cx="80" cy="41" r="26"/><circle cx="80" cy="41" r="31" stroke-dasharray="1 4"/><path fill="currentColor" d="M80 0l5 33-5 49-5-49zM76 66 45 44 15 12 53 33 70 48 38 29 53 44zM84 66l31-22 30-32-38 21-17 15 32-19-15 15zM55 33l25-6 25 6-25 2z"/><path d="M0 38l31 10 28 11 21 17 21-17 28-11 31-10M12 42l21 13 25 7 22 21 22-21 25-7 21-13M46 21 80 7l34 14"/><path fill="#ffe9ab" d="M80 1l3 29-3 13-3-13z"/></svg>';
const $=id=>document.getElementById(id),rule='<div class="rule"><i class="jewel"></i></div>',vig='<div class="vignette"></div>';
const btn=(id,name,cls='')=>'<button data-act="'+id+'" class="btn '+cls+'">'+name+'</button>';
const round=(id,k,label)=>'<button data-act="'+id+'" class="round" title="'+label+'" aria-label="'+label+'">'+icon(k)+'</button>';
const choice=(id,k,name,main=false)=>'<button class="choice '+(main?'primary':'')+'" data-act="'+id+'">'+icon(k)+name+(main?'<i class="jewel"></i>':'')+'</button>';
const row=(a,b)=>'<div class="row"><span>'+a+'</span>'+b+'</div>';
const fullscreen=()=>document.fullscreenEnabled?round('full','full','Tela cheia'):'';
const toolsBar=body=>'<div class="tools">'+body+'</div>';
const timeText=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
const panel=(eyebrow,title,body)=>vig+'<div class="shade"><section class="panel"><div class="eyebrow">'+eyebrow+'</div><h2>'+title+'</h2>'+rule+body+'</section></div>';
const key=k=>'<kbd>'+k+'</kbd>';
let accumulator=0,previous=0,steps=0,menuT=0,stable=S,drag=null,padHistory=[],padIndex=-1;
function full(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{})}
ui.addEventListener('click',e=>{const a=e.target.closest('button[data-act]');if(a)act(a.dataset.act)});
const keyMap={KeyW:'forward',ArrowUp:'forward',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyS:'back',ArrowDown:'back',Space:'roll',KeyK:'guard',KeyJ:'attack',KeyE:'ult',KeyQ:'heal',ShiftLeft:'guard'};
document.addEventListener('contextmenu',e=>e.preventDefault());
const holds=new Map();
function stick(e){
 const el=$('stick');if(!el)return;let r=el.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
 let d=max(Math.hypot(dx,dy),r.width*.315);inputs.touchX=dx/d;inputs.touchY=dy/d;
 el.firstChild.style.transform='translate('+inputs.touchX*r.width*.31+'px,'+inputs.touchY*r.height*.31+'px)'
}
window.addEventListener('pointerdown',e=>{
 if(e.target.closest('button[data-act],input'))return;
 if(mode==='photo'){drag=[e.clientX,e.clientY,orbit,tilt];return}
 if(mode!=='play'&&!(mode==='world'&&e.target.closest('#stick')))return;
 let k=e.target.closest('[data-key]')?.dataset.key;
 if(e.target.closest('#stick')){k='stick';stick(e)}else if(!k&&e.pointerType==='mouse')k=e.button===2?'guard':'attack';
 if(k){holds.set(e.pointerId,k);if(k!=='stick')press(k);e.target.setPointerCapture?.(e.pointerId);e.preventDefault()}
});
window.addEventListener('pointermove',e=>{
 if(mode==='photo'&&drag){orbit=drag[2]-(e.clientX-drag[0])*.008;tilt=clamp(drag[3]+(e.clientY-drag[1])*.024,-1.6,6.7)}
 if(holds.get(e.pointerId)==='stick')stick(e)
});
function lift(e){
 drag=null;let k=holds.get(e.pointerId);holds.delete(e.pointerId);if(k==='stick'){inputs.touchX=inputs.touchY=0;if($('stick'))$('stick').firstChild.style.transform=''}else if(k)release(k)
}
window.addEventListener('pointerup',lift);window.addEventListener('pointercancel',lift);
const DH=Horizon,{classes,necro,slots,rarity,colors:betaColors}=DH,BETA={unlock:DH.unlock}; let C=null; const maxHP=()=>DH.HP(C),maxMP=()=>DH.MP(C);let attackAnim=0;
document.head.insertAdjacentHTML('beforeend','<style>.panel{overflow-y:auto}.lootGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:.6em;margin:.8em 0}button.loot{flex-direction:column;gap:.25em;padding:.7em .3em;border:1px solid var(--c);border-radius:5px;background:color-mix(in srgb,var(--c) 14%,transparent);text-align:center}.loot .sym{font-size:2em;line-height:1;color:var(--c)}.loot b{font-size:.82em}.loot small{color:var(--c);font-size:.75em}.odds{display:flex;flex-wrap:wrap;justify-content:center;gap:.3em 1em;font-size:.82em;margin-top:1em}#mini{position:absolute;right:2.3%;bottom:4%;width:min(24vh,190px);height:min(24vh,190px);border-radius:50%;border:2px solid #e0b870;background:#111827d9}#prompt{position:absolute;left:50%;bottom:18%;transform:translateX(-50%);pointer-events:auto}#prompt .btn{white-space:nowrap}#goal{position:absolute;left:3%;top:4%;font:600 1.05em var(--title);letter-spacing:.08em}@media(pointer:coarse),(max-width:780px){#mini{bottom:auto;top:13%;width:24vw;height:24vw}}</style>');

// ----- cenário -----
const world=new T.Scene();world.fog=new T.FogExp2(0xaba897,.014);
const wsky=new T.Mesh(sky.geometry,sky.material);wsky.renderOrder=-5;world.add(wsky);
world.add(new T.HemisphereLight(0xfff5e4,0x7a7980,1.55));
const evening=new T.DirectionalLight(0xffdfac,2.18);
evening.position.set(22,26,-17);world.add(evening,evening.target);
Object.assign(evening.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:.5,far:94});
evening.shadow.camera.updateProjectionMatrix();evening.shadow.mapSize.set(1536,1536);evening.shadow.bias=-.00032;evening.shadow.normalBias=.034;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const skylight=new T.DirectionalLight(0xafdcff,1.04);skylight.position.set(-5,5,4);world.add(skylight);
function shadeModel(g){
 g.traverse(m=>{if(m.isMesh&&m.material?.isMeshPhongMaterial&&!m.material.transparent){m.castShadow=true;m.receiveShadow=true}})
}
const DUN={x:0,z:-52},LAKE=DH.lake,SPAWN=DH.zones[0],BOUND=DH.radius,edgeRadius=BOUND+22;
const biomes=['#758150','#396644','#90724b','#3c6659','#7b8284','#93704b','#675c78','#828d60','#95623a','#526775','#76825b','#665572'];
const turf=texture(512,(c,n)=>{
 c.fillStyle='#90938b';c.fillRect(0,0,n,n);
 for(let octave=0;octave<5;octave++){
  const k=4*2**octave,u=document.createElement('canvas');u.width=u.height=k;
  const v=u.getContext('2d');
  for(let j=0;j<k*k;j++){v.fillStyle=random()>.48?'#fffcec':'#141816';v.fillRect(j%k,Math.floor(j/k),1,1)}
  c.globalAlpha=.14;c.drawImage(u,0,0,n,n)
 }
 for(let j=0;j<39000;j++){
  const x=random()*n,y=random()*n,r=.5+random()*2;
  c.fillStyle=j%3?'#151e16':'#f8ebb9';c.globalAlpha=.1+random()*.36;
  c.beginPath();c.ellipse(x,y,r,r*.43,random()*PI,0,TAU);c.fill()
 }
});
turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.repeat.set(68,68);
const groundTex=texture(3072,(c,n)=>{
 const S_=n/(2*edgeRadius),X=x=>(x+edgeRadius)*S_;
 c.fillStyle='#536544';c.fillRect(0,0,n,n);
 function patch(x,z,r,from,to){
  const a=c.createRadialGradient(X(x),X(z),0,X(x),X(z),r*S_);
  a.addColorStop(0,from);a.addColorStop(1,to);c.fillStyle=a;
  c.fillRect(X(x-r),X(z-r),r*2*S_,r*2*S_)
 }
 for(const z of DH.zones)patch(z.x,z.z,78,biomes[z.i],'#49553500');
 for(let i=0;i<8500;i++){
  const x=(random()-.5)*edgeRadius*2,z=(random()-.5)*edgeRadius*2;
  patch(x,z,1+random()*9,i%2?'#c9ae5b4d':'#1a332753','#64723c00')
 }
 c.lineCap=c.lineJoin='round';
 function trailRoad(pts,width){
  for(const [size,col]of [[1.68,'#8c784036'],[1.35,'#96764170'],[1.1,'#af8b609e'],[.82,'#b99b70']]){
   c.strokeStyle=col;c.lineWidth=size*S_*width;c.beginPath();
   pts.forEach(([x,z],j)=>{if(!j)c.moveTo(X(x),X(z));else{const b=pts[j+1]||[x,z];c.quadraticCurveTo(X(x),X(z),X((x+b[0])/2),X((z+b[1])/2))}});
   c.stroke()
  }
 }
 const plaza=(z)=>{
  patch(z.x,z.z,10,'#bd9f76','#b3986500');
  for(let j=0;j<210;j++){
   const a=random()*TAU,r=random()**.6*6.5;
   c.fillStyle=j%3?'#745d432d':'#f4d09138';c.beginPath();
   c.ellipse(X(z.x+sin(a)*r),X(z.z+cos(a)*r),(.09+random()*.38)*S_,(.07+random()*.15)*S_,a,0,TAU);c.fill()
  }
 };
 trailRoad([[0,63],[0,44],[-4,31],[-2,20],[4,6],[0,-20],[0,-43]],4.5);
 patch(0,-52,25,'#534654','#59485300');patch(LAKE.x,LAKE.z,26,'#857050','#d7b06800');
 for(const z of DH.zones){
  const target=DH.camp(z),start=z.i>=7?DH.zones[[4,2,3,5,6][z.i-7]]:{x:0,z:10};
  const bend=z.i===4?[20,-22]:[(z.x+start.x)*.57,(z.z+start.z)*.43+10];
  trailRoad([[start.x,start.z],bend,[z.x*.88,z.z*.91],[z.x,z.z],[target.x,target.z]],3.6);
  plaza(z)
 }
 for(const o of DH.decorations)patch(o.x,o.z,o.s*(o.tree?3.6:1.9),'#131610c2','#1b240d00');
 for(let i=0;i<117000;i++){
  c.globalAlpha=.06+random()*.19;c.fillStyle=i%3?'#303126':'#ffe3ac';
  c.beginPath();c.ellipse(random()*n,random()*n,random()*9+1,random()*3+.65,random()*PI,0,TAU);c.fill()
 }
});
const earthMaterial=new T.MeshPhongMaterial({map:groundTex,bumpMap:turf,bumpScale:.105,shininess:3,specular:0x14150e});
earthMaterial.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
  'vec3 detail=texture2D(bumpMap,vBumpMapUv).rgb;',
  'vec2 warp=vec2(detail.r-.25,texture2D(bumpMap,vBumpMapUv.yx*.53).g-.25);',
  'diffuseColor.rgb*=texture2D(map, vMapUv + warp*.003).rgb*(.59+min(.98,detail.r*1.68));'
 ].join('\n'))
};
const land=mesh(world,new T.CircleGeometry(edgeRadius,160),earthMaterial);land.rotation.x=-PI/2;land.receiveShadow=true;
const waveMap=turf.clone();waveMap.repeat.set(5,13);waveMap.needsUpdate=true;
const water=new T.Mesh(new T.CircleGeometry(LAKE.r,96),new T.MeshPhongMaterial({color:0x367d85,bumpMap:waveMap,bumpScale:.11,shininess:65,specular:0xffeac2,transparent:true,opacity:.9}));
water.rotation.x=-PI/2;water.position.set(LAKE.x,.05,LAKE.z);world.add(water);
const solids=[{x:LAKE.x,z:LAKE.z,r:LAKE.r}],chunks=new Map();
function prop(x,z,rot=0){const k=Math.floor(x/48)+':'+Math.floor(z/48);if(!chunks.has(k))chunks.set(k,group(world));const g=group(chunks.get(k),x,0,z);g.rotation.y=rot;return g}
// Masmorra: muralha circular com portão ao sul.
const masonry=texture(512,(ctx,n)=>{
 ctx.fillStyle='#28222b';ctx.fillRect(0,0,n,n);
 for(let row=0;row<16;row++)for(let col=-1;col<6;col++){
  const x=(col+row%2*.5)*n/6,y=row*32,value=25+random()*12;
  ctx.fillStyle='hsl(255,7%,'+value+'%)';ctx.fillRect(x+1,y+1,n/6-2,30);
  ctx.fillStyle='#d7c7b51f';ctx.fillRect(x+1,y+1,n/6-2,2);
  ctx.fillStyle='#170f244d';ctx.fillRect(x+1,y+28,n/6-2,3);
 }
 for(let j=0;j<31000;j++){ctx.fillStyle=j%2?'#ffdfaa1c':'#0807152a';ctx.fillRect(random()*n,random()*n,random()*5,1+random()*4)}
});
const basalt=new T.MeshPhongMaterial({map:masonry,bumpMap:masonry,bumpScale:.168,shininess:3,specular:0x29232b});
for(let i=0;i<30;i++){
 const a=i*TAU/30;if(cos(a)>.93)continue;
 const x=DUN.x+sin(a)*14,z=DUN.z+cos(a)*14,g=prop(x,z,a);
 box(g,basalt,0,3,0,3.1,6,1.6);
 for(const y of [.21,.68,4.8,5.97])box(g,y===4.8?brass:0x726572,0,y,0,3.24,y===4.8?.084:.21,1.96);
 for(const s of both)box(g,0x716171,s*.9,6.52,0,.9,1,1.6);
 if(i%2){
  cyl(g,0x554e59,-1.42,3,-.85,.34,.55,6,10);
  for(const y of [.45,1,4.6,5.55])cyl(g,0xb18553,-1.42,y,-.85,.55,.58,.14,10)
 }else{
  box(g,0x802132,0,3.8,-.85,1.22,3.21,.089);
  for(const s of both)box(g,0xd5a55e,s*.55,3.8,-.905,.048,3.22,.038);
  box(g,0xe1bb78,0,3.99,-.918,.52,.52,.028,0,0,.785);
  box(g,0x8e2d37,0,3.99,-.945,.37,.37,.028,0,0,.785)
 }
 solids.push({x,z,r:1.6})
}
for(const s of both){const x=DUN.x+s*6,z=DUN.z+13.2,g=prop(x,z);tower(g,10,2);solids.push({x,z,r:2.6})}
{
 const g=prop(0,-52);
 const floor=mesh(g,new T.CircleGeometry(13.4,96),new T.MeshPhongMaterial({map:ground,bumpMap:ground,bumpScale:.046,shininess:7}),0,.015,0);floor.rotation.x=-PI/2;
 for(const s of both){
  const pillar=group(g,s*3,0,-3);
  cyl(pillar,basalt,0,1.29,0,.417,.616,2.55,10);
  for(const y of [.11,.32,.57,2.17,2.43])cyl(pillar,y===.32||y===2.17?brass:0x73636a,0,y,0,.657,.68,.144,10);
  cyl(pillar,0x533b33,0,2.67,0,.747,.429,.39,12);
  for(let i=-2;i<=2;i++)ball(pillar,fire,i*.162,2.942+random()*.16,random()*.31-.155,.214,.37+random()*.26,.192);
  glow(pillar,0,3.17,0,3.95,0xfd7628,.76);
  const arch=group(g,s*3.54,0,-11);
  cyl(arch,basalt,0,2.62,0,.513,.76,5.24);
  for(const y of [.57,.82,4.98,5.24])cyl(arch,brass,0,y,0,.822,.864,.134);
  sweep(arch,0x675360,[[0,5,0,.66],[-s*.659,6.57,0,.59],[-s*1.89,7.28,0,.525],[-s*3.56,8.18,0,.38]],10)
 }
 for(const r of [2.95,3.17,3.28])rim(g,brass,0,3.66,-10.78,r,.056,64);
 for(let i=0;i<28;i++)box(g,fire,3.08*sin(i*TAU/28),3.66+3.08*cos(i*TAU/28),-10.705,.118,.139,.077,0,0,.785-i*TAU/28)
}
// Rochas estratificadas no limite da mata.
for(let i=0;i<104;i++){
 const a=i*TAU/104,r=BOUND+14+random()*21,h=11+random()**2*42,g=prop(sin(a)*r,cos(a)*r);
 for(let j=0;j<4;j++){
  const m=ball(g,[0x54565c,0x616260,0x494d55,0x777273][j],j*4-8,-h*.22,random()*6,12+random()*7,h*(.8+random()*.4),11,0);
  m.rotation.z=(random()-.5)*.93
 }
}
const portal=new T.Mesh(new T.CircleGeometry(2.96,64),solid(0xff5a1c,{transparent:true,opacity:.75,depthWrite:false}));portal.position.set(DUN.x,3.66,DUN.z-10.85);world.add(portal);
glow(world,DUN.x,3.71,DUN.z-10.49,9.25,0xff6513,.61);
const PORTAL={x:DUN.x,z:DUN.z-1};

// ----- personagem e exploração -----
const walker=knightModel();world.add(walker.base);
const wcape=fabric(walker.cape,.814,1.365,capeTex);
const wshadow=new T.Mesh(new T.PlaneGeometry(2.4,1.65),solid(0x130c1c,{map:shadeTex,transparent:true,depthWrite:false,opacity:.85}));wshadow.rotation.x=-PI/2;world.add(wshadow);
const P={x:SPAWN.x,z:SPAWN.z,face:0,yaw:0,run:0,step:0,t:0,near:false};
let inWorld=false,wdrag=null;
function enterWorld(){
 mode='world';S=null;inWorld=true;P.vx=0;P.vz=0;clearInput();unlock();
 ui.innerHTML=vig+'<div id="goal"></div>'+toolsBar(round('bag','book','Mochila (I)')+round('worldPause','pause','Menu (Esc)'))+
  '<canvas id="mini" width="200" height="200" style="inset:auto 2.3% 4% auto;position:absolute"></canvas><div id="prompt" hidden>'+btn('dungeon','Entrar na masmorra (E)','main')+'</div>'+
  '<div class="guide" style="left:40%">'+key('WASD')+' Andar &nbsp; '+key('Shift')+' Correr &nbsp; '+key('I')+' Mochila &nbsp; Arraste para girar</div><div class="touch"><div id="stick"><i></i></div></div>';
}
function heroMotion(){
 const z=sin(P.step)*P.run,g=walker;
 g.base.position.set(P.x,0,P.z);g.base.rotation.y=P.face;wshadow.position.set(P.x,.03,P.z);
 g.chest.rotation.set(-P.run*.12,0,0);g.chest.position.y=.958+.015*sin(P.t*2.6)+.06*abs(z);
 g.legs[0].rotation.x=z*.83;g.legs[1].rotation.x=-z*.83;
 g.arms[0].rotation.set(-.18-z*.33,0,-.087);g.arms[1].rotation.set(-.186+z*.34,-.042,.051);
 g.shield.rotation.y=1.24;g.sword.rotation.set(-1.962,-1.143,0,'YXZ');
 wcape(P.t,min(1,P.run));
}
window.addEventListener('pointerdown',e=>{if(mode==='world'&&!e.target.closest('button,input,select,#stick,#chatBox,#betaHUD'))wdrag=[e.pointerId,e.clientX,P.yaw]});
window.addEventListener('pointermove',e=>{if(mode==='world'&&wdrag&&e.pointerId===wdrag[0]){P.yaw=wdrag[2]-(e.clientX-wdrag[1])*.007;P.dragUntil=P.t+4}});
for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,()=>wdrag=null);
const attrs=['Força','Destreza / Agilidade','Inteligência','Vitalidade','Constituição','Sabedoria'];
const oldEnter=enterWorld;enterWorld=function(){if(!C)return;oldEnter();$('prompt').remove();ui.insertAdjacentHTML('beforeend','<div id="betaHUD" style="position:absolute;bottom:2%;left:3%;right:3%;pointer-events:auto;text-align:center;background:#15101bd9;padding:10px;border:1px solid #b89562;border-radius:12px"><div id="betaStatus"></div><nav id="quickRPG" style="display:flex;justify-content:center;gap:8px;margin:8px 0">'+btn('betaBag','Inventário [I]')+btn('betaAttr','Atributos [C]')+btn('betaSkills','Habilidades [K]')+'</nav><div id="combatRow" style="display:flex;align-items:center;justify-content:space-between;gap:5px"><div id="hpOrb" style="background:#842b38;border-radius:50%;padding:18px"></div><div id="betaSkills" style="display:flex;flex-wrap:wrap;justify-content:center;gap:4px"></div><div id="mpOrb" style="background:#245d92;border-radius:50%;padding:18px"></div></div><progress id="betaXP" style="width:90%"></progress><div id="betaXPText"></div>'+'</div>');$('mini').style.inset='3% 2% auto auto';$('betaSkills').innerHTML=Array.from({length:8},(_,i)=>'<button data-act="skill:'+i+'" id="bs'+i+'" style="padding:5px;min-width:45px">'+(i+1)+'</button>').join('')};
// Original world renderer expects the portal prompt; keep a hidden compatibility node.
const betaEnter=enterWorld;enterWorld=function(){betaEnter();if(C&&mode==='world'&&!$('prompt'))ui.insertAdjacentHTML('beforeend','<div id="prompt" style="display:none"></div>')};

const gearIcons=['⛑','🛡','👖','🧤','🥾','⚔','🛡','📿','💍','💍','🧥'];
const escRPG=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let bagFilter='all',bagDetail='';
function betaPanel(kind){mode='wpause';clearInput();let html='',title={betaBag:'Equipamentos e inventário',betaAttr:'Atributos',betaSkills:'Habilidades',betaSub:'Subclasse'}[kind];
const stats=()=>attrs.map((a,i)=>'<div class="rpgstat"><span>'+a+'</span><b>'+C.attr[i]+'</b></div>').join('');
const tile=(it,i,eq=false)=>{let slot=eq?slots[i]:it?.slot, label=it?it.name+' | '+rarity[it.r]+' | Nv. '+it.l+' | Poder '+it.power:slot||'Espaço vazio';return '<button class="rpgslot '+(it?'filled':'rpgempty')+'" style="--rar:'+(it?betaColors[it.r]:'#555')+'" title="'+escRPG(label)+'" '+(it?'data-act="'+(eq?'inspecteq:':'inspect:')+i+'"':'disabled')+'><span class="rpgicon" style="color:'+(it?betaColors[it.r]:'#777')+'">'+(slot?gearIcons[slots.indexOf(slot)]:'·')+'</span>'+(eq?'<span>'+slot+'</span>':'')+'</button>'};
if(kind==='betaBag'){let entries=C.inv.map((it,i)=>({it,i})).filter(x=>bagFilter==='all'||String(x.it.r)===bagFilter);html='<div class="rpgbody"><section class="rpgpane"><h3>Personagem</h3><b>'+escRPG(C.name)+'</b><p>'+escRPG(C.sub||C.cls)+' • Nv. '+C.level+'</p>'+stats()+'<div class="rpgstat">Vida <b>'+maxHP()+'</b></div><div class="rpgstat">Mana <b>'+maxMP()+'</b></div></section><section class="rpgpane"><h3>Equipamentos</h3><div class="rpgportraitText">'+escRPG(C.sub||C.cls)+' • '+Object.values(C.eq).reduce((n,it)=>n+it.power,0)+' de poder</div><div class="rpggear">'+slots.map((slot,i)=>tile(C.eq[slot],i,true)).join('')+'</div></section><section class="rpgpane"><h3>Mochila · '+C.inv.length+'/60</h3><select id="rpgfilter" aria-label="Filtrar raridade"><option value="all">Todas as raridades</option>'+rarity.map((r,i)=>'<option value="'+i+'" '+(bagFilter===String(i)?'selected':'')+'>'+r+'</option>').join('')+'</select><div class="rpggrid" style="margin-top:10px">'+Array.from({length:60},(_,i)=>tile(entries[i]?.it,entries[i]?.i)).join('')+'</div><div class="rpgdetail">'+(bagDetail||'Selecione um item para ver os detalhes.')+'</div>'+btn('sortBag','Organizar')+'</section></div>'}
if(kind==='betaAttr')html='<div class="rpgfoot">Pontos disponíveis: <b>'+C.ap+'</b></div><div class="rpgskillgrid">'+attrs.map((a,i)=>'<div class="rpgskill"><strong>'+a+'</strong><span>'+C.attr[i]+'</span><input type="number" id="bulkattr'+i+'" min="1" max="'+Math.max(1,Math.min(C.ap,C.ap))+'" value="1" style="width:75px;pointer-events:auto" aria-label="Quantidade de pontos"><button data-act="attr:'+i+'" '+(C.ap?'':'disabled')+'>Aplicar pontos</button></div>').join('')+'</div><div class="rpgfoot">'+btn('resetAttr','Redefinir atributos')+'</div>';
ui.innerHTML=vig+'<div class="rpgwindow"><header class="rpghead"><strong>'+title+'</strong>'+btn('world','✕ Fechar')+'</header><nav class="rpgnav">'+btn('betaBag','Inventário')+btn('betaAttr','Atributos')+btn('betaSkills','Habilidades')+'</nav>'+html+'</div>';let f=$('rpgfilter');if(f)f.onchange=()=>{bagFilter=f.value;bagDetail='';betaPanel('betaBag')};}
let selectedMob=null,autoHunt=false,appearance='',lastSkill=0;
const eligible=m=>!!(C&&m&&!m.dead&&dist(m)<60&&C.level>=m.lv-7&&(!["boss","dragon"].includes(m.info?.kind)||C.level>=15)&&(!m.name.startsWith('Xerex')||C.level>=49));
const nearby=()=>mobs.filter(eligible).sort((a,b)=>dist(a)-dist(b));
const ray=new T.Raycaster(),cursor=new T.Vector2();
const ring=new T.Mesh(new T.RingGeometry(.85,1.04,40),new T.MeshBasicMaterial({color:0xffcc55,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));ring.rotation.x=-Math.PI/2;world.add(ring);ring.visible=false;
const extra=group(walker.chest),hand=group(walker.arms[1],.165,-.54,-.32),leftHand=group(walker.arms[0],-.165,-.54,-.32);
function clearParts(g){while(g.children.length)g.remove(g.children[0]);}
function mantle(p,color,rows,pattern=14){
 const count=56,positions=[],faces=[];
 rows.forEach(([y,r,depth,fold,offset=0],j)=>{
  for(let i=0;i<count;i++){
   const u=i*TAU/count,f=1+fold*sin(pattern*u+j*.19)+fold*.46*cos(6*u+.3);
   positions.push(r*sin(u)*f,y+(j?0:.025*cos(7*u)),offset+depth*cos(u)*f);
   if(j){
    const a=(j-1)*count+i,b=(j-1)*count+(i+1)%count;
    faces.push(a,b,a+count,b,b+count,a+count)
   }
  }
 });
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(faces);geometry.computeVertexNormals();
 return mesh(p,geometry,color)
}
function mysticLook(extra,hand,k){
 const nec=k==='Necromante',shade=nec?0x2c203f:0x263d67,edge=nec?0x906589:0x5272ac,tint=nec?0x83f5cf:0x81caff;
 mantle(extra,shade,[[-.87,.55,.48,.067,.04],[-.75,.54,.46,.069,.023],[-.35,.46,.411,.045],[.08,.361,.35,.022],[.25,.34,.33,.02]]);
 mantle(extra,edge,[[-.85,.559,.495,.067,.04],[-.79,.55,.49,.07,.038]]);
 for(const h of [-.75,-.86])mantle(extra,brass,[[h,.563,.51,.068,.042],[h+.018,.558,.506,.066,.041]]);
 mantle(extra,shade,[[.51,.461,.38,.034],[.62,.422,.354,.06],[.74,.326,.302,.033],[.81,.296,.281,.022]]);
 for(const s of both){
  sweep(extra,brass,[[.17*s,.05,-.329,.017],[.25*s,-.39,-.371,.014],[s*.31,-.8,-.407,.026]],7);
  sweep(hand,brass,[[0,1.02,0,.081],[s*.177,1.19,0,.056],[s*.199,1.39,0,.034],[s*.118,1.622,0,.004]],8)
 }
 sweep(hand,0x462917,[[0,-.54,0,.036],[0,-.24,0,.05],[0,.62,0,.043],[0,1.04,0,.073],[0,1.18,0,.039]],10);
 for(const h of [-.52,.02,.18,.9,1.04,1.102])cyl(hand,trimWood,0,h,0,.066,.071,.038);
 ball(hand,solid(tint),0,1.342,0,.096,.146,.096,2);glow(hand,0,1.36,0,.94,tint,.52);
 batch(extra);batch(hand);shadeModel(hand);shadeModel(extra)
}
const trimWood=0xb79158;
function classLook(){if(!C)return;let k=C.sub==='Necromante'?'Necromante':C.cls;if(k===appearance)return;appearance=k;clearParts(extra);clearParts(hand);clearParts(leftHand);walker.shield.visible=k==='Paladino';walker.sword.visible=k==='Guerreiro'||k==='Paladino';walker.helm.scale.setScalar(k==='Arqueiro'?.85:1);walker.chest.scale.set(k==='Guerreiro'?1.13:k==='Arqueiro'?.85:1,1,1);const col={Guerreiro:0x923a28,Arqueiro:0x315d38,Mago:0x334e9e,Paladino:0xe0b85a,Necromante:0x633180}[k];
if(k==='Arqueiro'){cyl(extra,col,0,.18,0,.31,.38,.65);cyl(extra,col,0,.98,0,.05,.32,.48);let pts=[];for(let j=0;j<=12;j++){let a=-1.2+j*.2;pts.push(new T.Vector3(0,Math.sin(a)*.95,-Math.cos(a)*.48));}const bow=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.045,6,false),new T.MeshStandardMaterial({color:0xb78a42}));leftHand.add(bow);bolt(leftHand,0xe9d5ac,pts[0].toArray(),pts[12].toArray(),.012,.012);}
else if(k==='Mago'||k==='Necromante'){mysticLook(extra,hand,k)}
else {for(const a of [-1,1])ball(extra,col,a*.43,.53,0,.25,.18,.25);if(k==='Paladino')box(extra,0xffe5a0,0,.36,-.33,.11,.48,.045);}}
function betaPose(){if(!C)return;classLook();if(attackAnim>0)castPose();ring.visible=mode==='world'&&eligible(selectedMob);if(ring.visible)ring.position.set(selectedMob.g.position.x,.055,selectedMob.g.position.z);}
const enter3=enterWorld;enterWorld=function(){enter3();if(C&&mode==='world'){ui.querySelector('#betaHUD').insertAdjacentHTML('beforeend','<button id="autoHunt" data-act="autoHunt">Caça automática: OFF</button>');classLook();}};
let clickStart=null;window.addEventListener('pointerdown',e=>{if(mode==='world'&&!e.target.closest('button,input,#betaHUD,#mini,#stick,#chatBox'))clickStart=[e.clientX,e.clientY];else clickStart=null;});window.addEventListener('pointerup',e=>{if(mode!=='world'||!clickStart)return;let d=Math.hypot(e.clientX-clickStart[0],e.clientY-clickStart[1]);clickStart=null;if(d>7)return;let rect=renderer.domElement.getBoundingClientRect();cursor.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(cursor,cam);let list=nearby();let hits=ray.intersectObjects(list.map(m=>m.g),true);for(const h of hits){if(h.object.isSprite)continue;let o=h.object;while(o){let m=list.find(m=>m.g===o);if(m){selectedMob=m;send({t:"auto",on:false});return}o=o.parent}}});
// Beta 0.4: equipment visuals and measured browser performance.
const gearShapes=['M12 38V20Q32 -2 52 20V38L43 49H21Z M18 29H46','M8 15L22 7L32 17L42 7L56 15L49 52H15Z','M17 8H47L52 55H36L32 30L28 55H12Z','M18 55L10 30L15 25L22 35V10H28V28H32V7H38V28H42V12H48V40L39 55Z','M18 8H42V38L54 46V55H12V43L18 35Z','M29 48L26 18L32 3L38 18L35 48L48 48V53H16V48Z','M8 12L32 5L56 12V32Q52 49 32 59Q12 49 8 32Z','M12 9Q2 48 32 51Q62 48 52 9 M24 43L32 34L40 43L32 57Z','M32 16A20 20 0 1 0 32 56A20 20 0 1 0 32 16 M22 12L32 3L42 12L32 22Z','M32 20A18 18 0 1 0 32 56A18 18 0 1 0 32 20 M18 8H46L40 22H24Z','M20 6H44L56 58L32 49L8 58Z'];
function gearArt(it){let i=slots.indexOf(it.slot),c=betaColors[it.r],v=1+it.l/100;return `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true"><path d="${gearShapes[i]}" fill="${c}" fill-opacity=".42" stroke="${c}" stroke-width="2"/><path d="M32 20L${24-it.r} 32L32 44L${40+it.r} 32Z" fill="${c}" opacity="${.3+it.r*.15}" transform="translate(${32*(1-v)} ${32*(1-v)}) scale(${v})"/></svg>`}
const gearRoot=group(walker.chest), gearHead=group(walker.helm), gearLimbs=[...walker.arms,...walker.legs].map(x=>group(x));let gearStamp='';
function updateGear(){if(!C)return;let stamp=JSON.stringify([C.cls,C.sub,C.eq]);if(stamp===gearStamp)return;gearStamp=stamp;[gearRoot,gearHead,...gearLimbs].forEach(g=>{g.traverse(o=>{if(o.isMesh){if(o.geometry!==cube&&!spheres.includes(o.geometry))o.geometry.dispose();if(o.material.isMeshStandardMaterial)o.material.dispose()}});clearParts(g)});const cls=C.sub==='Necromante'?'Necromante':C.cls;
const palette={Guerreiro:0x87352c,Arqueiro:0x285b43,Mago:0x314e99,Paladino:0xc4a45c,Necromante:0x54276f};
for(const it of Object.values(C.eq)){let r=it.r||0,c=parseInt(betaColors[r].replace('#','').padEnd(6,'f'),16),base=palette[cls],v=1+it.l/600+r*.018,trim=r>=3?0xffd27b:c;
const plate=(g,x,y,z,w,h,d)=>{box(g,base,x,y,z,w,h,d);box(g,trim,x,y,z-d*.53,w*.84,h*.12,d*.2)};
const gem=(g,x,y,z,size)=>{let m=new T.Mesh(new T.OctahedronGeometry(size),new T.MeshStandardMaterial({color:c,metalness:.55,roughness:.23,emissive:c,emissiveIntensity:r*.09}));m.position.set(x,y,z);g.add(m)};
switch(it.slot){case 'Capacete':ball(gearHead,base,0,.16,0,.30*v,.25,.29);box(gearHead,trim,0,.10,-.28,.43,.07,.06);for(let a of [-1,1]){plate(gearHead,a*.25,.01,-.03,.10,.25,.22);if(r>=2)cyl(gearHead,trim,a*.23,.37,0,0,.085,.27*v,5)}break;
case 'Peitoral':plate(gearRoot,0,.30,-.31,.61*v,.55,.16);gem(gearRoot,0,.40,-.43,.10*v);for(let a of [-1,1]){ball(gearRoot,base,a*.43,.53,0,.29*v,.20,.30);ball(gearRoot,trim,a*.46,.57,-.04,.23*v,.10,.25);if(r>=3)cyl(gearRoot,trim,a*.49,.80,0,0,.11,.32,5)}plate(gearRoot,0,-.02,-.30,.60,.13,.13);break;
case 'Calça':gearLimbs.slice(2).forEach(g=>{plate(g,0,-.18,-.13,.27*v,.34,.15);gem(g,0,-.38,-.22,.09)});break;
case 'Luvas':gearLimbs.slice(0,2).forEach(g=>{plate(g,0,-.40,-.17,.24*v,.29,.19);ball(g,trim,0,-.55,-.23,.15,.12,.13)});break;
case 'Botas':gearLimbs.slice(2).forEach(g=>{plate(g,0,-.57,-.13,.27*v,.31,.16);box(g,base,0,-.73,-.18,.28,.16,.39*v);box(g,trim,0,-.73,-.38,.25,.10,.07)});break;
case 'Capa':{let mesh=new T.Mesh(new T.CylinderGeometry(.29,.53*v,1.12,12,1,true,Math.PI*.12,Math.PI*.76),new T.MeshStandardMaterial({color:base,side:T.DoubleSide,roughness:.85}));mesh.position.set(0,-.04,.29);gearRoot.add(mesh);box(gearRoot,trim,0,.47,.40,.55,.09,.07);break;}
case 'Colar':gem(gearRoot,0,.57,-.42,.10);break;case 'Anel 1':case 'Anel 2':gem(gearLimbs[it.slot==='Anel 1'?0:1],0,-.54,-.38,.075);break;
case 'Arma principal':case 'Arma secundária':gem(gearLimbs[it.slot==='Arma principal'?1:0],0,-.54,-.32,.12*v);break;}}}
let preview=null,previewAngle=0;
function closePreview(){if(preview){preview.renderer.dispose();preview.renderer.forceContextLoss();preview=null;}}
function openPreview(){closePreview();let host=document.createElement('div');host.id='gearPreview';host.style.cssText='position:relative;overflow:hidden;isolation:isolate;height:285px;background:radial-gradient(ellipse,#303a52,#0a0d15);border:1px solid #9c7847;cursor:grab;touch-action:none';document.querySelector('.rpgportraitText').after(host);classLook();updateGear();let sc=new T.Scene(),model=walker.base.clone(true);model.position.set(0,0,0);model.rotation.set(0,0,0);const pivot=new T.Group();pivot.add(model);sc.add(pivot);model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);const center=bounds.getCenter(new T.Vector3());const extent=bounds.getSize(new T.Vector3());model.position.sub(center);const radius=Math.max(.5,extent.length()/2)*($('talents')?.78:1);sc.add(new T.HemisphereLight(0xffffff,0x776655,2));let light=new T.DirectionalLight(0xffe3bd,3);light.position.set(3,5,-4);sc.add(light);let camera=new T.PerspectiveCamera(36,1,0.1,30);camera.position.set(0,0,-6);camera.lookAt(0,0,0);try{let r=new T.WebGLRenderer({alpha:true,antialias:true});r.setPixelRatio(1);host.append(r.domElement);preview={renderer:r,host,sc,model:pivot,camera,radius};let drag=false;host.onpointerdown=e=>{drag=true;host.setPointerCapture(e.pointerId)};host.onpointermove=e=>{if(drag)previewAngle+=e.movementX*.015};host.onpointerup=host.onpointercancel=()=>drag=false;drawPreview()}catch(e){host.textContent='Prévia 3D indisponível neste navegador.'}}
function drawPreview(){if(!preview)return;let {host,renderer:r,model,camera,sc}=preview;if(!host.isConnected){closePreview();return}let w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;if(r.domElement.width!==w||r.domElement.height!==h){r.setSize(w,h);camera.aspect=w/h;const angle=Math.atan(Math.tan(Math.PI/10)*Math.min(1,camera.aspect));camera.position.set(0,0,-preview.radius/Math.sin(angle)*1.08);camera.far=100;camera.lookAt(0,0,0);camera.updateProjectionMatrix()}model.rotation.y=previewAngle;r.render(sc,camera)}
const panel4=betaPanel;betaPanel=function(k){closePreview();panel4(k);if(k==='betaBag'){for(let b of ui.querySelectorAll('.rpgslot.filled')){let [a,i]=b.dataset.act.split(':'),it=a==='inspecteq'?C.eq[slots[+i]]:C.inv[+i];if(it)b.querySelector('.rpgicon').innerHTML=gearArt(it)}openPreview();}};
let perfOn=localStorage.getItem('ocaso.perf')==='1',perf=document.createElement('div');perf.style.cssText='position:fixed;top:12px;left:12px;z-index:9999;background:#10151ee8;color:#e9d6ad;border:1px solid #a88755;padding:10px;font:12px monospace;white-space:pre-line;pointer-events:none';document.body.append(perf);let frames4=0,last4=performance.now();function togglePerf(){perfOn=!perfOn;localStorage.setItem('ocaso.perf',perfOn?'1':'0');perf.hidden=!perfOn}perf.hidden=!perfOn;
const dhLineup=group(scene);dhLineup.visible=false;
const dhUnits=['Guerreiro','Arqueiro','Mago','Paladino'].map((k,i)=>{
 const unit=knightModel();dhLineup.add(unit.base);const extra=group(unit.chest),hand=group(unit.arms[1],.165,-.54,-.32),leftHand=group(unit.arms[0],-.165,-.54,-.32);
clearParts(extra);clearParts(hand);clearParts(leftHand);unit.shield.visible=k==='Paladino';unit.sword.visible=k==='Guerreiro'||k==='Paladino';unit.helm.scale.setScalar(k==='Arqueiro'?.85:1);unit.chest.scale.set(k==='Guerreiro'?1.13:k==='Arqueiro'?.85:1,1,1);const col={Guerreiro:0x923a28,Arqueiro:0x315d38,Mago:0x334e9e,Paladino:0xe0b85a,Necromante:0x633180}[k];
if(k==='Arqueiro'){cyl(extra,col,0,.18,0,.31,.38,.65);cyl(extra,col,0,.98,0,.05,.32,.48);let pts=[];for(let j=0;j<=12;j++){let a=-1.2+j*.2;pts.push(new T.Vector3(0,Math.sin(a)*.95,-Math.cos(a)*.48));}const bow=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.045,6,false),new T.MeshStandardMaterial({color:0xb78a42}));leftHand.add(bow);bolt(leftHand,0xe9d5ac,pts[0].toArray(),pts[12].toArray(),.012,.012);}
else if(k==='Mago'||k==='Necromante'){mysticLook(extra,hand,k)}
else {for(const a of [-1,1])ball(extra,col,a*.43,.53,0,.25,.18,.25);if(k==='Paladino')box(extra,0xffe5a0,0,.36,-.33,.11,.48,.045);}
 const cloth=fabric(unit.cape,.814,1.365,capeTex);return {unit,cloth,k};
});
const dhPose=pose;pose=function(s,t){
 const active=!s&&mode==='menu'&&!!document.querySelector('.dhClasses');dhLineup.visible=active;
 if(!active){dhPose(s,t);return;}
 
 const a=.244;const right=new T.Vector3(Math.cos(a),0,-Math.sin(a));const forward=new T.Vector3(Math.sin(a),0,Math.cos(a));
 dhUnits.forEach(({unit,cloth,k},i)=>{const center=(dhUnits.length-1)/2,x=(i-center)*1.39+.79,z=8.1-Math.abs(i-center)*.34;unit.base.position.copy(right.clone().multiplyScalar(x).addScaledVector(forward,z));unit.base.rotation.y=a+Math.PI+(i-center)*.08;unit.chest.position.y=.96+.025*Math.sin(t*2+i);unit.arms[0].rotation.x=-.15+.035*Math.sin(t*1.5+i);unit.arms[1].rotation.x=-.18+.04*Math.sin(t*1.7+i);cloth(t+i,0);});
 const render=renderer.render;renderer.render=function(sc,ca){hero.base.visible=false;heroShade.visible=false;try{ca.updateMatrixWorld(true);ca.updateProjectionMatrix();const labels=document.querySelectorAll('.dhClasses span');dhUnits.forEach(({unit},i)=>{const label=labels[i];if(!label)return;const p=unit.base.getWorldPosition(new T.Vector3()).project(ca);label.style.left=((p.x+1)*50)+'%';});return render.call(this,sc,ca)}finally{hero.base.visible=true;heroShade.visible=true}};try{dhPose(s,t)}finally{renderer.render=render}
};
function bulkAmount(kind,i,limit){const n=Number(document.getElementById('bulk'+kind+i)?.value);return Number.isFinite(n)&&n>=1?Math.min(limit,Math.floor(n)):0;}
const castProfiles={
 Guerreiro:[[.55,1.8,.2,1.2,0,.4],[.8,1.1,1.1,2.5,1,2.5],[.45,2.5,.4,.2,2,.7],[.9,2.8,2.4,.2,3,.4],[.75,.8,2.1,1.5,4,0],[.65,.4,1.9,.1,5,0],[.85,2.4,1.5,1.8,6,1],[1.1,3,2.7,.7,7,1.4]],
 Arqueiro:[[.5,1.2,1.7,.5,2,.1],[.7,1.5,1.8,.7,6,.2],[.9,2.6,2.5,.2,7,0],[.65,1.9,1.5,.1,2,.5],[.75,1.3,1.9,1,0,.2],[.5,.6,.8,2,1,1.5],[.8,.9,2.2,.1,5,0],[1.1,2.4,2.1,1.8,3,1]],
 Mago:[[.65,2.1,.7,.4,2,.2],[.75,2.5,1.1,.2,0,.3],[.5,1.8,1.8,.8,6,0],[.85,2.2,2.2,1.2,3,.4],[.7,.8,2.5,.2,5,0],[.55,1.4,1.4,2,1,1],[1,2.8,2.5,1.5,4,1.2],[1.2,3,2.8,.1,7,0]],
 Paladino:[[.6,2.2,.8,1.1,0,.5],[.75,.5,2.5,.2,4,0],[.65,.4,2.2,.1,5,0],[.8,2.8,1.2,.2,6,.3],[.9,1.8,2.2,1.2,1,.4],[.85,2.5,2.4,.2,3,.2],[1,1.1,2.8,1.4,4,.1],[1.15,3,2.6,.7,7,.8]],
 Necromante:[[.6,2,.9,.6,2,.2],[.95,2.7,2.6,.2,7,0],[.8,1.6,2.1,.9,6,.4],[.75,1.3,2.5,1.5,0,.2],[.7,.7,2.2,.1,5,0],[.55,1.5,1.5,2,1,1.3],[1.1,2.9,2.8,1.2,4,.6],[1.2,3,2.4,1.8,3,1]]};
let castState=null,castFX=null;
const spellPool=new Map();function clearCastFX(){if(!castFX)return;world.remove(castFX);castFX=null;}
function startCast(id,m){clearCastFX();const i=id%8,advanced=id>=8;let k=advanced&&C.cls==='Mago'?'Necromante':C.cls,p=castProfiles[k][i];attackAnim=p[0];castState={p,i,x:m.g.position.x,z:m.g.position.z,sx:P.x,sz:P.z};let poolKey=k+id;if(spellPool.has(poolKey)){castFX=spellPool.get(poolKey);world.add(castFX);return}castFX=new T.Group();spellPool.set(poolKey,castFX);world.add(castFX);let color=({Guerreiro:0xff9a42,Arqueiro:0x7ee85c,Mago:0x67baff,Paladino:0xffdf83,Necromante:0xb65aff})[k];if(k==="Mago")color=[0xff7a32,0x7bdfff,0xc5a4ff,0x996eff,0x529aff,0x9de9ff,0xe2d7ff,0xff9547][i];if(advanced)color=({Guerreiro:0xff4e37,Arqueiro:0x81e7f5,Paladino:0xfff8c1,Necromante:0x8cffe1})[k];let type=p[4];for(let j=0;j<(type===7?9:type===4?12:type===6?3:1);j++){let geo=type===0?new T.TorusGeometry(.85,.055,6,24,Math.PI*1.4):type===1||type===3||type===4?new T.RingGeometry(.7,.85,32):type===5?new T.SphereGeometry(.9,12,8):type===2||type===6?new T.ConeGeometry(.12,.8,6):new T.OctahedronGeometry(.25);let mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.75,depthWrite:false,side:T.DoubleSide,wireframe:type===5});castFX.add(new T.Mesh(geo,mat));}}
function castPose(){if(!castState)return;let {p,i,x,z,sx,sz}=castState,t=1-attackAnim/p[0],q=Math.sin(Math.PI*t),a=walker.arms;let pulse=(i===1||i===6)?Math.sin(Math.PI*t*2)**2:q;a[1].rotation.set(-p[1]*pulse,.35*q,p[3]*q);a[0].rotation.set(-p[2]*q,-.3*q,-p[3]*q*.65);walker.chest.rotation.y=p[5]*q;walker.chest.rotation.x=(i===3?.35:-.12)*q;if(!castFX)return;let type=p[4];castFX.children.forEach((o,j)=>{let angle=j*2.399+t*5;o.material.opacity=.8*(1-t);o.position.set(x,1,z);o.rotation.set(0,0,0);o.scale.setScalar(1);if(type===2||type===6){o.position.set(sx+(x-sx)*t,1.3+j*.22,sz+(z-sz)*t);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(x-sx,0,z-sz).normalize());}else if(type===7){o.position.set(x+Math.cos(angle)*1.4,4*(1-t)+j*.15,z+Math.sin(angle)*1.4);o.rotation.y=angle;}else if(type===5){o.position.set(P.x,1.2,P.z);o.scale.setScalar(1+q*.5);}else if(type===0){o.position.set(P.x,1.2,P.z);o.rotation.set(Math.PI/2,0,angle);o.scale.setScalar(1+q*2);}else{o.position.set(type===1?P.x:x,.12+j*.12,type===1?P.z:z);o.rotation.x=-Math.PI/2;o.scale.setScalar(.5+t*(type===3?4:2)+j*.1);}});}
const castFrame=worldFrame;worldFrame=function(dt){castFrame(dt);if(attackAnim<=0||mode!=='world')clearCastFX();};
let motionDt=0;
const originalMotionFrame=worldFrame;
worldFrame=function(dt){motionDt=Math.min(.08,Math.max(0,dt));originalMotionFrame(dt);};
// Experimental 14: blend procedural poses for all original classes.
const pose09=betaPose;
let blend09=null;
betaPose=function(){
 pose09();
 if(!C||mode!=='world'){blend09=null;return;}
 const nodes=[walker.chest,...walker.arms,...walker.legs];
 if(!blend09)blend09=nodes.map(n=>n.quaternion.clone());
 const a=1-Math.exp(-motionDt*(attackAnim>0?22:15));
 nodes.forEach((n,i)=>{blend09[i].slerp(n.quaternion,a);n.quaternion.copy(blend09[i]);});
};
// The original diorama, class rigs, robes, weapon poses and armor remain the basis of the online world.
function pose(s,t){
 menuPose(t);breathe(t);hero.base.visible=heroShade.visible=false;
 let f=max(41,2*Math.atan(.611/aspect)*180/PI);
 aim(sin(.244)*15.32,2.68,cos(.244)*15.32,.244,.095,f,aspect>1.05?-.134:0);
 renderer.render(scene,cam)
}
const landscape=group(world),cryptScene=group(world),towns=[],minerals=[],mapLabels=[],telegraphs=[];
const ripples=Array.from({length:13},(_,i)=>{
 const g=mesh(world,new T.RingGeometry(.965,1,32,1,.3,1.56),solid(0xb0f5ff,{transparent:true,opacity:.29,depthWrite:false}),LAKE.x+sin(i*2.4)*9,.072,LAKE.z+cos(i*2.4)*9);
 g.rotation.x=-PI/2;return g
});
for(const o of [...world.children])if(![wsky,walker.base,wshadow,ring,landscape,cryptScene].includes(o)&&!o.isLight)landscape.add(o);
const labels=document.createElement('div');labels.id='overhead';root.append(labels);
const posV=new T.Vector3();
function label(txt,cls=''){
 const el=document.createElement('div');el.className='tag '+cls;el.textContent=txt;labels.append(el);return el
}
function project(el,pos,y){
 posV.set(pos.x,y,pos.z).project(cam);
 el.hidden=posV.z<0||posV.z>1||abs(posV.x)>1.05||abs(posV.y)>1.1;
 if(!el.hidden)el.style.transform='translate('+Math.round((1+posV.x)*W*.5)+'px,'+Math.round((1-posV.y)*H*.5)+'px) translate(-50%,-100%)'
}
const stone=0x655863,trimGold=0xb49363;
function floorRing(parent,x,z,r,color,opacity=.75){
 const m=mesh(parent,new T.RingGeometry(r*.96,r,60),solid(color,{transparent:true,opacity,depthWrite:false}),x,.068,z);m.rotation.x=-PI/2;return m
}
function lantern(g,x,z){
 const p=group(g,x,0,z);
 cyl(p,0x473122,0,.94,0,.054,.109,1.88,9);
 for(const y of [.12,.29,1.64,1.83,2.32])cyl(p,trimGold,0,y,0,.128,.153,.058,10);
 cyl(p,0x43362c,0,1.895,0,.23,.132,.13,8);
 cyl(p,0x483530,0,2.415,0,.026,.28,.19,8);
 for(const s of both)for(const v of both)bolt(p,brass,[.13*s,1.93,.13*v],[.154*s,2.34,.154*v],.019);
 ball(p,fire,0,2.13,0,.137,.207,.137);glow(p,0,2.18,0,2.05,0xff9e42,.64);flatten(p)
}
function person(g,x,z,color){
 const b=group(g,x,0,z),skin=0xc18a69,hair=0x402820,cream=0xe0d0a8;
 b.rotation.y=-.42;
 mantle(b,color,[[.071,.454,.392,.09],[.18,.425,.37,.082],[.594,.332,.29,.063],[.975,.25,.216,.043],[1.18,.297,.22,.034],[1.346,.31,.211,.028],[1.45,.166,.142,.018]]);
 mantle(b,trimGold,[[.119,.462,.398,.079],[.15,.458,.394,.084]]);
 mantle(b,0x593224,[[.924,.278,.242,.028],[1.01,.271,.237,.028]]);
 mantle(b,cream,[[1.326,.355,.252,.064],[1.42,.27,.23,.033],[1.49,.171,.17,.022]]);
 box(b,trimGold,0,.978,.241,.138,.103,.047);
 ball(b,skin,0,1.473,0,.097,.12,.105);
 ball(b,hair,0,1.714,-.057,.222,.272,.219,2);
 ball(b,skin,0,1.676,.051,.17,.218,.177,2);
 ball(b,skin,0,1.645,.222,.027,.036,.031);
 ball(b,0x8f4c44,0,1.582,.204,.049,.013,.013);
 for(const s of both){
  ball(b,0x372630,.071*s,1.692,.211,.022,.017,.012);
  bolt(b,hair,[.032*s,1.744,.212],[.115*s,1.744,.182],.012,.009);
  sweep(b,hair,[[.02*s,1.91,.059,.073],[.138*s,1.837,.134,.068],[.189*s,1.637,.069,.068],[.176*s,1.48,.142,.044],[.25*s,1.29,.197,.019]],11);
  ball(b,trimGold,.187*s,1.581,.142,.02,.051,.018);
  const hx=s>0?.406:-.131,hy=s>0?1.204:1.023,hz=.28;
  sweep(b,color,[[.246*s,1.344,.02,.093],[.302*s,1.274,.046,.114],[.344*s,1.02,.112,.085],[hx,hy,hz,.106]],13);
  ball(b,skin,hx,hy,hz+.05,.057,.071,.059);
  sweep(b,trimGold,[[.149*s,1.373,.224,.012],[0,1.237,.241,.012]],6);
  bolt(b,brass,[.406,1.63,.32],[.406+.107*s,1.849,.32],.036,.007)
 }
 ball(b,0x5b9e95,0,1.24,.247,.049,.064,.025);
 cyl(b,0x533622,.406,.86,.32,.029,.04,1.72,10);ball(b,fire,.406,1.807,.32,.051,.08,.051);
 glow(b,.406,1.81,.32,.46,0xffda86,.45);
 flatten(b);return b
}
function harvestArt(cr,i){
 const plant=[0,1,3,8].includes(i);
 if(plant){
  for(let j=0;j<13;j++){
   const a=2.399*j,r=.27+.17*sin(j*3.05);
   const tip=[r*sin(a),.45+.14*cos(j*3.17),r*cos(a)];
   sweep(cr,j%2?0x4b794a:0x6da05b,[[.06*sin(a),.02,.06*cos(a),.018],[tip[0]*.72,.31,tip[2]*.73,.085,.032],[...tip,.003]],6);
   if(j%3)continue;
   bolt(cr,0x43713d,[0,.02,0],[tip[0]*.8,.63,tip[2]*.75],.017);
   for(let k=0;k<5;k++)ball(cr,i===3?0xb2bcff:i===8?0xea7971:0xffda7a,tip[0]*.8+.07*sin(k*TAU/5),.637,tip[2]*.75+.07*cos(k*TAU/5),.06,.045,.06,0)
  }
 }else{
  for(let j=-2;j<=2;j++){
   ball(cr,0x67665d,j*.143,.145,j%2*.112,.213,.209,.23,0);
   const crystal=cyl(cr,i%2?0x7dbfae:0x99cbd5,j*.17,.412,0,.075,.132,.81-abs(j)*.186,6);crystal.rotation.z=-j*.201
  }
 }
 floorRing(cr,0,0,.58,0x80e8ba,.55);glow(cr,0,.51,0,1.47,0x5ffee0,.44);
 const shard=mesh(cr,new T.OctahedronGeometry(.091),solid(0xa5ffe3),0,1.159,0);shard.scale.y=1.63;
 flatten(cr);shadeModel(cr)
}
for(const z of DH.zones){
 const g=group(landscape,z.x,0,z.z);towns.push(g);
 floorRing(g,0,0,6,0xffd78c,.32);floorRing(g,0,0,5.85,0xffd78c,.16);
 person(g,1.7,-1.6,[0x884037,0x42665a,0x405d88,0x436d6b,0x78688b,0x963f45,0x4f304f,0x35525f,0x762d34,0x374665,0x92673d,0x573464][z.i]);
 mapLabels.push([label('◆  '+z.npc+'  ·  '+z.name,'npc'),{x:z.x+1.7,z:z.z-1.6},2.7]);
 for(const side of both){
  const b=group(g,side*8.5,0,3.3);
  for(const s of both){box(b,0x463228,s*1.65,1.26,0,.13,2.6,.13);box(b,0x463228,s*1.65,1.26,2,.13,2.6,.13)}
  box(b,0x765035,0,.53,.55,3.4,1.07,.92);box(b,trimGold,0,1.05,.55,3.6,.09,1.08);
  for(let j=-3;j<=3;j++)box(b,j%2?0xc0a16b:side===1?0x904438:0x27525d,j*.57,2.58,.98,.58,.135,3.23,-.18);
  for(let j=0;j<9;j++)ball(b,j%3?0xa93229:0xe2b14b,(j-4)*.345,1.22,.55,.17,.16,.2,0);
  lantern(g,side*4.6,-3.8);flatten(b)
 }
 for(let i=0;i<3;i++){
  let v=DH.node(z,i),cr=group(landscape,v.x,0,v.z);
  harvestArt(cr,z.i);
minerals.push({g:cr,k:z.i+':'+i})
 }
}
const gateModel=group(landscape,DH.gate.x,0,DH.gate.z);
person(gateModel,0,0,0x613a79);floorRing(gateModel,0,0,2,0xc1a9ff);glow(gateModel,0,1.8,0,3,0x966cff,.55);
mapLabels.push([label('✦  Vigia da Cripta · 15+','npc'),DH.gate,2.8]);
mapLabels.push([label('Kaeldris · 15+','npc'),DH.portal,9]);
for(const c of chunks.values()){fuse(c);shadeModel(c)}
for(const c of [...towns,walker.base,cryptScene])shadeModel(c);
const forest=new Map();
for(const o of DH.decorations){
 let k=Math.floor(o.x/36)+':'+Math.floor(o.z/36);
 if(!forest.has(k))forest.set(k,[]);forest.get(k).push(o)
}
const tilePool=new Map(),dummy=new T.Object3D(),hue=new T.Color();
function floraRandom(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
const bough=texture(256,(ctx,size)=>{
 const pr=floraRandom(177);ctx.lineCap='round';
 for(let n=0;n<26;n++){
  const x=128+(pr()-.5)*222,y=12+pr()*176;
  ctx.strokeStyle='#665443';ctx.lineWidth=1+pr()*2;ctx.beginPath();ctx.moveTo(129,238);ctx.quadraticCurveTo(118+(x-128)*.5,148,x,y);ctx.stroke();
  for(let j=0;j<45;j++){
   const u=pr(),cx=128+(x-128)*u+(pr()-.5)*47,cy=202+(y-202)*u+(pr()-.5)*48;
   const lum=Math.floor(44+u*28+pr()*25);
   ctx.fillStyle='hsl(60,12%,'+lum+'%)';ctx.beginPath();ctx.ellipse(cx,cy,3+pr()*8,1+pr()*3,(pr()-.5)*PI,0,TAU);ctx.fill()
  }
 }
});
const leafMat=new T.MeshPhongMaterial({map:bough,alphaTest:.38,side:T.DoubleSide,shininess:4,specular:0x131710});
const canopy=(()=>{
 const pr=floraRandom(897),v=[],uv=[];
 for(let i=0;i<27;i++){
  const a=i*2.4,y=i/27,r=Math.sqrt(1-(y*2-1)**2),x=r*cos(a),z=r*sin(a),h=.43+pr()*.28,s=.41+pr()*.37;
  const corners=[[-s,0],[s,0],[s,1],[-s,1]].map(([w,t])=>[x*(.4+t*.67)+sin(a)*w,y*1.45-.89+t*h,z*(.4+t*.67)-cos(a)*w]);
  for(const j of [0,1,2,0,2,3]){v.push(...corners[j]);uv.push(+(j===1||j===2),+(j>1))}
 }
 const geometry=geo(v,uv),n=geometry.attributes.normal;
 for(let i=0;i<v.length;i+=3){const normal=V(v[i],.5+v[i+1],v[i+2]).normalize();n.setXYZ(i/3,normal.x,normal.y,normal.z)}
 return geometry
})();
const woodGeo=(()=>{
 const root=group(world),pr=floraRandom(344);
 sweep(root,0xffffff,[[0,-.1,0,.46],[0,.6,0,.28],[.1,2,0,.2],[-.1,3.4,.1,.142],[.27,5.8,0,.034]],9);
 for(let j=0;j<7;j++){
  const x=cos(j*2.4),z=sin(j*2.4),y=1.6+pr()*1.9;
  sweep(root,0xffffff,[[.05,y,0,.132],[x*.74,y+.56,z*.67,.093],[x*1.48,y+1.57,z*1.38,.019]],6);
  bolt(root,0xffffff,[x*.13,.68,z*.13],[x*.84,0,z*.77],.142,.04,5)
 }
 batch(root);root.removeFromParent();return root.children[0].geometry
})();
const grassMat=new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:1,specular:0x161613});
const tuft=(()=>{
 const v=[],pr=floraRandom(123),colors=[];
 for(let i=0;i<18;i++){
  const a=i*2.4,x=pr()*.5-.25,z=pr()*.5-.25,h=.17+pr()*.29,w=.014+pr()*.019;
  v.push(x-cos(a)*w,0,z-sin(a)*w,x+cos(a)*w,0,z+sin(a)*w,x+sin(a)*h*.48,h,z+cos(a)*h*.48);
  colors.push(.26,.29,.19,.41,.44,.26,1,1,.87)
 }
 const m=geo(v);m.setAttribute('color',new T.Float32BufferAttribute(colors,3));return m
})();
const barkMat=new T.MeshPhongMaterial({shininess:3,specular:0x1d1b17,side:T.DoubleSide});
function buildTrees(k,list){
 const g=group(landscape),trees=list.filter(o=>o.tree),rocks=list.filter(o=>!o.tree),pr=floraRandom(Math.floor((list[0].x+333)*2173));
 function layer(geo,objects,mat,settings,cast=true){
  if(!objects.length)return;
  const inst=new T.InstancedMesh(geo,mat,objects.length);
  objects.forEach((o,i)=>{
   const [x,y,z,w,h,col,rot=0,tilt=0,depth=w]=settings(o,i);
   dummy.position.set(x,y,z);dummy.rotation.set(tilt,rot,0);dummy.scale.set(w,h,depth);dummy.updateMatrix();
   inst.setMatrixAt(i,dummy.matrix);inst.setColorAt(i,hue.setHex(col))
  });
  inst.castShadow=cast;inst.receiveShadow=true;inst.computeBoundingSphere();g.add(inst)
 }
 layer(woodGeo,trees,barkMat,o=>[o.x,0,o.z,o.s,o.s,0x5e4633,o.x*73]);
 const crowns=[];
 for(const o of trees){
  const tint=[0x657b3a,0x4e733f,0x6c7d3a,0xa26b33,0x456143,0x3c654d,0x75853b][Math.floor(pr()*7)];
  for(let j=0;j<5;j++){
   const a=j*2.4+o.x,off=j?1.21:0;
   crowns.push([o.x+cos(a)*off*o.s,o.s*(j?3.4+pr()*1.4:5.34),o.z+sin(a)*off*o.s,(1.54+pr()*.46)*o.s,(1.32+pr()*.73)*o.s,tint,a,pr()*.45])
  }
 }
 layer(canopy,crowns,leafMat,o=>o);
 layer(spheres[0],rocks,barkMat,o=>[o.x,o.s*.24,o.z,o.s,.76*o.s,0x746f65,o.x,.32,o.s*.8]);
 const tufts=[];
 for(const o of list)for(let i=0;i<18;i++){const a=pr()*TAU,r=.51+pr()*1.97;tufts.push([o.x+sin(a)*r,0,o.z+cos(a)*r,1,pr()+.48,0x9caa5e,a])}
 layer(tuft,tufts,grassMat,o=>o,false);
 tilePool.set(k,g);return g
}
const meadow=group(landscape);
const fieldGrass=new T.InstancedMesh(tuft,grassMat,5400),fieldFlowers=new T.InstancedMesh(spheres[0],barkMat,960);
fieldGrass.receiveShadow=true;meadow.add(fieldGrass,fieldFlowers);
let meadowKey='';
function updateMeadow(){
 const dx=Math.round(P.x/12),dz=Math.round(P.z/12),stamp=dx+':'+dz+':'+config.preset;
 if(meadowKey===stamp)return;meadowKey=stamp;
 const n=[6,14,23,28][config.preset];let a=0,b=0;
 for(let x=dx-3;x<=dx+3;x++)for(let z=dz-3;z<=dz+3;z++){
  const pr=floraRandom(x*7511+z*83+32);
  for(let patch=0;patch<n;patch++){
   const px=x*12+pr()*12-6,pz=z*12+pr()*12-6,location={x:px,z:pz};
   const village=DH.zone(location),dist=DH.distance(location,village);
   if(dist<6.45||DH.distance(location,LAKE)<LAKE.r||DH.distance(location,DUN)<16||abs(px)<2.3&&pz<62)continue;
   const scale=.46+pr()*.83,flower=pr()<.095?pr()<.63?0xf1c658:0xd2b9ff:0;
   for(let j=0;j<4;j++){
    const u=px+pr()*1.7-1,v=pz+pr()*1.7-1,s=scale*(.64+pr()*.6);
    dummy.position.set(u,.012,v);dummy.rotation.set(0,pr()*TAU,0);dummy.scale.setScalar(s);dummy.updateMatrix();
    if(a<5400){fieldGrass.setMatrixAt(a,dummy.matrix);fieldGrass.setColorAt(a++,hue.setHex(j%2?0x9ba449:0xb5b45b))}
    if(flower&&b<960){
     dummy.position.y=s*.34;dummy.scale.set(.051,.036,.049);dummy.updateMatrix();
     fieldFlowers.setMatrixAt(b,dummy.matrix);fieldFlowers.setColorAt(b++,hue.setHex(flower))
    }
   }
  }
 }
 for(const [m,n]of [[fieldGrass,a],[fieldFlowers,b]]){
  m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere()
 }
}
function scenery(){
 if(!state.realm)updateMeadow();
 let ranges=[39,56,78,102],limit=ranges[config.preset];
 for(const [k,v]of forest){
  const [x,z]=k.split(':').map(Number),dist=Math.hypot(P.x-36*x-18,P.z-36*z-18);
  if(dist>limit+23){if(tilePool.has(k))tilePool.get(k).visible=false;continue}
  const g=tilePool.get(k)||buildTrees(k,v);g.visible=true;
  g.children.at(-1).visible=dist<limit*.7
 }
 for(const [k,c]of chunks){const [x,z]=k.split(':').map(Number);c.visible=Math.hypot(P.x-x*48-24,P.z-z*48-24)<limit+38}
 towns.forEach((g,i)=>g.visible=DH.distance(P,DH.zones[i])<limit);
 for(const o of minerals)o.g.visible=DH.distance(o.g.position,P)<limit&&!(C.gather[o.k]>state.time);
}
const floorMat=new T.MeshPhongMaterial({map:masonry,bumpMap:masonry,bumpScale:.06,color:0x9898aa,shininess:3}),sigils=[];
for(let i=0;i<4;i++){
 const g=group(cryptScene,0,0,-i*26);
 box(g,floorMat,0,-.28,0,22,.53,21);box(g,stone,0,-.26,-13,5.8,.48,6);
 for(let j=-5;j<=5;j++){box(g,0x292a39,j*2,.001,0,.032,.013,21);box(g,0x292a39,0,.001,j*2,22,.013,.031)}
 for(let s of both){
  box(g,basalt,10.8*s,2,0,1.4,4,21);
  for(let j=-2;j<=2;j++){box(g,0x65586f,s*10,2.45,4.45*j,1.05,5,1.05);box(g,brass,10*s,3.88,j*4.45,1.17,.14,1.17)}
  for(let e of both){box(g,basalt,s*6.8,1.1,e*10,8.2,2.3,.77);lantern(g,s*3.25,e*9.2)}
 }
 const seal=group(g);floorRing(seal,0,0,2.9,0xffd891);floorRing(seal,0,0,2.5,0xffd891);
 if(i===3){box(seal,brass,0,.51,0,1.8,1,1.24);box(seal,0x713817,0,.52,0,1.6,.75,1.27)}
 glow(seal,0,.5,0,4,0xffd988,.87);sigils.push(seal);batch(g)
}
const runes=[-7,7].map(x=>{
 const g=group(cryptScene,x,0,-30);
 floorRing(g,0,0,1.22,0x7be7ff);mesh(g,new T.OctahedronGeometry(.57),solid(0x80eeff),0,1.25,0);glow(g,0,1.25,0,3,0x63caef,.9);return g
});
cryptScene.visible=false;
const spirits=new Map();
function imprint(cls){
 if(spirits.has(cls))return spirits.get(cls).clone(true);
 const root=new T.Group(),glimmer=DH.discipline[cls].color;
 const haze=solid(glimmer,{transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending});
 const aura=solid(glimmer,{transparent:true,opacity:.76,depthWrite:false});
 const edge=solid(0xfff8e5,{transparent:true,opacity:.78,depthWrite:false});
 function pinion(parent,s,lower=false){
  const feather=group(parent,s*.12,lower?1.18:1.44,.26);
  feather.name=lower?'oathLower':'oathUpper';
  const dir=lower?-.73:1,len=lower?.81:1;
  for(let i=0;i<15;i++){
   const t=i/14,x=s*len*(1.94-.92*t),y=dir*(1.49-1.79*t)*len;
   const color=i%4===0?edge:i%2===0?aura:haze;
   sweep(feather,color,[[s*.11,0,0,.045],[s*.52*len,dir*.38*len,.06,.096,.052],[x*.74,y*.51+.21*dir,.24+t*.15,.104,.038],[x,y,.51+t*.15,.005]],7);
   if(i%3===0)bolt(feather,edge,[x*.66,y*.45+.23*dir,.26],[x,y,.53+t*.15],.018,.002,5)
  }
  sweep(feather,edge,[[0,0,0,.038],[s*.42*len,dir*.41*len,.03,.06],[s*1.09*len,dir*.79*len,.12,.053],[s*1.79*len,dir*1.39*len,.43,.005]],7);
  return feather
 }
 if(cls==='Paladino'){
  for(const s of both){pinion(root,s);pinion(root,s,true)}
  const crown=rim(root,edge,0,2.52,0,.415,.024);crown.rotation.x=PI/2
 }else if(cls==='Arqueiro'){
  const bird=group(root,-.86,2.27,.14);bird.scale.setScalar(.5);bird.name='guardian';
  ball(bird,aura,0,.1,0,.21,.26,.55,2);ball(bird,edge,0,.25,-.45,.19,.194,.21);
  bolt(bird,solid(0xffd486),[0,.2,-.57],[0,.106,-.829],.116,.008);
  for(const s of both){const wing=pinion(bird,s);wing.position.y=.19;wing.position.z=-.09;wing.rotation.z=-s*.34}
  for(let j=-2;j<=2;j++)bolt(bird,aura,[0,.1,.3],[j*.18,-.19,1.18],.15,.026)
 }else if(cls==='Guerreiro'){
  const spirit=group(root,-1.16,.07,.54);spirit.name='guardian';beastRig(spirit);spirit.scale.setScalar(1.13);
  spirit.traverse(o=>{if(o.isMesh&&o.material.isMeshPhongMaterial)o.material=haze});
  for(let s of both)ball(spirit,edge,s*.13,1.27,-1.14,.038,.033,.027)
 }else{
  const spirit=group(root,.05,.42,.87);spirit.name='guardian';
  mantle(spirit,haze,[[.21,.72,.37,.09],[1.12,.4,.23,.07],[1.57,.63,.36,.04],[1.9,.32,.28,.04]]);
  ball(spirit,haze,0,2.08,0,.339,.416,.31,2);
  for(let s of both){
   ball(spirit,edge,s*.123,2.08,-.309,.085,.032,.025);
   sweep(spirit,haze,[[s*.48,1.73,0,.217],[s*.91,1.26,.021,.151],[s*1.06,1.44,-.34,.096]],9);
   ball(spirit,aura,s*1.064,1.52,-.354,.117,.117,.117);
   glow(spirit,s*1.06,1.52,-.369,.74,0x86ebff,.69)
  }
  for(let j=0;j<3;j++)rim(spirit,aura,0,2.06,.214,.55+j*.12,.016,40).rotation.z=j*.65
 }
 spirits.set(cls,root);return root.clone(true)
}
function spiritFor(a,c){
 const id=c.awake?c.cls:'';
 if((a.spiritType||'')===id)return;
 if(a.spirit)a.spirit.removeFromParent();a.spiritType=id;a.spirit=null;a.feathers=[];
 if(!id)return;
 const rig=a.spirit=imprint(id);a.g.add(rig);a.guardian=rig.getObjectByName('guardian');
 if(a.guardian)a.baseY=a.guardian.position.y;
 rig.traverse(o=>{if(o.name==='oathUpper'||o.name==='oathLower')a.feathers.push([o,o.rotation.z])})
}
function spiritMotion(a,t){
 if(!a.spirit)return;
 if(a.guardian)a.guardian.position.y=a.baseY+.079*sin(2.65*t);
 for(const [o,rest]of a.feathers){const s=Math.sign(o.position.x);o.rotation.z=rest+s*.104*sin(2.6*t+(o.name==='oathLower'?1:0));o.rotation.y=-s*(.068+.16*sin(2.6*t))}
}
const cachedModels=new Map(),freeActors=new Map(),actors=new Map(),mobs=[];
function animateBone(actor,data,id){
 const r=actor.rig,t=P.t,walk=data.walk?sin(t*(r.tail?13:11)+id):.035*sin(t*2.5+id);
 if(r.tail){
  r.tail.rotation.y=.3*sin(t*3+id);r.legs.forEach((o,i)=>o.rotation.x=(i===1||i===2?1:-1)*walk*.56);
  r.head.rotation.x=.09*sin(t*2+id)+.12*abs(walk);return
 }
 const hit=sin(PI*(data.swing||0)/.42);
 r.legs[0].rotation.x=walk*.62;r.legs[1].rotation.x=-walk*.62;
 r.arms[0].rotation.x=-.24-walk*.39;r.arms[1].rotation.x=-.28+walk*.39+hit*1.65;
 r.spine.rotation.y=walk*.13-hit*.46;r.spine.rotation.x=-.085-.19*hit;
 r.head.rotation.y=sin(t*1.65+id)*.13
}
function beastRig(g){
 const fur=0x695a51,grey=0x423c40,white=0xbbab92,legs=[];
 sweep(g,fur,[[0,.8,.78,.07],[0,.82,.52,.31,.34],[0,.84,.14,.252,.28],[0,.9,-.28,.34,.415],[0,.97,-.56,.3,.4],[0,1.21,-.78,.25,.27]],13);
 sweep(g,grey,[[0,.94,.56,.1],[0,1.08,.31,.19,.068],[0,1.23,-.32,.26,.11],[0,1.35,-.76,.17,.1]],12);
 const tail=group(g,0,.91,.62);
 sweep(tail,grey,[[0,0,0,.09],[0,-.07,.23,.12],[0,-.24,.44,.157],[0,-.42,.74,.1],[0,-.4,.92,.008]],10);
 for(const s of both){
  const fore=group(g,.197*s,.88,-.41),hind=group(g,.195*s,.8,.49);legs.push(fore,hind);
  sweep(fore,fur,[[0,.13,0,.105],[0,-.14,0,.147],[0,-.41,.08,.075],[0,-.74,-.03,.052],[0,-.82,-.05,.061]],10);
  sweep(hind,fur,[[0,.18,0,.11],[0,-.06,-.04,.176],[0,-.28,-.085,.11],[0,-.49,.14,.065],[0,-.73,.087,.045]],10);
  ball(fore,grey,0,-.8,-.112,.103,.083,.15);ball(hind,grey,0,-.73,.033,.093,.071,.14);
  for(let i=0;i<6;i++)sweep(g,i%3?fur:white,[[.22*s,1.21-i*.054,-.65,.084],[.32*s,1.08-i*.075,-.42,.083],[.37*s,.98-i*.089,-.33,.005]],6)
 }
 const head=group(g,0,1.2,-.78);
 ball(head,fur,0,.05,-.1,.256,.258,.293,2);
 sweep(head,white,[[0,.02,-.12,.178],[0,-.041,-.295,.143,.1],[0,-.064,-.496,.098,.068]],12);
 ball(head,0x201b1d,0,-.029,-.492,.099,.063,.074);
 for(const s of both){
  sweep(head,grey,[[s*.145,.134,0,.127,.089],[s*.18,.276,.021,.089,.057],[s*.2,.456,.04,.004]],9);
  ball(head,0x19161a,s*.13,.073,-.321,.057,.044,.047);
  ball(head,fire,s*.128,.071,-.358,.027,.022,.016);
  bolt(head,grey,[s*.06,.116,-.34],[s*.202,.156,-.24],.039,.026)
 }
 flatten(g);return {tail,legs,head}
}
function undeadRig(g,allied){
 const ivory=allied?0xdecfb2:0xd3c3aa,shadow=0x37283c,leather=0x523937,metal=allied?0x367568:0x6e4b47;
 const legs=[],arms=[],spine=group(g,0,.815,0),head=group(spine,0,.692,-.037);
 const joint=(p,x,y,z,r)=>ball(p,ivory,x,y,z,r,r*.84,r);
 const long=(p,a,b,r)=>{bolt(p,ivory,a,b,r,r*.92,8);joint(p,...a,r*1.27);joint(p,...b,r*1.25)};
 ball(head,ivory,0,.163,0,.211,.212,.194,2);ball(head,ivory,0,.033,-.077,.158,.122,.12);
 for(let i=-3;i<=3;i++)box(head,ivory,i*.032,-.049,-.181+abs(i)*.006,.027,.068,.04);
 ball(head,shadow,0,.024,-.201,.028,.041,.022);
 for(let i=0;i<7;i++)joint(spine,0,.098+i*.07,.077,.063);
 for(const s of both){
  ball(head,shadow,s*.088,.122,-.165,.076,.068,.052);
  ball(head,allied?ice:fire,s*.088,.117,-.212,.028,.024,.024);
  bolt(head,ivory,[s*.026,.172,-.174],[s*.156,.209,-.136],.032,.044);
  bolt(spine,ivory,[0,.534,.014],[s*.317,.527,.003],.035,.044);
  for(let j=0;j<5;j++){
   let y=.22+j*.063,w=.216+.04*sin(j*.8);
   sweep(spine,ivory,[[0,y+.052,.082,.023],[s*w*.78,y+.06,.073,.022],[s*w,y+.025,-.049,.02],[s*w*.72,y-.008,-.142,.017],[s*.027,y+.018,-.155,.012]],7)
  }
  ball(g,ivory,s*.119,.808,0,.13,.107,.107);
  const leg=group(g,s*.136,.81,0);legs.push(leg);
  long(leg,[0,0,0],[0,-.358,-.084],.048);long(leg,[0,-.395,-.079],[0,-.72,0],.035);
  bolt(leg,ivory,[.052*s,-.397,-.067],[.044*s,-.721,.013],.021);
  ball(leg,leather,0,-.743,-.068,.096,.066,.171);
  const arm=group(spine,s*.319,.514,0);arms.push(arm);
  long(arm,[0,0,0],[s*.053,-.322,.044],.041);
  for(const x of both)bolt(arm,ivory,[.053*s+x*.022,-.33,.042],[x*.03,-.56,-.167],.025,.02);
  ball(arm,leather,0,-.567,-.178,.065,.083,.069);
  ball(arm,metal,0,-.012,0,.146,.092,.162);
  if(s>0){
   bolt(arm,leather,[0,-.61,-.069],[0,-.46,-.397],.035);
   bolt(arm,brass,[-.158,-.48,-.365],[.158,-.48,-.365],.03);
   sweep(arm,silver,[[0,-.46,-.366,.065,.032],[0,-.255,-.875,.054,.024],[0,-.2,-1.048,.001]],4)
  }
 }
 cyl(spine,leather,0,.051,0,.219,.243,.108,14);box(spine,brass,0,.052,-.224,.124,.078,.028);
 if(allied){glow(spine,0,.422,-.116,.57,0x5bfcd5,.67);floorRing(g,0,0,.54,0x6ee1b0,.36)}
 flatten(g);return {spine,arms,legs,head}
}
function makeActor(kind){
 const g=group(world);let rig=null;
 if(kind==='dragon'){
  const dr=dragon.base.clone();dr.scale.setScalar(.73);dr.rotation.y=PI;g.add(dr)
 }else if(kind==='wolf'){
   rig=beastRig(g)
  }else if(kind==='bone'||kind==='summon'){
   rig=undeadRig(g,kind==='summon')
 }else{
  if(kind==='Necromante'&&!cachedModels.has(kind)){
   const b=dhUnits[2].unit.base.clone();ball(b,0x8af7c4,0,2.15,0,.115,.115,.115);cachedModels.set(kind,b)
  }
  const tpl=cachedModels.get(kind)||dhUnits.find(u=>u.k===kind)?.unit.base||dhUnits[0].unit.base;
  const m=tpl.clone(true);g.add(m);m.position.set(0,0,0);m.rotation.y=0;
  const obj=[];m.traverse(n=>obj.push(n));
  const src=dhUnits.find(u=>u.k===kind)?.unit||dhUnits[kind==='Necromante'?2:0].unit;
  const orig=[];src.base.traverse(n=>orig.push(n));rig={legs:src.legs.map(b=>obj[orig.indexOf(b)]),arms:src.arms.map(b=>obj[orig.indexOf(b)])};
  if(kind==='king'||kind==='foe'){m.scale.setScalar(kind==='king'?1.65:1.05);for(let i=-1;i<=1;i++)cyl(m,kind==='king'?brass:0x833234,i*.19,2.14,0,0,.11,.46,5)}
 }
 shadeModel(g);g.traverse(o=>{if(o.isLight)o.visible=false});
 const shadow=wshadow.clone();g.add(shadow);shadow.position.set(0,.031,0);shadow.rotation.x=-PI/2;
 return {g,rig,kind,shadow}
}
function acquire(k){
 const a=freeActors.get(k)?.pop()||makeActor(k);a.g.visible=true;return a
}
function recycle(a){a.g.visible=false;if(!freeActors.has(a.kind))freeActors.set(a.kind,[]);freeActors.get(a.kind).push(a)}
function cleanActor(a){
 if(a===selectedMob)selectedMob=null;spiritFor(a,{});
 a.tag?.remove();for(const b of a.pets||[])recycle(b);
 if(a.warn){a.warn.visible=false;a.safeRing.visible=false;a.danger.visible=false}
 if(!a.mine)recycle(a)
}
function dist(m){return DH.distance(P,m.g.position)}
const target=()=>eligible(selectedMob)?selectedMob:null;
function syncActors(){
 const seen=new Set();mobs.length=0;
 for(const c of [...state.people,...state.monsters]){
  const unit=!!c.cls,id=(unit?'p':'m')+c.id;seen.add(id);
  let kind=unit?(c.sub==='Necromante'?c.sub:c.cls):c.kind==='dragon'?'dragon':['king','boss','guard'].includes(c.kind)?'king':c.name.includes('Lobo')?'wolf':c.name.includes('Esqueleto')?'bone':'foe';
  let a=actors.get(id);
  if(a&&kind!==a.kind){cleanActor(a);actors.delete(id);a=null}
  if(!a){
   const mine=unit&&c.id===selfId;
   a=mine?{g:walker.base,kind,mine:true}:acquire(kind);a.unit=unit;a.g.position.set(c.x,0,c.z);a.pets=[];a.spell=0;
   if(!mine)a.tag=label('',unit?'peer':'enemy');
   actors.set(id,a)
  }
  if(unit)spiritFor(a,c);a.info=c;a.id=c.id;a.name=c.name;a.lv=c.lv;a.hp=c.hp;a.max=c.max;a.dead=0;
  if(!unit)mobs.push(a);
  if(a.tag){
   let inside=escRPG(c.name)+' · '+(c.lv||c.level)+(c.phase===2?'  ⚡':'')+'<i style="--hp:'+Math.round(c.hp/c.max*100)+'%"></i>';
   if(a.stamp!==inside||!a.tag.innerHTML){a.tag.innerHTML=inside;a.stamp=inside}
  }
  const count=c.pets?.length||0;while(a.pets.length<count){const b=acquire('summon'),v=c.pets[a.pets.length];b.g.position.set(v.x,0,v.z);a.pets.push(b)}while(a.pets.length>count)recycle(a.pets.pop());
  if(c.wind){
   if(!a.warn){
    a.warn=floorRing(world,0,0,1,0xff4829,1);
    a.safeRing=floorRing(world,0,0,1,0x64ffd0,1);
    a.danger=mesh(world,new T.CircleGeometry(1,64),solid(0xff4325,{transparent:true,opacity:.25,depthWrite:false}));a.danger.rotation.x=-PI/2
   }
   a.danger.visible=!c.wind.inner;a.danger.position.set(c.wind.x,.082,c.wind.z);a.danger.scale.setScalar(c.wind.r);
   a.safeRing.visible=!!c.wind.inner;a.safeRing.position.set(c.wind.x,.101,c.wind.z);a.safeRing.scale.setScalar(c.wind.inner||1);
   a.warn.visible=true;a.warn.position.set(c.wind.x,.09,c.wind.z);a.warn.scale.setScalar(c.wind.r)
  }else if(a.warn){a.warn.visible=false;a.safeRing.visible=false;a.danger.visible=false}
 }
 for(const [id,a]of actors)if(!seen.has(id)){cleanActor(a);actors.delete(id)}
 if(state.auto)selectedMob=mobs.find(m=>m.id===state.target)||null
}
const bubbles=[],bolts=[];
function flash(a){
 if(a.text){
  let b=bubbles.find(b=>b.life<=0);
  if(!b&&bubbles.length<26){b={el:label('','numbers')};bubbles.push(b)}
  if(!b)return;b.life=1.16;b.point=a;b.el.textContent=a.text;b.el.style.color=a.color;b.el.hidden=false;return
 }
 const src=actors.get('p'+a.from);if(!src)return;
 src.spell=.52;
 if(src.mine){startCast(a.i,{g:{position:a}});sound('swing');return}
 let ballFX=bolts.find(b=>b.life<=0);
 if(!ballFX&&bolts.length<24){ballFX={o:ball(world,solid(0x9cf8ff),0,0,0,.15,.15,.15)};bolts.push(ballFX)}
 if(!ballFX)return;ballFX.life=.44;ballFX.o.visible=true;ballFX.o.material.color.setHex(({Mago:0x6ebfff,Necromante:0xc49aff,Paladino:0xffde82,Guerreiro:0xff8753,Arqueiro:0xa9ef6d,Berserker:0xff5438,'Atirador de Elite':0x8cddff,Templário:0xffefb5})[a.spell]);ballFX.to=a;ballFX.from=src.g.position.clone()
}
function renderActors(dt){
 for(const a of actors.values()){
  const c=a.info,g=a.g;spiritMotion(a,P.t);
  if(!a.mine){
   const far=DH.distance(P,c);g.visible=far<[34,48,60,76][config.preset];
   g.position.x=mix(g.position.x,c.x,1-Math.exp(-dt*16));g.position.z=mix(g.position.z,c.z,1-Math.exp(-dt*16));
   g.rotation.y+=below(c.face,g.rotation.y)*min(1,dt*14);
   a.spell=max(0,a.spell-dt);
   if(a.kind==='bone'||a.kind==='wolf'){if(g.visible)animateBone(a,{walk:DH.distance(g.position,c)>.095},c.id)}else if(a.rig&&g.visible&&far<36){
    const stride=sin(P.t*10)*(c.walk?.75:0);a.rig.legs.forEach((l,i)=>l.rotation.x=i?-stride:stride);a.rig.arms[1].rotation.x=-.22-3*a.spell;
   }
   if(a.warn&&a.warn.visible)a.warn.material.opacity=.68+.32*sin(P.t*13);
   a.shadow.visible=!!config.shadows&&far<35;a.tag.hidden=!g.visible||far>27;
   if(a.kind==='wolf'||!a.unit&&a.kind==='foe'||a.kind==='bone')a.tag.hidden ||= far>14&&a!==selectedMob&&c.hp>=c.max;
   if(!a.tag.hidden)project(a.tag,g.position,a.kind==='dragon'?4.7:a.kind==='wolf'?1.62:a.kind==='king'?4.3:2.63)
  }
  a.pets.forEach((b,i)=>{
   const s=c.pets[i],v=b.g.position;b.g.visible=DH.distance(P,s)<45;if(!b.g.visible)return;
   const w=DH.distance(v,s)>6?1:1-Math.exp(-dt*17);v.x=mix(v.x,s.x,w);v.z=mix(v.z,s.z,w);b.g.rotation.y+=below(s.face,b.g.rotation.y)*min(1,dt*16);
   animateBone(b,s,i);b.shadow.visible=!!config.shadows
  })
 }
 for(const b of bubbles)if(b.life>0){b.life-=dt;b.el.style.opacity=clamp(b.life*2);project(b.el,b.point,3+1.6*(1-b.life));if(b.life<=0)b.el.hidden=true}
 for(const b of bolts)if(b.life>0){b.life-=dt;b.o.position.set(mix(b.to.x,b.from.x,b.life/.44),1.12,mix(b.to.z,b.from.z,b.life/.44));b.o.visible=b.life>0}
 for(const [el,o,y]of mapLabels){el.hidden=!!state.realm||DH.distance(o,P)>32;if(!el.hidden)project(el,o,y)}
}
const trail=group(world),trailTip=group(trail);
const trailSparks=Array.from({length:18},()=>{const o=mesh(trail,new T.PlaneGeometry(.58,.58),solid(0xffdc87,{map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));o.rotation.x=-PI/2;return o});
floorRing(trailTip,0,0,1.32,0xffcc77);
const trailNeedle=mesh(trailTip,new T.OctahedronGeometry(.26),solid(0xffde89),0,2.5,0);trailNeedle.scale.y=1.7;
glow(trailTip,0,2.5,0,2.1,0xffc653,.52);
function showTrail(){
 const r=state.route;trail.visible=!!r;if(!r)return;
 const [x,z]=r.points.at(-1);trailTip.position.set(x,0,z);trailNeedle.position.y=2.4+.23*sin(P.t*4);trailNeedle.rotation.y=P.t*2;
 let j=0,at=1+P.t*4%1.24,a=P;
 for(const [x,z] of r.points){
  const b={x,z},dist=DH.distance(a,b);
  while(j<trailSparks.length&&at<dist){
   const s=trailSparks[j++];s.visible=true;s.position.set(mix(a.x,x,at/dist),.12,mix(a.z,z,at/dist));at+=1.24
  }
  at-=dist;a=b
 }
 for(;j<trailSparks.length;j++)trailSparks[j].visible=false
}
let zoomTarget=9.1,zoomNow=9.1,lastScene=0;
window.addEventListener('wheel',e=>{if(mode==='world'&&!e.target.closest('#chatBox'))zoomTarget=clamp(zoomTarget+Math.sign(e.deltaY),5.5,20)});
function worldFrame(dt){
 if(!C||!state)return;
 const self=state.people.find(p=>p.id===selfId);if(!self)return;
 if(state.route&&!wdrag&&self.walk&&P.t>=(P.dragUntil||0))P.yaw+=below(self.face,P.yaw)*min(1,dt*3.4);
 const previous={x:P.x,z:P.z};P.t+=dt;attackAnim=max(0,attackAnim-dt);
 const blend=DH.distance(P,self)>5?1:1-Math.exp(-dt*18);
 P.x=mix(P.x,self.x,blend);P.z=mix(P.z,self.z,blend);
 P.face+=below(self.face,P.face)*min(1,dt*14);P.run=mix(P.run,self.walk?min(1.25,DH.distance(previous,P)/max(.01,dt*7)):0,min(1,dt*12));P.step+=P.run*dt*10;
 landscape.visible=!state.realm;cryptScene.visible=!!state.realm;wsky.visible=!state.realm;
 if(state.realm)sigils.forEach((o,i)=>o.visible=i===state.stage&&state.clear&&!state.loot);
 runes.forEach((g,i)=>{g.visible=state.stage===1&&state.clear&&!(state.runes&(1<<i));g.rotation.y=P.t});
 world.background=state.realm?nightSky:null;world.fog.density=state.realm?.029:[.026,.018,.014,.011][config.preset];world.fog.color.setHex(state.realm?0x272239:0xb9b2a3);
 const sunlight=!!config.shadows&&config.preset>0&&!state.realm;
 renderer.shadowMap.enabled=sunlight;evening.castShadow=sunlight;
 if(sunlight){const tx=Math.round(P.x*10)/10,tz=Math.round(P.z*10)/10;evening.position.set(tx+22,26,tz-17);evening.target.position.set(tx,0,tz)}
 waveMap.offset.set(P.t*.017,P.t*.028);
 if(P.t>lastScene){lastScene=P.t+.35;scenery()}
 if(!state.realm&&DH.distance(P,LAKE)<55)ripples.forEach((g,i)=>{const phase=(P.t*.24+i*.17)%1;g.scale.set(1+phase*4,.43+phase,1);g.material.opacity=.27*sin(PI*phase)});
 portal.material.opacity=.42+.14*sin(P.t*2);water.material.opacity=.87+.07*sin(P.t*1.5);sky.material.uniforms.time.value=P.t;
 cam.far=320;zoomNow=mix(zoomNow,zoomTarget,1-Math.exp(-dt*7));
 const tight=state.realm?min(10,zoomNow):zoomNow;
 aim(P.x+sin(P.yaw)*tight,1.62+tight*(state.realm?.84:.49),P.z+cos(P.yaw)*tight,P.yaw,state.realm?.74:.435,aspect<1?67:54);
 wsky.position.copy(cam.position);cam.updateMatrixWorld();heroMotion();betaPose();wshadow.visible=!!config.shadows;renderActors(dt);showTrail();
 renderer.render(world,cam);cam.far=156;
 if(mode==='world')renderHUD()
}
const nightSky=new T.Color(0x16152b);

const gameName='Dark Horizon: Guerra Eterna',safeText=escRPG;
Object.assign(config,{preset:config.preset??1,cap:config.cap??60,res:config.res||1,shadows:config.shadows??true});
let socket,online=false,loginMode='login',account=null,selfId=0,state=null,social={list:[],party:[]},windowId='',chat=[],invited='',ping=0,retry=0,retryTimer,noticeTimer;
let lastMove='',lastSent=0,lastMap=0,restartId=Number(sessionStorage.getItem('dh.hero'))||0,ready=false,selectedItem=null;
const msgEl=document.createElement('div');msgEl.id='notices';msgEl.setAttribute('role','status');document.body.append(msgEl);
function message(text){clearTimeout(noticeTimer);msgEl.textContent=text;msgEl.hidden=false;noticeTimer=setTimeout(()=>msgEl.hidden=true,3700)}
msgEl.hidden=true;
function send(o){if(socket?.readyState===1){socket.send(JSON.stringify(o));return true}return false}
let inviteNeeded=false,manualLogin=false,signingIn=false;
async function saveDevice(ticket){
 const headers={'X-DH-Action':'session'};
 if(ticket)headers['X-DH-Ticket']=ticket;
 try{
  const response=await fetch(ticket?'/session':'/forget',{method:'POST',headers,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error();
  if(ticket&&account)message('Login mantido neste navegador por até '+(account.role==='OWNER'?'24 horas.':'30 dias.'))
 }catch{message(ticket?'Você entrou, mas não foi possível manter o login.':'Não foi possível limpar o cookie. Confira a conexão.')}
}
function clearIdentity(){
 sessionStorage.removeItem('dh.token');sessionStorage.removeItem('dh.hero');restartId=0;account=null;loginMode='login';signingIn=false
}
function connect(){
 clearTimeout(retryTimer);
 const w=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/world');socket=w;
 w.onopen=()=>{
  if(socket!==w)return;
  online=true;retry=0;
  const token=sessionStorage.getItem('dh.token');
  send({t:'resume',token,remember:!manualLogin})
 };
 w.onclose=e=>{
  if(w!==socket)return;
  online=false;ready=false;signingIn=false;clearInput();lastMove='';if($('authSubmit')){$('authSubmit').disabled=true;$('authForm').closest('main').classList.add('offline')}
  if(e.code===4001){manualLogin=true;clearIdentity();authPage()}
  if($('serverLive'))$('serverLive').textContent='Reconectando…';
  if(C){message('Conexão interrompida. Reconectando…');mode='wpause'}
  retryTimer=setTimeout(connect,Math.min(8000,600*2**retry++))
 };
 w.onmessage=e=>{if(w===socket)receive(JSON.parse(e.data))}
}
function resetView(){
 closePreview();clearInput();labels.hidden=true;windowId='';mode='menu';S=null;clearCastFX();attackAnim=0;
 for(const a of actors.values())cleanActor(a);actors.clear();mobs.length=0;selectedMob=null;C=null;state=null;selfId=0;ready=false
}
function receive(a){
 switch(a.t){
 case 'expired':{
  const had=!!sessionStorage.getItem('dh.token'),form=$('authForm'),name=form?.elements.login.value;
  inviteNeeded=!!a.invite;
  if(had)clearIdentity();
  if(!form||had||!!$('inviteCode')!==(loginMode==='register'&&inviteNeeded)){
   authPage();if(name)$('authForm').elements.login.value=name
  }else{
   $('serverLive').textContent=realmLabel();$('authSubmit').disabled=false;
   form.closest('main').classList.remove('offline')
  }
  if(had)message('Entre de novo para retomar seu personagem.');break
 }
 case 'account':
  sessionStorage.setItem('dh.token',a.token);account=a;manualLogin=false;
  if(signingIn){saveDevice(a.ticket);delete a.ticket;signingIn=false}
  if(restartId&&a.heroes.some(h=>h.id===restartId)){send({t:'play',id:restartId});restartId=0}
  else roster();
  break;
 case 'start':
  resetView();pinnedQuest=null;C=a.c;selfId=a.id;restartId=a.id;sessionStorage.setItem('dh.hero',a.id);P.x=C.x;P.z=C.z;P.yaw=0;P.face=C.face||0;P.run=0;P.t=0;lastScene=lastMap=0;ready=true;state=null;windowId='';break;
 case 'hero':C=a.c;if(windowId==='betaSkills')TalentBook.refresh();else if(windowId.startsWith('beta')){bagDetail='';selectedItem=null;openBeta(windowId)}else if(windowId==='npc')npcPanel();else if(windowId==='journal')journal();break;
 case 'state':{
  if(!ready)return;
  let first=!state;state=a;autoHunt=a.auto;const me=a.people.find(b=>b.id===selfId);
  if(first&&me){P.x=me.x;P.z=me.z}
  if(me){C.hp=me.hp;C.mp=me.mp}
  syncActors();if(first)playView();else if(windowId==='betaSkills')TalentBook.refresh();break
 }
 case 'warp':P.x=a.x;P.z=a.z;P.yaw=0;lastScene=0;selectedMob=null;playView();break;
 case 'social':social=a;if(windowId==='party')partyPanel();break;
 case 'invite':invited=a.name;message('Convite de '+a.name+' · G para aceitar');if(windowId==='party')partyPanel();break;
 case 'chat':chat.push(a);if(chat.length>40)chat.shift();paintChat();if(a.channel==='reino')message(a.text);break;
 case 'gate':gatePanel();break;
 case 'focus':selectedMob=mobs.find(m=>m.id===a.id)||null;break;
  case 'npc':npcPanel();break;
 case 'logs':show('logs','Registro do reino','<div class="log">'+a.logs.map(l=>'<p>'+l.at+' UTC · '+safeText(l.action)+'</p>').join('')+'</div>'+btn('admin','Voltar'));break;
 case 'fx':if(C&&state)flash(a);break;
 case 'pong':ping=Math.round(performance.now()-a.n);break;
 case 'note':message(a.msg);break;
 case 'error':signingIn=false;if($('authSubmit')){$('authSubmit').disabled=false;$('loginError').textContent=a.msg}else message(a.msg);if(account&&!ready&&mode!=='menu')roster();break
 }
}
function realmLabel(){
 return !online?'Conectando…':['127.0.0.1','localhost'].includes(location.hostname)?'Reino local':'Reino online'
}
function authPage(){
 resetView();const signup=loginMode==='register';
 ui.innerHTML='<div class="cover"></div><div class="dhClasses"><span>Guerreiro</span><span>Arqueiro</span><span>Mago</span><span>Paladino</span></div>'+
 '<main class="access loginBox'+(online?'':' offline')+(signup?' signup':'')+'"><div class="emblem">'+crestLogo+'</div><h1>Dark Horizon<span>Guerra Eterna</span></h1>'+rule+
 '<div class="realm"><i></i><span id="serverLive">'+realmLabel()+'</span> &nbsp; · &nbsp; Beta 24</div>'+
 '<div class="tabs">'+btn('login','Login',signup?'':'active')+btn('register','Registro',signup?'active':'')+'</div>'+
 '<form id="authForm" method="post"><label>Login<input name="login" required pattern="[a-zA-Z0-9_]{3,24}" maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" title="Use 3 a 24 letras sem acento, números ou _" placeholder="'+(signup?'Escolha um login':'Seu nome de acesso')+'"></label>'+
 '<label>Senha<input name="password" type="password" minlength="8" maxlength="128" required autocomplete="'+(signup?'new-password':'current-password')+'" placeholder="'+(signup?'Mínimo de 8 caracteres':'Sua senha')+'"></label>'+
 (signup?'<label>Confirmar senha<input name="repeat" type="password" maxlength="128" required autocomplete="new-password" placeholder="Repita a senha"></label>':'')+
 (signup&&inviteNeeded?'<label>Convite<input id="inviteCode" name="code" type="password" required maxlength="128" autocomplete="off" placeholder="Código do reino"></label>':'')+
 '<label class="remember"><input id="rememberMe" type="checkbox"><span>Manter login neste dispositivo<small>Use apenas em um computador de confiança.</small></span></label>'+
 '<div id="loginError" role="alert"></div><button id="authSubmit" type="submit" class="btn main" '+(online?'':'disabled')+'>'+(signup?'Criar conta':'Entrar no mundo')+icon('go')+'</button></form>'+
 '<button class="prefs" data-act="prefs">'+icon('gear')+' Configurações</button></main>'+
 toolsBar(round('mute',config.volume?'volume':'muted',config.volume?'Silenciar':'Som')+fullscreen())+'<div class="dhCredit">Criado por Psycho Black</div>';
 $('authForm').onsubmit=e=>{
  e.preventDefault();unlock();if(signingIn)return;
  const f=e.currentTarget.elements;
  $('loginError').textContent='';
  if(signup&&f.password.value!==f.repeat.value){$('loginError').textContent='As senhas não coincidem.';f.repeat.focus();return}
  if(!send({t:loginMode,login:f.login.value,password:f.password.value,code:f.code?.value,remember:$('rememberMe').checked}))return message('Conectando ao servidor. Tente em instantes.');
  signingIn=true;$('authSubmit').disabled=true
 }
}
function roster(){
 resetView();sessionStorage.removeItem('dh.hero');restartId=0;invited='';chat=[];
 let cards=account.heroes.map(h=>'<button class="heroCard" data-act="play:'+h.id+'"><b>'+safeText(h.name)+' · Nv. '+h.level+'</b><span>'+safeText(h.sub||h.cls)+' · '+h.area+' ('+h.x+', '+h.z+')</span><small>'+safeText(h.gear.join('  • ')||'Sem equipamento')+'</small></button>').join('');
 ui.innerHTML='<div class="cover"></div><div class="dhClasses"><span>Guerreiro</span><span>Arqueiro</span><span>Mago</span><span>Paladino</span></div><main class="access rosterBox"><div class="eyebrow">'+gameName+'</div><h2>Personagens</h2>'+rule+
 '<section class="saved">'+cards+'</section>'+
 (account.heroes.length<4?'<form id="makeHero"><label>Novo personagem<input name="name" id="betaName" required minlength="3" maxlength="20" autocomplete="off" value="'+(account.role==='OWNER'&&!account.heroes.length?'Psycho Black':'')+'" placeholder="Nome do herói"></label><div class="choose">'+Object.keys(classes).map((v,i)=>'<label><input type="radio" name="cls" value="'+v+'" '+(!i?'checked':'')+'><span>'+v+'<small>'+classes[v][0]+'</small></span></label>').join('')+'</div><button class="btn main">Criar e entrar</button></form>':'')+btn('logout','Sair da conta')+'</main>';
 if($('makeHero'))$('makeHero').onsubmit=e=>{e.preventDefault();send({t:'create',...Object.fromEntries(new FormData(e.target))})}
}
function playView(){
 if(!C||!state)return;
 closePreview();clearInput();windowId='';labels.hidden=false;enterWorld();lastMap=0;
 ui.querySelector('.guide')?.remove();ui.querySelector('.tools')?.remove();
 ui.insertAdjacentHTML('beforeend','<div id="north">'+btn('party','Grupo [G]')+btn('journal','Diário [J]')+btn('pause','Menu [Esc]')+'<span id="netLine"></span></div><div id="track"></div><div id="groupHUD"></div><div id="actionLine"></div>'+
 '<form id="chatBox"><div id="chatLog"></div><div class="write"><select aria-label="Canal" name="channel"><option value="global">Global</option><option value="local">Local</option><option value="grupo">Grupo</option></select><input aria-label="Mensagem" placeholder="Enter para conversar" name="text" maxlength="150" autocomplete="off"><button>➤</button></div></form>');
 $('betaStatus').insertAdjacentHTML('afterend','<div class="powerLine"><i id="powerFill"></i></div>');
 $('quickRPG').insertAdjacentHTML('beforeend',btn('potion','Poção [Q]'));
 $('quickRPG').append($('autoHunt'));$('autoHunt').classList.add('btn');$('autoHunt').title='H · Ativar ou desativar caça. Mover cancela.';
 $('chatBox').onsubmit=e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target));if(data.text.trim())send({t:'say',...data});e.target.elements.text.value='';e.target.elements.text.blur()};
 paintChat();renderHUD()
}
function paintChat(){
 if(!$('chatLog'))return;
 $('chatLog').innerHTML=chat.slice(-15).map(a=>'<div><b>['+a.channel+'] '+safeText(a.name)+'</b> '+safeText(a.text)+'</div>').join('');
 $('chatLog').scrollTop=$('chatLog').scrollHeight
}
function show(id,title,body){
 closePreview();windowId=id;mode=C?'wpause':'menu';clearInput();sendStop();
 ui.innerHTML=panel(gameName,title,'<div class="pop">'+body+'</div>'+btn('back',C?'Voltar ao jogo':'Voltar'));
}
function openBeta(k){
 clearInput();sendStop();windowId=k;if(k==='betaSkills')return TalentBook.open();betaPanel(k);
 if(k==='betaBag'){
  const detail=ui.querySelector('.rpgdetail');if(detail)detail.insertAdjacentHTML('beforeend','<br><small>Duplo clique para equipar ou retirar.</small>');
  ui.querySelector('.rpgportraitText').insertAdjacentText('beforeend',' · '+C.gold+' ouro')
 }
}
function inspect(k,i,b){
 const eq=k==='inspecteq',it=eq?C.eq[slots[i]]:C.inv[i];if(!it)return;
 const current=C.eq[it.slot],delta=it.power-(current?.power||0);
 if(selectedItem?.id===it.id&&performance.now()-selectedItem.time<460){selectedItem=null;send({t:eq?'unequip':'equip',i,id:it.id});return}
 selectedItem={id:it.id,i,time:performance.now()};
 ui.querySelector('.rpgdetail').innerHTML='<strong style="color:'+betaColors[it.r]+'">'+safeText(it.name)+'</strong><br>Nv. '+it.l+' · Poder '+it.power+(eq?'':' · Diferença '+(delta>0?'+':'')+delta)+'<br>'+btn(eq?'unequip':'equip',eq?'Desequipar':'Equipar')+(!eq&&!state.realm&&DH.safe(P)?btn('sell','Vender · '+it.power+' ouro'):'')
}
function partyPanel(){
 const rowFor=b=>'<div class="entry"><div><b>'+safeText(b.name)+'</b> · '+b.cls+' '+b.level+'</div>'+(social.party.includes(b.id)?(b.id===social.lead?'Líder':'Grupo'):btn('invite:'+b.id,'Convidar'))+'</div>';
 show('party','Grupo e jogadores',(invited?btn('accept','Aceitar convite de '+safeText(invited),'main'):'')+'<p>'+social.list.length+' online · '+social.party.length+' de 4 no grupo</p>'+social.list.map(rowFor).join('')+(social.party.length>1?btn('leave','Sair do grupo'):''))
}
let pinnedQuest=null;
const readyQuest=q=>C.quests[q.id]>=q.count;
const routeLabel=q=>C.quests[q.id]==null?'Ir até '+DH.zones[q.z].npc:readyQuest(q)?'Voltar e entregar':'Ir ao objetivo';
function questLines(z){
 const list=DH.tasks.filter(q=>z?q.z===z.i:!C.done.includes(q.id)&&q.level<=C.level);
 const rank=q=>q.id===pinnedQuest?-1:readyQuest(q)?0:q.id in C.quests?1:2;
 list.sort((a,b)=>rank(a)-rank(b)||a.level-b.level);
 return list.map(q=>{
  const value=C.quests[q.id],done=C.done.includes(q.id),met=readyQuest(q);
  const action=done?'Concluída':C.level<q.level?'Nv. '+q.level:z&&(value==null||met)?btn('quest:'+q.id,met?'Entregar':'Aceitar',met?'main':''):btn('route:'+q.id,routeLabel(q),met?'main':'');
  return '<div class="entry mission"><div><b>'+q.title+'</b><small>'+DH.zones[q.z].npc+' · '+DH.zones[q.z].name+' · Nv. '+q.level+'</small>'+q.desc+'<small>'+(value==null?(done?'Concluída':'Disponível'):Math.floor(value)+'/'+q.count)+' · '+Math.round(q.xp*social.rate)+' XP · '+q.gold+' ouro</small></div>'+action+'</div>'
 }).join('')||'<p>Sem missões disponíveis neste nível.</p>'
}
function journal(){
 show('journal','Diário de missões','<p>'+C.done.length+' de '+DH.tasks.length+' concluídas. Escolha uma rota para correr até a próxima etapa. Use E para interagir e R para seguir ou parar.</p>'+questLines())
}
function focusQuest(){
 const available=DH.tasks.filter(q=>!C.done.includes(q.id)&&q.level<=C.level);
 if(state.realm)return available.find(q=>q.type==='crypt'&&q.id in C.quests);
 const local=DH.zone(P);
 return available.find(q=>q.id===(state.route?.i??pinnedQuest))||
  available.find(q=>q.z===local.i&&readyQuest(q))||available.find(q=>q.z===local.i&&q.id in C.quests)||
  available.find(q=>q.id in C.quests)||available.find(q=>q.z===local.i)||available[0]
}
function routeDistance(r){let prev=P,total=0;for(const [x,z] of r.points){total+=DH.distance(prev,{x,z});prev={x,z}}return r.label+' · '+Math.ceil(total)+' m'}
function routeHUD(){
 const q=focusQuest(),r=state.route;
 if(!q)return state.realm?'':'<b>Missões · J</b>Novas histórias em outros níveis.';
 const val=C.quests[q.id],name=DH.zones[q.z].npc,done=readyQuest(q);
 const heading='<b>'+q.title+(val==null?'':' · '+Math.floor(val)+'/'+q.count)+'</b>';
 if(r){
  return heading+'<span id="routeDistance">'+routeDistance(r)+'</span>'+btn('route:-1','Parar [R]')
 }
 const desc=done?'Entregue a '+name+'.':val==null?'Fale com '+name+' em '+DH.zones[q.z].name+'.':state.realm?'Siga até a próxima etapa.':q.desc;
 return heading+'<span>'+desc+'</span>'+btn('route:'+q.id,routeLabel(q)+' [R]')
}
function npcPanel(){
 const z=DH.zone(P);
 show('npc',z.npc+' · '+z.name,'<div class="line">'+btn('buy','Poção · 12 ouro')+(z.i===0?btn('respec','Redistribuir habilidades'):'')+btn('betaBag','Vender itens')+btn('travel','Viajar')+(z.i===2?btn('gate','Cripta'):'')+'</div><p>'+C.gold+' ouro · '+C.potions+' poções</p>'+questLines(z))
}
function travel(){
 show('travel','Rotas do reino',DH.zones.map(z=>'<div class="entry"><b>'+z.name+'</b>'+(C.level>=z.level?btn('travel:'+z.i,'Viajar'):'Nível '+z.level)+'</div>').join('')+'<p>Para encontrar Kaeldris, siga para o norte da Vila até o portal laranja.</p>')
}
function gatePanel(){
 show('gate','Cripta do Rei Esquecido','<p>Reúna de 1 a 4 personagens de nível 15 ou mais nos Campos Abandonados. O líder inicia a expedição. Limpe cada sala e use E no selo dourado. Desvie dos círculos vermelhos e abra o baú após o Rei.</p>'+btn('enter','Entrar na Cripta','main'))
}
function pausePanel(){
 show('pause','Menu do reino','<p>O mundo online continua ativo. WASD move, Shift corre, arrastar gira a câmera e a roda aproxima. Tab seleciona, 1–8 atacam, E interage, Q usa poção. H alterna a caça automática.</p><div class="stack">'+btn('prefs','Configurações')+btn('betaSub','Subclasse')+(state.realm?btn('exit','Sair da Cripta'):'')+(account.role==='OWNER'?btn('admin','Administração · F10'):'')+btn('roster','Trocar de personagem')+btn('logout','Sair da conta')+'</div>')
}
function prefs(){
 const choose=(k,title,list,v)=>'<label>'+title+'<select id="opt'+k+'">'+list.map(([n,t])=>'<option value="'+n+'" '+(n==v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 show('prefs','Configurações',choose('preset','Gráficos',['Baixo','Médio','Alto','Ultra'].map((n,i)=>[i,n]),config.preset)+choose('cap','Limite de quadros',[30,60,90,120,0].map(n=>[n,n?n+' FPS':'Livre']),config.cap)+choose('res','Resolução',[.6,.8,1].map(n=>[n,n*100+'%']),config.res)+choose('shadows','Sombras suaves',[[1,'Ativas'],[0,'Desativadas']],+config.shadows)+choose('music','Música',[[1,'Ativa'],[0,'Desativada']],+config.music)+'<label>Volume<input id="optvolume" type="range" min="0" max="1" step=".05" value="'+config.volume+'"></label><div class="line">'+btn('perf','Monitor · F3')+btn('apply','Aplicar','main')+'</div>')
}
function adminPanel(){
 if(account.role!=='OWNER')return;
 const opts=list=>list.map(([n,t])=>'<option value="'+n+'">'+safeText(t)+'</option>').join('');
 const sel=(k,name,list)=>'<label>'+name+'<select id="adm'+k+'">'+opts(list)+'</select></label>';
 const actions={level:'Definir nível',xp:'Dar XP',gold:'Dar ouro',ap:'Pontos de atributo',sp:'Pontos de habilidade',reset:'Redefinir atributos',heal:'Restaurar',class:'Mudar classe',sub:'Conceder ou remover evolução',skillReset:'Devolver pontos de habilidade',buildReset:'Restaurar barra original',awaken:'Consultar despertar',item:'Dar item',warp:'Teleportar',spawn:'Criar monstro',boss:'Criar chefe',quest:'Reabrir missão',invul:'Invulnerabilidade',stealth:'Invisibilidade',event:'Evento',announce:'Anunciar',rate:'Fator de XP',drop:'Fator de drop',reload:'Restaurar monstros',crypt:'Encerrar criptas',kick:'Expulsar',ban:'Suspender (min)',logs:'Registros'};
 show('admin','Administração','<p>OWNER · XP '+social.rate+'× · Drop '+social.drop+'× · '+(state.guard?'Invulnerável':'Vulnerável')+' · '+(state.hidden?'Invisível':'Visível')+'</p><div class="admin">'+
 sel('id','Personagem',social.list.slice().sort((a,b)=>Number(b.id===selfId)-Number(a.id===selfId)).map(o=>[o.id,o.name]))+
 sel('op','Ação',Object.entries(actions))+'<label>Valor ou quantidade<input id="admn" type="number" value="1" step="any"></label>'+
 sel('cls','Classe',Object.keys(classes).map(n=>[n,n]))+sel('i','Item',slots.map((n,i)=>[i,n]))+sel('r','Raridade',rarity.map((n,i)=>[i,n]))+sel('zone','Destino',[...DH.zones.map(z=>[z.i,z.name]),[DH.zones.length,'Kaeldris']])+sel('quest','Missão',DH.tasks.map(q=>[q.id,q.title]))+'</div>'+
 '<label>Mensagem<input id="admtxt" maxlength="140"></label><label><input type="checkbox" id="admlegacy"> Poder experimental 25× / 40× só para OWNER</label><p>Nível redefine atributos. Trocar a classe devolve os pontos e reinicia a evolução. O despertar é automático no 75. Concessões marcam o personagem como teste.</p>'+btn('execute','Executar','main'))
}
function adminSend(){
 const v=k=>$('adm'+k).value,op=v('op');
 send({t:'admin',op,id:+v('id'),n:+v('n'),i:+v(op==='warp'?'zone':op==='quest'?'quest':'i'),r:+v('r'),cls:v('cls'),txt:v('txt'),legacy:$('admlegacy').checked})
}

function act(a){
 unlock();sound('button');const [k,v]=a.split(':'),i=Number(v);
 if(['login','register'].includes(a)){loginMode=a;authPage();return}
 if(a==='full')return full();
 if(a==='mute'){config.volume=config.volume?0:.5;saveOptions();unlock();authPage();return}
 if(a==='prefs')return prefs();
 if(a==='perf')return togglePerf();
 if(a==='apply'){
  for(const key of ['volume','preset','music','cap','res','shadows'])config[key]=+$('opt'+key).value;
  saveOptions();resize();unlock();a='back'
 }
 if(a==='back'||a==='world')return C?playView():account?roster():authPage();
 if(a==='logout'||a==='roster'){restartId=0;sessionStorage.removeItem('dh.hero');send({t:a});if(a==='logout'){manualLogin=true;clearIdentity();saveDevice();authPage()}return}
 if(k==='play')return send({t:'play',id:i});
 if(!C||!ready)return;
 if(['talent','train','place'].includes(k))return TalentBook.act(k,i);
  if(k.startsWith('beta'))return openBeta(k);
 if(k==='inspect'||k==='inspecteq')return inspect(k,i);
 if(['equip','unequip','sell'].includes(k)&&selectedItem)return send({t:k,id:selectedItem.id,i:selectedItem.i});
 if(k==='attr'||k==='up')return send({t:k,i,n:bulkAmount(k,i,k==='attr'?C.ap:C.sp)});
 if(k==='skill')return skill(i);
 if(k==='autoHunt')return send({t:'auto',on:!autoHunt});
 if(k==='interact')return send({t:'interact'});
 if(k==='party')return partyPanel();
 if(k==='journal')return journal();
  if(k==='quest')pinnedQuest=i;
  if(k==='route'){if(i>=0)pinnedQuest=i;send({t:'route',i});if(windowId)playView();return}
 if(k==='pause')return pausePanel();
 if(k==='admin')return adminPanel();
 if(k==='execute')return adminSend();
 if(k==='gate')return gatePanel();
  if(k==='respec')return show('respec','Redistribuir pontos','<p>Lia pode devolver seus '+C.skills.reduce((a,b)=>a+b,0)+' pontos investidos. Suas habilidades e a barra serão mantidas.</p>'+btn('refund','Redistribuir agora','main'));
  if(k==='refund'){send({t:'resetSkill'});return openBeta('betaSkills')}
 if(a==='travel')return travel();
 if(k==='invite')return send({t:k,id:i});
 if(k==='accept')invited='';
 if(['buy','travel','potion','quest','accept','leave','sub','resetSkill','resetAttr','sortBag','enter','exit'].includes(k)){
  send({t:k,i});if(k==='leave'||k==='accept')playView()
 }
}
function skill(i){
 if(!C||mode!=='world')return;
 let m=target()||nearby()[0];selectedMob=m||null;send({t:'cast',i,id:m?.id})
}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Escape'){e.preventDefault();if(e.target.matches('input,select')){e.target.blur();return}if(mode==='world')pausePanel();else if(windowId)act('back');return}
 if(e.target.matches('input,textarea,select'))return;
 if(e.code==='F3'){e.preventDefault();if(!e.repeat)togglePerf();return}
 if(!C||!ready)return;
 if(e.code==='F10'){e.preventDefault();if(!e.repeat&&account.role==='OWNER')windowId==='admin'?playView():adminPanel();return}
 if(mode!=='world'){
  if(!e.repeat&&{KeyI:'betaBag',KeyC:'betaAttr',KeyK:'betaSkills',KeyG:'party',KeyJ:'journal'}[e.code]===windowId)playView();
  return
 }
 if(e.code==='Enter'){e.preventDefault();clearInput();$('chatBox').elements.text.focus();return}
 const key=e.code==='ShiftRight'?'guard':keyMap[e.code];
 if(['guard','left','right','forward','back'].includes(key)&&e.code!=='KeyK'){e.preventDefault();inputs.keys.add(key);return}
 if(e.repeat)return;
 if(e.code==='KeyR'){const q=focusQuest();if(q)act('route:'+(state.route?-1:q.id));return}
  if(e.code==='Tab'){
  e.preventDefault();send({t:'auto',on:false});const list=nearby();selectedMob=list[(list.indexOf(selectedMob)+1)%list.length]||null;return
 }
 if(/^[1-8]$/.test(e.key))return skill(+e.key-1);
 const cmd={KeyB:'betaBag',KeyI:'betaBag',KeyC:'betaAttr',KeyK:'betaSkills',KeyG:'party',KeyE:'interact',KeyQ:'potion',KeyH:'autoHunt',KeyJ:'journal',KeyF:'full'}[e.code];
 if(cmd){e.preventDefault();act(cmd)}
});
window.addEventListener('keyup',e=>release(e.code==='ShiftRight'?'guard':keyMap[e.code]));
function sendStop(){if(ready)send({t:'move',x:0,z:0});lastMove=''}
window.addEventListener('blur',()=>{clearInput();sendStop()});
window.addEventListener('pagehide',()=>{if(socket){let w=socket;socket=null;w.close()}});
window.addEventListener('pageshow',e=>{if(e.persisted)connect()});
function sendMove(){
 if(!ready||mode!=='world'||document.hidden)return;
 const k=inputs.keys;
 const x=+k.has('right')-k.has('left')+inputs.touchX+inputs.padX,z=+k.has('back')-k.has('forward')+inputs.touchY+inputs.padY;
 const vx=clamp(cos(P.yaw)*x+sin(P.yaw)*z,-1,1),vz=clamp(-sin(P.yaw)*x+cos(P.yaw)*z,-1,1),run=k.has('guard');
 const stamp=vx+':'+vz+':'+run;
 if(stamp===lastMove&&((!vx&&!vz)||performance.now()-lastSent<210))return;
 send({t:'move',x:vx,z:vz,run});lastMove=stamp;lastSent=performance.now()
}
setInterval(sendMove,50);setInterval(()=>{if(online)send({t:'ping',n:performance.now()})},1800);
function minimapOnline(){
 let cv=$('mini');if(!cv)return;
 const ctx=cv.getContext('2d'),scale=state.realm?1.8:91/DH.radius;
 const X=x=>100+x*scale,Z=z=>100+(z+(state.realm?38:0))*scale;
 const dot=(x,z,r,c)=>{ctx.beginPath();ctx.arc(X(x),Z(z),r,0,TAU);ctx.fillStyle=c;ctx.fill()};
 ctx.clearRect(0,0,200,200);ctx.fillStyle='#10171ddd';ctx.fillRect(0,0,200,200);ctx.font='bold 13px Segoe UI';ctx.textAlign='center';
 if(!state.realm){
  dot(LAKE.x,LAKE.z,scale*LAKE.r,'#39708c');ctx.strokeStyle='#9c8564';ctx.lineWidth=1.8;
  for(const z of DH.zones){
   ctx.beginPath();ctx.moveTo(X(0),Z(10));ctx.lineTo(X(z.x*.38),Z(z.z*.48+10));ctx.lineTo(X(z.x),Z(z.z));ctx.stroke();
   dot(z.x,z.z,4.4,z.level>C.level?'#997c67':'#ffe3a2');
   ctx.fillStyle='#f1deb7';ctx.fillText(z.level,X(z.x),Z(z.z)-7)
  }
  dot(0,-53,6,'#ff8742');dot(DH.gate.x,DH.gate.z,3,'#bd92ff')
 }else for(let i=0;i<4;i++){ctx.fillStyle='#67637f';ctx.fillRect(80,Z(-i*26)-17,40,34)}
 for(const m of state.monsters)dot(m.x,m.z,2,'#ed736a');
 for(const u of state.people){dot(u.x,u.z,3,'#85e9b0');for(const s of u.pets||[])dot(s.x,s.z,1.55,'#aaffee')}
 if(state.route){ctx.save();ctx.strokeStyle='#ffdd87';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(X(P.x),Z(P.z));for(const [x,z] of state.route.points)ctx.lineTo(X(x),Z(z));ctx.stroke();const [x,z]=state.route.points.at(-1);dot(x,z,4,'#fff3af');ctx.restore()}
 ctx.save();ctx.translate(X(P.x),Z(P.z));ctx.rotate(-P.yaw);ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,4);ctx.lineTo(-6,6);ctx.closePath();ctx.fillStyle='#8afaff';ctx.fill();ctx.restore()
}
function renderHUD(){
 if(!$('betaHUD')||P.t<lastMap)return;lastMap=P.t+.1;minimapOnline();
 const z=DH.zone(P),t=target();
 $('goal').textContent=state.realm?'Cripta do Rei Esquecido · '+(state.stage+1)+'/4':DH.distance(P,DUN)<17?'Fortaleza de Kaeldris':z.name+(DH.safe(P)?' · Refúgio':'');
 $('netLine').textContent=social.list.length+' online · '+ping+' ms';
 $('betaXP').max=DH.need(C.level);$('betaXP').value=C.level===DH.maxLevel?DH.need(DH.maxLevel):C.xp;
 $('betaXPText').textContent=C.level===DH.maxLevel?'Nível máximo':C.xp.toLocaleString('pt-BR')+' / '+DH.need(C.level).toLocaleString('pt-BR')+' XP';
 for(const [id,name,v,m,color]of [['hpOrb','Vida',C.hp,maxHP(),'#932d36'],['mpOrb','Mana',C.mp,maxMP(),'#255588']]){
  $(id).textContent=name+' '+Math.ceil(v)+' / '+m;$(id).style.background='linear-gradient(90deg,'+color+' '+(100*v/m)+'%,#10121c 0)'
 }
 $('autoHunt').textContent='Caça automática · '+(autoHunt?'ON':'OFF');$('autoHunt').classList.toggle('enabled',autoHunt);
 $('quickRPG').querySelector('[data-act=potion]').textContent='Q · Poção ×'+C.potions;
  const energy=state.energy||0,style=DH.discipline[C.cls];
 $('betaStatus').textContent=C.name+' · '+(C.sub||C.cls)+' · Nv. '+C.level+' · '+C.gold+' ouro · '+style.resource+' '+energy+'/100'+(DH.awakening(C)?' · Despertar '+DH.awakening(C):'')+(state.guard?' · Imune':'');
 $('powerFill').style.width=energy+'%';$('powerFill').style.setProperty('--class',style.color);
 C.bar.forEach((id,i)=>{
  const f=DH.catalogue[C.cls][id],b=$('bs'+i),cd=Math.ceil(state.cd[i]||0);
  const v=f?DH.statsFor(C,id,C.skills[id],energy):null;
  const stamp=[C.cls,id,cd,v?.cost,v?.damage,v?.cd,C.level,C.skills[id],v?.spend].join('-');
  if(b.dataset.stamp!==stamp){
   b.dataset.stamp=stamp;
   b.innerHTML='<span class="rpgkey">'+(i+1)+'</span><span class="rpgicon">'+(f?Seals.icon(C.cls,id):'◇')+'</span><span>'+(f?f.name:'Vazio')+'</span>'+(cd?'<span class="rpgcd">'+cd+'s</span>':'');
   b.title=f?f.name+' · '+v.cost+' mana · '+v.cd+' s · '+TalentBook.describe(f,v):'Escolha uma habilidade em K'
  }
  b.disabled=!f||cd>0||C.mp<v.cost
 });
let tip='';if(state.realm)tip=state.loot?'Baú coletado · Sair da Cripta':state.clear?'E · '+(state.stage===3?'Abrir baú':state.stage===1&&state.runes!==3?'Ativar runas azuis':'Ativar selo'):state.stage<2?'Onda '+state.wave+'/3 · Avance ao norte':'Derrote o guardião · avance ao norte';
 else if(DH.distance(P,DH.gate)<3.8&&DH.distance(P,z)>2.6)tip='E · Entrada da Cripta';
 else if(DH.safe(P))tip='E · Falar com '+z.npc;
 else if(!state.route&&[0,1,2].some(j=>!(C.gather[z.i+':'+j]>state.time)&&DH.distance(P,DH.node(z,j))<2.9))tip='E · Coletar '+z.resource;
 else if(tip===''&&t)tip=t.name+' · '+t.hp+'/'+t.max+' · '+Math.round(dist(t))+' m';
 else if(C.level<3)tip='Tab · Selecionar    1 · Atacar    H · Caça automática';
 const wind=state.monsters.find(m=>m.wind&&DH.distance(m.wind,P)<=m.wind.r+2)?.wind;
 if(wind)tip=wind.inner?'Entre no círculo verde ou saia do vermelho!':'Saia do círculo vermelho!';
 if(state.route&&!wind)tip='';
 const line=$('actionLine'),cmd=tip.startsWith('E ·')?'interact':state.loot?'exit':'';
 if(line.textContent!==tip)line.innerHTML=cmd?btn(cmd,safeText(tip)):safeText(tip);
 const track=$('track');let mark=(social.event?'<b>'+safeText(social.event)+'</b>':'')+(invited?'<b>Convite de '+safeText(invited)+' · G</b>':'')+
 (state.realm?'<b>Sala '+(state.stage+1)+'</b>':'')+routeHUD();
  if(state.route&&track.dataset.route===String(state.route.i)&&$('routeDistance'))$('routeDistance').textContent=routeDistance(state.route);
 else if(track.dataset.mark!==mark){track.innerHTML=mark;track.dataset.mark=mark;track.dataset.route=String(state.route?.i)}
$('groupHUD').innerHTML=state.party.filter(([id])=>id!==selfId).map(([id,h,m])=>'<div>'+safeText(social.list.find(v=>v.id===id)?.name||'Aliado')+' · '+h+'/'+m+'</div>').join('')
}
let lastFrame=0;
function main(ms){
 if(!config.cap||ms-lastFrame>=1000/config.cap-1.1){
  let dt=clamp((ms-lastFrame)*.001,0,.105);lastFrame=ms;score();frames4++;
  if(ms-last4>=1000){const fps=frames4*1000/(ms-last4);last4=ms;frames4=0;
   if(perfOn)perf.textContent=Math.round(fps)+' FPS · '+ping+' ms · '+(performance.memory?(performance.memory.usedJSHeapSize/1048576).toFixed(1)+' MB JS':'memória indisponível')+'\n'+renderer.info.render.calls+' chamadas · '+renderer.info.render.triangles+' triângulos'
  }
  if(C&&state){dhLineup.visible=false;updateGear();worldFrame(dt);drawPreview()}
  else{menuT+=dt;pose(null,menuT)}
 }
 requestAnimationFrame(main)
}
resize();authPage();requestAnimationFrame(main);connect();
