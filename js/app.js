import{money,simulate}from'./calculator.js';import{loadIndicators}from'./economic-data.js';const $=id=>document.getElementById(id),labels={poupanca:'Poupança',tesouro:'Tesouro Selic',cdb:'CDB (% do CDI)',tesouroIpca:'Tesouro IPCA+',cdbIpca:'CDB IPCA+'};let chart;
const SHARED_PREMISES_KEY='investlab-shared-premises-v1';
function saveSharedPremises(){
 try{localStorage.setItem(SHARED_PREMISES_KEY,JSON.stringify({selic:Number($('selic').value)||0,inflation:Number($('inflation').value)||0,cdb:Number($('cdb').value)||100}))}catch(error){}
}
['selic','inflation','cdb'].forEach(id=>$(id).addEventListener('input',saveSharedPremises));
function params(){const unit=$('duration-unit').value,limit=unit==='years'?60:720,n=Math.min(limit,Math.max(1,Number($('duration').value)||1));return{initial:Math.max(0,Number($('initial').value)||0),contribution:Math.max(0,Number($('contribution').value)||0),frequency:$('frequency').value,months:unit==='years'?n*12:n,selic:Number($('selic').value)/100,inflation:Number($('inflation').value)/100,cdb:Math.min(300,Math.max(1,Number($('cdb').value)||100)),tesouroIpca:Math.min(30,Math.max(0,Number($('tesouro-ipca').value)||0))/100,cdbIpca:Math.min(30,Math.max(0,Number($('cdb-ipca').value)||0))/100,scenario:$('scenario').value}}
function render(){const p=params(),r=simulate(p);$('total-invested').textContent=money(r.invested);$('result-period').textContent=p.months%12===0?p.months/12+' anos':p.months+' meses';const best=[...r.summary].sort((a,b)=>b.net-a.net)[0];$('winner-name').textContent=labels[best.key];$('winner-value').textContent=money(best.net);$('comparison-body').innerHTML=[...r.summary].sort((a,b)=>b.profit-a.profit||b.net-a.net).map((x,i)=>'<tr><td><span class="ranking">'+(i+1)+'º</span> '+labels[x.key]+'</td><td>'+money(x.net)+'</td><td>'+money(x.real)+'</td><td>'+money(x.profit)+'</td></tr>').join('');draw(r.series)}
function draw(series){if(!window.Chart)return;const colors={poupanca:'#f5c979',tesouro:'#83b8ff',cdb:'#7ce0b2',tesouroIpca:'#c49bff',cdbIpca:'#ff9f80'},datasets=Object.entries(series).map(([k,v])=>({label:labels[k],data:v.map(x=>({x:x.month/12,y:x.nominal})),borderColor:colors[k],borderWidth:2,pointRadius:0,tension:.25}));if(chart)chart.destroy();chart=new Chart($('growth-chart'),{type:'line',data:{datasets},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{labels:{color:'#b8c7d8',usePointStyle:true,boxWidth:7}},tooltip:{callbacks:{label:c=>c.dataset.label+': '+money(c.parsed.y)}}},scales:{x:{type:'linear',title:{display:true,text:'Anos',color:'#94a6bc'},ticks:{color:'#94a6bc'},grid:{color:'#26364d'}},y:{ticks:{color:'#94a6bc',callback:v=>money(v)},grid:{color:'#26364d'}}}}})}

function bindCurrencyStepper(id){
 const input=$(id),decrease=$(id+'-decrease'),increase=$(id+'-increase');
 const change=delta=>{const current=Number(input.value)||0;const next=Math.max(0,Math.round((current+delta)*100)/100);input.value=String(next);render()};
 decrease.addEventListener('click',()=>change(-10));
 increase.addEventListener('click',()=>change(10));
 input.addEventListener('input',()=>{if(input.value===''||Number(input.value)>=0)render()});
}
bindCurrencyStepper('initial');
bindCurrencyStepper('contribution');

$('simulation-form').addEventListener('submit',e=>{
 e.preventDefault();
 const action=$('simulation-form').querySelector(':scope > .primary');
 render();
});
function changeCdbRate(delta){
 const input=$('cdb'),current=Number(input.value)||100;
 input.value=Math.min(300,Math.max(1,Math.round((current+delta*.01)*100)/100)).toFixed(2);
 render();
}
$('cdb-increase').addEventListener('click',()=>changeCdbRate(1));
$('cdb-decrease').addEventListener('click',()=>changeCdbRate(-1));
$('cdb').addEventListener('input',()=>{const value=Number($('cdb').value);if(value>=1&&value<=300)render()});
['tesouro-ipca','cdb-ipca'].forEach(id=>{bindRateStepper(id,0,30);$(id).addEventListener('input',()=>{const value=Number($(id).value);if(value>=0&&value<=30)render()})});
function updateDurationLabel(){
 const unit=$('duration-unit').value;
 $('duration').max=unit==='years'?60:720;
}
function changeDuration(delta){
 const input=$('duration'),max=$('duration-unit').value==='years'?60:720;
 input.value=String(Math.min(max,Math.max(1,(Number(input.value)||1)+delta)));
 updateDurationLabel();
 render();
}
$('duration-decrease').addEventListener('click',()=>changeDuration(-1));
$('duration-increase').addEventListener('click',()=>changeDuration(1));
$('duration').addEventListener('input',updateDurationLabel);
$('duration-unit').addEventListener('change',()=>{
 const max=$('duration-unit').value==='years'?60:720;
 $('duration').max=max;
 $('duration').value=String(Math.min(Number($('duration').value)||1,max));
 updateDurationLabel();
});
updateDurationLabel();
render();
(async()=>{const v=await loadIndicators();if(v.selic!==undefined)$('selic').value=v.selic.toFixed(2);if(v.inflation!==undefined)$('inflation').value=v.inflation.toFixed(2);saveSharedPremises();$('data-status').textContent=Object.keys(v).length?'Indicadores consultados no Banco Central':'API indisponível · taxas editáveis';render()})().catch(()=>$('data-status').textContent='API indisponível · taxas editáveis');

// Ações fixas fora dos painéis/abas: evita que stacking contexts escondam os botões.
const actionDock=document.createElement('div');
actionDock.id='global-action-dock';
actionDock.setAttribute('aria-label','Ações da calculadora');
document.documentElement.append(actionDock);
const projectionButton=document.querySelector('#simulation-form #calculate-projection, #simulation-form button.primary');
if(projectionButton){
 projectionButton.addEventListener('click',event=>{
  event.preventDefault();
  $('simulation-form').requestSubmit();
 });
 actionDock.append(projectionButton);
}
// O botão de aporte permanece dentro do painel Meta Financeira.

