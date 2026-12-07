// A self-contained Leaflet + OpenStreetMap page. The app sends it messages:
//   { type: 'route', shape, stops }      once
//   { type: 'state', vehicles, selected, from, to }   on every refresh
// It runs inside a WebView on iOS/Android and inside an <iframe> on web,
// so no Google Maps API key is needed.
export const MAP_HTML = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
html,body,#m{margin:0;height:100%;font-family:-apple-system,Segoe UI,Roboto,sans-serif}
.bus{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;
 background:#003893;color:#fff;font:700 11px/1 sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.bus.late{background:#B3261E}.bus.sel{width:38px;height:38px;font-size:13px;background:#DC143C;z-index:999}
.bus.gps{outline:2px dashed #1B7F3B;outline-offset:2px}
.arrow{font-size:10px;margin-left:1px}
.stop{width:12px;height:12px;border-radius:50%;background:#fff;border:3px solid #003893}
.stop.end{border-color:#DC143C}
.lbl{background:transparent;border:0;box-shadow:none;font:600 11px sans-serif;color:#0E1726;text-shadow:0 0 3px #fff,0 0 3px #fff}
</style></head><body><div id="m"></div><script>
var map=L.map('m',{zoomControl:false,attributionControl:true}).setView([27.67,84.24],11);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(map);
var stopLayer=L.layerGroup().addTo(map),busLayer=L.layerGroup().addTo(map),line=null,stops=[],fitted=false,lastSel=null;
function stopIcon(cls){return L.divIcon({className:'',html:'<div class="stop '+cls+'"></div>',iconSize:[12,12],iconAnchor:[6,6]})}
function drawStops(from,to){stopLayer.clearLayers();stops.forEach(function(s,i){
 var end=s.id===from||s.id===to||i===0||i===stops.length-1;
 L.marker([s.lat,s.lng],{icon:stopIcon(s.id===from||s.id===to?'end':''),interactive:false}).addTo(stopLayer)
  .bindTooltip(s.name,{permanent:end,direction:'top',className:'lbl',offset:[0,-6]});});}
function handle(msg){
 if(msg.type==='route'){stops=msg.stops;if(line)line.remove();
  L.polyline(msg.shape,{color:'#fff',weight:9,opacity:.9}).addTo(map);
  line=L.polyline(msg.shape,{color:'#003893',weight:5}).addTo(map);
  drawStops();if(!fitted){map.fitBounds(line.getBounds(),{padding:[24,24]});fitted=true;}}
 if(msg.type==='state'){drawStops(msg.from,msg.to);busLayer.clearLayers();var sel=null;
  msg.vehicles.forEach(function(v){var isSel=v.tripId===msg.selected;
   var cls='bus'+(v.delayed?' late':'')+(isSel?' sel':'')+(v.source==='gps'?' gps':'');
   var sz=isSel?38:30;
   var m=L.marker([v.lat,v.lng],{zIndexOffset:isSel?1000:0,icon:L.divIcon({className:'',iconSize:[sz,sz],iconAnchor:[sz/2,sz/2],
    html:'<div class="'+cls+'">'+(v.dir==='NGT'?'E':'W')+'<span class="arrow">'+(v.dir==='NGT'?'▶':'◀')+'</span></div>'})}).addTo(busLayer);
   m.bindTooltip(v.plate+' → '+v.headsign+(v.delayed?' · '+v.delayMin+' min late':' · on time'),{direction:'top',offset:[0,-14]});
   m.on('click',function(){send({type:'select',tripId:v.tripId})});
   if(isSel)sel=v;});
  if(sel&&msg.selected!==lastSel){map.setView([sel.lat,sel.lng],13,{animate:true});}
  lastSel=msg.selected;}
}
function send(o){var s=JSON.stringify(o);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,'*');}
window.addEventListener('message',function(e){try{handle(typeof e.data==='string'?JSON.parse(e.data):e.data)}catch(_){}});
document.addEventListener('message',function(e){try{handle(JSON.parse(e.data))}catch(_){}});
window.__handle=handle;send({type:'ready'});
</script></body></html>`;
