/* TV obrazovka: ukáže posledné známe menu a každých 30 s sa opýta, či sa zmenilo.
   Pri nezmenenom súbore server odpovie 304 (pár bajtov). Pri chybe sa interval predlžuje. */
(function(){
var body=document.body,loc=body.getAttribute("data-loc"),parts=body.getAttribute("data-screen").split("-");
var brand=parts[0],index=(+parts[1]||1)-1;
var url="../../public/"+loc+"-"+brand+".json",key="tvmenu:"+loc+"-"+brand;
var POLL=30000,MAX=600000,wait=POLL,last="",version=null,data=null;
var screen=TVMenu.create(document.getElementById("stage"),brand,"../../assets/img/");
screen.tvs.forEach(function(tv,i){tv.style.visibility=i===index?"":"hidden"});
function apply(text){
 var j=JSON.parse(text);
 if(!j||!j.menu||j.menu.length!==screen.rows.length)throw new Error("zlé menu");
 if(version!==null&&j.v!==version){location.reload();return}
 version=j.v;data=j.menu;last=text;TVMenu.draw(screen,data);body.className="ready";
}
function stored(v){try{if(v===undefined)return localStorage.getItem(key);localStorage.setItem(key,v)}catch(e){return null}}
function poll(){
 fetch(url,{cache:"no-cache",credentials:"same-origin"}).then(function(r){
  if(!r.ok)throw new Error(r.status);return r.text();
 }).then(function(text){
  if(text!==last){apply(text);stored(text)}
  wait=POLL;
 }).catch(function(){wait=Math.min(wait*2,MAX)}).then(function(){setTimeout(poll,wait+Math.random()*2000)});
}
window.addEventListener("resize",function(){if(data)TVMenu.draw(screen,data)});
TVMenu.fonts(function(){var s=stored();if(s){try{apply(s)}catch(e){}}poll()});
})();
