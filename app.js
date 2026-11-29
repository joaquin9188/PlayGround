import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const $=id=>document.getElementById(id);
const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,5500);
scene.fog=new THREE.FogExp2(0x9cad9d,.00052);
scene.add(new THREE.HemisphereLight(0xc9e1ff,0x35402d,2.1));
const sun=new THREE.DirectionalLight(0xffe6bc,3.2);sun.position.set(-180,350,240);scene.add(sun);
const fill=new THREE.DirectionalLight(0x91b8cb,1.1);fill.position.set(200,100,-280);scene.add(fill);
const clock=new THREE.Clock();
const biomeNames={forest:'EVERGREEN FOREST',desert:'REDSTONE DESERT',snow:'ALPINE FRONTIER',coast:'SUNBREAK COAST'};
const biomeColors={forest:new THREE.Color('#244b35'),desert:new THREE.Color('#b99059'),snow:new THREE.Color('#d9e3e1'),coast:new THREE.Color('#55785b')};
const weatherDisplay={clear:'CLEAR',rain:'RAIN',snow:'SNOW',fog:'FOG'};
const carNames=['Apex RS','Vortex GT','Falcon XR','Raven S','Solstice R','Titan Rally','Monarch X','Comet Turbo','Nomad 4x4','Eclipse Z','Arrow Sport','Wildcat ST','Orion V8','Mirage GT','Tempest RS','Atlas Trail','Nova R','Pioneer X','Phantom S','Riptide GT'];
const carColors=['#d9ed45','#ff553e','#51a9db','#e8e4dc','#bc45c7','#f2a13f','#67d3b1','#f5d733','#e23859','#7183ec','#e2f0f3','#ff7c37','#8dd04c','#a8b5bd','#ed5348','#d6ae6e','#aaeddf','#6f77d4','#c9de43','#d488ec'];
let selectedCar=0,car={x:0,z:30,speed:0,heading:0},driveStarted=false,paused=false,assist=true;
let weatherMode='auto',weather='clear',weatherTimer=0,biome='coast',oldBiome='coast';
const checkpointZ=[-3000,-2100,-1200,300,1200,2100,3000];
const eventNames=['DESERT SURGE','COASTAL SPRINT','FROSTLINE RUN','FOREST RALLY','RIDGECREST DASH','HORIZON TOUR','SUNSET STAGE'];
let checkpointIndex=0,checkpointFlash=0;
const sceneryColliders=[];
const eventMarkers=[];
let controls={};const wheelMeshes=[];let carRoot;
const rand=(x,z=0)=>{let n=Math.sin(x*127.1+z*311.7+73.3)*43758.5453;return n-Math.floor(n)};
function biomeAt(z){if(z>640)return 'forest';if(z>80)return 'snow';if(z>-640)return 'coast';return 'desert'}
function roadX(z){return Math.sin(z*.0022)*82+Math.sin(z*.0063)*21+Math.sin(z*.0007)*95}
function groundY(x,z){const b=biomeAt(z),r=rand(Math.floor(x/200),Math.floor(z/180));let h=2.2*Math.sin(x*.006+z*.002)+2.8*Math.sin(z*.0034+x*.002);if(b==='snow')h+=19+Math.sin(z*.006)*8+Math.cos(x*.004)*10;if(b==='desert')h+=9+Math.sin(z*.008+x*.002)*7+Math.sin(x*.007)*4;if(b==='forest')h+=12+Math.sin(z*.005)*11+Math.cos(x*.008)*5;if(b==='coast')h+=2+Math.sin(z*.004)*3;if(Math.abs(x-roadX(z))<17)h*=.26;return h}
function makeTerrain(){
 const nx=165,nz=570,w=2500,d=7600,verts=[],colors=[],indices=[];
 for(let j=0;j<=nz;j++){let z=3800-j*d/nz;for(let i=0;i<=nx;i++){let x=(i/nx-.5)*w;verts.push(x,groundY(x,z),z);const b=biomeAt(z),base=biomeColors[b].clone(),variation=(rand(i,j)-.5)*.11;let elevation=groundY(x,z);if(b==='snow'&&Math.abs(x-roadX(z))>30&&elevation>27)base.lerp(new THREE.Color('#ffffff'),.53);if(b==='desert'&&Math.abs(x-roadX(z))>20&&rand(i,j)>.82)base.lerp(new THREE.Color('#c66b44'),.36);if(b==='forest'&&Math.abs(x-roadX(z))>20&&rand(i,j)>.88)base.lerp(new THREE.Color('#a09254'),.25);base.offsetHSL(0,0,variation);colors.push(base.r,base.g,base.b);}}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let a=j*(nx+1)+i,b=a+1,c=a+nx+1,e=c+1;indices.push(a,b,c,b,e,c)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98}));mesh.receiveShadow=true;scene.add(mesh);
}
function ribbon(points,width,material,offset=.06){const positions=[],indices=[];for(let i=0;i<points.length;i++){const p=points[i],before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)],dx=after.x-before.x,dz=after.z-before.z,len=Math.hypot(dx,dz)||1,nx=dz/len,nz=-dx/len;positions.push(p.x+nx*width/2,p.y+offset,p.z+nz*width/2,p.x-nx*width/2,p.y+offset,p.z-nz*width/2);if(i<points.length-1){let a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,b,c,b,d,c)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();const m=new THREE.Mesh(g,material);scene.add(m);return m}
function makeRoad(){
 const pts=[];for(let z=3800;z>=-3800;z-=8)pts.push({x:roadX(z),y:groundY(roadX(z),z),z});
 ribbon(pts,18,new THREE.MeshStandardMaterial({color:0x282e2d,roughness:.91}),.13);
 ribbon(pts,21,new THREE.MeshStandardMaterial({color:0x716f64,roughness:1}),.08);
 ribbon(pts,17.4,new THREE.MeshStandardMaterial({color:0x313635,roughness:.9}),.18);
 // Broken center line follows the same winding road.
 const dash=[];for(let i=0;i<pts.length;i+=9)if(Math.floor(i/9)%2===0)dash.push(pts.slice(i,Math.min(i+4,pts.length)));
 const markMat=new THREE.MeshStandardMaterial({color:0xd9d3b3,roughness:.65,emissive:0x343124});for(const segment of dash)if(segment.length>1)ribbon(segment,.2,markMat,.22);
 const edgeMat=new THREE.MeshStandardMaterial({color:0xc2b99a,roughness:.8});for(const side of [-1,1]){const edge=pts.map(p=>({x:p.x+side*8.15,y:p.y,z:p.z}));ribbon(edge,.16,edgeMat,.22)}
}
function makeRoadNetwork(){
  const routes=[
    {name:'coast west trail',base:-420,amp:170,length:1450,side:-1,width:9},
    {name:'desert ridge trail',base:-1720,amp:190,length:1250,side:-1,width:8},
    {name:'forest east trail',base:1220,amp:150,length:1350,side:1,width:9},
    {name:'snow pass',base:390,amp:210,length:1000,side:1,width:8}
  ];
  for(const route of routes){
    const pts=[];
    const start=route.base-route.length/2,end=route.base+route.length/2;
    for(let z=start;z<=end;z+=12){
      const t=(z-start)/route.length;
      const x=roadX(z)+route.side*(170+Math.sin(t*Math.PI)*route.amp);
      pts.push({x,y:groundY(x,z),z});
    }
    ribbon(pts,route.width,new THREE.MeshStandardMaterial({color:0x493f31,roughness:.95}),.12);
    ribbon(pts,route.width*.78,new THREE.MeshStandardMaterial({color:0x625746,roughness:.98}),.16);
  }
}
function makeCheckpointMarkers(){
  const archMat=new THREE.MeshStandardMaterial({color:0xd8ff3e,emissive:0x6c8319,emissiveIntensity:.8,roughness:.35});
  const poleMat=new THREE.MeshStandardMaterial({color:0x151c18,roughness:.65});
  checkpointZ.forEach((z,i)=>{
    const rx=roadX(z),ry=groundY(rx,z);
    const group=new THREE.Group();group.position.set(rx,ry,z);
    for(const x of [-5.8,5.8]){const pole=new THREE.Mesh(new THREE.BoxGeometry(.32,4.8,.32),poleMat);pole.position.set(x,2.4,0);pole.castShadow=true;group.add(pole)}
    const beam=new THREE.Mesh(new THREE.BoxGeometry(12,0.38,.38),archMat);beam.position.y=4.7;beam.castShadow=true;group.add(beam);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(4.8,.72,.18),archMat);panel.position.set(0,5.35,0);group.add(panel);
    eventMarkers.push(group);scene.add(group);
  });
}
function instancedFoliage(){
 const trunkGeo=new THREE.CylinderGeometry(.32,.55,5,6),treeGeo=new THREE.ConeGeometry(3.2,10,7),pineGeo=new THREE.ConeGeometry(3,10,7),cactusGeo=new THREE.CylinderGeometry(.7,.9,5,7);
 const trunkMat=new THREE.MeshStandardMaterial({color:0x554331,roughness:1}),leafMats=[0x234d32,0x315b38,0x416540].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.96})),snowMat=new THREE.MeshStandardMaterial({color:0xe8f0ed,roughness:.9}),cactusMat=new THREE.MeshStandardMaterial({color:0x587b46,roughness:.9}),rockMat=new THREE.MeshStandardMaterial({color:0x746e63,roughness:1});
 const groups=[];const get=(geo,mat,count)=>{const m=new THREE.InstancedMesh(geo,mat,count);m.count=0;m.castShadow=true;m.receiveShadow=true;scene.add(m);groups.push(m);return m};
 const trunks=get(trunkGeo,trunkMat,600),forestLeaves=leafMats.map(m=>get(treeGeo,m,350)),snowPines=leafMats.map(m=>get(pineGeo,m,300)),snowTips=get(pineGeo,snowMat,300),cacti=get(cactusGeo,cactusMat,350),rocks=get(new THREE.DodecahedronGeometry(1,0),rockMat,500);
 const dummy=new THREE.Object3D();let ti=0,fi=[0,0,0],si=[0,0,0],sni=0,ci=0,ri=0;
 function put(mesh,index,x,y,z,sx,sy,sz,rot=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,rot,0);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);mesh.count=Math.max(mesh.count,index+1)}
 function collider(x,z,radius){if(Math.abs(x-roadX(z))>24)sceneryColliders.push({x,z,radius})}
 for(let n=0;n<1050;n++){
  let z=-3550+rand(n,17)*7100,b=biomeAt(z),side=rand(n,29)>.5?1:-1;let x=roadX(z)+side*(32+rand(n,53)*570),y=groundY(x,z),scale=.7+rand(n,41)*1.8;
  if(b==='forest'){put(trunks,ti++,x,y+2.5*scale,z,.65*scale,scale,.65*scale,rand(n,81)*6);let group=Math.floor(rand(n,93)*3);put(forestLeaves[group],fi[group]++,x,y+8*scale,z,scale,scale,scale,rand(n,87)*6);collider(x,z,2.2*scale)}
  else if(b==='snow'){let group=Math.floor(rand(n,99)*3);put(snowPines[group],si[group]++,x,y+5*scale,z,scale,scale,scale,rand(n,31)*6);put(snowTips,sni++,x,y+8*scale,z,scale*.61,scale*.72,scale*.61,rand(n,35)*6);collider(x,z,2*scale)}
  else if(b==='desert'){if(rand(n,45)>.34){put(cacti,ci++,x,y+2.5*scale,z,.75*scale,scale,.75*scale,rand(n,11)*6);collider(x,z,1.2*scale)}else{put(rocks,ri++,x,y+.6*scale,z,2*scale,.8*scale,1.5*scale,rand(n,61)*6);collider(x,z,1.8*scale)}}
  else {if(rand(n,73)>.58){put(trunks,ti++,x,y+1.6*scale,z,.45*scale,.65*scale,.45*scale,rand(n,81)*6);put(forestLeaves[Math.floor(rand(n,75)*3)],fi[Math.floor(rand(n,75)*3)]++,x,y+4.4*scale,z,.62*scale,.95*scale,.62*scale,rand(n,87)*6)}else{put(rocks,ri++,x,y+.4*scale,z,1.5*scale,.6*scale,1.2*scale,rand(n,61)*6);collider(x,z,1.4*scale)}}
 }
 for(const m of groups){m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere()}
}
function buildCar(){
 carRoot=new THREE.Group();scene.add(carRoot);const bodyMat=new THREE.MeshPhysicalMaterial({color:carColors[selectedCar],metalness:.64,roughness:.24,clearcoat:1,clearcoatRoughness:.16});const glassMat=new THREE.MeshPhysicalMaterial({color:0x18272b,metalness:.58,roughness:.16,transparent:true,opacity:.89});const dark=new THREE.MeshStandardMaterial({color:0x101414,roughness:.42});const chrome=new THREE.MeshStandardMaterial({color:0xd6d6c6,metalness:.75,roughness:.25});
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.15,.62,4.55),bodyMat);body.position.y=.95;body.castShadow=true;carRoot.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(2.02,.24,1.38),bodyMat);hood.position.set(0,1.25,-1.34);carRoot.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.58,.78,1.95),glassMat);cabin.position.set(0,1.56,.05);cabin.castShadow=true;carRoot.add(cabin);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(1.52,.12,1.58),bodyMat);roof.position.set(0,1.98,.02);carRoot.add(roof);
 const front=new THREE.Mesh(new THREE.BoxGeometry(1.82,.18,.12),dark);front.position.set(0,.82,-2.31);carRoot.add(front);
 const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.05,.17,.19),bodyMat);bumper.position.set(0,.69,-2.34);carRoot.add(bumper);
 const rear=new THREE.Mesh(new THREE.BoxGeometry(1.92,.17,.13),dark);rear.position.set(0,.87,2.3);carRoot.add(rear);
 const headMat=new THREE.MeshStandardMaterial({color:0xf9f1d2,emissive:0xd7e9ef,emissiveIntensity:2});for(const x of [-.72,.72]){const h=new THREE.Mesh(new THREE.BoxGeometry(.52,.12,.08),headMat);h.position.set(x,1.06,-2.3);carRoot.add(h);const tail=new THREE.Mesh(new THREE.BoxGeometry(.47,.13,.08),new THREE.MeshStandardMaterial({color:0xff3227,emissive:0xb62016,emissiveIntensity:1.6}));tail.position.set(x,.99,2.31);carRoot.add(tail)}
 const wheelGeo=new THREE.CylinderGeometry(.44,.44,.28,20);wheelGeo.rotateZ(Math.PI/2);for(const x of [-1.08,1.08])for(const z of [-1.5,1.5]){const pivot=new THREE.Group();pivot.position.set(x,.62,z);carRoot.add(pivot);const tire=new THREE.Mesh(wheelGeo,dark);tire.castShadow=true;pivot.add(tire);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.3,12),chrome);hub.rotation.z=Math.PI/2;pivot.add(hub);wheelMeshes.push({pivot,tire,z})}
 const spoiler=new THREE.Mesh(new THREE.BoxGeometry(1.6,.08,.28),bodyMat);spoiler.position.set(0,1.65,2.08);carRoot.add(spoiler);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.1,28),new THREE.MeshBasicMaterial({color:0x07100c,transparent:true,opacity:.28,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.12;shadow.scale.set(1,1.42,1);carRoot.add(shadow);
 carRoot.position.set(car.x,groundY(car.x,car.z),car.z);
}
function replaceCar(){if(carRoot)scene.remove(carRoot);wheelMeshes.length=0;buildCar()}
function makeSky(){const geo=new THREE.SphereGeometry(4800,32,20);const mat=new THREE.MeshBasicMaterial({color:0x8db3c4,side:THREE.BackSide});scene.add(new THREE.Mesh(geo,mat));const sunBall=new THREE.Mesh(new THREE.SphereGeometry(32,20,20),new THREE.MeshBasicMaterial({color:0xffefcf}));sunBall.position.set(-800,580,-1000);scene.add(sunBall)}
function makeWeatherParticles(){const count=weather==='snow'?1300:weather==='rain'?2200:0;const g=new THREE.BufferGeometry();const positions=new Float32Array(count*3);for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*150;positions[i*3+1]=Math.random()*90;positions[i*3+2]=(Math.random()-.5)*170}g.setAttribute('position',new THREE.BufferAttribute(positions,3));const p=new THREE.Points(g,new THREE.PointsMaterial({color:weather==='snow'?0xf1fbff:0xbedde7,size:weather==='snow'?.22:.11,transparent:true,opacity:weather==='snow'?.85:.5,sizeAttenuation:true}));p.userData.kind=weather;scene.add(p);return p}
let particles=makeWeatherParticles();
function setWeather(next){weather=next;if(particles)scene.remove(particles);particles=makeWeatherParticles();const fog=weather==='fog';scene.fog.density=fog?.0019:(weather==='rain'?.0009:.00052);sun.intensity=weather==='rain'?1.65:weather==='fog'?1.2:3.2;fill.intensity=weather==='snow'?1.5:1.1;const label=weather==='snow'?'-2°C':weather==='rain'?'12°C':weather==='fog'?'8°C':'18°C';$('weatherLabel').textContent=`${weatherDisplay[weather]} · ${label}`}
function chooseAutoWeather(b){let choices=b==='snow'?['snow','clear','fog']:b==='desert'?['clear','clear','fog']:b==='forest'?['clear','rain','fog']:['clear','rain','clear','fog'];setWeather(choices[Math.floor(Math.random()*choices.length)])}
function updateBiome(force=false){let next=biomeAt(car.z);if(next!==biome||force){oldBiome=biome;biome=next;$('locationName').textContent=biomeNames[biome];$('menuBiome').textContent=biomeNames[biome];$('toastText').textContent=biomeNames[biome];if(driveStarted&&next!==oldBiome){const t=$('toast');t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800)}if(weatherMode==='auto'){weatherTimer=80;chooseAutoWeather(biome)}}}
function applyAtmosphere(){const b=biomeAt(car.z);const schemes={forest:[0x91b6a1,0x809589,0x23442d],desert:[0xe9b985,0xc0a17b,0x8c5c37],snow:[0xb9d2dc,0xaabdc1,0x687d8b],coast:[0x9bc7d7,0x899f90,0x385d67]};let c=schemes[b];scene.background=new THREE.Color(c[0]);if(scene.fog instanceof THREE.FogExp2&&weather!=='fog')scene.fog.color.setHex(weather==='rain'?c[1]:c[2]);}
function setStartBiome(value){const starts={forest:1250,snow:390,coast:0,desert:-1050};if(value!=='auto')car.z=starts[value];car.x=roadX(car.z);car.speed=0;updateBiome(true);if(carRoot)carRoot.position.set(car.x,groundY(car.x,car.z),car.z)}
function updateCamera(dt){const forward=new THREE.Vector3(Math.sin(car.heading),0,-Math.cos(car.heading));const target=new THREE.Vector3(car.x,groundY(car.x,car.z)+1.2,car.z);let desired;if(driveStarted){desired=target.clone().add(new THREE.Vector3(forward.x*-9+Math.cos(car.heading)*5,4.6,forward.z*-9+Math.sin(car.heading)*5));desired.y=Math.max(desired.y,groundY(desired.x,desired.z)+3.5)}else{desired=target.clone().add(new THREE.Vector3(8,5.3,11));desired.x+=Math.sin(clock.elapsedTime*.11)*2}
 const blend=1-Math.exp(-dt*(driveStarted?3.5:1.1));camera.position.lerp(desired,blend);camera.lookAt(target.x,target.y+1.1,target.z-3.1);camera.fov=THREE.MathUtils.lerp(camera.fov,driveStarted?58:54,.04);camera.updateProjectionMatrix();}
function drawMap(){const c=$('minimap'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='rgba(12,23,19,.78)';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(1,-1);ctx.strokeStyle='rgba(220,237,192,.65)';ctx.lineWidth=2;ctx.beginPath();for(let z=car.z+500;z>=car.z-500;z-=8){const x=(roadX(z)-car.x)*.11,y=(z-car.z)*.11;if(z===car.z+500)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke();ctx.restore();ctx.strokeStyle='rgba(255,255,255,.13)';ctx.strokeRect(4,4,w-8,h-8)}
function handleWorldCollision(){
  if(car.z>3740){car.z=3740;car.speed*=-.12}
  if(car.z<-3740){car.z=-3740;car.speed*=-.12}
  if(car.x>1190){car.x=1190;car.speed*=-.12}
  if(car.x<-1190){car.x=-1190;car.speed*=-.12}
  for(const c of sceneryColliders){const dx=car.x-c.x,dz=car.z-c.z,dist=Math.hypot(dx,dz);if(dist<c.radius+1.15&&dist>0){const push=(c.radius+1.15-dist)/dist;car.x+=dx*push;car.z+=dz*push;car.speed*=.58}}
  const target=checkpointZ[checkpointIndex];
  if(target!==undefined&&Math.abs(car.z-target)<18&&Math.abs(car.x-roadX(target))<12){
    const completed=checkpointIndex+1;
    checkpointIndex=(checkpointIndex+1)%checkpointZ.length;
    checkpointFlash=2.8;
    $('toastText').textContent=`${eventNames[(completed-1)%eventNames.length]} · ${completed}/${checkpointZ.length}`;
    $('toast').classList.add('show');
    setTimeout(()=>$('toast').classList.remove('show'),2200);
  }
}

const pressed=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Space'].includes(e.key))e.preventDefault();controls[e.key===' '?'Space':e.key]=true;if(e.key==='Escape'&&driveStarted)togglePause()};const released=e=>{controls[e.key===' '?'Space':e.key]=false};addEventListener('keydown',pressed);addEventListener('keyup',released);addEventListener('blur',()=>controls={});
for(const btn of document.querySelectorAll('.mobile-controls button')){const key=btn.dataset.key;const on=e=>{e.preventDefault();controls[key]=true;btn.setPointerCapture?.(e.pointerId)};const off=e=>{e.preventDefault();controls[key]=false};btn.addEventListener('pointerdown',on);btn.addEventListener('pointerup',off);btn.addEventListener('pointercancel',off);btn.addEventListener('lostpointercapture',off)}
function startDrive(){driveStarted=true;paused=false;$('menuScreen').classList.add('hidden');$('garageScreen').classList.add('hidden');$('settingsScreen').classList.add('hidden');$('hud').classList.remove('hidden');$('pauseScreen').classList.add('hidden');$('settingsButton').classList.add('hidden');$('controlsHint').classList.remove('hidden');$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2600);updateBiome(true)}
function togglePause(){paused=!paused;$('pauseScreen').classList.toggle('hidden',!paused)}
$('playButton').onclick=startDrive;$('garageDrive').onclick=startDrive;$('pauseButton').onclick=togglePause;$('resumeButton').onclick=togglePause;
$('menuButton').onclick=()=>{driveStarted=false;paused=false;car.speed=0;$('pauseScreen').classList.add('hidden');$('hud').classList.add('hidden');$('menuScreen').classList.remove('hidden');$('settingsButton').classList.remove('hidden')};
$('garageButton').onclick=()=>{$('garageScreen').classList.remove('hidden');$('settingsButton').classList.add('hidden')};$('garageClose').onclick=()=>{$('garageScreen').classList.add('hidden');$('settingsButton').classList.remove('hidden')};
$('settingsButton').onclick=()=>{$('settingsScreen').classList.remove('hidden');$('settingsButton').classList.add('hidden')};$('settingsClose').onclick=()=>{$('settingsScreen').classList.add('hidden');$('settingsButton').classList.remove('hidden')};$('settingsDone').onclick=()=>{$('settingsScreen').classList.add('hidden');$('settingsButton').classList.remove('hidden')};
$('weatherSelect').onchange=e=>{weatherMode=e.target.value;if(weatherMode==='auto'){weatherTimer=80;chooseAutoWeather(biome)}else setWeather(weatherMode)};
$('biomeSelect').onchange=e=>{setStartBiome(e.target.value)};
$('assistToggle').onclick=()=>{assist=!assist;$('assistToggle').classList.toggle('on',assist);$('assistToggle').setAttribute('aria-pressed',String(assist))};
function updateGarage(){const name=carNames[selectedCar%carNames.length],color=carColors[selectedCar%carColors.length],power=72+Math.floor(rand(selectedCar,4)*28),grip=68+Math.floor(rand(selectedCar,7)*32);$('carName').textContent=name;$('carCount').textContent=`${String(selectedCar+1).padStart(2,'0')} / 100`;$('carSwatch').style.setProperty('--car-color',color);$('powerStat').textContent=power;$('gripStat').textContent=grip;$('powerBar').style.width=power+'%';$('gripBar').style.width=grip+'%';$('carType').textContent=['SPORT COUPE','RALLY SPEC','GRAND TOURER','OFF-ROAD AWD'][selectedCar%4]+'  /  AWD';replaceCar()}
$('prevCar').onclick=()=>{selectedCar=(selectedCar+99)%100;updateGarage()};$('nextCar').onclick=()=>{selectedCar=(selectedCar+1)%100;updateGarage()};
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);if(!paused){const gas=controls.ArrowUp||controls.KeyW||controls.w,brake=controls.Space||controls.ArrowDown||controls.KeyS||controls.s,left=controls.ArrowLeft||controls.KeyA||controls.a,right=controls.ArrowRight||controls.KeyD||controls.d;const steer=(right?1:0)-(left?1:0);if(driveStarted){if(gas)car.speed=Math.min(118,car.speed+34*dt);else car.speed=Math.max(0,car.speed-9*dt);if(brake)car.speed=Math.max(0,car.speed-82*dt);const maxTurn=(assist ? .62 : .87)*(0.28+car.speed/90);car.heading+=steer*maxTurn*dt*Math.min(1,car.speed/12);const worldSpeed=car.speed*.72;car.x+=Math.sin(car.heading)*worldSpeed*dt;car.z-=Math.cos(car.heading)*worldSpeed*dt;handleWorldCollision();const roadDelta=Math.abs(car.x-roadX(car.z));if(roadDelta>14)car.speed=Math.max(0,car.speed-(roadDelta-14)*.09);$('speed').textContent=String(Math.round(car.speed*1.72)).padStart(3,'0');$('gear').textContent=String(Math.min(6,1+Math.floor(car.speed/19)));if(weatherMode==='auto'){weatherTimer-=dt;if(weatherTimer<=0){weatherTimer=65+Math.random()*70;chooseAutoWeather(biome)}}updateBiome();applyAtmosphere()}
 const y=groundY(car.x,car.z);carRoot.position.set(car.x,y,car.z);carRoot.rotation.y=car.heading;for(const w of wheelMeshes){w.pivot.rotation.y=(w.z<0?steer*.28:0);w.tire.rotation.x-=car.speed*dt*.2}updateCamera(dt);if(particles){particles.position.set(car.x,groundY(car.x,car.z)+15,car.z);if(weather==='rain'||weather==='snow'){const a=particles.geometry.attributes.position.array;for(let i=0;i<a.length;i+=3){a[i+1]-=(weather==='rain'?38:5)*dt;if(a[i+1]<-10){a[i+1]=60+Math.random()*25;a[i]= (Math.random()-.5)*150;a[i+2]=(Math.random()-.5)*170}}particles.geometry.attributes.position.needsUpdate=true}}}renderer.render(scene,camera);drawMap();$('clock').textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false})}

makeSky();makeTerrain();makeRoad();makeRoadNetwork();makeCheckpointMarkers();instancedFoliage();buildCar();
updateBiome(true);applyAtmosphere();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))});
$('loading').classList.add('done');setTimeout(()=>$('loading').remove(),650);frame();
