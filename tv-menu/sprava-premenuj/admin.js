(function(){
var el=TVMenu.el,ALL=["avion","bory","eurovea","vivo"];
var NAMES={avion:"Avion",bory:"Bory",eurovea:"Eurovea",vivo:"Vivo"};
function $(id){return document.getElementById(id)}
var me=null,LOC=null,BRAND="fresh",data=null,rev=0,dirty=false,busy=false;
var screens=[],counters=[],cards=[],areas=[],wheels=[];
var form=$("form"),state=$("state"),pub=$("pub");
function pref(v){try{if(v===undefined)return JSON.parse(localStorage.getItem("tvmenuAdmin"))||{};localStorage.setItem("tvmenuAdmin",JSON.stringify(v))}catch(e){return {}}}
function api(action,body){
 body=body||{};body.action=action;
 return fetch("../api.php",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Requested-With":"tvmenu"},body:JSON.stringify(body)})
 .then(function(r){return r.json().catch(function(){return {error:"Server neodpovedá správne ("+r.status+")."}}).then(function(j){
  if(!r.ok||j.error){var e=new Error(j.error||"Chyba "+r.status);e.status=r.status;e.body=j;throw e}return j})},
  function(){throw new Error("Bez pripojenia na server.")});
}
function problem(e){if(e.status===401){showLogin();return}alert(e.message)}
function button(parent,text,onClick){var b=el("button","",parent);b.type="button";b.textContent=text;b.addEventListener("click",onClick);return b}
function press(b,on){b.setAttribute("aria-pressed",on?"true":"false")}
function view(name){
 $("setup").hidden=name!=="setup";$("login").hidden=name!=="login";
 document.querySelector("main").hidden=name!=="main";
 document.querySelector(".bar").hidden=name!=="main"||!LOC;
}
function leave(){return !dirty||confirm("Máš nezverejnené zmeny. Zahodiť ich?")}

/* prihlásenie */
var lname=$("lname"),lpin=$("lpin"),boxes=document.querySelectorAll(".pin span");
function dots(){[].forEach.call(boxes,function(b,i){b.textContent=i<lpin.value.length?"●":"";b.classList.toggle("on",i===Math.min(lpin.value.length,3))})}
function showLogin(){me=null;LOC=null;dirty=false;lpin.value="";dots();view("login")}
function signIn(){
 if(busy)return;
 var pin=lpin.value,msg=$("lmsg");lpin.value="";dots();
 if(!lname.value.trim()){msg.textContent="Najprv napíš meno.";return}
 busy=true;msg.textContent="";
 api("login",{name:lname.value,pin:pin}).then(function(j){busy=false;lpin.blur();start(j.me)},function(e){busy=false;msg.textContent=e.message});
}
lpin.addEventListener("input",function(){lpin.value=lpin.value.replace(/\D/g,"").slice(0,4);dots();if(lpin.value.length===4)signIn()});
lpin.addEventListener("focus",dots);
lname.addEventListener("input",function(){lpin.value="";dots();$("lmsg").textContent=""});
lname.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();lpin.focus()}});
$("loginForm").addEventListener("submit",function(e){e.preventDefault()});
$("logout").addEventListener("click",function(){if(leave())api("logout").then(showLogin,problem)});

$("setupForm").addEventListener("submit",function(e){
 e.preventDefault();
 var admins=[1,2].map(function(i){return{name:$("sname"+i).value.trim(),pin:$("spin"+i).value}}).filter(function(a,i){return i===0||a.name||a.pin});
 api("setup",{code:$("scode").value,admins:admins}).then(showLogin,function(e){$("smsg").textContent=e.message});
});

/* editor */
function mirror(t,r,brand,i){
 var B=TVMenu.BRANDS[brand],box=t.parentNode,k=(box.clientWidth-16)/r.width;if(k<=0)return;
 var lh=Math.round(r.shown*B.lh);t.style.width=r.width+"px";t.style.fontSize=r.shown+"px";t.style.lineHeight=lh+"px";t.style.transform="scale("+k+")";
 t.style.height="0px";var h=Math.max(B.rows[i][6]*lh,t.scrollHeight);
 t.style.height=h+"px";box.style.height=(h*k+18)+"px";
}
function drawAll(){
 if(!data||!screens.length)return;
 var res=TVMenu.draw(screens[0],data);TVMenu.draw(screens[1],data);
 if(!res)return;
 counters.forEach(function(c,i){
  mirror(areas[i],res[i],BRAND,i);
  var r=res[i];
  c.className="count"+(!r.ok?" bad":r.size<TVMenu.SIZE?" warn":"");
  c.firstChild.textContent=!r.ok?"Nezmestí sa, skráť text":r.size<TVMenu.SIZE?"Písmo na TV sa zmenší":"Zmestí sa";
  c.lastChild.textContent=data[i][0].length+" / "+TVMenu.limit(BRAND,i)+" znakov";
  cards[i].classList.toggle("bad",!r.ok);
 });
 pub.disabled=busy||res.some(function(r){return !r.ok});
}
function changed(){dirty=true;state.textContent="Neuložené zmeny.";drawAll()}
function build(){
 form.textContent="";$("preview").textContent="";$("full").textContent="";counters=[];cards=[];areas=[];wheels=[];
 screens=[TVMenu.create($("preview"),BRAND,"../assets/img/"),TVMenu.create($("full"),BRAND,"../assets/img/")];
 var B=TVMenu.BRANDS[BRAND];
 data.forEach(function(d,i){
  if(B.bg.length>1&&(i===0||B.rows[i][0]!==B.rows[i-1][0]))el("h2","",form).textContent="TV "+(B.rows[i][0]+1);
  var fs=el("fieldset",BRAND==="koliba"?"koliba":"",form);cards.push(fs);el("legend","",fs).textContent=B.labels[i];
  var l=el("label","",fs);l.textContent="Názov jedla";var t=el("textarea","",el("div","box",l));t.rows=1;areas.push(t);t.value=d[0];t.maxLength=TVMenu.limit(BRAND,i);
  t.addEventListener("keydown",function(e){if(e.key==="Enter")e.preventDefault()});
  t.addEventListener("input",function(){d[0]=t.value.replace(/\s*\n\s*/g," ");changed()});
  var c=el("div","count",fs);el("span","",c);el("span","",c);counters.push(c);
  var line=el("div","line",fs),al=el("label","alg",line);al.textContent="Alergény";
  var inp=el("input","",al);inp.inputMode="decimal";inp.value=d[1].join(",");
  // berie len čísla 1 až 14, oddeliť sa dajú čiarkou, bodkou alebo medzerou
  inp.addEventListener("input",function(){
   d[1]=(inp.value.match(/\d+/g)||[]).map(Number).filter(function(n,k,all){return n>=1&&n<=14&&all.indexOf(n)===k});changed();
  });
  inp.addEventListener("blur",function(){inp.value=d[1].join(",")});
  var row=el("div","price",line);el("span","cl",row).textContent="Cena";
  function wheel(labels,index,set,name){
   var w=el("div","wheel",row);w.tabIndex=0;w.setAttribute("aria-label",name);
   labels.forEach(function(text){el("div","",w).textContent=text});
   w.addEventListener("scroll",function(){
    if(!w.clientHeight)return;
    var n=Math.max(0,Math.min(labels.length-1,Math.round(w.scrollTop/40)));
    if(n!==index()){set(n);changed()}
   });
   wheels.push(function(){w.scrollTop=index()*40});
  }
  var eur=[],ct=[];for(var n=0;n<=25;n++)eur.push(n);for(var m=0;m<10;m++)ct.push(m+"0");
  wheel(eur,function(){return d[2]},function(n){d[2]=n},"Eurá");
  el("span","",row).textContent=",";
  wheel(ct,function(){return d[3]/10},function(n){d[3]=n*10},"Centy");
  el("span","",row).textContent="€";
 });
 drawAll();wheels.forEach(function(f){f()});
}
function choose(loc,brand){
 LOC=loc;BRAND=brand;pref({loc:loc,brand:brand});switches();data=null;dirty=false;form.textContent="";state.textContent="Načítavam…";pub.disabled=true;
 $("title").textContent=NAMES[loc]+" · "+TVMenu.BRANDS[brand].label;
 api("menu",{loc:loc,brand:brand}).then(function(j){
  if(loc!==LOC||brand!==BRAND)return;
  data=j.menu;rev=j.rev;state.textContent="";history(j.history);build();
 },function(e){state.textContent=e.message;problem(e)});
}
function switches(){
 $("locs").textContent="";$("brands").textContent="";
 if(me.locs.length>1)me.locs.forEach(function(l){
  var b=button($("locs"),NAMES[l],function(){if(l!==LOC&&leave())choose(l,BRAND)});b.className="small";press(b,l===LOC);
 });
 if(LOC)Object.keys(TVMenu.BRANDS).forEach(function(n){
  var b=button($("brands"),TVMenu.BRANDS[n].label,function(){if(n!==BRAND&&leave())choose(LOC,n)});b.className="small";press(b,n===BRAND);
 });
}
function publish(menu,restore){
 busy=true;pub.disabled=true;state.textContent="Zverejňujem…";
 var loc=LOC,brand=BRAND;
 function send(base){return api("publish",{loc:loc,brand:brand,menu:menu,rev:base,restore:restore})}
 send(rev).catch(function(e){
  if(e.status===409&&confirm(e.message+" Prepísať to tvojou verziou?"))return send(e.body.rev);
  throw e;
 }).then(function(j){
  busy=false;data=j.menu;rev=j.rev;dirty=false;history(j.history);build();state.textContent="Zverejnené. Na TV sa to ukáže do pol minúty.";
 },function(e){busy=false;state.textContent="Nezverejnené: "+e.message;drawAll();if(e.status===401)showLogin()});
}
function history(h){
 var box=$("hlist");box.textContent="";
 if(!h.length)el("p","note",box).textContent="Zatiaľ nič.";
 h.forEach(function(e,i){
  var row=el("div","item",box);
  el("span","",row).textContent=new Date(e.when*1000).toLocaleString("sk-SK",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})+" · "+(e.who?e.who+" ":"")+e.what;
  if(i)button(row,"Obnoviť",function(){if(confirm("Vrátiť túto verziu na TV?"))publish(e.menu,true)}).className="small";
  else el("span","note",row).textContent="na TV";
 });
}
pub.addEventListener("click",function(){publish(data,false)});

/* účty */
function users(list){
 var box=$("ulist");box.textContent="";
 function call(action,body){api(action,body).then(function(j){users(j.users)},problem)}
 list.forEach(function(u){
  var d=el("div","user",box);el("b","",d).textContent=u.name+(u.admin?" · hlavný účet":"")+(u.hasPin?"":" · bez PIN-u, nedá sa prihlásiť");
  var locs=el("div","locs",d);
  if(u.admin)el("span","note",locs).textContent="Vidí všetky prevádzky.";
  else ALL.forEach(function(l){
   var b=button(locs,NAMES[l],function(){
    var next=u.locs.filter(function(x){return x!==l});if(next.length===u.locs.length)next.push(l);
    call("userLocs",{name:u.name,locs:next});
   });
   b.className="small";press(b,u.locs.indexOf(l)>=0);
  });
  var acts=el("div","locs",d);
  button(acts,u.hasPin?"Zmeniť PIN":"Nastaviť PIN",function(){
   var pin=prompt("Nový 4-miestny PIN pre "+u.name);if(pin!==null)call("userPin",{name:u.name,pin:pin});
  }).className="small";
  if(u.locked)button(acts,"Odomknúť",function(){call("userUnlock",{name:u.name})}).className="small";
  if(!u.admin)button(acts,"Zmazať",function(){if(confirm("Zmazať účet "+u.name+"?"))call("userDelete",{name:u.name})}).className="small";
 });
}
$("addForm").addEventListener("submit",function(e){
 e.preventDefault();
 api("userAdd",{name:$("nname").value,pin:$("npin").value}).then(function(j){$("nname").value=$("npin").value=$("amsg").textContent="";users(j.users)},function(e){$("amsg").textContent=e.message});
});

/* celá obrazovka: ťuknutím ďalšia TV, po poslednej späť */
var shown=0;
function showTV(k){shown=k;screens[1].tvs.forEach(function(tv,j){tv.style.visibility=j===k?"":"hidden"})}
function full(on){document.body.classList.toggle("full",on);if(on)showTV(0);drawAll();if(!on)wheels.forEach(function(f){f()})}
$("show").addEventListener("click",function(){
 if(!data)return;full(true);var r=document.documentElement.requestFullscreen;if(r)r.call(document.documentElement).catch(function(){});
});
$("full").addEventListener("click",function(){if(shown+1<screens[1].tvs.length)return showTV(shown+1);if(document.fullscreenElement)document.exitFullscreen();full(false)});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&document.body.classList.contains("full"))full(false)});
window.addEventListener("resize",drawAll);
window.addEventListener("beforeunload",function(e){if(dirty){e.preventDefault();e.returnValue=""}});

function start(profile){
 me=profile;var p=pref();
 LOC=me.locs.indexOf(p.loc)>=0?p.loc:me.locs[0]||null;BRAND=TVMenu.BRANDS[p.brand]?p.brand:"fresh";
 $("me").textContent="Prihlásený: "+me.name;
 view("main");form.hidden=$("history").hidden=!LOC;$("admin").hidden=!me.admin;
 if(me.admin)api("users").then(function(j){users(j.users)},problem);
 if(LOC)TVMenu.fonts(function(){choose(LOC,BRAND)});
 else{switches();$("title").textContent="Zatiaľ nemáš pridelenú prevádzku.";state.textContent=""}
}
api("me").then(function(j){
 if(j.setup)view("setup");else if(j.me)start(j.me);else showLogin();
},function(e){showLogin();$("lmsg").textContent=e.message});
})();
