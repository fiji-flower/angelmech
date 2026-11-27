/* The DOM owns menus, dialogue and input. The explorer owns walk geometry,
   cameras and collision. Only plain story data goes into the memory card. */
(() => {
  "use strict";
  const D=window.TuesdayDisc,Memory=window.TuesdayMemory,S=window.TuesdaySound,Chart=window.TuesdayChart;
  const $=id=>document.getElementById(id),frame=$("frame"),world=$("world"),panel=$("panel"),body=$("panel-body");
  let state=Memory.fresh(),card=Memory.readCard(),prefs=Memory.readPrefs(),inGame=false,explorer=null,soundOn=false,storeFailed=false;
  let nearby=[],nearIndex=0,speech=null,section="",back=null,closingFocus=null,layer="visible",transition=null;
  let noteTimer=0,saveTimer=0,mapTimer=0,loadingTimer=0,loaderFrame=0,gameFrame=0,inspection=null,gameAction=null;
  const reduced=()=>prefs.motion==="still"||(prefs.motion==="system"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
  function el(tag,text,cls){const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function btn(label,fn,cls="option-button"){const b=el("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;}
  function p(text,cls){const n=el("p",text,cls);body.append(n);return n;}
  function actionRow(container=body){const n=el("div",null,"actions");container.append(n);return n;}
  function owns(id){return state.items.includes(id);}
  function has(id){return state.entries.includes(id);}
  function toast(text){
    const n=$("toast");n.textContent=text;n.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>n.hidden=true,3500);
  }
  function save(){
    clearTimeout(saveTimer);if(!inGame)return true;
    card=structuredClone(state);const ok=Memory.save(state);
    if(!ok&&!storeFailed){storeFailed=true;toast("This browser is keeping Fiji’s memory for this session.");}
    return ok;
  }
  function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,320);}
  function record(id){
    if(!id||has(id))return false;state.entries.push(id);
    if(!has("resonance")&&["gesture","photo","cabinet"].every(has)){
      state.entries.push("resonance");S.chime();toast("Resonance · The second cup. The empty stool is worth another look.");
    }
    save();updateMap();return true;
  }
  function updateMap(){if(inGame)Chart.draw($("radar"),state,"visible",true);}
  function moved(){
    saveSoon();if(!mapTimer)mapTimer=setTimeout(()=>{mapTimer=0;updateMap();},55);
  }
  function updatePrompt(){
    const r=$("interact-row");r.hidden=!inGame||!!speech||panel.open||!!transition||!nearby.length;
    $("interact").querySelector("span").textContent=nearby[nearIndex]?.name||"Interact";$("cycle").hidden=nearby.length<2;
    $("cycle").title=nearby.length>1?"Next nearby interaction ("+(nearIndex+1)+"/"+nearby.length+") · Q":"";
  }
  function setNearby(list){
    nearby=list;nearIndex=0;updatePrompt();
  }
  function cycle(){if(!nearby.length)return;nearIndex=(nearIndex+1)%nearby.length;updatePrompt();}
  function syncLock(){
    const locked=!!speech||panel.open||!!transition;explorer?.setBlocked(locked);$("hud").hidden=!!speech||!!transition;updatePrompt();
  }
  function ensureExplorer(){
    if(explorer)return;
    explorer=window.TuesdayExplorer.create(world,{near:setNearby,moved,covered:()=>panel.open,signal(){
      if(record("signal")){S.chime();toast("Warm-up signal · Sticky Ghost Arcade");}
    }});
    explorer.preferences(prefs);
  }
  function applyPrefs(){
    frame.classList.toggle("with-crt",prefs.crt);frame.classList.toggle("classic",prefs.frame==="classic");frame.classList.toggle("still",reduced());
    S.setLevels(prefs);explorer?.preferences(prefs);
  }
  function setting(k,v){prefs[k]=v;applyPrefs();Memory.savePrefs(prefs);}
  async function toggleSound(b){
    if(b)b.disabled=true;
    try{soundOn=await S.toggle();if(b){b.textContent=soundOn?"Sound on":"Sound off";b.setAttribute("aria-pressed",String(soundOn));}}
    catch{toast("Audio output is unavailable in this browser.");}finally{if(b)b.disabled=false;}
  }
  function changeRoom(id,previous,loading=false){
    if(!loading){
      const target=D.rooms[id],pos=target.spawn?.[previous]||target.start;
      state.room=id;[state.x,state.z,state.yaw]=pos;state.face=state.yaw;
    }
    if(!state.rooms.includes(id))state.rooms.push(id);
    frame.dataset.place=id;$("place").textContent=D.rooms[id].name;$("zone").textContent=D.rooms[id].sub;
    S.setScene(id);explorer.setRoom(state);explorer.setActive(true);updateMap();
    const entry={quay:"arrival",shop:"threshold",upstairs:"upstairs",merch:"merch",roof:"roof"}[id];
    if(!loading&&record(entry))toast(id==="shop"?"Sticky Ghost Arcade · The kettle is just coming to a boil.":D.rooms[id].name);
    save();syncLock();
  }
  function start(s,fresh){
    if(panel.open)closePanel(false);
    state=s;inGame=true;$("cover").hidden=true;$("play").hidden=false;ensureExplorer();
    changeRoom(s.room,null,true);world.focus({preventScroll:true});
    if(storeFailed)toast("Session memory only · This browser can hold Fiji’s Tuesday while this tab stays open.");
    else if(fresh)toast("Fiji steps over the loose tile by habit. The arcade’s warm-up chime is flat again.");
    else toast("Memory loaded · "+D.rooms[s.room].name);
  }
  function title(){
    stopSpeech(false);finishActivity();save();if(panel.open)closePanel(false);
    inGame=false;explorer?.setActive(false);$("toast").hidden=true;$("play").hidden=true;$("cover").hidden=false;
    $("load-game").disabled=!card;$("new-game").focus();
  }
  function newGame(){
    if(!card){start(Memory.fresh(),true);return;}
    page("new","Memory card","Begin a new Tuesday",null);
    p("Starting again replaces Fiji’s saved position, inventory and journal on this card.");
    const row=actionRow();row.append(btn("Keep existing memory",()=>closePanel()),btn("Start new memory",()=>start(Memory.fresh(),true),"primary"));
  }
  function finishActivity(){
    if(gameFrame){cancelAnimationFrame(gameFrame);gameFrame=0;}gameAction=null;inspection=null;
  }
  function page(id,tag,titleText,onBack=null){
    if(!panel.open){closingFocus=document.activeElement;panel.showModal();}
    finishActivity();section=id;back=onBack;panel.dataset.view=id;body.replaceChildren();
    $("section-tag").textContent=tag;$("panel-heading").textContent=titleText;
    $("panel-back").setAttribute("aria-label",back?"Back":"Close panel");panel.scrollTop=0;syncLock();$("panel-back").focus({preventScroll:true});
  }
  function closePanel(restore=true){
    finishActivity();panel.close();section="";back=null;syncLock();
    if(restore){if(inGame)world.focus({preventScroll:true});else if(closingFocus?.isConnected)closingFocus.focus({preventScroll:true});}
  }
  function goBack(){if(back){const fn=back;fn();}else closePanel();}
  panel.addEventListener("cancel",e=>{e.preventDefault();goBack();});
  $("panel-back").onclick=goBack;
  function stopSpeech(focusWorld=true){
    speech=null;$("speech").hidden=true;explorer?.focus(null);syncLock();
    if(inGame&&focusWorld&&!panel.open&&!transition)world.focus({preventScroll:true});
  }
  function say(lines,{end=null,choices=null,object=null}={}){
    speech={lines,i:0,end,choices,object};$("toast").hidden=true;$("speech").hidden=false;
    explorer?.focus(object);syncLock();drawLine();
  }
  function drawLine(){
    const q=speech;if(!q)return;
    const [speaker,text]=q.lines[q.i];$("speaker").textContent=speaker;$("line").textContent=text;
    const row=$("responses");row.replaceChildren();
    if(q.i===q.lines.length-1&&q.choices){
      for(const [label,fn] of q.choices)row.append(btn(label,()=>{stopSpeech(false);fn();}));
    }else row.append(btn(q.i===q.lines.length-1?"Continue":"Next  ›",advance,"primary"));
    row.firstElementChild?.focus({preventScroll:true});
  }
  function advance(){
    const q=speech;if(!q)return;
    if(q.i<q.lines.length-1){q.i++;drawLine();return;}
    if(q.choices){$("responses").querySelector("button")?.click();return;}
    stopSpeech();q.end?.();
  }
  $("end-speech").onclick=()=>stopSpeech();
  function visit(id,door=false){
    stopSpeech(false);const previous=state.room;
    const complete=()=>{
      if(!transition)return;clearTimeout(loadingTimer);cancelAnimationFrame(loaderFrame);transition=null;$("crossing").hidden=true;
      changeRoom(id,previous);world.focus({preventScroll:true});
    };
    transition=complete;syncLock();
    const loading=()=>{
      if(!transition)return;$("crossing-name").textContent=D.rooms[id].name;$("crossing").hidden=false;
      if(!reduced()){
        previewSurface();const G=window.Tuesday3D,root=G.group(),figure=window.TuesdayModels.object(G,root,"ghost");
        const slot=$("crossing").querySelector(".loading-ghost");slot.classList.add("model-loader");slot.replaceChildren(modelCanvas);
        modelCanvas.tabIndex=-1;modelCanvas.width=128;modelCanvas.height=115;modelRenderer.setRoot(root);
        const since=performance.now();function spin(t){if(!transition)return;figure.r[1]=.3+(t-since)*.0048;
          modelRenderer.draw([0,.38,1.7],[0,.11,0],{fov:.7,density:0});loaderFrame=requestAnimationFrame(spin);}spin(since);
      }
      loadingTimer=setTimeout(complete,reduced()?70:720);
    };
    if(door&&!reduced()){explorer.openDoor();loadingTimer=setTimeout(loading,810);}else loading();
  }
  $("skip").onclick=()=>transition?.();
  function ritual(o){
    if(!has("resonance")){
      const missing=[["gesture","The little ghost is still arranging the tea."],["photo","A photograph is clipped to the memory cabinet."],["cabinet","The memory cabinet still has a little warmth in it."]].find(([id])=>!has(id));
      say([...D.things.cup.lines,["Fiji",missing?.[1]||"Give it a moment."]],{object:o});return;
    }
    if(state.cup){say([["Fiji’s journal",D.ritual[state.cup].note]],{object:o,choices:[["Read my reflection",()=>journal(true)],["Stand up",()=>world.focus()]]});return;}
    say([["Sticky Ghost Arcade","The ghost has set a second cup beside the first. This time it waits to see what Fiji will do."]],{object:o,
      choices:Object.entries(D.ritual).map(([id,v])=>[v.label,()=>{
        state.cup=id;save();say([["Sticky Ghost Arcade",v.text]],{object:o,
          choices:[["Write in Fiji’s journal",()=>journal(true)],["Sit a moment longer",()=>world.focus()]]});
      }])});
  }
  function interact(){
    if(panel.open||speech||transition||!inGame)return;const o=nearby[nearIndex];if(!o)return;
    const id=o.id,passages={stairs:"upstairs",merchDoor:"merch",exit:"quay",downstairs:"shop",roofDoor:"roof",roofExit:"upstairs",merchExit:"shop"};
    if(passages[id]){visit(passages[id]);return;}
    if(id==="door"){
      say([["Fiji","There it is. The latch sticks unless you lift it a little."]],{object:o,
        choices:[["Turn right & enter",()=>visit("shop",true)],["Keep walking",()=>world.focus()]]});return;
    }
    if(id==="game"){tuner();return;}
    if(id==="cup"){ritual(o);return;}
    if(id==="tape"||id==="charm"){inspect(id,true);return;}
    const event=D.things[id];if(!event)return;
    if(id==="raccoon"){
      if(owns("token")){say([["Coastal Alley","Now it’s polishing a bottle cap. The receipt is still under one paw."]],{object:o});return;}
      say(event.lines,{object:o,choices:[["Pocket the tideglass token",()=>{
        record("raccoon");if(!owns("token"))state.items.push("token");record("token");save();S.chime();toast("Item acquired · Tideglass token");
      }],["Leave it here",()=>{record("raccoon");world.focus();}]]});return;
    }
    say(event.lines,{object:o,end:()=>{
      const before=has("resonance"),added=record(event.entry);
      if(added&&(before||!has("resonance")))toast("Journal · "+D.entries[event.entry][0]);
    }});
  }
  $("interact").onclick=interact;$("cycle").onclick=cycle;
  function manual(from=null){
    page("manual","Disc booklet","Instruction Manual",from);
    p("Fiji is on her way along the coast. Walk at her pace, drop in at the arcade, or spend the evening by the water.");
    const controls=[
      ["W / S · ↑ / ↓ · scroll","Walk forward or backward"],["A / D · ← / →","Step sideways"],["Drag the scene","Orbit the camera around Fiji"],
      ["[ / ] · R","Orbit by keyboard · recenter behind Fiji"],["E / Enter · Q","Interact · cycle through nearby objects"],
      ["I · J · M","Inventory · journal · four-layer field map"],["Esc","Leave dialogue, go back or pause"],
      ["Inspect an item","Drag or use arrow keys to rotate. Use + / −, wheel or zoom buttons. Press R to reset."]
    ];
    controls.forEach(([key,label])=>{const row=el("div",null,"row");row.append(el("span",key),el("span",label));body.append(row);});
    p("On touchscreens, hold the directional buttons to walk and drag the world to look around. Touch the nearby action to use it.","muted");
    p("The memory card records your position, items and journal in this browser. You can also save from the pause menu.","small");
  }
  function archives(from=null){
    page("archive","Disc booklet","World Archive",from);const grid=el("div",null,"cards");body.append(grid);
    for(const [status,t,b] of D.archive){const c=el("article",null,"tile");c.append(el("small",status),el("h3",t),el("p",b));grid.append(c);}
  }
  function pause(){
    if(!inGame)return;page("pause","Memory card / Disc 01","Tuesday, paused");
    p("Fiji · "+D.rooms[state.room].name+" · "+state.credits+" credits","muted");
    if(storeFailed)p("This browser can keep the memory card for the current tab session.","small");
    const list=el("div",null,"stack");body.append(list);
    const actions=[["Resume",()=>closePanel()],["Save Memory",()=>{const ok=save();toast(ok?"Memory written · "+D.rooms[state.room].name:"Memory held for this session.");closePanel();}],
      ["Instruction Manual",()=>manual(pause)],["Settings",()=>settings(pause)],["World Archive",()=>archives(pause)],["Return to title",title]];
    for(const [label,fn] of actions)list.append(btn(label,fn));
  }
  function settings(from=null){
    page("settings","Disc preferences","Settings",from);
    function line(text,input){const row=el("div",null,"row"),label=el("label",text);label.htmlFor=input.id;row.append(label,input);body.append(row);}
    function select(k,label,choices){const control=el("select");control.id="opt-"+k;for(const [v,t] of choices){const op=el("option",t);op.value=v;control.append(op);}
      control.value=String(prefs[k]);control.onchange=()=>setting(k,k==="resolution"?Number(control.value):control.value);line(label,control);}
    function range(k,label,min,max,step){const input=el("input");input.type="range";input.id="opt-"+k;input.min=min;input.max=max;input.step=step;input.value=prefs[k];input.oninput=()=>setting(k,Number(input.value));line(label,input);}
    function toggle(k,label){const b=btn(prefs[k]?"On":"Off",()=>{setting(k,!prefs[k]);b.textContent=prefs[k]?"On":"Off";b.setAttribute("aria-pressed",String(prefs[k]));});b.id="opt-"+k;b.setAttribute("aria-pressed",String(prefs[k]));line(label,b);}
    const audio=btn(soundOn?"Sound on":"Sound off",()=>toggleSound(audio));audio.id="opt-sound";audio.setAttribute("aria-pressed",String(soundOn));line("Audio output",audio);
    range("volume","Master volume",0,1,.05);range("music","Tape music",0,1,.05);range("environment","Ambient sound",0,1,.05);toggle("notifications","Notification chime");
    select("resolution","Render resolution",[[320,"320 lines"],[480,"480 lines"],[720,"720 lines"]]);select("frame","Display frame",[["wide","Fit window"],["classic","Classic 4:3"]]);
    toggle("crt","CRT scanlines");select("motion","Motion",[["system","Follow device"],["still","Reduced"],["full","Full"]]);range("sensitivity","Camera sensitivity",.35,2,.05);
    if(explorer)p("Renderer · "+explorer.renderer,"small");
  }
  function journal(reflect=false){
    page("journal","Fiji’s field notes","Tuesday journal");
    if(has("resonance")){
      const question=el("h3","If something inherits your memories, does a part of you continue to exist within it?","section-title");body.append(question);
      if(state.cup)p(D.ritual[state.cup].note,"muted");
      const list=el("div",null,"stack");body.append(list);
      for(const [id,label] of Object.entries(D.readings)){
        const item=btn(label,()=>{state.reading=id;save();for(const n of list.children)n.setAttribute("aria-pressed",String(n===item));});
        item.setAttribute("aria-pressed",String(state.reading===id));list.append(item);
      }
    }
    const lab=el("label","Fiji’s own words","block");lab.htmlFor="reflection";const input=el("textarea");input.id="reflection";input.maxLength=1600;input.placeholder="Something worth remembering…";input.value=state.note;
    input.oninput=()=>{state.note=input.value;saveSoon();};input.onchange=save;body.append(lab,input);
    body.append(el("h3","Observations · "+state.entries.length,"section-title"));
    const list=el("div",null,"cards");body.append(list);
    for(const id of [...state.entries].reverse()){const entry=D.entries[id];if(!entry)continue;const tile=el("article",null,"tile");tile.append(el("h3",entry[0]),el("p",entry[1]));list.append(tile);}
    if(reflect)panel.scrollTop=0;
  }
  function map(){
    page("map","Fiji’s field notes","Field map");
    const tabs=el("div",null,"map-tabs");body.append(tabs);
    for(const [id,[name]] of Object.entries(Chart.layers)){
      const b=btn(name,()=>{layer=id;map();});b.setAttribute("aria-pressed",String(layer===id));tabs.append(b);
    }
    p(Chart.layers[layer][1],"muted");const top=el("div",null,"map-top");top.append(el("span",D.rooms[state.room].name),el("span","N ↑"));body.append(top);
    const cv=el("canvas",null,"map-canvas");cv.width=580;cv.height=235;cv.setAttribute("aria-label",D.rooms[state.room].name+" floor plan. The amber arrow marks Fiji and her viewing direction.");body.append(cv);Chart.draw(cv,state,layer);
    const list=el("ul",null,"map-key");const pins=Chart.known(state,layer),local=pins.filter(i=>i[1]===state.room);
    list.append(el("li","Fiji · "+D.rooms[state.room].name));local.forEach((pin,i)=>list.append(el("li",(i+1)+". "+pin[4])));body.append(list);
    const other=pins.filter(i=>i[1]!==state.room);if(other.length)p("Recorded elsewhere · "+other.map(i=>i[4]).join(" / "),"small");
    if(!local.length&&layer!=="visible")p("No trace recorded on this layer here yet.","small");
    p("Visited this Tuesday · "+state.rooms.map(id=>D.rooms[id].name).join(" / "),"small");
  }
  const icons={token:"assets/ui/token.webp",keepsake:"assets/ui/counter.webp",tape:"assets/ui/tape.webp",charm:"assets/ui/charm.webp"};
  function inventory(){
    page("inventory","Fiji’s pocket","Inventory");p(state.items.length+" items   /   "+state.credits+" credits","accent");
    const grid=el("div",null,"gallery");body.append(grid);
    for(const id of state.items){
      const b=btn("",()=>inspect(id,false,inventory));
      const img=el("img");img.src=icons[id];img.alt="";b.append(img);
      b.append(el("strong",D.items[id].name));grid.append(b);
    }
  }
  let modelCanvas=null,modelRenderer=null;
  function previewSurface(){
    if(!modelCanvas){modelCanvas=el("canvas");modelRenderer=window.Tuesday3D.renderer(modelCanvas);}
  }
  function inspect(id,forSale=false,returnTo=null){
    const item=D.items[id];page("inspect",item.kind,item.name,returnTo);
    if(id==="keepsake"){
      const img=el("img",null,"full-photo");img.src="assets/ui/counter.webp";img.alt="Fiji, Lance and the rainbow raccoon at the counter of Coonglove & Glass.";
      body.append(img);p(item.detail);return;
    }
    const stage=el("div",null,"item-stage");
    previewSurface();modelCanvas.tabIndex=0;
    modelCanvas.setAttribute("aria-label","3D "+item.name+". Drag to turn, or use left and right arrows.");
    stage.append(modelCanvas);body.append(stage);
    const G=window.Tuesday3D,root=G.group(),obj=window.TuesdayModels.object(G,root,id);
    const props={yaw:.26,pitch:.22,zoom:1};modelRenderer.setRoot(root);
    const controls=el("div",null,"turntable-controls");body.append(controls);
    const meter=el("span",null,"small");meter.setAttribute("aria-live","off");
    const draw=()=>{
      if(!stage.isConnected)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
      modelCanvas.height=Math.min(420,h*1.3);modelCanvas.width=Math.round(modelCanvas.height*w/h);
      const distance=(id==="tape"?1.68:id==="charm"?1.37:1.05)/props.zoom,cy=id==="charm"?.16:id==="tape"?.13:0;
      obj.r[1]=props.yaw;
      modelRenderer.draw([0,cy+Math.sin(props.pitch)*distance,Math.cos(props.pitch)*distance],[0,cy,0],{fov:.82,density:0});
      const degrees=((Math.round(props.yaw*180/Math.PI)%360)+360)%360;
      meter.textContent=String(degrees).padStart(3,"0")+"°  /  "+Math.round(props.zoom*100)+"%";
      modelCanvas.dataset.angle=String(degrees);
    };
    const change=(yaw=0,zoom=0,pitch=0)=>{
      props.yaw+=yaw;props.zoom=Math.min(1.8,Math.max(.65,props.zoom+zoom));props.pitch=Math.min(.98,Math.max(-.69,props.pitch+pitch));draw();
    };
    const reset=()=>{props.yaw=.26;props.pitch=.22;props.zoom=1;draw();};
    for(const [text,fn,aria] of [["⟲",()=>change(-Math.PI/8),"Rotate left"],["⟳",()=>change(Math.PI/8),"Rotate right"],["−",()=>change(0,-.1),"Zoom out"],["+",()=>change(0,.1),"Zoom in"],["Reset",reset,"Reset preview"]]){
      const b=btn(text,fn);b.setAttribute("aria-label",aria);controls.append(b);
    }
    let pointer=null;modelCanvas.onpointerdown=e=>{pointer=[e.pointerId,e.clientX,e.clientY];modelCanvas.setPointerCapture(e.pointerId);};
    modelCanvas.onpointermove=e=>{if(!pointer||pointer[0]!==e.pointerId)return;
      change((e.clientX-pointer[1])*.013,0,(e.clientY-pointer[2])*.009);pointer[1]=e.clientX;pointer[2]=e.clientY;};
    modelCanvas.onlostpointercapture=()=>{pointer=null;};modelCanvas.onpointerup=()=>{pointer=null;};
    modelCanvas.onwheel=e=>{e.preventDefault();change(0,-Math.sign(e.deltaY)*.08);};
    const info=el("div",null,"item-info");info.append(meter,el("p",item.detail));body.append(info);
    if(forSale){
      p(item.cost+" credits  /  Fiji has "+state.credits+" credits","accent");
      const b=btn(owns(id)?"In Fiji’s inventory":"Acquire for "+item.cost+" credits",()=>{
        if(owns(id)||state.credits<item.cost)return;
        state.credits-=item.cost;state.items.push(id);save();S.chime();
        inspect(id,true,returnTo);const status=el("p","Item acquired · "+item.name,"accent");status.setAttribute("role","status");body.append(status);
      });
      b.disabled=owns(id)||state.credits<item.cost;
      const actions=actionRow();actions.append(b,btn("Open inventory",inventory));
      if(id==="charm")p("Physical edition in concept development. This exchange uses game credits.","small");
    }
    inspection={change,reset,draw};draw();
  }
  function tuner(){
    page("tuner","Cabinet 02 / Sticky Ghost Arcade","Tide Tuner");
    p("Catch three tones as the needle crosses the lit band. Each press locks one tone.");
    const meter=el("div",null,"meter"),target=el("i",null,"target"),needle=el("i",null,"needle");meter.append(target,needle);body.append(meter);
    const label=el("p","","accent");label.setAttribute("aria-live","polite");body.append(label);
    const row=actionRow(),dial=el("input");dial.type="range";dial.min=0;dial.max=100;dial.step=1;dial.value=12;dial.id="tuning-dial";dial.setAttribute("aria-label","Tuning dial from 0 to 100");body.append(dial);
    let manualMode=reduced(),attempts=0,hits=0,value=12,start=performance.now(),low=40,high=60;
    const lock=btn("Lock tone",check,"primary"),mode=btn("",()=>{manualMode=!manualMode;reset();}),again=btn("Play again",reset);
    row.append(lock,mode,again);
    function paint(){needle.style.left="calc("+value+"% - 2px)";target.style.left=low+"%";target.style.width=(high-low)+"%";}
    function reset(){attempts=0;hits=0;low=40;high=60;start=performance.now();value=12;dial.value=12;dial.hidden=!manualMode;
      lock.disabled=false;again.hidden=true;mode.textContent=manualMode?"Use sweeping needle":"Use tuning dial";label.textContent=(manualMode?"Turn dial to ":"Watch for ")+low+"–"+high+" · best "+state.best+"/3";paint();}
    function check(){
      if(attempts>=3)return;const caught=value>=low&&value<=high;attempts++;if(caught){hits++;S.chime();}
      if(attempts===3){
        state.best=Math.max(state.best,hits);record("game");save();label.textContent=hits+"/3 tones locked · best "+state.best+"/3";
        lock.disabled=true;again.hidden=false;return;
      }
      low=attempts===1?21:62;high=low+20;
      label.textContent=(caught?"Locked. ":"Slipped. ")+"Next band "+low+"–"+high+" · "+hits+"/"+attempts;paint();
    }
    function tick(t){if(section!=="tuner"||!panel.open)return;
      if(!manualMode&&attempts<3){value=(Math.sin((t-start)*.0028)+1)*50;paint();}gameFrame=requestAnimationFrame(tick);}
    dial.oninput=()=>{value=Number(dial.value);paint();};reset();gameAction=check;gameFrame=requestAnimationFrame(tick);
  }
  const movement=new Set(["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"]);
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
    if(e.target.matches?.("textarea,input,select"))return;
    if(transition){if(["enter","escape","e"," "].includes(k)){e.preventDefault();transition();}return;}
    if(panel.open){
      if(section==="inspect"&&inspection){
        const act={arrowleft:()=>inspection.change(-.17),arrowright:()=>inspection.change(.17),arrowup:()=>inspection.change(0,0,.09),arrowdown:()=>inspection.change(0,0,-.09),
          "+":()=>inspection.change(0,.1),"=":()=>inspection.change(0,.1),"-":()=>inspection.change(0,-.1),r:inspection.reset}[k];
        if(act){e.preventDefault();act();return;}
      }
      if(section==="tuner"&&k==="e"&&!e.repeat){e.preventDefault();gameAction?.();return;}
      if(inGame&&!e.repeat&&({inventory:"i",journal:"j",map:"m"})[section]===k){e.preventDefault();closePanel();}return;
    }
    if(!inGame){
      if(["arrowup","arrowdown"].includes(k)){e.preventDefault();const options=[...document.querySelectorAll(".title-choice:not(:disabled)")],at=options.indexOf(document.activeElement);
        options[(at+(k==="arrowup"?-1:1)+options.length)%options.length].focus();}
      if(k==="enter"&&!document.activeElement.matches("button")){e.preventDefault();newGame();}return;
    }
    if(speech){
      if(k==="escape"){e.preventDefault();stopSpeech();}else if(k==="e"&&!e.repeat){e.preventDefault();if(speech.choices&&speech.i===speech.lines.length-1&&$("responses").contains(document.activeElement))document.activeElement.click();else advance();}
      else if(k==="enter"&&e.target.tagName!=="BUTTON"){e.preventDefault();advance();}return;
    }
    if(movement.has(k)){e.preventDefault();explorer.key(k,true);return;}
    if(e.repeat&&!["[","]"].includes(k))return;
    const fn={e:interact,q:cycle,r:()=>explorer.recenter(),"[":()=>explorer.orbit(.13),"]":()=>explorer.orbit(-.13),i:inventory,j:()=>journal(),m:map,escape:pause}[k];
    if(fn){e.preventDefault();fn();}
    else if(k==="enter"&&(e.target===world||e.target===document.body)){e.preventDefault();interact();}
  });
  window.addEventListener("keyup",e=>{if(movement.has(e.key.toLowerCase()))explorer?.key(e.key.toLowerCase(),false);});
  for(const b of document.querySelectorAll("[data-dir]")){
    b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);explorer?.key(b.dataset.dir,true);});
    const release=()=>explorer?.key(b.dataset.dir,false);b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release;
  }
  // A tap after a captured orbit can omit the compatibility click on mobile.
  // Activate the actual button on tap release, retaining native keyboard and
  // mouse activation and leaving scroll gestures and held movement alone.
  let tap=null,recentTap=null;
  document.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch")return;const b=e.target.closest?.("button:not([data-dir]):enabled");
    tap=b?{b,id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },true);
  document.addEventListener("pointercancel",()=>{tap=null;},true);
  document.addEventListener("pointerup",e=>{
    if(e.pointerType!=="touch"||!tap||tap.id!==e.pointerId)return;const candidate=tap;tap=null;
    if(Math.hypot(candidate.x-e.clientX,candidate.y-e.clientY)>9||document.elementFromPoint(e.clientX,e.clientY)?.closest("button")!==candidate.b)return;
    recentTap={b:candidate.b,t:performance.now()};e.preventDefault();candidate.b.click();
  },true);
  document.addEventListener("click",e=>{
    if(e.isTrusted&&e.detail>0&&recentTap&&performance.now()-recentTap.t<650&&recentTap.b.contains(e.target)){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  $("new-game").onclick=newGame;$("load-game").disabled=!card;$("load-game").onclick=()=>{if(card)start(structuredClone(card),false);};
  $("manual-title").onclick=()=>manual();$("archive-title").onclick=()=>archives();$("settings-title").onclick=()=>settings();
  $("inventory-btn").onclick=inventory;$("journal-btn").onclick=()=>journal();$("minimap").onclick=map;$("pause-btn").onclick=pause;
  window.addEventListener("resize",()=>inspection?.draw());
  window.addEventListener("pagehide",save);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)save();});
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",applyPrefs);
  applyPrefs();frame.classList.add("intro");
})();
