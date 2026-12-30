/* Výber obrazovky. Zoznam je v screens.json. Ovládanie: šípky + OK, Späť. */
(function(){
var KEY="merkTvScreen",root=document.getElementById("root"),locations=[],view="loc";
function el(tag,cls,parent,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;parent.appendChild(e);return e}
function store(v){try{if(v===undefined)return localStorage.getItem(KEY);localStorage.setItem(KEY,v)}catch(e){return null}}
function current(){try{if(window.Kiosk&&Kiosk.current){var c=Kiosk.current();if(c)return c}}catch(e){}return store()||""}
function full(path){var a=document.createElement("a");a.href=path;return a.href}
// logo, ktoré sa nenačíta, nahradí text
function logo(parent,loc){var img=el("img","",parent);img.alt=loc.label;img.onerror=function(){parent.textContent=loc.label;parent.className+=" txt"};img.src=loc.logo}
function locations_(){
 view="loc";root.textContent="";el("h1","",root,"Vyberte prevádzku");
 var grid=el("div","grid",root),focus=null,cur=current();
 locations.forEach(function(loc){
  var b=el("button","tile",grid);logo(b,loc);b.onclick=function(){screens(loc)};
  if(loc.screens.some(function(s){return full(s.path)===cur})){b.className+=" last";focus=b}
 });
 (focus||grid.firstChild||root).focus();
}
function screens(loc){
 view="scr";root.textContent="";var head=el("div","logo",root);logo(head,loc);el("h1","",root,"Vyberte obrazovku");
 var grid=el("div","grid",root),focus=null,cur=current();
 loc.screens.forEach(function(s){
  var a=el("a","tile txt",grid,s.label),url=full(s.path);a.href=url;
  a.onclick=function(){store(url);try{if(window.Kiosk&&Kiosk.choose)Kiosk.choose(url)}catch(e){}};
  if(url===cur){a.className+=" last";focus=a}
 });
 el("button","tile back",grid,"← Späť").onclick=locations_;
 (focus||grid.firstChild).focus();
}
function move(dir){
 var tiles=[].slice.call(root.querySelectorAll(".tile"));if(!tiles.length)return;
 var now=document.activeElement;if(tiles.indexOf(now)<0){tiles[0].focus();return}
 var c=now.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2,best=null,bd=1e9;
 tiles.forEach(function(t){
  if(t===now)return;var r=t.getBoundingClientRect(),x=r.left+r.width/2-cx,y=r.top+r.height/2-cy;
  if(!(dir==="left"?x<-5:dir==="right"?x>5:dir==="up"?y<-5:y>5))return;
  var d=(dir==="left"||dir==="right")?Math.abs(x)+Math.abs(y)*3:Math.abs(y)+Math.abs(x)*3;if(d<bd){bd=d;best=t}
 });
 if(best)best.focus();
}
document.addEventListener("keydown",function(e){
 var k=e.key||"",c=e.keyCode,dir={37:"left",38:"up",39:"right",40:"down"}[c];
 if(dir){move(dir);e.preventDefault()}
 else if(c===13||c===23||k===" "){if(document.activeElement&&document.activeElement.click){document.activeElement.click();e.preventDefault()}}
 else if((k==="Escape"||k==="Backspace"||k==="GoBack"||k==="BrowserBack"||c===27||c===8||c===4)&&view==="scr"){locations_();e.preventDefault()}
},true);
window.kioskBack=function(){if(view==="scr"){locations_();return true}return false};
var wait=10000;
function load(){
 fetch("screens.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){
  locations=j.locations;var last=current();
  if(/[?&]auto=1/.test(location.search)&&last.indexOf(full("./"))===0){location.replace(last);return}
  locations_();
 }).catch(function(){root.textContent="";el("div","msg",root,"Nepodarilo sa načítať zoznam obrazoviek. Skúšam znova…");setTimeout(load,wait);wait=Math.min(wait*2,600000)});
}
load();
})();
