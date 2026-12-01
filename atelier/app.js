
'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const names={id:'Numéro de lot',receipt:'Numéro de reçu',cons:'Consignation',status:'Statut du lot',sale:'Vente',pay:'Paiement',ship:'Expédition'},fields=Object.keys(names);
const aliases={id:['idlot','id lot','lot','n lot','no lot','numero lot','numero de lot','lot id'],receipt:['recu','numero de recu','n recu','no recu'],cons:['consignation','n consignation','numero de consignation','consignment'],status:['statut','statut du lot','etat du lot','etat','statut lot'],sale:['vente','numero de vente','nom de la vente','n vente'],pay:['paiement','statut de paiement','paye','reglement'],ship:['expedition','statut d expedition','expedie','livraison']};
const L={ok:'Conforme',left:'Restant à pointer',miss:'Manquant',extra:'En trop',bad:'Anomalie de statut',dup:'Doublon',unknown:'Inconnu',check:'À vérifier',out:'Non attendu',format:'Format invalide',void:'Annulé',all:'Tous les lots',history:'Historique complet'},color={ok:'green',miss:'red',extra:'red',unknown:'red',bad:'amber',dup:'amber',check:'amber',format:'red',left:'blue'};
const badge=k=>'<span class="pill '+(color[k]||'')+'">'+L[k]+'</span>',now=()=>new Date().toISOString(),date=t=>t?new Date(t).toLocaleString('fr-FR'):'',option=(v,s,t=v)=>'<option value="'+esc(v)+'" '+(s===v?'selected':'')+'>'+esc(t)+'</option>';
let d=null,byId=new Map(),byCons=new Map(),selected='',page=0,current=[],feedback='',book=null,bookName='',draft=[],head=0,mapping={},saveTimer;
const KEY='ltc-atelier-pointage-v1',valid=id=>/^\d{6}$/.test(id),session=()=>d.sessions.find(s=>s.c===selected);
function modal(title,html){$('title').textContent=title;$('body').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
$('dismiss').onclick=()=>$('modal').close();
function save(){clearTimeout(saveTimer);try{localStorage.setItem(KEY,JSON.stringify(d));$('save').textContent='Enregistré sur cet appareil'}catch{$('save').textContent='Sauvegarde locale indisponible · exportez le JSON'}}
function index(){byId=new Map();byCons=new Map();for(const r of d.rows){for(const [m,k] of [[byId,r.id],[byCons,r.cons]]){if(!m.has(k))m.set(k,[]);m.get(k).push(r)}}}
function profile(r){return JSON.stringify([r.status,r.pay,r.ship,d.hasSale?(r.sale?'renseignée':'vide'):'colonne absente'])}
function proposed(r){const st=norm(r.status),sh=norm(r.ship),pay=norm(r.pay);const sent=['expedie','expediee','envoye','envoyee','livre','livree'];const shipped=sent.includes(st)||[...sent,'oui'].includes(sh);if(!shipped && (['vendu','vendue','paye','payee'].includes(st)||['oui','paye','payee'].includes(pay)))return ['invendu','invendue'].includes(st)?'check':'out';if(shipped)return st==='invendu'||st==='invendue'||(sent.includes(st)&&['non','non expedie'].includes(sh))?'check':'out';return ['invendu','invendue'].includes(st)&&['','non','non paye','impaye'].includes(pay)&&['','non','non expedie','en attente'].includes(sh)?'expected':'check'}
function issue(r){return [!valid(r.id)&&'Numéro de lot invalide',!r.cons&&'Consignation absente',byId.get(r.id)?.length>1&&'Numéro répété dans la source'].filter(Boolean).join(' · ')}
function kind(r){return issue(r)?'check':d.rules[profile(r)]||'check'}
function detail(r){return [r.status,r.pay&&'Paiement : '+r.pay,r.ship&&'Expédition : '+r.ship].filter(Boolean).join(' · ')}
function analyse(c){
const s=d.sessions.find(v=>v.c===c),closed=!!s?.end,records=byCons.get(c)||[],seen=new Set(),ok=new Set(),active=[],hist=[];
for(const [i,e] of (s?.events||[]).entries()){const matches=byId.get(e.id)||[],r=matches[0]||{},tags=[],reason=[];
if(!valid(e.id)){tags.push('format');reason.push('Six chiffres requis')}
else if(!matches.length){tags.push('unknown');reason.push('Absent du fichier')}
else{if(matches.every(x=>x.cons&&x.cons!==c)){tags.push('extra');reason.push('Consignation réelle : '+[...new Set(matches.map(x=>x.cons))].join(', '))}
if(matches.length>1||issue(r)){tags.push('check');reason.push('Référence source à vérifier, ligne(s) '+matches.map(x=>x.line).join(', '))}
else{const k=kind(r);if(k==='out'){tags.push('bad');reason.push('Présence contraire à la règle : '+detail(r))}if(k==='check'){tags.push('check');reason.push('Présence à vérifier : '+(detail(r)||'statut vide'))}if(!tags.length)tags.push('ok')}}
if(seen.has(e.id))tags.push('dup');if(!e.removed){seen.add(e.id);if(tags.includes('ok'))ok.add(e.id)}
const a={...r,id:e.id,tags:e.removed?['void',...tags]:tags,reason:reason.join(' · '),time:e.time,note:e.note||'',removed:e.removed||'',i};hist.push(a);if(!e.removed)active.push(a)}
const last=new Map(active.map(e=>[e.id,e])),base=records.map(r=>{const k=kind(r),e=last.get(r.id);return {...r,tags:e?e.tags:[k==='expected'?(closed?'miss':'left'):k],reason:e?.reason||issue(r),time:e?.time,note:e?.note||s?.notes?.[r.line]||'',i:e?.i}});
const seenOutside=new Map(active.filter(e=>!(byId.get(e.id)||[]).some(r=>r.cons===c)).map(e=>[e.id,e]));
const all=[...base,...seenOutside.values()],expected=records.filter(r=>kind(r)==='expected').length;
const count=k=>k==='dup'?active.filter(e=>e.tags.includes(k)).length:all.filter(e=>e.tags.includes(k)).length;
const problem=['miss','extra','bad','dup','unknown','format'].some(k=>count(k)>0);
const state=!s?'Non pointée':!closed?'Pointage en cours':problem?'Pointage terminé avec anomalies':count('check')?'Pointage terminé avec vérifications nécessaires':'Pointage terminé sans anomalie';
return {s,active,hist,all,expected,ok:ok.size,state,count,records,closed,out:records.filter(r=>kind(r)==='out').length}}
function update(){if(!d)return;$('workspace').hidden=false;$('empty').hidden=true;$('source').textContent=d.source;
$('choices').innerHTML=[...byCons.keys()].filter(Boolean).sort().map(x=>option(x,'')).join('');$('cons').value=selected;$('current').textContent='Consignation '+selected;
const a=analyse(selected);$('state').textContent=a.state;$('stats').innerHTML=[['Lots associés',a.records.length],['Attendus',a.expected],['Conformes',a.ok],[a.closed?'Manquants':'Restants',a.expected-a.ok],['Non attendus',a.out],['En trop',a.count('extra')],['Anomalies de statut',a.count('bad')],['Doublons',a.count('dup')],['Inconnus',a.count('unknown')],['À vérifier',a.count('check')]].map(([t,n])=>'<div class="stat"><small>'+t+'</small><b>'+n+'</b></div>').join('');
const pct=a.expected?Math.round(100*a.ok/a.expected):0;$('progress').value=pct;$('progressText').textContent=a.expected?a.ok+' / '+a.expected+' lots attendus pointés · '+pct+' %':'Aucun lot attendu';$('feedback').innerHTML=feedback+(a.closed?'<p>Clôturé le '+date(a.s.end)+'</p>':'');$('scanBox').hidden=!a.s||a.closed;$('start').hidden=!!a.s&&!a.closed;$('start').textContent=a.closed?'Rouvrir le pointage':'Démarrer le pointage';$('undo').disabled=!a.active.length||a.closed;$('closeSession').disabled=!a.s||a.closed;$('report').disabled=!a.s;$('exportScans').disabled=!a.active.length;$('reset').disabled=!a.s;$('sound').checked=d.sound;grid(a);renderMode(a);if(mode==='single')drawDesk(a)}
const manualSelection=new Set();
let manualCandidates=new Set();
function syncManualButtons(){
 const count=manualSelection.size;
 $('manualCount').textContent=count?count+' lot(s) sélectionné(s) · cliquez sur Pointer la sélection pour valider le groupe.':'Cochez un lot pour enregistrer immédiatement sa présence.';
 $('manualSubmit').disabled=$('manualClear').disabled=count===0;
 $('manualAll').disabled=count===manualCandidates.size
}
$('manualAll').onclick=()=>{for(const id of manualCandidates)manualSelection.add(id);grid()};
$('manualClear').onclick=()=>{manualSelection.clear();grid()};
$('grid').onchange=e=>{const id=e.target.dataset.manual;if(!manualCandidates.has(id))return;if(!manualSelection.size&&e.target.checked){scan(id,'manuel');return}if(e.target.checked)manualSelection.add(id);else manualSelection.delete(id);syncManualButtons()};
$('manualSubmit').onclick=()=>{if(!session()||session().end)return;const ids=[...manualSelection].filter(id=>manualCandidates.has(id));manualSelection.clear();scan(ids.join(' '),'manuel')};
function grid(a=analyse(selected)){const f=$('filter').value,q=norm($('search').value),sort=$('sort').value;
let list=f==='history'?a.hist:f==='dup'?a.active.filter(e=>e.tags.includes('dup')):f==='out'?a.all.filter(r=>r.cons===selected&&kind(r)==='out'):a.all.filter(r=>f==='all'||r.tags.includes(f)||f==='left'&&r.tags.includes('miss'));
current=list.filter(r=>!q||norm([r.id,r.receipt,r.cons,r.sale,detail(r),r.reason,r.note,...r.tags.map(k=>L[k])].join(' ')).includes(q)).slice().sort((a,b)=>sort==='time'?(b.time||'').localeCompare(a.time||''):String(a[sort]||'').localeCompare(String(b[sort]||''),'fr',{numeric:true}));
const manualEnabled=!!a.s&&!a.closed&&f!=='history';
 const recorded=new Set(a.active.map(e=>e.id));
 manualCandidates=new Set(manualEnabled?current.filter(r=>r.cons===selected&&valid(r.id)&&byId.get(r.id)?.length===1&&!recorded.has(r.id)).map(r=>r.id):[]);
 for(const id of manualSelection)if(!manualCandidates.has(id))manualSelection.delete(id);
 $('manualBar').hidden=!manualEnabled;syncManualButtons();
 page=Math.max(0,Math.min(page,Math.ceil(current.length/50)-1));$('page').textContent=current.length+' résultat(s) · page '+(page+1)+' / '+Math.max(1,Math.ceil(current.length/50));$('prev').disabled=!page;$('next').disabled=(page+1)*50>=current.length;
$('grid').innerHTML='<table><thead><tr>'+(manualEnabled?'<th>Pointage</th>':'')+['Lot','Reçu','Consignation','Vente','Statut d’origine','Résultat / motif','Pointé le','Commentaire','Actions'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+current.slice(page*50,page*50+50).map((r,j)=>'<tr>'+(manualEnabled?'<td>'+(manualCandidates.has(r.id)?'<input type="checkbox" aria-label="Pointer le lot '+esc(r.id)+'" data-manual="'+esc(r.id)+'" '+(manualSelection.has(r.id)?'checked':'')+'>':recorded.has(r.id)?'<span class="pill blue">✓ Pointé</span>':'—')+'</td>':'')+'<td class="mono">'+esc(r.id)+'</td>'+[r.receipt,r.cons,r.sale,detail(r)].map(x=>'<td>'+esc(x||'—')+'</td>').join('')+'<td>'+r.tags.map(badge).join('')+'<br>'+esc(r.reason)+'</td><td>'+esc(date(r.time))+'</td><td>'+esc(r.note)+'</td><td>'+(!a.closed&&a.s&&!r.removed?'<button data-comment="'+j+'">Annoter</button> '+(r.i!=null?'<button data-remove="'+j+'">Annuler</button>':''):'')+'</td></tr>').join('')+'</tbody></table>'}
$('filter').innerHTML=['all','ok','left','extra','bad','dup','unknown','check','out','format','history'].map(k=>option(k,'all',k==='left'?'Restants / manquants':L[k])).join('');
for(const el of ['filter','search','sort'])$(el).oninput=()=>{page=0;grid()};$('prev').onclick=()=>{page--;grid()};$('next').onclick=()=>{page++;grid()};
function change(c){if(!c||!byCons.has(c))return alert('Choisissez une consignation du fichier.');manualSelection.clear();selected=d.selected=c;activeFormat='';page=0;feedback='';$('search').value='';$('filter').value='all';update();save();focusScan()}
$('choose').onclick=()=>change($('cons').value.trim());$('cons').onkeydown=e=>{if(e.key==='Enter')$('choose').click()};
function focusScan(){if(session()&&!session().end)$('scan').focus()}
$('start').onclick=()=>{if(session())session().end='';else d.sessions.push({c:selected,events:[],notes:{},start:now(),end:''});save();update();focusScan()};
$('closeSession').onclick=()=>{if(confirm('Clôturer le contrôle et enregistrer les manquants ?')){session().end=now();feedback='';save();update();$('review').scrollIntoView({block:'start'});}};
$('reset').onclick=()=>{if(confirm('Effacer tous les pointages et commentaires de cette consignation ?')){d.sessions=d.sessions.filter(s=>s.c!==selected);feedback='';save();update()}};
function remove(i){session().events[i].removed=now();feedback='Pointage annulé. Les résultats ont été recalculés.';save();update();focusScan()}
$('undo').onclick=()=>{const i=session().events.findLastIndex(e=>!e.removed);if(i>=0)remove(i)};
$('grid').onclick=e=>{const b=e.target.dataset;if(b.comment===undefined&&b.remove===undefined)return;const r=current[page*50+Number(b.comment??b.remove)];if(b.remove!==undefined){if(confirm('Annuler ce pointage ?'))remove(r.i)}else{const n=prompt('Commentaire pour le lot '+r.id,r.note);if(n!==null){if(r.i!=null)session().events[r.i].note=n;else session().notes[r.line]=n;save();update()}}};
let audio;function beep(err){if(!d.sound)return;try{audio||=new AudioContext();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=err?230:840;g.gain.value=.05;o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+(err?.24:.09))}catch{}}
$('sound').onchange=()=>{d.sound=$('sound').checked;save();focusScan()};
function scanIds(text){return text.trim().split(/[\s,;]+/).filter(Boolean).map(id=>id.replace(/^LOT(?=\d{6}$)/i,''))}
function scan(text,origin="scan"){const ids=scanIds(text);if(!ids.length||!session()||session().end)return;for(const id of ids)session().events.push({id,time:now(),origin});const a=analyse(selected),batch=a.active.slice(-ids.length),e=batch.at(-1);feedback='<b>'+esc(e.id)+'</b> '+e.tags.map(badge).join(' ')+' '+esc([e.reason,e.cons&&'Consignation '+e.cons,e.receipt&&'Reçu '+e.receipt,e.sale&&'Vente '+e.sale,detail(e)].filter(Boolean).join(' · '));if(ids.length>1)feedback='<b>'+ids.length+' lectures · '+batch.filter(r=>r.tags.some(k=>k!=='ok')).length+' avec alerte.</b><br>'+feedback;if(origin==='manuel')feedback='<strong>Pointage manuel enregistré.</strong> '+feedback;beep(batch.some(r=>r.tags.some(k=>k!=='ok')));$('scan').value='';update();save();if(origin!=='manuel')focusScan()}
$('scanner').onsubmit=e=>{e.preventDefault();scan($('scan').value)};$('scan').onpaste=e=>{const t=e.clipboardData.getData('text');if(/[\s,;]/.test(t.trim())){e.preventDefault();scan(t)}};
function replaceOK(){return !d||confirm('Remplacer le fichier et les sessions sur cet appareil ? Exportez une sauvegarde JSON si vous souhaitez les conserver.')}
function activate(data){manualSelection.clear();d=data;d.mix??=[];d.batches??=[];d.lotSales??={};d.sales??=[...new Set(d.rows.map(r=>r.sale).filter(Boolean))];mode='single';mixLast='';priceDraft=null;index();configureDesk();selected=d.selected||[...byCons.keys()].find(Boolean);d.selected=selected;feedback='';page=0;$('filter').value='all';$('search').value='';$('message').textContent='';save();update()}
function create(source,headers,raw,rows,hasSale){const rules={};for(const r of rows)rules[JSON.stringify([r.status,r.pay,r.ship,hasSale?(r.sale?'renseignée':'vide'):'colonne absente'])]=proposed(r);activate({version:1,source,headers,raw,rows,hasSale,rules,sales:[...new Set([...(d?.sales||[]),...rows.map(r=>r.sale).filter(Boolean)])],sessions:[],sound:false});showRules()}
$('demo').onclick=()=>{if(!replaceOK())return;const raw=[['000123','R-017','150','Invendu','VO 246','',''],['000124','R-017','150','Invendu','','',''],['000125','R-018','150','Expédié','','Payé','Expédié'],['000200','R-026','230','Expédié','','Payé','Expédié'],['000201','R-027','230','En expertise','','','']];create('Démonstration · données fictives',[...Object.values(names),'Mise à prix'],raw.map((v,i)=>[...v,[100,80,60,40,120][i]]),raw.map((v,i)=>({...Object.fromEntries(fields.map((k,j)=>[k,v[j]])),line:i+2})),true)};
function showRules(){const profiles=new Map();for(const r of d.rows){const key=profile(r);profiles.set(key,(profiles.get(key)||0)+1)}const keys=[...profiles.keys()];modal('Règles de présence','<p>Choisissez le traitement de chaque combinaison. Les règles s’appliquent à toutes les consignations. Les références source invalides ou répétées restent à vérifier.</p><div class="scroll"><table><tr>'+['Statut','Paiement','Expédition','Vente','Lignes','Présence physique'].map(k=>'<th>'+k+'</th>').join('')+'</tr>'+keys.map((k,i)=>'<tr>'+JSON.parse(k).map(x=>'<td>'+esc(x||'—')+'</td>').join('')+'<td>'+profiles.get(k)+'</td><td><select id="rule'+i+'">'+[['expected','Attendu'],['out','Non attendu'],['check','À vérifier']].map(([v,t])=>option(v,d.rules[k],t)).join('')+'</select></td></tr>').join('')+'</table></div><button class="primary" id="applyRules">Valider les règles</button>');$('applyRules').onclick=()=>{const changed=keys.some((k,i)=>d.rules[k]!==$('rule'+i).value);if(changed&&d.sessions.some(s=>s.end)&&!confirm('Les règles modifiées vont rouvrir les contrôles clôturés pour permettre leur révision. Continuer ?'))return;if(changed)d.sessions.forEach(s=>s.end='');keys.forEach((k,i)=>d.rules[k]=$('rule'+i).value);$('modal').close();feedback='';save();update()}}
$('rules').onclick=showRules;
function diagnostics(r){return [issue(r),proposed(r)==='check'&&(['invendu','invendue'].includes(norm(r.status))&&(norm(r.ship)==='oui'||['expedie','livre'].includes(norm(r.ship))||['paye','oui'].includes(norm(r.pay)))||norm(r.status)==='expedie'&&['non','non expedie'].includes(norm(r.ship)))?'Informations de statut contradictoires':''].filter(Boolean).join(' · ')}
$('issues').onclick=()=>{const issues=d.rows.filter(diagnostics);modal('Contrôle du fichier','<p>'+issues.length+' ligne(s) à examiner sur '+d.rows.length+'.</p><div class="scroll"><table><tr><th>Ligne</th><th>Lot</th><th>Consignation</th><th>Observation</th></tr>'+issues.map(r=>'<tr>'+[r.line,r.id,r.cons,diagnostics(r)].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</table></div>')};
$('importBtn').onclick=()=>$('file').click();$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{$('message').textContent='Lecture du classeur…';book=XLSX.read(await f.arrayBuffer(),{type:'array',cellText:true});bookName=f.name;loadSheet(0);$('message').textContent=''}catch(err){$('message').textContent='Import impossible : '+err.message}};
let sheetIndex=0;
function loadSheet(i){sheetIndex=i;draft=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[i]],{header:1,raw:false,defval:'',blankrows:true,range:0});if(!draft.length){draft=[[]]}head=0;let best=-1;draft.slice(0,40).forEach((r,j)=>{const n=r.filter(v=>Object.values(aliases).some(a=>a.includes(norm(v)))).length;if(n>best){best=n;head=j}});mapScreen()}
function mapScreen(){const h=draft[head]||[];modal('Associer les colonnes','<div class="row"><label>Feuille<select id="sheet">'+book.SheetNames.map((n,i)=>option(String(i),String(sheetIndex),n)).join('')+'</select></label><label>Ligne des intitulés<input type="number" id="headerRow" min="1" max="'+draft.length+'" value="'+(head+1)+'"></label></div><p>Vérifiez les associations. Le lot et la consignation sont obligatoires.</p><div class="row">'+fields.map(k=>{let guesses=h.map((v,i)=>aliases[k].includes(norm(v))?i:-1).filter(x=>x>=0);return '<label>'+names[k]+'<select id="map'+k+'">'+option('','','— Non associée —')+Array.from(h,(v,i)=>option(String(i),guesses.length===1?String(guesses[0]):'',(v||'Sans titre')+' ('+XLSX.utils.encode_col(i)+')')).join('')+'</select></label>'}).join('')+'</div><p><label><span><input type="checkbox" id="splitSale"> Extraire la vente depuis le statut (ex. « Invendu – VO 246 »)</span></label></p><h3>Aperçu</h3><div class="scroll"><table>'+draft.slice(head,head+5).map(row=>'<tr>'+Array.from(row,v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table></div><button class="primary" id="applyMap">Importer cette feuille</button>');$('sheet').onchange=()=>loadSheet(Number($('sheet').value));$('headerRow').onchange=()=>{head=Math.max(0,Math.min(draft.length-1,Number($('headerRow').value||1)-1));mapScreen()};$('applyMap').onclick=()=>{const m=Object.fromEntries(fields.map(k=>[k,$('map'+k).value]));if(!m.id||!m.cons)return alert('Associez le numéro de lot et la consignation.');const used=Object.values(m).filter(Boolean);if(new Set(used).size!==used.length)return alert('Chaque colonne doit être associée à un seul champ.');const raw=draft.slice(head+1),rows=[];raw.forEach((v,i)=>{if(v.some(x=>String(x??'').trim()))rows.push({...Object.fromEntries(fields.map(k=>[k,m[k]===''?'':String(v[Number(m[k])]??'').trim()])),line:head+2+i})});if($('splitSale').checked){for(const r of rows){const match=r.status.match(/^(.+?)\s*(?:[-–—|:/]\s*|\s+)((?:VO|VSO|vente(?: sur offres)?|VC)\s*(?:n[°o]\s*)?\d[\w ./-]*)$/i);if(match&&!r.sale){r.status=match[1].trim();r.sale=match[2].trim()}}}if(!rows.some(r=>r.cons))return alert('Aucune consignation dans cette sélection.');if(replaceOK())create(bookName+' · '+book.SheetNames[sheetIndex],h,raw,rows,m.sale!==''||rows.some(r=>r.sale))}};
function exportBook(cs){const wb=XLSX.utils.book_new(),tabs=new Map(),cols=['Consignation contrôlée','Lot','Reçu','Consignation source','Vente','Statut','Paiement','Expédition','Résultat','Motif','Date de pointage','Commentaire','Annulé le','Ligne source'];for(const t of ['Synthèse générale','Lots conformes','Lots manquants','Lots en trop','Anomalies de statut','Doublons','Lots inconnus','Lots à vérifier','Formats invalides','Restant à pointer','Non attendus','Historique complet'])tabs.set(t,[t==='Synthèse générale'?['Consignation','État','Début','Clôture','Lots associés','Attendus','Conformes','Restants ou manquants','En trop','Anomalies de statut','Doublons','Inconnus','À vérifier','Formats invalides','Non attendus']:cols]);
for(const c of cs){const a=analyse(c);tabs.get('Synthèse générale').push([c,a.state,date(a.s.start),date(a.s.end),a.records.length,a.expected,a.ok,a.expected-a.ok,...['extra','bad','dup','unknown','check','format'].map(a.count),a.out]);const row=r=>[c,r.id,r.receipt,r.cons,r.sale,r.status,r.pay,r.ship,r.tags.map(k=>L[k]).join(' · '),r.reason,date(r.time),r.note,date(r.removed),r.line];for(const [k,t] of Object.entries({ok:'Lots conformes',miss:'Lots manquants',extra:'Lots en trop',bad:'Anomalies de statut',dup:'Doublons',unknown:'Lots inconnus',check:'Lots à vérifier',format:'Formats invalides',left:'Restant à pointer',out:'Non attendus',history:'Historique complet'})){const list=k==='history'?a.hist:k==='dup'?a.active.filter(e=>e.tags.includes(k)):a.all.filter(r=>k==='out'?r.cons===c&&kind(r)==='out':r.tags.includes(k));list.forEach(r=>tabs.get(t).push(row(r)))}}
for(const [name,data] of tabs){const ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=data[0].map(h=>({wch:Math.max(16,h.length+3)}));XLSX.utils.book_append_sheet(wb,ws,name)}XLSX.writeFile(wb,'Pointage-'+(cs.length===1?cs[0]:'global')+'.xlsx')}
$('global').onclick=()=>{if(!d.sessions.length)return alert('Démarrez un pointage avant l’export.');exportBook(d.sessions.map(s=>s.c))};$('report').onclick=()=>exportBook([selected]);
$('backup').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='Sauvegarde-pointage-'+now().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
function validate(v){if(v?.lotSales!==undefined&&(!v.lotSales||typeof v.lotSales!=='object'||Array.isArray(v.lotSales)||!Object.entries(v.lotSales).every(([id,n])=>valid(id)&&typeof n==='string')))throw Error('Affectations de ventes invalides');if(v?.sales!==undefined&&(!Array.isArray(v.sales)||!v.sales.every(x=>typeof x==='string')))throw Error('Liste de ventes invalide');if(v?.mix&&!Array.isArray(v.mix)||v?.batches&&!Array.isArray(v.batches))throw Error('Sauvegarde incompatible');if(!v||v.version!==1||!Array.isArray(v.rows)||!v.rows.some(r=>r.cons)||!v.rows.every(r=>fields.every(k=>typeof r[k]==='string')&&Number.isInteger(r.line))||!Array.isArray(v.raw)||!Array.isArray(v.headers)||!v.rules||!Object.values(v.rules).every(x=>['expected','out','check'].includes(x))||!Array.isArray(v.sessions)||!v.sessions.every(s=>v.rows.some(r=>r.cons===s.c)&&s.notes&&Array.isArray(s.events)&&s.events.every(e=>typeof e.id==='string'&&Number.isFinite(Date.parse(e.time)))))throw Error('Sauvegarde incompatible ou incomplète.');return v}
$('restore').onclick=()=>$('backupFile').click();$('backupFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)try{const v=validate(JSON.parse(await f.text()));if(replaceOK())activate(v)}catch(err){alert(err.message)}};
let mode='single',mixLast='',mixLimit=100,priceDraft=null;
const workspace=$('workspace'),singlePanels=Array.from(workspace.querySelectorAll(':scope > .card')).filter(n=>!['mixed','prices','salesPanel'].includes(n.id));
function setMode(m){mode=m;renderMode();if(m==='single')drawDesk(analyse(selected));if(m==='mixed')$('mixInput').focus()}
const reviewLabels={miss:'Lots manquants',extra:'Lots en trop',bad:'Anomalies de statut',unknown:'Lots inconnus',format:'Lectures invalides',dup:'Doubles scans',check:'Lots à vérifier',unassigned:'Alertes du tri hors pointage',left:'Lots restant à pointer'};
function reviewGroups(sessions,mixed){
 const groups=Object.fromEntries(Object.keys(reviewLabels).map(k=>[k,[]]));
 for(const [control,a] of sessions){
  if(!a.s)continue;
  for(const r of a.all)for(const k of r.tags)if(groups[k]&&k!=='dup')groups[k].push({control,r});
  for(const r of a.active)if(r.tags.includes('dup'))groups.dup.push({control,r});
 }
 if(mixed)for(const e of d.mix)if(!valid(e.id)||!e.dest||e.tags.some(t=>t.startsWith('Consignation clôturée')))groups.unassigned.push({control:'Tri automatique',r:{id:e.id,reason:e.tags.join(' · '),time:e.t}});
 return groups
}
function reviewRow({control,r}){
 const matches=byId.get(r.id)||[];
 const list=k=>[...new Set(matches.map(x=>x[k]||'Non renseigné'))].join(' / ')||'—';
 return '<tr>'+[r.id,control,list('cons'),list('sale'),list('receipt'),list('status'),[r.reason,r.note].filter(Boolean).join(' · ')||'—'].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>'
}
function renderReview(id,sessions,mixed=false){
 const el=$(id),groups=reviewGroups(sessions,mixed),closed=!mixed&&sessions[0][1].closed;
 const open=new Map([...el.querySelectorAll('details')].map(n=>[n.dataset.group,n.open]));
 const entries=Object.entries(groups).filter(([,rows])=>rows.length);
 const anomalies=entries.some(([k])=>!['left','miss'].includes(k));
 el.innerHTML='<h2>'+(mixed?'Bilan des consignations pointées':(closed?'Bilan de clôture':'Bilan du pointage')+' · '+esc(sessions[0][0]))+'</h2>'+
 (!sessions.some(([,a])=>a.s)&&!entries.length?'<p>Le bilan commence au premier pointage.</p>':
 '<p>'+(!anomalies?'Aucune anomalie de scan ou de statut. ':'')+(groups.miss.length?groups.miss.length+' lot(s) manquant(s) après clôture. ':closed?'Tous les lots attendus ont été retrouvés. ':'')+(groups.left.length?groups.left.length+' lot(s) encore à pointer dans les contrôles ouverts.':'')+'</p>')+
 entries.map(([k,rows])=>'<details class="reviewGroup" data-group="'+k+'" '+((open.get(k)??(k!=='left'))?'open':'')+'><summary>'+reviewLabels[k]+' <span class="pill '+(color[k]||'amber')+'">'+rows.length+'</span></summary><div class="scroll"><table><thead><tr>'+['Lot','Contrôle','Consignation du lot','Vente','Reçu','Statut source','Motif / commentaire'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody></tbody></table></div><button class="more">Afficher la suite</button></details>').join('');
 for(const group of el.querySelectorAll('details')){
  const rows=groups[group.dataset.group],body=group.querySelector('tbody'),more=group.querySelector('button');let shown=0;
  const append=()=>{body.insertAdjacentHTML('beforeend',rows.slice(shown,shown+50).map(reviewRow).join(''));shown+=50;more.hidden=shown>=rows.length};
  group.ontoggle=()=>{if(group.open&&!shown)append()};more.onclick=append;if(group.open)append()
 }
}
function renderMode(cached){singlePanels.forEach(n=>n.hidden=mode!=='single');$('mixed').hidden=mode!=='mixed';$('prices').hidden=mode!=='price';for(const [k,id] of [['single','singleMode'],['mixed','mixedMode'],['price','priceMode'],['sales','salesMode']])$(id).classList.toggle('primary',mode===k);if(mode==='mixed'){renderMix();renderReview('mixReview',d.sessions.map(s=>[s.c,analyse(s.c)]),true)}if(mode==='single')renderReview('review',[[selected,cached||analyse(selected)]]);$('salesPanel').hidden=mode!=='sales';if(mode==='sales')showSales();if(mode==='price')priceScreen()}
$('singleMode').onclick=()=>setMode('single');$('mixedMode').onclick=()=>setMode('mixed');$('priceMode').onclick=()=>setMode('price');
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
function mixResult(id,seen){const rows=byId.get(id)||[],r=rows[0],tags=[],dest=rows.length===1?r.cons:'',s=d.sessions.find(v=>v.c===dest),t=now();
if(!valid(id))tags.push('Format invalide');else if(!rows.length)tags.push('Inconnu');else if(!dest||rows.length!==1)tags.push('Référence ambiguë ou consignation absente');else {if(kind(r)==='out')tags.push('Anomalie de statut');if(kind(r)==='check')tags.push('À vérifier');if(s?.end)tags.push('Consignation clôturée · lecture hors pointage')}
if(seen.has(id)||s?.events.some(e=>!e.removed&&e.id===id))tags.push('Doublon');seen.add(id);
if(dest&&valid(id)&&!s?.end){let target=s;if(!target){target={c:dest,events:[],notes:{},start:t,end:''};d.sessions.push(target)}target.events.push({id,time:t,origin:'tri'})}
if(!tags.length)tags.push('Conforme');
return {id,dest,t,tags,info:rows.map(x=>[x.cons&&'Cons. '+x.cons,x.receipt&&'Reçu '+x.receipt,detail(x),x.sale].filter(Boolean).join(' · ')).join(' / ')}}
function route(text){const ids=scanIds(text);if(!ids.length)return;const seen=new Set(d.mix.map(e=>e.id));const entries=ids.map(id=>mixResult(id,seen));for(const e of entries)d.mix.push(e);const e=entries.at(-1);mixLast=(entries.length>1?entries.length+' lectures · dernière lecture : ':'')+e.id+' → '+(e.dest?'Consignation '+e.dest:'À isoler')+' · '+e.tags.join(' · ')+(e.info?' · '+e.info:'');$('mixFilter').value='';$('mixInput').value='';beep(entries.some(e=>e.tags[0]!=='Conforme'));save();update();$('mixInput').focus()}
$('mixForm').onsubmit=e=>{e.preventDefault();route($('mixInput').value)};$('mixInput').onpaste=e=>{const t=e.clipboardData.getData('text');if(/[\s,;]/.test(t.trim())){e.preventDefault();route(t)}};
const mixHeaders=['Consignation de destination','Numéro de lot','Résultat au scan','Informations source','Horodatage'],mixRow=e=>[e.dest||'À isoler',e.id,e.tags.join(' · '),e.info,date(e.t)];
function renderMix(){const counts=new Map();for(const e of d.mix){const k=e.dest||'';counts.set(k,(counts.get(k)||0)+1)}const f=$('mixFilter').value;$('mixFilter').innerHTML=option('',f,'Toutes les consignations')+[...counts.keys()].sort().map(k=>option('g'+k,f,(k?'Consignation '+k:'À isoler')+' ('+counts.get(k)+')')).join('');const list=d.mix.filter(e=>!f||e.dest===f.slice(1)).slice().reverse();$('mixCount').textContent=list.length+' lecture(s) · historique du tri, résultats au moment du scan';$('mixFeedback').textContent=mixLast||'En attente d’un scan.';$('mixGrid').innerHTML=table(mixHeaders,list.slice(0,mixLimit).map(mixRow));$('mixMore').hidden=list.length<=mixLimit;$('mixExport').disabled=!d.mix.length}
$('mixMore').onclick=()=>{mixLimit+=100;renderMix()};$('mixFilter').onchange=()=>{mixLimit=100;renderMix()};
function workbookDownload(name,sheet,rows){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),sheet);XLSX.writeFile(wb,name)}
$('mixExport').onclick=()=>workbookDownload('Tri-par-consignation.xlsx','Tri par consignation',[mixHeaders,...d.mix.slice().sort((a,b)=>a.dest.localeCompare(b.dest,'fr',{numeric:true})).map(mixRow)]);
function rawRow(r){const first=d.raw.findIndex(v=>Array.isArray(v)&&v.some(x=>String(x??'').trim()));const offset=d.rows[0].line-first;return d.raw[r.line-offset]||[]}
function cents(v){const s=String(v??'').trim().replace(/\s*(?:€|EUR)$/i,'').replace(/[\s\u202f]/g,'');return /^\d+(?:[.,]\d{1,2})?$/.test(s)?Math.round(Number(s.replace(',','.'))*100):NaN}
function prixReduit(old,percent){const restant=10000-Math.round(percent*100);return Math.ceil(old*restant/5000000)*500}
const euros=n=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' €';
function priceScreen(){const keys=[...byCons.keys()].filter(Boolean).sort(),c=priceDraft?.c||selected;const initial=d.headers.findIndex(h=>['prix','mise a prix','prix de depart','prix de vente','estimation','prix estimation'].includes(norm(h)));
$('priceBody').innerHTML='<p>Choisissez la colonne du prix de référence et la baisse à appliquer. Chaque simulation repart du prix importé, y compris après un premier export.</p><div class="row"><label>Consignation<select id="pc">'+keys.map(k=>option(k,c)).join('')+'</select></label><label>Colonne du prix<select id="pcol">'+option('','','Choisir une colonne')+Array.from(d.headers,(h,i)=>option(String(i),String(priceDraft?.col??initial),h||XLSX.utils.encode_col(i))).join('')+'</select></label><label>Baisse en %<input id="percent" type="number" min="0" max="100" step=".01" value="'+esc(priceDraft?.percent??15)+'"></label><label>Lots concernés<select id="scope">'+option('all',priceDraft?.scope,'Tous les lots de la consignation')+option('expected',priceDraft?.scope,'Lots attendus uniquement')+option('confirmed',priceDraft?.scope,'Lots pointés et confirmés uniquement')+'</select></label><button id="preview" class="primary">Simuler la baisse</button></div><div id="previewArea"></div><h3>Barèmes validés pour export</h3><div id="batches"></div>';for(const k of ['pc','pcol','percent','scope'])$(k).oninput=()=>{priceDraft=null;$('previewArea').innerHTML=''};$('preview').onclick=previewPrice;showBatches();if(priceDraft)showPreview()}
function previewPrice(){const c=$('pc').value,col=$('pcol').value,val=$('percent').value,percent=Number(val);if(col===''||!val||!Number.isFinite(percent)||percent<0||percent>100||!$('percent').checkValidity())return alert('Choisissez la colonne de prix et un pourcentage entre 0 et 100.');const scope=$('scope').value,items=[],excluded=[],confirmed=scope==='confirmed'?confirmedIds(c):null;for(const r of byCons.get(c)){if(confirmed&&!confirmed.has(r.id))continue;if(scope==='expected'&&kind(r)!=='expected')continue;const old=cents(rawRow(r)[col]),reason=issue(r)||(!Number.isSafeInteger(old)?'Prix absent ou invalide':'');if(reason)excluded.push([r.id,reason]);else items.push({line:r.line,id:r.id,old,price:prixReduit(old,percent)})}priceDraft={c,col:Number(col),percent,scope,items,excluded};showPreview()}
function showPreview(){const b=priceDraft;$('previewArea').innerHTML='<h3>Aperçu · consignation '+esc(b.c)+'</h3><p>'+b.items.length+' lot(s) à modifier · '+b.excluded.length+' écarté(s) · arrondi au multiple de 5 € supérieur.</p><details open><summary>Ancien et nouveau prix</summary><div style="max-height:300px" class="scroll">'+table(['Lot','Prix importé','Nouveau prix'],b.items.map(i=>[i.id,euros(i.old),euros(i.price)]))+'</div></details>'+(b.excluded.length?'<details><summary>Lignes écartées</summary>'+table(['Lot','Motif'],b.excluded)+'</details>':'')+'<button id="commitPrice" class="primary">Valider ces prix</button>';$('commitPrice').disabled=!b.items.length;$('commitPrice').onclick=()=>{if(!confirm('Valider les '+b.items.length+' prix de la consignation '+b.c+' ? Le barème précédent de cette consignation sera remplacé.'))return;d.batches=d.batches.filter(x=>x.c!==b.c);d.batches.push({...b,t:now()});priceDraft=null;save();priceScreen()}}
function showBatches(){$('batches').innerHTML=d.batches.length?d.batches.map((b,i)=>'<p>Consignation <b>'+esc(b.c)+'</b> · −'+esc(b.percent)+' % · '+b.items.length+' lots · '+date(b.t)+' <button data-batch="'+i+'">Préparer l’Excel</button></p>').join(''):'Aucun barème validé.';$('batches').onclick=e=>{if(e.target.dataset.batch!==undefined)prepareExport(d.batches[Number(e.target.dataset.batch)])}}
function confirmedIds(c){return new Set(analyse(c).active.filter(e=>e.tags.includes('ok')).map(e=>e.id))}
$('salesMode').onclick=()=>setMode('sales');
function showSales(){$('salesList').innerHTML=d.sales.map((n,i)=>'<div class="row"><strong>'+esc(n)+'</strong><button data-edit="'+i+'">Renommer</button><button data-del="'+i+'">Retirer</button></div>').join('')||'<p>Aucune vente enregistrée.</p>';const c=$('saleCons').value||selected;$('saleCons').innerHTML=[...byCons.keys()].filter(Boolean).sort().map(k=>option(k,c)).join('');$('saleTarget').innerHTML=option('','','Rétablir la vente d’origine')+d.sales.map(x=>option(x,'')).join('');refreshSalePreview()}
function editSale(name,index){name=name.trim();if(!name)return;if(d.sales.some((n,i)=>i!==index&&n.toLowerCase()===name.toLowerCase()))return alert('Cette vente existe déjà.');if(index===undefined)d.sales.push(name);else{for(const id of Object.keys(d.lotSales))if(d.lotSales[id]===d.sales[index])d.lotSales[id]=name;d.sales[index]=name}save();showSales()}
$('salesForm').onsubmit=e=>{e.preventDefault();editSale($('saleName').value);$('saleName').value=''};
$('salesList').onclick=e=>{const {edit,del}=e.target.dataset;if(edit!==undefined){const n=prompt('Nom de la vente',d.sales[edit]);if(n!==null)editSale(n,Number(edit))}if(del!==undefined&&confirm('Retirer cette vente et rétablir la vente d’origine des lots qui lui étaient affectés ?')){for(const id of Object.keys(d.lotSales))if(d.lotSales[id]===d.sales[del])delete d.lotSales[id];d.sales.splice(Number(del),1);save();showSales()}};
function saleSelection(){
 const c=$('saleCons').value;
 if($('saleScope').value==='modified'){
  const batch=d.batches.find(b=>b.c===c);
  const items=validatedItems(batch).filter(i=>i.price!==i.old);
  const ids=new Set(items.map(i=>i.id));
  return {c,rows:(byCons.get(c)||[]).filter(r=>ids.has(r.id)),batch:batch?{...batch,items}:null}
 }
 const confirmed=confirmedIds(c);
 return {c,rows:(byCons.get(c)||[]).filter(r=>confirmed.has(r.id)),batch:null}
}
function refreshSalePreview(message=''){
 const {rows}=saleSelection();$('applySale').disabled=$('fromSales').disabled=!rows.length;
 $('saleFeedback').textContent=message||rows.length+' lot(s) concerné(s).';
 $('salePreview').innerHTML=rows.length?table(['Lot','Vente d’origine','Destination enregistrée'],rows.slice(0,50).map(r=>[r.id,r.sale||'—',d.lotSales[r.id]||r.sale||'—']))+(rows.length>50?'<p>Aperçu des 50 premiers lots.</p>':''):''
}
$('saleCons').onchange=$('saleScope').onchange=()=>refreshSalePreview();
$('applySale').onclick=()=>{const {rows}=saleSelection(),target=$('saleTarget').value;for(const r of rows){if(target)d.lotSales[r.id]=target;else delete d.lotSales[r.id]}save();refreshSalePreview(rows.length+' lot(s) : '+(target?'destination enregistrée · '+target:'vente d’origine rétablie')+'.')};
$('fromSales').onclick=()=>{const {c,rows,batch}=saleSelection();if(rows.length)openLotExport([c],batch)};
function exportSale(r,choice){if(choice==='source')return r?.sale||'';if(choice.startsWith('to:'))return choice.slice(3);return d.lotSales[r?.id]||r?.sale||''}
function validatedItems(b){if(!b)return [];const ids=b.scope==='confirmed'?confirmedIds(b.c):null;return b.items.filter(i=>!ids||ids.has(i.id))}
function prepareExport(b){openLotExport([b.c],b)}
$('exportScans').onclick=()=>openLotExport([selected]);$('exportAllScans').onclick=()=>openLotExport(d.sessions.map(s=>s.c));
function openLotExport(cs,b=null){
 const batches=b?[b]:d.batches.filter(x=>cs.includes(x.c));
 const targets=new Map(d.rows.map(r=>[r.line,r]));
 const scanned=new Map();
 for(const c of cs)for(const e of analyse(c).active){const entry=scanned.get(e.id)||{id:e.id,tags:new Set(),controls:new Set(),confirmed:false};entry.confirmed||=e.tags.includes('ok');entry.controls.add(c);e.tags.forEach(k=>entry.tags.add(L[k]));scanned.set(e.id,entry)}
 if(!b&&mode==='mixed')for(const e of d.mix){if(e.dest&&valid(e.id)&&!e.tags.some(t=>t.startsWith('Consignation clôturée')))continue;if(!scanned.has(e.id))scanned.set(e.id,{id:e.id,tags:new Set(e.tags),controls:new Set(['Tri']),confirmed:false})}
 const lines=b?validatedItems(b).map(i=>targets.get(i.line)).filter(Boolean):[];
 const refCol=d.headers.findIndex(h=>['prix','mise a prix','prix de depart','estimation','prix estimation','prix de vente','estimation','prix estimation'].includes(norm(h)));
 const priceColumns=Array.from(d.headers,(h,i)=>option(String(i),String(b?.col??refCol),h||String(i+1))).join('');
 modal(b?'Exporter le barème · '+b.c:'Exporter les lots pointés','<div class="row">'+(!b?'<label>Sélection<select id="exportScope"><option value="confirmed">Pointés et confirmés</option><option value="all">Tous les pointés, anomalies incluses</option></select></label>':'')+'<label>Vente de destination<select id="destination">'+option('assigned','assigned','Utiliser les affectations de l’onglet Ventes')+option('source','','Conserver les ventes d’origine')+d.sales.map(x=>option('to:'+x,'',x)).join('')+'</select></label><label>Prix<select id="exportPrices">'+option('source',b?'validated':'source','Conserver les prix importés')+option('validated',b?'validated':'source','Appliquer les prix validés si disponibles')+'</select></label><label>Colonne du prix importé<select id="sourcePrice">'+option('','','Aucune')+priceColumns+'</select></label></div><p id="lotCount"></p><button id="standard" class="primary">Télécharger le fichier standard</button> <label>Modèle Excel Sellof<input type="file" id="template" accept=".xlsx,.xls"></label><div id="tm"></div>');
 function eligible(){return b?lines.map(r=>({r,lot:r.id})):Array.from(scanned.values()).filter(e=>$('exportScope').value==='all'||e.confirmed).map(e=>({r:byId.get(e.id)?.length===1?byId.get(e.id)[0]:null,lot:e.id,event:e}))}
 function refresh(){const selection=eligible(),n=selection.length,changed=selection.filter(({r})=>exportSale(r,$('destination').value)!==(r?.sale||'')).length;$('lotCount').textContent=n+' lot(s) sélectionné(s) · '+changed+' changement(s) de vente.';$('standard').disabled=!n}
 if(!b)$('exportScope').onchange=refresh;$('destination').onchange=refresh;refresh();
 function collect(){
  const selection=eligible();if(!selection.length){alert('Aucun lot à exporter.');return}
  const use=$('exportPrices').value==='validated',prices=new Map(),wanted=new Set(selection.map(x=>x.r?.line));
  if(use)for(const batch of batches){const items=validatedItems(batch).filter(i=>wanted.has(i.line));if(items.some(i=>i.price!==prixReduit(i.old,batch.percent))){$('modal').close();const fullBatch=d.batches.find(x=>x.c===batch.c)||batch;priceDraft={...fullBatch,items:validatedItems(fullBatch).map(i=>({...i,price:prixReduit(i.old,batch.percent)}))};setMode('price');alert('Vérifiez le barème recalculé au multiple de 5 € supérieur et validez-le avant export.');return}for(const i of items)prices.set(i.line,i.price/100)}
  const col=$('sourcePrice').value,dest=$('destination').value;
  const rows=selection.map(({r,lot,event})=>{const raw=r?rawRow(r):[],source=col===''?'':raw[Number(col)]??'',n=cents(source);return {lot,cons:r?.cons||'',receipt:r?.receipt||'',origin:r?.sale||'',sale:exportSale(r,dest),price:prices.get(r?.line)??(Number.isFinite(n)?n/100:source),raw,status:r?.status||'',result:event?[...event.tags].join(' · '):'',controls:event?[...event.controls].join(', '):''}});
  return {rows,priced:prices.size>0}
 }
 $('standard').onclick=()=>{const p=collect();if(!p)return;workbookDownload('Lots-'+(cs.length===1?cs[0]:'pointes')+'.xlsx','Lots',[['Numéro de lot','Consignation','Reçu','Vente d’origine','Vente de destination','Prix','Statut','Résultat du pointage','Contrôle'],...p.rows.map(e=>[e.lot,e.cons,e.receipt,e.origin,e.sale,e.price,e.status,e.result,e.controls])])};
 $('template').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const w=XLSX.read(await f.arrayBuffer(),{type:'array'});$('tm').innerHTML='<label>Feuille du modèle<select id="ts">'+w.SheetNames.map(n=>option(n,'')).join('')+'</select></label><div id="tmaps"></div>';function maps(){const name=$('ts').value,h=XLSX.utils.sheet_to_json(w.Sheets[name],{header:1,range:0,raw:false})[0];if(!h?.length)throw Error('La première ligne doit contenir les en-têtes.');const labels=Array.from(h,v=>String(v??''));$('tmaps').innerHTML='<p>La sortie reprend cette feuille, ses en-têtes et leur ordre. Vérifiez la colonne d’identification et celle du nouveau prix.</p>'+labels.map((v,j)=>{const n=norm(v),src=d.headers.findIndex(x=>norm(x)===n),guess=aliases.id.includes(n)?'lot':aliases.cons.includes(n)?'cons':aliases.sale.includes(n)?'sale':['prix','nouveau prix','mise a prix','prix de depart'].includes(n)?'price':src>=0?'s'+src:'';return '<label>'+esc(v||'(sans intitulé)')+'<select id="tm'+j+'">'+[['','Vide'],['lot','Numéro du lot'],['price','Prix à exporter'],['sale','Vente de destination'],['cons','Consignation'],...Array.from(d.headers,(x,i)=>['s'+i,'Source · '+(x||i)])].map(([v,t])=>option(v,guess,t)).join('')+'</select></label> '}).join('')+'<p><button class="primary" id="writeT">Exporter selon ce modèle</button></p>';$('writeT').onclick=()=>{const mapping=labels.map((_,i)=>$('tm'+i).value);const payload=collect();if(!payload)return;if(!mapping.includes('lot')||(payload.priced&&!mapping.includes('price'))||((payload.rows.some(e=>e.sale!==e.origin)||$('destination').value.startsWith('to:'))&&!mapping.includes('sale')))return alert('Associez le lot, le prix si modifié et la vente si une destination est choisie.');workbookDownload('Lots-Sellof.xlsx',name,[labels,...payload.rows.map(e=>mapping.map(k=>k.startsWith('s')&&/^s[0-9]+$/.test(k)?(e.raw[Number(k.slice(1))]??''):(e[k]??'')))])}}$('ts').onchange=()=>{try{maps()}catch(err){$('tmaps').textContent=err.message}};maps()}catch(err){$('tm').textContent='Modèle illisible : '+err.message}}}


let formatColumn = -1;
let activeFormat = '';
let firstRawLine = 0;
const uncategorized = 'Non renseigné';
function configureDesk() {
  formatColumn = d.headers.findIndex(h => ['format','format du lot','type de format','format lot','conditionnement'].includes(norm(h)));
  activeFormat = '';
  firstRawLine = d.rows[0].line - d.raw.findIndex(row => Array.isArray(row) && row.some(x => String(x ?? '').trim()));
}
function lotFormat(r) {
  return String(d.raw[r.line-firstRawLine]?.[formatColumn] ?? '').trim() || uncategorized;
}
function lotLink(id,label=id) {
  return '<button type="button" data-trace="'+esc(id)+'">'+esc(label)+'</button>';
}
function drawDesk(a) {
  const formats = new Map(), upcoming = [];
  for (const r of a.all) {
    if(r.cons!==selected || kind(r)!=='expected') continue;
    const fmt = lotFormat(r), counts = formats.get(fmt) || [0,0];
    counts[1]++;
    if(r.tags.includes('ok')) counts[0]++;
    formats.set(fmt,counts);
    if((!activeFormat || activeFormat===fmt) && (r.tags.includes('left') || r.tags.includes('miss'))) upcoming.push(r);
  }
  $('formatBox').hidden = formatColumn<0;
  $('formatPicker').innerHTML=option('',activeFormat,'Tous les formats') + [...formats.keys()].sort().map(f=>option(f,activeFormat,f)).join('');
  $('formatCounts').textContent=[...formats].filter(([f])=>!activeFormat||f===activeFormat).map(([f,c])=>f+' · '+c[0]+'/'+c[1]).join('   /   ');
  $('upcoming').innerHTML=upcoming.slice(0,8).map(r=>lotLink(r.id)).join('') || 'Aucun lot en attente dans cette sélection.';
  $('recent').innerHTML=a.active.slice(-5).reverse().map(r=>lotLink(r.id,r.id+' · '+r.tags.map(k=>L[k]).join(', '))).join('') || 'Aucun pointage pour cette consignation.';
}
function openTrace(input) {
  const id=String(input).trim().replace(/^LOT(?=\d{6}$)/i,'');
  if(!valid(id)){modal('Recherche de lot','<p>Saisissez les six chiffres du lot, avec ou sans le préfixe LOT.</p>');return}
  const rows=byId.get(id)||[], history=[];
  for(const s of d.sessions) {
    if(!s.events.some(e=>e.id===id))continue;
    for(const ev of analyse(s.c).hist.filter(e=>e.id===id))history.push([ev.time,s.c,ev.tags.map(k=>L[k]).join(', '),ev.note||ev.reason]);
  }
  for(const e of d.mix.filter(e=>e.id===id && (!e.dest || e.tags.some(t=>t.includes('hors pointage'))))) history.push([e.t,e.dest||'À isoler',e.tags.join(', '),e.info]);
  history.sort((a,b)=>b[0].localeCompare(a[0]));
  const source=rows.length?table(['Consignation','Vente d’origine','Reçu','Statut','Destination'],rows.map(r=>[r.cons,r.sale,r.receipt,detail(r),d.lotSales[id]||r.sale])):'<p>Lot inconnu du fichier importé.</p>';
  modal('Fiche du lot '+id,'<div class="scroll">'+source+'</div><h3>Historique de pointage</h3>'+(history.length?'<div class="scroll">'+table(['Date','Consignation contrôlée','Résultat','Détail'],history.map(([t,...rest])=>[date(t),...rest]))+'</div>':'<p>Aucune lecture enregistrée.</p>'));
}
$('formatPicker').onchange=()=>{activeFormat=$('formatPicker').value;drawDesk(analyse(selected))};
$('lookupForm').onsubmit=e=>{e.preventDefault();openTrace($('lookup').value)};
$('desk').onclick=e=>{const b=e.target.closest('[data-trace]');if(b)openTrace(b.dataset.trace)};

try{const stored=localStorage.getItem(KEY);if(stored)activate(validate(JSON.parse(stored)))}catch{$('message').textContent='Reprise locale indisponible. Vous pouvez restaurer une sauvegarde JSON.'}

