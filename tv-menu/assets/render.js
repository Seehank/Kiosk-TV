/* Spoločné vykreslenie pre TV aj admin, aby oboje zalamovalo a zmenšovalo text rovnako.
   ES5 kvôli starším WebView na TV. */
(function(){
// riadok: [TV, x, spodok textu, vrch alergénov, vrch ceny, pravý okraj alergénov, počet riadkov, vrch textu (ak rastie dole)]
var BRANDS={
 fresh:{label:"Fresh",color:"#6b4302",paper:"#efede8",lh:1,bg:["FRESH-TV_25_v1.jpg"],
  labels:["Polievka 1","Polievka 2","Menu 1","Menu 2","Menu 3","Menu 4"],
  rows:[[0,366,207,173,161,1703,1],[0,367,294,266,248,1703,1],[0,262,459,425,414,1703,2],[0,262,621,588,578,1703,2],[0,263,785,752,740,1703,2],[0,263,946,913,903,1703,2]]},
 koliba:{label:"Koliba",color:"#fff",paper:"#161512",lh:1.25,bg:["Koliba-TV2_25_v1.jpg","Koliba-TV1_25_v1.jpg"],
  labels:["Polievka 1","Polievka 2","Menu 1","Menu 2","Menu 3","Menu 4","Menu 5","Menu 6","Menu 7","Menu 8"],
  rows:[[0,439,228,180,164,1689,1],[0,439,310,271,254,1688,1],[0,365,498,458,444,1687,2],[0,365,690,652,639,1686,2],[0,364,895,850,834,1684,2],
        [1,366,307,266,255,1672,2],[1,365,507,457,444,1673,2],[1,365,690,654,643,1673,2],[1,366,802,751,744,1673,1],[1,364,0,850,835,1680,2,821]]}
};
var SIZE=57,MIN=44;
function el(tag,cls,parent){var e=document.createElement(tag);if(cls)e.className=cls;parent.appendChild(e);return e}
function price(d){return d[2]+","+(d[3]<10?"0"+d[3]:d[3])+" €"}
function limit(brand,i){return BRANDS[brand].rows[i][6]===1?45:95}
function create(box,brand,imgBase){
 var B=BRANDS[brand];
 var tvs=B.bg.map(function(file){
  var tv=el("div","tv",box);tv.style.backgroundColor=B.paper;tv.style.backgroundImage="url("+imgBase+file+")";tv.style.color=B.color;return tv;
 });
 var rows=B.rows.map(function(p){
  var tv=tvs[p[0]],n=el("div","n",tv),a=el("div","a",tv),pr=el("div","p",tv);
  n.style.left=p[1]+"px";if(p[7])n.style.top=p[7]+"px";else n.style.bottom=(1080-p[2])+"px";
  a.style.top=p[3]+"px";pr.style.top=p[4]+"px";a.style.right=(1920-p[5])+"px";
  return [n,a,pr];
 });
 return {box:box,brand:brand,B:B,tvs:tvs,rows:rows};
}
// vráti stav pre každý riadok: veľkosť písma, šírku a či sa text zmestil
function draw(s,data){
 var w=s.box.clientWidth,h=s.box.clientHeight;if(!w||!h)return null;
 var B=s.B,k=Math.min(w/1920,h/1080);
 s.tvs.forEach(function(tv){var t="translate("+(w-1920*k)/2+"px,"+(h-1080*k)/2+"px) scale("+k+")";tv.style.webkitTransform=t;tv.style.transform=t});
 function setSize(n,size){n.style.fontSize=size+"px";n.style.lineHeight=Math.round(size*B.lh)+"px"}
 var res=s.rows.map(function(r,i){
  var n=r[0],d=data[i],lines=B.rows[i][6],size=SIZE;
  function fits(){return n.scrollWidth<=n.clientWidth&&n.offsetHeight<=Math.round(size*B.lh)*lines+4}
  n.textContent=d[0];r[1].textContent=d[1].length?"A: "+d[1].join(","):"";r[2].textContent=price(d);
  n.style.width=(B.rows[i][5]-r[1].offsetWidth-24-B.rows[i][1])+"px";
  setSize(n,size);
  while(size>MIN&&!fits()){size--;setSize(n,size)}
  return {size:size,width:parseFloat(n.style.width),ok:fits()&&d[0].length<=limit(s.brand,i)};
 });
 // rovnaké písmo pre obe polievky a rovnaké pre všetky menu
 [[0,2],[2,data.length]].forEach(function(g){
  var min=Math.min.apply(null,res.slice(g[0],g[1]).map(function(x){return x.size}));
  for(var i=g[0];i<g[1];i++){setSize(s.rows[i][0],min);res[i].shown=min}
 });
 return res;
}
function fonts(done){
 if(!document.fonts||!document.fonts.load)return done();
 var t="aľščťžýáíé€0123456789";
 Promise.all([document.fonts.load("400 57px Lato",t),document.fonts.load("700 35px Lato",t)]).then(done,done);
}
window.TVMenu={BRANDS:BRANDS,SIZE:SIZE,create:create,draw:draw,price:price,limit:limit,fonts:fonts,el:el};
})();
