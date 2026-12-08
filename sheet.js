'use strict';
const $ = id => document.getElementById(id);
const LIBRARY = 'fydecks_v2';
const DRAFT = 'fy_sheet_draft_v1';
const sets = window.FY_SHEET_DATA.sets;
const catalog = new Map(sets.map(s => [s.key, s]));
let view = 'build', activeAddress = 'B2', dirty = false;
let state = fresh();

function fresh() {
  return {id:null,name:'',g:[['유리나','오리진'],['히미카','오리진']],edition:'재연',mode:'완전전',season:'',enemy:'',memo:'',cards:[]};
}
function key(g) { return g.join('|'); }
function family(g) { return ['이누루','마히루','아쿠루'].includes(g) ? '이누루 계열' : g; }
function cardsFor(pair) {
  return pair.flatMap(g => {
    const set = catalog.get(key(g));
    return ['N','S'].flatMap(type => set.cards.filter(c => c.type === type).map((c,j) => ({...c,id:key(g)+'|'+(type==='N'?j:7+j),owner:set.title,slot:type+(j+1)})));
  });
}
function counts() {
  const selected = new Set(state.cards), all = cardsFor(state.g);
  return {normal:all.filter(c=>c.type==='N'&&selected.has(c.id)).length,special:all.filter(c=>c.type==='S'&&selected.has(c.id)).length};
}
function normalizeDeck(d) {
  if (!d || !Array.isArray(d.g) || d.g.length!==2 || !d.g.every(g=>Array.isArray(g)&&g.length===2&&catalog.has(key(g))) || family(d.g[0][0])===family(d.g[1][0]) || !Array.isArray(d.cards) || !d.cards.every(c=>typeof c==='string')) throw Error('지원하지 않는 덱 형식입니다.');
  const all=cardsFor(d.g), ids=new Set(all.map(c=>c.id));
  const selected=[...new Set(d.cards)];
  if(selected.some(id=>!ids.has(id)))throw Error('현재 카드 목록에 없는 카드가 포함되어 있습니다.');
  if(all.filter(c=>c.type==='N'&&selected.includes(c.id)).length>7 || all.filter(c=>c.type==='S'&&selected.includes(c.id)).length>3)throw Error('통상패 7장 또는 비장패 3장 제한을 초과합니다.');
  const out={...fresh(),id:typeof d.id==='string'?d.id:null,g:d.g.map(g=>[...g]),cards:selected};
  for(const p of ['name','edition','mode','season','enemy','memo']) if(typeof d[p]==='string')out[p]=d[p];
  return out;
}
function readLibrary() {
  const value=JSON.parse(localStorage.getItem(LIBRARY)||'[]');
  if(!Array.isArray(value))throw Error('저장 목록을 읽을 수 없습니다. 기존 데이터를 덮어쓰지 않았습니다.');
  return value;
}
function notice(text) { $('status').textContent=text; }
function persistDraft() {
  try { localStorage.setItem(DRAFT,JSON.stringify({deck:state,dirty})); } catch { notice('임시 저장 공간이 부족합니다. JSON으로 내보내세요.'); }
}
function changed() { dirty=true;persistDraft();updateChrome(); }
function updateChrome() {
  const c=counts();
  $('documentTitle').textContent=(state.name||'구성 관리')+' - 통합 문서';
  $('saveState').textContent=dirty?'저장되지 않은 변경':'이 브라우저에 저장';
  $('normalCount').textContent=c.normal+' / 7';$('specialCount').textContent=c.special+' / 3';
  $('selectionStatus').textContent='통상패 '+c.normal+' / 7 · 비장패 '+c.special+' / 3';
  for(const b of document.querySelectorAll('[data-action="save"]')) b.disabled=c.normal!==7||c.special!==3;
  for(const b of document.querySelectorAll('[data-sheet]'))b.setAttribute('aria-selected',String(b.dataset.sheet===view));
}
function elem(tag,text,cls) {const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,run) {const b=elem('button',text,'cell-button');b.type='button';b.onclick=e=>{e.stopPropagation();try{run();}catch(err){notice(err.message);}};return b;}
function field(prop,label,placeholder='') {
  const e=elem('input');e.type='text';e.value=state[prop];e.setAttribute('aria-label',label);e.placeholder=placeholder;
  e.oninput=()=>{state[prop]=e.value;changed();if(e.closest('td')?.dataset.address===activeAddress)$('formulaInput').value=e.value;};
  return e;
}
function selectField(prop,label,values) {
  const e=elem('select');e.setAttribute('aria-label',label);
  for(const v of [...new Set([...values,state[prop]])]){const o=elem('option',v);o.value=v;e.append(o);}e.value=state[prop];
  e.onchange=()=>{state[prop]=e.value;changed();};return e;
}
function goddessField(slot) {
  const e=elem('select');e.setAttribute('aria-label','여신 '+(slot+1));
  for(const set of sets){const o=elem('option',set.title);o.value=set.key;o.disabled=family(set.g[0])===family(state.g[1-slot][0]);e.append(o);}e.value=key(state.g[slot]);
  e.onchange=()=>{const previous=key(state.g[slot]);state.g[slot]=[...catalog.get(e.value).g];state.cards=state.cards.filter(id=>!id.startsWith(previous+'|'));state.id=null;changed();render();};return e;
}
function snapshot() {
  return {...state,id:state.id||crypto.randomUUID(),g:state.g.map(g=>[...g]),cards:[...state.cards],data:Object.fromEntries(state.g.map(g=>[key(g),['N','S'].flatMap(t=>catalog.get(key(g)).cards.filter(c=>c.type===t).map(c=>c.name))]))};
}
function save() {
  const c=counts();if(c.normal!==7||c.special!==3){notice('통상패 7장과 비장패 3장을 선택한 뒤 저장하세요.');return;}
  const d=snapshot();d.name=d.name.trim()||'이름 없는 덱';
  const library=readLibrary();localStorage.setItem(LIBRARY,JSON.stringify([d,...library.filter(x=>x.id!==d.id)]));
  state.id=d.id;state.name=d.name;dirty=false;persistDraft();render();notice('저장했습니다. 기본 화면에서도 같은 덱을 열 수 있습니다.');
}
function openDeck(d,duplicate=false) {
  const next=normalizeDeck(d);
  if(dirty&&!confirm('저장하지 않은 변경이 있습니다. 다른 덱을 여시겠습니까?'))return false;
  state=next;if(duplicate){state.id=null;state.name=(state.name||'이름 없는 덱')+' (복제)';}
  dirty=duplicate;persistDraft();switchSheet('build');notice(duplicate?'복제했습니다. 저장하면 새 덱이 됩니다.':'문서를 열었습니다.');return true;
}
function newDeck() {
  if(dirty&&!confirm('저장하지 않은 변경이 있습니다. 새 문서를 만드시겠습니까?'))return;
  state=fresh();dirty=false;persistDraft();$('search').value='';$('onlySelected').checked=false;switchSheet('build');notice('새 문서');
}
function toggle(card) {
  if(state.cards.includes(card.id))state.cards=state.cards.filter(id=>id!==card.id);
  else {const c=counts();if(card.type==='N'?c.normal>=7:c.special>=3){notice(card.type==='N'?'통상패는 7장까지 선택할 수 있습니다.':'비장패는 3장까지 선택할 수 있습니다.');render();return;}state.cards.push(card.id);}
  changed();render();notice('선택을 변경했습니다.');
}
function download(name,body,type) {const url=URL.createObjectURL(new Blob([body],{type})),a=elem('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function safeCSV(value) {let t=String(value??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"';}
function selectedRows() {return cardsFor(state.g).filter(c=>state.cards.includes(c.id));}
function exportCSV() {
  const rows=[['문서명',state.name||'이름 없는 덱'],['판본',state.edition,'모드',state.mode,'시즌',state.season],['상대',state.enemy],['메모',state.memo],[],['번호','구분','여신','카드 번호','카드명'],...selectedRows().map((c,i)=>[i+1,c.type==='N'?'통상패':'비장패',c.owner,c.code,c.name])];
  download('구성표.csv','\ufeff'+rows.map(r=>r.map(safeCSV).join(',')).join('\r\n'),'text/csv;charset=utf-8');notice('CSV 파일을 내보냈습니다.');
}
async function importJSON(file) {
  if(!file)return;
  if(file.size>10*1024*1024)throw Error('10MB 이하의 JSON 파일을 선택하세요.');
  const data=JSON.parse(await file.text());
  if(Array.isArray(data.decks)){
    const incoming=data.decks.map(d=>({...d,...normalizeDeck(d),id:typeof d.id==='string'?d.id:crypto.randomUUID()}));
    const map=new Map(readLibrary().map(d=>[d.id,d]));
    for(const d of incoming){if(map.has(d.id)&&JSON.stringify(map.get(d.id))!==JSON.stringify(d))d.id=crypto.randomUUID();map.set(d.id,d);}
    localStorage.setItem(LIBRARY,JSON.stringify([...map.values()]));switchSheet('library');notice(incoming.length+'개 덱을 가져왔습니다.');
  }else {if(openDeck(data))notice('덱을 가져왔습니다. 저장 버튼으로 목록에 추가하세요.');}
}

function makeGrid(rows,title,build) {
  const specs=new Map();const set=(r,c,text='',cls='',span=1,node=null)=>specs.set(r+','+c,{text,cls,span,node});build(set);
  const table=$('worksheet');table.setAttribute('aria-label',title);const fragment=document.createDocumentFragment();
  const cols=elem('colgroup');for(let i=0;i<=14;i++)cols.append(elem('col'));fragment.append(cols);
  const head=elem('thead'),hr=elem('tr');hr.append(elem('th','◢'));for(let i=0;i<14;i++){const th=elem('th',String.fromCharCode(65+i));th.scope='col';hr.append(th);}head.append(hr);fragment.append(head);
  const body=elem('tbody');
  for(let r=1;r<=rows;r++){
    const tr=elem('tr'),num=elem('th',String(r),'row-num');num.scope='row';tr.append(num);
    for(let c=1;c<=14;c++){
      const s=specs.get(r+','+c)||{text:'',cls:'',span:1};const td=elem('td',s.text,s.cls);td.colSpan=s.span;td.tabIndex=-1;td.dataset.address=String.fromCharCode(64+c)+r;td.dataset.row=r;td.dataset.col=c;
      if(s.node){td.textContent='';td.append(s.node);}tr.append(td);c+=s.span-1;
    }
    body.append(tr);
  }
  fragment.append(body);table.replaceChildren(fragment);selectCell(table.querySelector('[data-address="'+activeAddress+'"]')||table.querySelector('td'));
}
function buildSheet() {
  const query=$('search').value.toLocaleLowerCase(),selected=new Set(state.cards),all=cardsFor(state.g),c=counts();
  const filtered=all.filter(card=>(card.name+' '+card.owner+' '+card.code).toLocaleLowerCase().includes(query)&&(!$('onlySelected').checked||selected.has(card.id)));
  makeGrid(Math.max(36,filtered.length+10),'구성표',put=>{
    put(1,2,'구성 관리표','sheet-title',6);put(1,10,'선택 현황','heading',4);
    put(2,1,'문서명','label');put(2,2,'','editable',6,field('name','덱 이름','이름 없는 덱'));
    put(3,1,'여신 1','label');put(3,2,'','editable',3,goddessField(0));put(3,5,'여신 2','label');put(3,6,'','editable',2,goddessField(1));
    put(4,1,'판본','label');put(4,2,'','editable',1,selectField('edition','판본',['재연','신막']));put(4,3,'모드','label');put(4,4,'','editable',1,selectField('mode','모드',['완전전','기원전','고전전','재연 · 자유 구성']));put(4,5,'시즌','label');put(4,6,'','editable',2,field('season','시즌'));
    put(5,1,'상대','label');put(5,2,'','editable',6,field('enemy','상대 여신 / 매치업'));
    put(6,1,'메모','label');put(6,2,'','editable',6,field('memo','운용 메모'));
    put(2,10,'항목','label');put(2,11,'선택','label numeric');put(2,12,'기준','label numeric');put(2,13,'확인','label center');
    put(3,10,'통상패','summary');put(3,11,String(c.normal),'summary numeric');put(3,12,'7','summary numeric');put(3,13,c.normal===7?'완료':'작성 중',c.normal===7?'good center':'warn center');
    put(4,10,'비장패','summary');put(4,11,String(c.special),'summary numeric');put(4,12,'3','summary numeric');put(4,13,c.special===3?'완료':'작성 중',c.special===3?'good center':'warn center');
    put(5,10,'합계','heading');put(5,11,String(c.normal+c.special),'heading numeric');put(5,12,'10','heading numeric');put(5,13,c.normal===7&&c.special===3?'저장 가능':'작성 중',c.normal===7&&c.special===3?'good center':'warn center');
    ['포함','구분','여신','카드 번호','카드명','슬롯','수량'].forEach((h,i)=>put(8,i+1,h,'table-head'+(i===0||i>4?' center':'')));
    filtered.forEach((card,i)=>{
      const row=i+9,on=selected.has(card.id),cls=on?'selected-row':'';
      const check=elem('input');check.type='checkbox';check.checked=on;check.setAttribute('aria-label',card.owner+' '+card.name+' 선택');check.onchange=()=>toggle(card);
      put(row,1,'',cls+' center',1,check);put(row,2,card.type==='N'?'통상패':'비장패',cls);put(row,3,card.owner,cls);put(row,4,card.code,cls+' dim');put(row,5,card.name,cls);put(row,6,card.slot,cls+' center');put(row,7,on?'1':'0',cls+' numeric');
    });
    if(!filtered.length)put(9,2,'조건에 맞는 카드가 없습니다.','note',6);
    ['No.','선택 카드','여신','구분','슬롯'].forEach((h,i)=>put(8,9+i,h,'table-head'));
    selectedRows().forEach((card,i)=>{put(i+9,9,String(i+1),'numeric');put(i+9,10,card.name);put(i+9,11,card.owner);put(i+9,12,card.type==='N'?'통상패':'비장패');put(i+9,13,card.slot,'center');});
    put(21,10,'A열 체크박스로 선택 / 해제','note',5);put(23,10,'저장 목록은 기본 화면과 공유됩니다.','note',5);put(25,10,'판본·모드·시즌은 기록용입니다.','note',5);put(26,10,'판본별 카드 제한은 자동 검증하지 않습니다.','note',5);
    put(34,2,'데이터: yonicodex · © BakaFire Party / TOKIAME','note',6);
  });
}
function librarySheet() {
  let library=[];try{library=readLibrary();}catch(err){notice(err.message);}
  const q=$('search').value.toLocaleLowerCase();library=library.filter(d=>JSON.stringify([d?.name,d?.g,d?.memo,d?.enemy]).toLocaleLowerCase().includes(q));
  makeGrid(Math.max(36,library.length+7),'저장 목록',put=>{
    put(1,2,'저장 목록','sheet-title',5);put(3,2,'기본 화면과 같은 저장 목록입니다. 새 브라우저에서는 JSON 백업을 가져오세요.','note',11);
    put(5,1,'No.','table-head');put(5,2,'문서명','table-head',3);put(5,5,'여신 1','table-head',2);put(5,7,'여신 2','table-head',2);put(5,9,'판본','table-head');put(5,10,'모드','table-head');put(5,11,'상대 / 매치업','table-head');put(5,12,'작업','table-head',3);
    library.forEach((d,i)=>{
      const r=i+6;put(r,1,String(i+1),'numeric');put(r,2,String(d?.name||'이름 없는 덱'),'',3);put(r,5,Array.isArray(d?.g?.[0])?d.g[0].join(' · '):'확인 필요','',2);put(r,7,Array.isArray(d?.g?.[1])?d.g[1].join(' · '):'확인 필요','',2);put(r,9,String(d?.edition||''));put(r,10,String(d?.mode||''));put(r,11,String(d?.enemy||''));
      const actions=elem('span');actions.append(button('열기',()=>openDeck(d)),button('복제',()=>openDeck(d,true)),button('삭제',()=>{if(!confirm('이 덱을 삭제할까요? 기본 화면의 저장 목록에서도 삭제됩니다.'))return;const rest=readLibrary().filter(x=>x.id!==d.id);localStorage.setItem(LIBRARY,JSON.stringify(rest));if(state.id===d.id){state.id=null;changed();}render();notice('삭제했습니다.');}));put(r,12,'','',3,actions);
    });
    if(!library.length)put(6,2,'저장한 덱이 없거나 검색 결과가 없습니다.','note',10);
  });
}
function catalogSheet() {
  const q=$('search').value.toLocaleLowerCase();const rows=sets.flatMap(s=>s.cards.map(c=>({...c,owner:s.title}))).filter(c=>(c.owner+' '+c.name+' '+c.code).toLocaleLowerCase().includes(q));
  makeGrid(Math.max(36,rows.length+7),'카드 목록',put=>{
    put(1,2,'카드 목록','sheet-title',5);put(3,2,sets.length+'개 여신 형태 · '+rows.length+'개 행 · 카드 선택은 구성표에서 진행하세요.','note',10);
    put(5,1,'No.','table-head');put(5,2,'구분','table-head');put(5,3,'여신','table-head',2);put(5,5,'카드명','table-head',3);put(5,8,'카드 번호','table-head',5);
    rows.forEach((c,i)=>{const r=i+6;put(r,1,String(i+1),'numeric');put(r,2,c.type==='N'?'통상패':c.type==='S'?'비장패':'추가패');put(r,3,c.owner,'',2);put(r,5,c.name,'',3);put(r,8,c.code,'dim',5);});
  });
}
function selectCell(td) {
  if(!td)return;document.querySelector('.active-cell')?.classList.remove('active-cell');td.classList.add('active-cell');activeAddress=td.dataset.address;$('cellAddress').textContent=activeAddress;
  const input=td.querySelector('input[type=text]'),select=td.querySelector('select'),check=td.querySelector('input[type=checkbox]');
  $('formulaInput').readOnly=!input;$('formulaInput').value=input?input.value:select?select.selectedOptions[0]?.textContent||'':check?(check.checked?'TRUE':'FALSE'):td.textContent;
}
function render() {const left=$('sheetViewport').scrollLeft,top=$('sheetViewport').scrollTop;if(view==='build')buildSheet();else if(view==='library')librarySheet();else catalogSheet();updateChrome();$('sheetViewport').scrollLeft=left;$('sheetViewport').scrollTop=top;}
function switchSheet(next) {view=next;activeAddress='B2';$('sheetViewport').scrollTop=0;render();}
function setPanel(name) {for(const e of document.querySelectorAll('.ribbon-panel'))e.hidden=e.id!=='panel-'+name;for(const b of document.querySelectorAll('[data-panel]')){b.classList.toggle('active',b.dataset.panel===name);b.setAttribute('aria-pressed',String(b.dataset.panel===name));}}
function setZoom(n) {const value=Math.max(75,Math.min(125,n));$('zoom').value=value;$('zoomValue').textContent=value+'%';document.documentElement.style.setProperty('--sheet-scale',value/100);}
const actions={
  save,new:newDeck,duplicate:()=>{state.id=null;state.name=(state.name||'이름 없는 덱')+' (복제)';changed();switchSheet('build');notice('복제했습니다. 새 덱으로 저장하세요.');},
  library:()=>switchSheet('library'),catalog:()=>switchSheet('catalog'),build:()=>switchSheet('build'),
  clear:()=>{state.cards=[];changed();render();notice('선택을 모두 해제했습니다.');},
  export:()=>{download('furuyoni-deck.json',JSON.stringify(snapshot(),null,2),'application/json');notice('현재 덱을 내보냈습니다.');},
  backup:()=>{const decks=readLibrary();let data={};try{data=JSON.parse(localStorage.getItem('fydata_v2')||'{}');}catch{}download('furuyoni-backup.json',JSON.stringify({decks,data},null,2),'application/json');notice('전체 덱을 백업했습니다.');},
  import:()=>$('importFile').click(),csv:exportCSV,
  copy:async()=>{const text=selectedRows().map(c=>[c.type==='N'?'통상패':'비장패',c.owner,c.name].join('\t')).join('\n');await navigator.clipboard.writeText(text);notice('선택 목록을 복사했습니다.');},
  resetFilters:()=>{$('search').value='';$('onlySelected').checked=false;render();notice('필터를 지웠습니다.');},
  fullscreen:async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();},
  zoomIn:()=>setZoom(+$('zoom').value+5),zoomOut:()=>setZoom(+$('zoom').value-5),zoomReset:()=>setZoom(100)
};
document.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(action)Promise.resolve().then(()=>actions[action]()).catch(err=>notice('작업 실패: '+err.message));const sheet=e.target.closest('[data-sheet]')?.dataset.sheet;if(sheet){$('search').value='';$('onlySelected').checked=false;switchSheet(sheet);}const panel=e.target.closest('[data-panel]')?.dataset.panel;if(panel)setPanel(panel);});
$('worksheet').addEventListener('click',e=>{const td=e.target.closest('td');if(td){selectCell(td);if(e.target===td)td.focus({preventScroll:true});}});
$('worksheet').addEventListener('focusin',e=>selectCell(e.target.closest('td')));
$('worksheet').addEventListener('keydown',e=>{if(e.target.tagName!=='TD')return;let r=+e.target.dataset.row,c=+e.target.dataset.col;if(e.key==='ArrowDown')r++;else if(e.key==='ArrowUp')r--;else if(e.key==='ArrowRight')c+=e.target.colSpan;else if(e.key==='ArrowLeft')c--;else if(e.key==='Enter'){e.target.querySelector('input,select,button')?.focus();return;}else return;const cells=[...$('worksheet').querySelectorAll('td[data-row="'+r+'"]')];const next=cells.find(td=>c>=+td.dataset.col&&c<+td.dataset.col+td.colSpan);if(next){e.preventDefault();selectCell(next);next.focus();}});
$('formulaInput').addEventListener('input',()=>{const input=$('worksheet').querySelector('[data-address="'+activeAddress+'"] input[type=text]');if(input){input.value=$('formulaInput').value;input.dispatchEvent(new Event('input',{bubbles:true}));}});
$('search').oninput=render;$('onlySelected').onchange=()=>{if(view!=='build')view='build';render();};
$('gridLines').onchange=()=>$('worksheet').classList.toggle('no-grid',!$('gridLines').checked);
$('compactRows').onchange=()=>document.body.classList.toggle('large-rows',!$('compactRows').checked);
$('zoom').oninput=()=>setZoom(+$('zoom').value);
$('importFile').onchange=async()=>{try{await importJSON($('importFile').files[0]);}catch(err){notice('가져오기 실패: '+err.message);}finally{$('importFile').value='';}};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();try{save();}catch(err){notice('저장 실패: '+err.message);}}});
window.addEventListener('storage',e=>{if(e.key===LIBRARY&&view==='library')render();});
try {const draft=JSON.parse(localStorage.getItem(DRAFT)||'null');if(draft){state=normalizeDeck(draft.deck);dirty=!!draft.dirty;}}catch {notice('기본 문서로 시작했습니다.');}
render();
