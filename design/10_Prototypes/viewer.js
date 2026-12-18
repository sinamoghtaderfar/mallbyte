const $=id=>document.getElementById(id),{frames,flows}=window.mallbyteAtlas;
let flow,idx,frame,natural=false;
const select=$('journey'),iframe=$('screen'),stage=$('stage'),view=$('view');
select.add(new Option('Explore screens',''));for(const j of flows)select.add(new Option(j.id+'   '+j.name,j.id));
function size(){
 const w=frame.width,scale=natural?1:Math.min(1,stage.clientWidth/w),h=Math.max(320,stage.clientHeight-(natural&&stage.clientWidth<w?16:0));
 view.style.width=w*scale+'px';view.style.height=h+'px';iframe.style.width=w+'px';iframe.style.height=Math.ceil(h/scale)+'px';iframe.style.transform='scale('+scale+')';$('scale').textContent=natural?'Fit':'1∶1'
}
function render(){
 let [key,step]=location.hash.slice(1).split('/');flow=flows.find(f=>f.id===(key||'J01'));idx=Math.max(0,Math.min(flow?.keys.length-1||0,parseInt(step)||0));
 frame=frames.find(r=>r.key===(flow?flow.keys[idx]:key.replace('frame=','')))||frames[0];select.value=flow?.id||'';
 $('step').textContent=flow?(idx+1)+' / '+flow.keys.length:'Explore';
 $('prev').disabled=!!flow&&!idx;$('next').textContent=(flow?(flow.steps[idx]||'Replay'):'All screens')+' →';
 $('id').textContent=frame.id+' · '+frame.width+' · '+frame.loc.toUpperCase()+' / '+frame.mode;
 $('note').textContent=(flow?.note||frame.title)+'   ·   Demo states only';
 $('raw').href=iframe.src='../'+frame.fileName;$('ref').href='../'+frame.screen;
 document.title=frame.title+' · Mallbyte demo';size();stage.scrollLeft=0;
}
function go(k){location.hash='frame='+k}
select.onchange=()=>{if(select.value)location.hash=select.value;else go(frame.key)};
$('next').onclick=()=>{if(!flow)location.href='../index.html';else location.hash=flow.id+'/'+((idx+1)%flow.keys.length)};
$('prev').onclick=()=>{if(flow)location.hash=flow.id+'/'+(idx-1);else history.back()};
$('scale').onclick=()=>{natural=!natural;size()};
window.onmessage=e=>{if(e.source!==iframe.contentWindow||!e.data?.mb)return;
 const key=e.data.mb;if(!frames.some(r=>r.key===key))return;
 if(flow&&flow.keys[idx+1]===key)$('next').click();else go(key)};
onhashchange=render;onresize=size;render();