// Node.js construction check only. Run with the unmodified local package. Does not launch Figma.
const vm=require('vm'),fs=require('fs'),path=require('node:path');
const out=(_,name)=>path.join(__dirname,name);
const put=(_,report)=>{
 const expected=JSON.parse(fs.readFileSync(out(1,'validation.json'),'utf8'));
 if(JSON.stringify(expected.results)!==JSON.stringify(report.results))throw Error('Different construction result, inspect model and script versions');
 console.log('All six construction results match the reference.');
};
const data=JSON.parse(fs.readFileSync(out(1,'Mallbyte.design.json')));
(async()=>{
let results={};
for(const scope of ['preview','library','routes','responsive','journeys','full']){
 let counts={},idx=0,links=[],ids=new Set(),done=false,finish='';
 function inc(k){counts[k]=(counts[k]||0)+1}
 class Node{
  constructor(t){this.type=t;this.id=String(++idx);ids.add(this.id);this.x=this.y=0;this.width=this.height=100;this.children=[];inc(t)}
  appendChild(n){if(n.parent)n.parent.children.splice(n.parent.children.indexOf(n),1);this.children.push(n);n.parent=this}
  resize(w,h){if(![w,h].every(z=>z>0&&z<=100000))throw Error('Bad size '+w+'/'+h);this.width=w;this.height=h}
  clone(){let n=new Node(this.type);n.resize(this.width,this.height);this.parent.appendChild(n);return n}
  createInstance(){let n=new Node('INSTANCE');n.resize(this.width,this.height);return n}
  findAll(){return []}
  setExplicitVariableModeForCollection(){}
  async setReactionsAsync(r){links.push(r[0].actions[0].destinationId)}
 }
 const figma={showUI(){},ui:{postMessage(m){if(m.error)throw Error(m.text);if(m.done){done=true;finish=m.text}}},currentPage:new Node('PAGE'),createPage:()=>new Node('PAGE'),async setCurrentPageAsync(n){this.currentPage=n},listAvailableFontsAsync:async()=>['Geist','Geist Mono','Inter','Instrument Serif','Vazirmatn'].map(f=>({fontName:{family:f,style:'Regular'}})),loadFontAsync:async()=>{},viewport:{scrollAndZoomIntoView(){}},base64Decode:s=>Buffer.from(s,'base64'),createImage(b){if(!b.length)throw Error('missing image');return {hash:String(++idx)}},variables:{createVariableCollection:()=>({defaultModeId:'light',renameMode(){},addMode:()=> 'dark'}),createVariable(){inc('VARIABLE');return {setValueForMode(){}}},setBoundVariableForPaint:p=>p},combineAsVariants(a,p){let n=new Node('SET');p.appendChild(n);for(const v of a)n.appendChild(v);return n}};
 for(let name of ['Frame','Component','Rectangle','Text','NodeFromSvg','PaintStyle','EffectStyle','TextStyle'])figma['create'+name]=s=>{if(name==='NodeFromSvg'&&!s?.includes('<svg'))throw Error('Bad svg');let n=new Node(name);if(!name.endsWith('Style'))figma.currentPage.appendChild(n);return n};
 vm.runInNewContext(fs.readFileSync(out(1,'code.js'),'utf8'),{figma,__html__:'',setTimeout,console});
 await figma.ui.onmessage({data,scope,single:scope==='preview'});if(!done||links.some(id=>!ids.has(id)))throw Error('Import incomplete');results[scope]={counts,linkCount:links.length,finish};console.log(scope,finish)
}
put(out(1,'validation.json'),{environment:'Local Figma API test double. Checks construction, asset lookup, dimensions and reaction targets. Does not verify native editor rendering or plan limits.',results})
})().catch(e=>{console.error(e);process.exitCode=1})
