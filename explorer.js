window.TuesdayExplorer = (() => {
  "use strict";
  const G=window.Tuesday3D, D=window.TuesdayDisc, M=window.TuesdayModels;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.min(1,t);
  const distance=(s,o)=>Math.hypot(s.x-o.x,s.z-o.z);
  function create(canvas,hooks) {
    const render=G.renderer(canvas), keys=new Set();
    let state=null,prefs,active=false,blocked=false,focus=null,near=[],keyStr="",room,env,actor,ghost,animal,charm;
    let last=0,clock=0,eye=null,look=null,walkSpeed=0,travel=0,vertical=0,drag=null,frame=0,doorTime=null,doorStart=null;
    const reduced=()=>prefs.motion==="still"||(prefs.motion==="system"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
    function place(root,id,x,y,z,size=1,yaw=0) {
      const obj=M.object(G,root,id);obj.p=[x,y,z];obj.s=[size,size,size];obj.r[1]=yaw;return obj;
    }
    function blockedAt(x,z) {
      return room.walls.some(([x0,x1,z0,z1])=>x>x0-.13&&x<x1+.13&&z>z0-.13&&z<z1+.13);
    }
    function relocateIfNecessary(){
      if(!blockedAt(state.x,state.z))return;
      for(let radius=.12;radius<3;radius+=.12)for(let i=0;i<16;i++){
        const a=i*Math.PI/8,b=room.bounds,x=clamp(state.x+Math.cos(a)*radius,b[0],b[1]),z=clamp(state.z+Math.sin(a)*radius,b[2],b[3]);
        if(!blockedAt(x,z)){state.x=x;state.z=z;return;}
      }
      [state.x,state.z]=room.start;
    }
    function findNear(force=false){
      if(!state)return;
      near=room.objects.filter(o=>distance(state,o)<=o.reach).sort((a,b)=>distance(state,a)-distance(state,b));
      const next=near.map(o=>o.id).join("/");
      if(force||next!==keyStr){keyStr=next;hooks.near(near);}
      if(state.room==="quay"&&Math.hypot(state.x-2.83,state.z+4)<4.45&&!state.entries.includes("signal"))hooks.signal();
    }
    function setRoom(s){
      state=s;room=D.rooms[s.room];relocateIfNecessary();const root=G.group();
      env=window.TuesdayPlaces.build(G,root,s.room);actor=M.fiji(G,root);ghost=null;animal=null;charm=null;
      if(s.room==="quay"){animal=place(root,"raccoon",-1.65,.036,2,.88,.16);}
      if(s.room==="shop"){
        ghost=place(root,"ghost",2.46,1.35,-1.62,.66,-.29);
        place(root,"cup",1.26,.94,-1.43,1.12);place(root,"cup",2.02,.94,-1.65,.94);
      }
      if(s.room==="roof")animal=place(root,"raccoon",-1.55,.012,-1.50,.94,.2);
      if(s.room==="merch"){place(root,"tape",-1.61,1.085,-1.05,.96,.20);charm=place(root,"charm",1.61,1.14,-1.05,.92,-.17);}
      const shadow=G.cylinder(actor.root,0,.015,0,.28,.28,.008,12,"#57445e");shadow.s[2]=.71;
      actor.root.p=[s.x,0,s.z];actor.root.r[1]=s.face;env.door&&(env.door.r[1]=0);
      render.setRoot(root);last=0;walkSpeed=0;eye=null;look=null;doorTime=null;focus=null;vertical=0;clearKeys();
      canvas.dataset.renderer=render.mode;canvas.dataset.room=s.room;findNear(true);resize();frameOnce(0,true);
    }
    function resize(){
      if(!prefs)return;const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
      const height=render.mode==="WebGL"?prefs.resolution:Math.min(320,prefs.resolution);
      const width=Math.max(1,Math.round(height*w/h));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    }
    function clearKeys(){keys.clear();travel=0;drag=null;}
    function displace(dx,dz){
      const b=room.bounds,x=clamp(state.x+dx,b[0],b[1]);if(!blockedAt(x,state.z))state.x=x;
      const z=clamp(state.z+dz,b[2],b[3]);if(!blockedAt(state.x,z))state.z=z;
    }
    function walk(dt) {
      if(blocked||doorTime!==null){walkSpeed=0;return;}
      let f=(keys.has("w")||keys.has("arrowup")?1:0)-(keys.has("s")||keys.has("arrowdown")?1:0);
      const h=(keys.has("d")||keys.has("arrowright")?1:0)-(keys.has("a")||keys.has("arrowleft")?1:0);
      const wheel=Math.sign(travel)*Math.min(Math.abs(travel),dt*4.3);travel-=wheel;
      const length=Math.hypot(f,h)||1;
      f=f/length*dt*2.85+wheel;const strafe=h/length*dt*2.85;
      const sin=Math.sin(state.yaw),cos=Math.cos(state.yaw),dx=-sin*f+cos*strafe,dz=-cos*f-sin*strafe;
      const oldX=state.x,oldZ=state.z;displace(dx,dz);
      const dist=Math.hypot(state.x-oldX,state.z-oldZ);
      walkSpeed=dt?Math.min(1,dist/(dt*2.5)):0;
      if(dist>.00001){
        state.face=angle(state.face,Math.atan2(-dx,-dz),dt*12);findNear();hooks.moved();
      }
    }
    function cameraPose(){
      const r=state.room,sin=Math.sin(state.yaw),cos=Math.cos(state.yaw);
      if(focus){
        const x=.45*state.x+.55*focus.x,z=.45*state.z+.55*focus.z,y=(1.36+focus.y)*.5;
        const dir=Math.atan2(state.x-focus.x,state.z-focus.z)+.63;
        return [[x+Math.sin(dir)*2.62,y+.50,z+Math.cos(dir)*2.62],[x,y-.04,z]];
      }
      const aim=[state.x-sin*.58,1.26+vertical,state.z-cos*.58];
      let dist=window.innerWidth<560?3.82:3.47;
      // Ceiling-less rooms have a cutaway on the entry side. Keep the lens
      // inside their side and rear walls; open sea and the entry side are clear.
      const xLimit=r==="quay"?3.17:room.bounds[1]+.15;
      if(sin>.001)dist=Math.min(dist,(xLimit-state.x)/sin);
      if(r!=="quay"&&sin<-.001)dist=Math.min(dist,(room.bounds[0]-.15-state.x)/sin);
      if(r!=="quay"&&r!=="roof"&&cos<-.001)dist=Math.min(dist,(room.bounds[2]-.16-state.z)/cos);
      dist=Math.max(.39,dist);
      return [[state.x+sin*dist,1.79+.33*(dist/3.15)+vertical*.8,state.z+cos*dist],aim];
    }
    function frameOnce(dt,snap=false){
      if(!state)return;clock+=dt;walk(dt);
      if(doorTime!==null){
        doorTime+=dt;const t=Math.min(1,doorTime/.44);
        if(env.door)env.door.r[1]=1.39*t;
        const step=clamp((doorTime-.13)/.65,0,1),smooth=step*step*(3-2*step);
        state.x=doorStart[0]+(3.12-doorStart[0])*smooth;state.z=doorStart[1]+(-4-doorStart[1])*smooth;walkSpeed=step>0&&step<1?.85:0;
        state.yaw=angle(state.yaw,-Math.PI/2,Math.min(1,dt*8));state.face=angle(state.face,-Math.PI/2,dt*10);
      }
      actor.root.p=[state.x,0,state.z];actor.root.r[1]=state.face;actor.animate(clock,walkSpeed,reduced());
      env.animate?.(clock,reduced());
      if(ghost){ghost.p[1]=1.35+(reduced()?0:Math.sin(clock*1.7)*.048);ghost.r[2]=reduced()?0:Math.sin(clock*1.4)*.035;}
      if(animal)animal.r[1]=.20+(reduced()?0:Math.sin(clock*.72)*.09);
      if(charm)charm.p[1]=1.14+(reduced()?0:Math.sin(clock*1.35)*.034);
      const [newEye,newAim]=cameraPose(),mix=snap||reduced()?1:Math.min(1,dt*12);
      if(!eye){eye=newEye;look=newAim;}else for(let i=0;i<3;i++){eye[i]+=(newEye[i]-eye[i])*mix;look[i]+=(newAim[i]-look[i])*mix;}
      const outside=state.room==="roof"||state.room==="quay";
      render.draw(eye,look,{fov:window.innerWidth<560?1.04:.92,exterior:outside,time:reduced()?0:clock,
        fog:outside?"#a47dae":"#614760",density:outside?.006:.018});
    }
    function tick(now){
      frame=requestAnimationFrame(tick);
      if(!active||document.hidden||!state){last=0;return;}
      if(last&&now-last<(render.mode==="WebGL"?28:73))return;
      const dt=last?Math.min(.12,(now-last)/1000):0;last=now;
      if(blocked&&!focus&&doorTime===null&&hooks.covered())return;
      frameOnce(dt);
    }
    canvas.addEventListener("pointerdown",e=>{
      if(!active||blocked||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove",e=>{
      if(!drag||e.pointerId!==drag.id||blocked)return;
      state.yaw-=(e.clientX-drag.x)*.008*prefs.sensitivity;
      vertical=clamp(vertical+(e.clientY-drag.y)*.002*prefs.sensitivity,-.45,.42);
      drag.x=e.clientX;drag.y=e.clientY;hooks.moved();
    });
    canvas.addEventListener("lostpointercapture",()=>{drag=null;});
    canvas.addEventListener("pointerup",()=>{drag=null;});
    canvas.addEventListener("wheel",e=>{
      if(!active||blocked||e.ctrlKey)return;e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?160:1);
      travel=clamp(travel+delta*.0075,-3,3);
    },{passive:false});
    window.addEventListener("blur",clearKeys);document.addEventListener("visibilitychange",clearKeys);
    const observer=new ResizeObserver(()=>{resize();if(active&&state&&blocked)frameOnce(0,true);});observer.observe(canvas);
    frame=requestAnimationFrame(tick);
    return {setRoom,preferences(p){prefs=p;resize();},setActive(v){active=v;last=0;clearKeys();},setBlocked(v){blocked=v;clearKeys();},
      key(k,down){if(down&&active&&!blocked)keys.add(k);else keys.delete(k);},
      focus(o){focus=o||null;if(o)state.face=Math.atan2(state.x-o.x,state.z-o.z);},
      recenter(){state.yaw=state.face;vertical=0;hooks.moved();},
      orbit(n){state.yaw+=n;hooks.moved();},openDoor(){doorTime=0;doorStart=[state.x,state.z];},renderer:render.mode};
  }
  return {create};
})();
