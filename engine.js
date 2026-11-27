/* A small local 3D renderer. Models are ordinary JavaScript trees of rigid
   parts. Each static material is batched; animated joints keep their own
   transform, so moving Fiji never rebuilds the street's vertices. */
window.Tuesday3D = (() => {
  "use strict";
  const tau = Math.PI * 2;
  const identity = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  function multiply(a,b) {
    const o = new Float32Array(16);
    for (let c=0;c<4;c++) for (let r=0;r<4;r++) {
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    }
    return o;
  }
  function local(n) {
    const [ax,ay,az]=n.r, [sx,sy,sz]=n.s;
    const a=Math.cos(ax),b=Math.sin(ax),c=Math.cos(ay),d=Math.sin(ay),e=Math.cos(az),f=Math.sin(az);
    return new Float32Array([c*e*sx,(a*f+b*d*e)*sx,(b*f-a*d*e)*sx,0,
      -c*f*sy,(a*e-b*d*f)*sy,(b*e+a*d*f)*sy,0,d*sz,-b*c*sz,a*c*sz,0,...n.p,1]);
  }
  function point(m,v) {
    const [x,y,z]=v;
    return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
  }
  const norm = v => { const l=Math.hypot(...v)||1;return v.map(x=>x/l); };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub = (a,b) => a.map((x,i)=>x-b[i]);
  const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
  function camera(eye,aim,aspect,fov) {
    const z=norm(sub(eye,aim)), x=norm(cross([0,1,0],z)), y=cross(z,x);
    const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
    const near=.055,far=180,s=1/Math.tan(fov/2);
    return multiply(new Float32Array([s/aspect,0,0,0,0,s,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]),view);
  }
  function group(parent,x=0,y=0,z=0) {
    const n={p:[x,y,z],r:[0,0,0],s:[1,1,1],visible:true,children:[],dynamic:false};
    if(parent) parent.children.push(n);
    return n;
  }
  function mesh(parent,x,y,z,vertices,color,opts={}) {
    const n=group(parent,x,y,z);n.vertices=vertices;n.color=color;n.options=opts||{};return n;
  }
  const cuboid = [];
  function quad(out,a,b,c,d) { out.push(a,b,c,a,c,d); }
  for(const face of [
    [[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],
    [[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]],
    [[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]],
    [[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]],
    [[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]],
    [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]]) quad(cuboid,...face);
  function box(p,x,y,z,w,h,d,c,o) {const n=mesh(p,x,y,z,cuboid,c,o);n.s=[w,h,d];return n;}
  function cylinder(p,x,y,z,top,bottom,height,sides,c,o) {
    const v=[]; sides=Math.max(3,Math.round(sides)); const h=height/2;
    for(let i=0;i<sides;i++){
      const t=i*tau/sides,u=(i+1)*tau/sides;
      const at=(angle,r,level)=>[r*Math.sin(angle),level,r*Math.cos(angle)];
      const a=at(t,bottom,-h),b=at(u,bottom,-h),d=at(t,top,h),e=at(u,top,h);
      quad(v,a,b,e,d); if(top) v.push([0,h,0],d,e); if(bottom)v.push([0,-h,0],b,a);
    }
    return mesh(p,x,y,z,v,c,o);
  }
  const sphereCache = new Map();
  function ball(p,x,y,z,rx,ry,rz,c,sides=8,rings=5,o) {
    const key=sides+"/"+rings;
    if(!sphereCache.has(key)){
      const v=[];
      const at=(i,j)=>{const a=tau*i/sides,b=Math.PI*(j/rings-.5);return [Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];};
      for(let j=0;j<rings;j++)for(let i=0;i<sides;i++)quad(v,at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1));
      sphereCache.set(key,v);
    }
    const n=mesh(p,x,y,z,sphereCache.get(key),c,o);n.s=[rx,ry,rz];return n;
  }
  function tri(p,points,c,o) {
    if(Array.isArray(points[0]?.[0])) points=points.flat();
    if(typeof points[0]==="number") { const vs=[];for(let i=0;i<points.length;i+=3)vs.push(points.slice(i,i+3));points=vs; }
    return mesh(p,0,0,0,points,c,o);
  }
  const textures=new Map(), colors=new Map();
  function canvasOf(w,h) {const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;return canvas;}
  function sign(p,x,y,z,w,h,text,bg,fg,opt={}) {
    const key="sign|"+[text,bg,fg,w/h].join("|");
    if(!textures.has(key)){
      const cv=canvasOf(256,64), g=cv.getContext("2d");
      g.fillStyle=bg;g.fillRect(0,0,256,64);g.strokeStyle=fg;g.lineWidth=2;g.strokeRect(3,3,250,58);
      const lines=String(text).split(/\n/), size=lines.length>1?20:32;
      g.textAlign="center";g.textBaseline="middle";g.fillStyle=fg;g.font="bold "+size+"px Consolas, monospace";
      lines.forEach((line,i)=>g.fillText(line,128,32+(i-(lines.length-1)/2)*(size+1),242));
      textures.set(key,cv);
    }
    const n=tri(p,[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],"#ffffff",{...opt,texture:key,glow:opt.glow??.65});
    n.p=[x,y,z];return n;
  }
  function pattern(name) {
    if(textures.has(name))return textures.get(name);
    const cv=canvasOf(name==="plain"?1:32,name==="plain"?1:32),g=cv.getContext("2d");
    g.fillStyle="#ffffff";g.fillRect(0,0,cv.width,cv.height);
    if(name!=="plain"){
      let seed=47;
      const noise=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
      for(let y=0;y<32;y++)for(let x=0;x<32;x++){
        const grey=218+Math.floor(noise()*38);g.fillStyle="rgb("+[grey,grey,grey].join(",")+")";g.fillRect(x,y,1,1);
      }
      g.fillStyle="#9e9caf";
      if(name==="brick"||name==="pavers"){
        for(let y=0;y<32;y+=8){g.fillRect(0,y,32,1);for(let x=(y%16?8:0);x<32;x+=16)g.fillRect(x,y,1,8);}
      }else if(name==="tile"){g.fillRect(0,0,32,1);g.fillRect(0,0,1,32);g.fillRect(16,0,1,32);g.fillRect(0,16,32,1);}
      else if(name==="water"||name==="glass"){
        for(let i=0;i<22;i++){g.fillStyle=i%3?"#f2eeff":"#9d9ec7";g.fillRect(noise()*32,noise()*32,2+noise()*7,1);}
      }else if(name==="wood"||name==="crt"||name==="fabric"||name==="metal"){
        for(let y=0;y<32;y+=name==="crt"?3:6){g.fillStyle=name==="crt"?"#a4a2bb":"#c8bbc8";g.fillRect(0,y,32,1);}
      }
    }
    textures.set(name,cv);return cv;
  }
  function rgb(value) {
    if(Array.isArray(value)) return value;
    if(!colors.has(value)){let hex=(value||"#ffffff").replace("#","");if(hex.length===3)hex=hex.split("").map(c=>c+c).join("");
      colors.set(value,[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255));}
    return colors.get(value);
  }
  const uv=[[0,1],[1,1],[1,0],[0,1],[1,0],[0,0]];
  function batch(root,buffer) {
    function part(node,pre) {
      const buffers=new Map(), joints=[];
      function collect(n,m) {
        if(n.vertices) {
          const o=n.options,name=o.texture||"plain";
          if(!buffers.has(name))buffers.set(name,[]);
          const dest=buffers.get(name), col=rgb(n.color), repeat=o.repeat||[1,1];
          for(let i=0;i+2<n.vertices.length;i+=3){
            const a=point(m,n.vertices[i]),b=point(m,n.vertices[i+1]),c=point(m,n.vertices[i+2]),normal=norm(cross(sub(b,a),sub(c,a)));
            for(const [j,v] of [a,b,c].entries()){
              const t=uv[(i+j)%6];dest.push(...v,...normal,...col,o.glow||0,t[0]*repeat[0],t[1]*repeat[1]);
            }
          }
        }
        for(const child of n.children){
          if(child.dynamic)joints.push(part(child,m));
          else if(child.visible!==false)collect(child,multiply(m,local(child)));
        }
      }
      collect(node,identity());
      return {node,pre,groups:[...buffers].map(([name,v])=>buffer(name,new Float32Array(v))),joints};
    }
    return part(root,identity());
  }
  const vertex = `attribute vec3 aP,aN,aC;attribute float aE;attribute vec2 aT;
    uniform mat4 uModel,uVP;varying vec4 color;varying vec2 uv;varying vec3 world;
    void main(){vec4 p=uModel*vec4(aP,1.);vec3 n=normalize(mat3(uModel)*aN);
    float l=0.75+0.27*max(0.,dot(n,normalize(vec3(-.48,.88,.55))))+0.11*max(0.,n.z);
    color=vec4(aC*mix(l,1.19,clamp(aE,0.,1.)),aE);uv=aT;world=p.xyz;gl_Position=uVP*p;}`;
  const fragment = `precision highp float;varying vec4 color;varying vec2 uv;varying vec3 world;
    uniform sampler2D uTex;uniform vec3 uFog,uEye;uniform float uDensity,uKind,uOutside,uTime;
    float hash(vec2 n){return fract(sin(dot(n,vec2(12.9898,78.233)))*43758.5453);}
    float noise2(vec2 p){vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),mix(hash(cell+vec2(0.,1.)),hash(cell+1.),f.x),f.y);}
    float spill(vec2 point,vec2 lamp,vec2 stretch){vec2 d=(point-lamp)*stretch;return 1./(1.+dot(d,d));}
    void main(){vec3 c=color.rgb*texture2D(uTex,uv).rgb;
    float dist=distance(world,uEye);
    if(uKind>5.5){
      vec3 dir=normalize(world-uEye);float h=dir.y;
      vec3 sky=mix(vec3(.90,.53,.65),vec3(.42,.32,.62),smoothstep(-.015,.16,h));
      sky=mix(sky,vec3(.135,.12,.31),smoothstep(.11,.52,h));
      vec2 p=dir.xz/(max(h,.0)+.105)*2.1;
      float clouds=noise2(p)*.58+noise2(p*2.2+6.1)*.29+noise2(p*5.6)*.13;
      float layer=smoothstep(.46,.68,clouds)*smoothstep(-.03,.08,h)*(1.-smoothstep(.35,.72,h));
      sky=mix(sky,mix(vec3(.53,.35,.62),vec3(.94,.63,.75),smoothstep(.55,.74,clouds)),layer*.80);
      vec2 stars=floor(vec2(atan(dir.x,dir.z)*160.,h*340.));float dotStar=smoothstep(.997,1.,hash(stars))*smoothstep(.09,.28,h);
      gl_FragColor=vec4(floor((sky+dotStar*.64)*58.+.5)/58.,1.);return;
    }
    if(uOutside>.5){
      float pink=spill(world.xz,vec2(2.9,-4.),vec2(.57,.32))+0.7*spill(world.xz,vec2(2.9,5.7),vec2(.7,.6));
      float blue=spill(world.xz,vec2(-2.6,2.1),vec2(.46,.38));
      c*=vec3(1.01,.90,1.11);
      c+=c*(pink*vec3(.30,.05,.19)+blue*vec3(.02,.13,.18));
      if(uKind>0.5&&uKind<1.5){
        vec2 cell=floor(vec2(world.x*1.9,world.z*9.5));
        float ripple=hash(cell+vec2(floor(uTime*.67)*.17,0.));
        float lane=exp(-abs(world.x+8.5+.14*world.z)*.16);
        float glint=smoothstep(.64,.995,ripple)*(.20+.80*lane);
        c=mix(vec3(.16,.20,.40),vec3(.32,.42,.64),.36+.33*sin(world.z*.72)+.24*ripple);
        c+=glint*mix(vec3(.24,.33,.52),vec3(.98,.56,.78),lane);
      }else if(uKind>1.5&&uKind<2.5&&world.y>-.04){
        float jitter=hash(floor(world.xz*vec2(15.,24.)));
        float strip=sin(world.x*5.2+sin(world.z*2.6))*.5+.5;
        float puddle=smoothstep(.35,.85,strip*.61+.30*sin(world.z*3.3+world.x)+.15*jitter);
        c=mix(c,c*vec3(.66,.67,.88)+vec3(.014,.022,.05),puddle*.69);
        c+=puddle*(.20+.66*jitter)*(pink*vec3(.49,.12,.39)+blue*vec3(.06,.27,.38));
      }
    }else if(uDensity>0.){
      float pink=spill(world.xz,vec2(-3.7,.3),vec2(.50,.31))+spill(world.xz,vec2(0.,-4.7),vec2(.70,.43));
      float honey=spill(world.xz,vec2(2.0,-1.65),vec2(.64,.63));
      c*=vec3(1.04,.90,1.09);
      c+=c*(vec3(.30,.06,.25)*pink+vec3(.36,.20,.09)*honey);
      if(uKind>4.5&&world.y<.08){
        float shine=pow(hash(floor(world.xz*vec2(18.,23.))),5.);
        c+=shine*(pink*vec3(.16,.045,.14)+honey*vec3(.11,.075,.05));
      }
    }
    float fog=clamp((dist-7.)*uDensity,0.,.84)*(1.-.38*min(color.a,1.));
    vec3 lit=mix(c,uFog,fog);float d=mod(gl_FragCoord.x+2.*mod(gl_FragCoord.y,2.),4.)/4.;
    gl_FragColor=vec4(floor(clamp(lit,0.,1.)*48.+d)/48.,1.);}`;
  function renderer(canvas) {
    const gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:true,preserveDrawingBuffer:false})||canvas.getContext("experimental-webgl");
    if(!gl)return softwareRenderer(canvas);
    function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
    const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
    const loc={}, tex=new Map();for(const n of ["uModel","uVP","uEye","uFog","uDensity","uTex","uOutside","uKind","uTime"])loc[n]=gl.getUniformLocation(prog,n);
    const attrs=[["aP",3,0],["aN",3,3],["aC",3,6],["aE",1,9],["aT",2,10]].map(([n,size,offset])=>[gl.getAttribLocation(prog,n),size,offset]);
    attrs.forEach(([i])=>gl.enableVertexAttribArray(i));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
    let scene=null,buffers=[];
    function texture(key){if(tex.has(key))return tex.get(key);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pattern(key));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);tex.set(key,t);return t;}
    return {
      mode:"WebGL",
      setRoot(root){buffers.forEach(b=>gl.deleteBuffer(b));buffers=[];
        scene=batch(root,(key,data)=>{const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {b,t:texture(key),kind:({water:1,pavers:2,glass:3,metal:4,tile:5,sky:6})[key]||0,count:data.length/12};});},
      draw(eye,aim,opt={}) {
        if(!scene||gl.isContextLost())return;
        gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(loc.uVP,false,camera(eye,aim,canvas.width/canvas.height,opt.fov||.94));gl.uniform3fv(loc.uEye,eye);
        gl.uniform3fv(loc.uFog,rgb(opt.fog||"#675186"));gl.uniform1f(loc.uDensity,opt.density??.014);
        gl.uniform1f(loc.uOutside,opt.exterior?1:0);gl.uniform1f(loc.uTime,opt.time||0);
        function paint(part,parent){
          if(!part.node.visible)return;
          const model=multiply(multiply(parent,part.pre),local(part.node));gl.uniformMatrix4fv(loc.uModel,false,model);
          for(const g of part.groups){gl.uniform1f(loc.uKind,g.kind);gl.bindTexture(gl.TEXTURE_2D,g.t);gl.bindBuffer(gl.ARRAY_BUFFER,g.b);
            for(const [i,size,offset] of attrs)gl.vertexAttribPointer(i,size,gl.FLOAT,false,48,offset*4);
            gl.drawArrays(gl.TRIANGLES,0,g.count);}
          for(const j of part.joints)paint(j,model);
        } paint(scene,identity());
      }
    };
  }
  // Canvas fallback projects the same triangles and camera when WebGL is unavailable.
  // It trades texture detail for playability and uses a painter's depth sort.
  function softwareRenderer(canvas) {
    const ctx=canvas.getContext("2d");let scene;
    return {mode:"Software 3D",setRoot(root){scene=batch(root,(key,data)=>({key,data}));},
      draw(eye,aim,opt={}) {
        if(!ctx||!scene)return;
        const w=canvas.width,h=canvas.height, vp=camera(eye,aim,w/h,opt.fov||.94), faces=[];
        function visit(part,parent){
          if(!part.node.visible)return;
          const model=multiply(multiply(parent,part.pre),local(part.node)),m=multiply(vp,model);
          for(const {key,data:a} of part.groups){if(key==="sky")continue;for(let i=0;i<a.length;i+=36){
            const pts=[];let depth=0;
            for(let k=0;k<3;k++){const t=i+k*12,x=a[t],y=a[t+1],z=a[t+2],d=m[3]*x+m[7]*y+m[11]*z+m[15];
              if(d<.12)break;const q=point(m,[x,y,z]);pts.push([(q[0]/d*.5+.5)*w,(.5-q[1]/d*.5)*h]);depth+=d;}
            if(pts.length!==3||pts.every(p=>p[0]<0)||pts.every(p=>p[0]>w)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>h))continue;
            const f=Math.min(1,.77+.2*Math.abs(a[i+4])+.22*a[i+9]);const color=[6,7,8].map(j=>Math.round(255*a[i+j]*f));
            const sign=key.startsWith("sign|")?textures.get(key):null;
            const texCoords=sign?[0,1,2].map(k=>[a[i+k*12+10]*sign.width,a[i+k*12+11]*sign.height]):null;
            faces.push({pts,depth,color:"rgb("+color.join(",")+")",sign,texCoords});
          }}
          part.joints.forEach(j=>visit(j,model));
        }
        visit(scene,identity());faces.sort((a,b)=>b.depth-a.depth);ctx.clearRect(0,0,w,h);
        for(const f of faces){ctx.fillStyle=f.color;ctx.beginPath();ctx.moveTo(...f.pts[0]);ctx.lineTo(...f.pts[1]);ctx.lineTo(...f.pts[2]);ctx.fill();
          if(f.sign){
            const [[u,v],[u1,v1],[u2,v2]]=f.texCoords,[[x,y],[x1,y1],[x2,y2]]=f.pts;
            const du=u1-u,dv=v1-v,eu=u2-u,ev=v2-v,det=du*ev-eu*dv;if(!det)continue;
            const a=((x1-x)*ev-(x2-x)*dv)/det,b=((y1-y)*ev-(y2-y)*dv)/det;
            const c=(du*(x2-x)-eu*(x1-x))/det,d=(du*(y2-y)-eu*(y1-y))/det;
            ctx.save();ctx.clip();ctx.transform(a,b,c,d,x-a*u-c*v,y-b*u-d*v);ctx.drawImage(f.sign,0,0);ctx.restore();
          }
        }
      }};
  }
  return {group,box,cylinder,ball,tri,sign,renderer};
})();
