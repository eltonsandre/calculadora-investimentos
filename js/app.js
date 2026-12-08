import{money,simulate}from'./calculator.js';import{loadIndicators}from'./economic-data.js';import{loadInssCeiling}from'./inss-data.js';const $=id=>document.getElementById(id),labels={poupanca:'Poupança',tesouro:'Tesouro Selic',cdb:'CDB'};let chart;let inssCeiling=null;
function params(){const unit=$('duration-unit').value,limit=unit==='years'?60:720,n=Math.min(limit,Math.max(1,Number($('duration').value)||1));return{initial:Math.max(0,Number($('initial').value)||0),contribution:Math.max(0,Number($('contribution').value)||0),frequency:$('frequency').value,months:unit==='years'?n*12:n,selic:Number($('selic').value)/100,inflation:Number($('inflation').value)/100,cdb:Math.min(300,Math.max(1,Number($('cdb').value)||100)),scenario:$('scenario').value}}
function render(){const p=params(),r=simulate(p);$('total-invested').textContent=money(r.invested);$('result-period').textContent=p.months%12===0?p.months/12+' anos':p.months+' meses';const best=[...r.summary].sort((a,b)=>b.net-a.net)[0];$('winner-name').textContent=labels[best.key];$('winner-value').textContent=money(best.net);$('comparison-body').innerHTML=[...r.summary].sort((a,b)=>b.profit-a.profit||b.net-a.net).map((x,i)=>'<tr><td><span class="ranking">'+(i+1)+'º</span> '+labels[x.key]+'</td><td>'+money(x.net)+'</td><td>'+money(x.real)+'</td><td>'+money(x.profit)+'</td></tr>').join('');draw(r.series)}
function draw(series){if(!window.Chart)return;const colors={poupanca:'#f5c979',tesouro:'#83b8ff',cdb:'#7ce0b2'},datasets=Object.entries(series).map(([k,v])=>({label:labels[k],data:v.map(x=>({x:x.month/12,y:x.nominal})),borderColor:colors[k],borderWidth:2,pointRadius:0,tension:.25}));if(chart)chart.destroy();chart=new Chart($('growth-chart'),{type:'line',data:{datasets},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{labels:{color:'#b8c7d8',usePointStyle:true,boxWidth:7}},tooltip:{callbacks:{label:c=>c.dataset.label+': '+money(c.parsed.y)}}},scales:{x:{type:'linear',title:{display:true,text:'Anos',color:'#94a6bc'},ticks:{color:'#94a6bc'},grid:{color:'#26364d'}},y:{ticks:{color:'#94a6bc',callback:v=>money(v)},grid:{color:'#26364d'}}}}})}

function bindCurrencyStepper(id){
 const input=$(id),decrease=$(id+'-decrease'),increase=$(id+'-increase');
 const change=delta=>{const current=Number(input.value)||0;const next=Math.max(0,Math.round((current+delta)*100)/100);input.value=String(next);render()};
 decrease.addEventListener('click',()=>change(-10));
 increase.addEventListener('click',()=>change(10));
 input.addEventListener('input',()=>{if(input.value===''||Number(input.value)>=0)render()});
}
bindCurrencyStepper('initial');
bindCurrencyStepper('contribution');

let goalStickyFrame=0,projectionStickyFrame=0;
function viewportHeight(){
 return window.visualViewport?.height||window.innerHeight;
}
function updateGoalSticky(){
 if(goalStickyFrame)cancelAnimationFrame(goalStickyFrame);
 goalStickyFrame=requestAnimationFrame(()=>{
  // The goal action is handled by the shared fixed footer button.
  // Keep the in-panel action in normal document flow to avoid duplicate CTAs.
  document.body.classList.remove('goal-cta-sticky');
 });
}
function updateProjectionSticky(){
 if(projectionStickyFrame)cancelAnimationFrame(projectionStickyFrame);
 projectionStickyFrame=requestAnimationFrame(()=>{
  // A ação de projeção é independente e permanece sempre com seu próprio rótulo.
  // O cálculo de aporte usa exclusivamente o botão #calculate-goal.
  const goalPanel=$('goal-view');
  const goalPanelVisible=goalPanel&&goalPanel.getBoundingClientRect().bottom>0;
  document.body.classList.toggle('projection-sticky',goalPanelVisible||$('tab-goal').getAttribute('aria-selected')!=='true');
 });
}
window.addEventListener('scroll',updateGoalSticky,{passive:true});
window.addEventListener('resize',updateGoalSticky);
window.visualViewport?.addEventListener('resize',updateGoalSticky);
window.visualViewport?.addEventListener('scroll',updateGoalSticky);
window.addEventListener('scroll',updateProjectionSticky,{passive:true});
window.addEventListener('resize',updateProjectionSticky);
function bindViewTabs(){
 const tabs=[{button:$('tab-simulation'),view:$('simulation-view')},{button:$('tab-comparison'),view:$('comparison-view')},{button:$('tab-goal'),view:$('goal-view')}];
 const activate=index=>{
  tabs.forEach((item,i)=>{
   const active=i===index;
   item.button.classList.toggle('is-active',active);
   item.button.setAttribute('aria-selected',String(active));
   item.view.hidden=!active;
  });
  updateGoalSticky();
  updateProjectionSticky();
 };
 tabs.forEach((tab,index)=>tab.button.addEventListener('click',()=>activate(index)));
 activate(tabs.findIndex(tab=>tab.button.classList.contains('is-active'))>=0?tabs.findIndex(tab=>tab.button.classList.contains('is-active')):0);
 updateGoalSticky();
 updateProjectionSticky();
}

function bindGoalStepper(id,step,min,max){
 const input=$(id),decrease=$(id+'-decrease'),increase=$(id+'-increase');
 const change=delta=>{const current=Number(input.value)||0;const next=Math.min(max,Math.max(min,current+delta));input.value=String(next);input.dispatchEvent(new Event('input',{bubbles:true}))};
 decrease.addEventListener('click',()=>change(-step));
 increase.addEventListener('click',()=>change(step));
}
bindGoalStepper('goal-current-age',1,18,100);
bindGoalStepper('goal-target-age',1,19,110);
bindGoalStepper('goal-target',1000,1000,Number.MAX_SAFE_INTEGER);
bindGoalStepper('goal-initial',1000,0,Number.MAX_SAFE_INTEGER);
bindGoalStepper('goal-cdi-percent',.01,1,300);
function bindRateStepper(id,min,max){
 const input=$(id),step=.01;
 const change=delta=>{
  const current=Number(input.value);
  const base=Number.isFinite(current)?current:0;
  const next=Math.min(max,Math.max(min,Math.round((base+delta*step)*100)/100));
  input.value=next.toFixed(2);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 };
 $(id+'-decrease').addEventListener('click',()=>change(-1));
 $(id+'-increase').addEventListener('click',()=>change(1));
}
bindRateStepper('selic',0,100);
bindRateStepper('inflation',-10,100);
bindRateStepper('goal-cdi',0,100);
bindRateStepper('goal-inflation',-10,100);


function calculateGoal(){
 const age=Number($('goal-current-age').value),targetAge=Number($('goal-target-age').value),goal=Math.max(0,Number($('goal-target').value)||0),initial=Math.max(0,Number($('goal-initial').value)||0),cdi=Math.max(0,Number($('goal-cdi').value)||0)/100,pct=Math.max(1,Number($('goal-cdi-percent').value)||100)/100,inflation=Number($('goal-inflation').value||0)/100;
 const years=targetAge-age,months=years*12,box=$('goal-results');
 if(!Number.isFinite(age)||!Number.isFinite(targetAge)||age<18||targetAge<=age||targetAge>110||goal<=0||months<=0){box.innerHTML='<p class="goal-error">Confira as idades e informe uma meta maior que zero. A idade desejada precisa ser maior que a atual.</p>';return}
 if(inflation<=-1||inflation>1||cdi>1){box.innerHTML='<p class="goal-error">Confira as taxas informadas.</p>';return}
 const annualRate=Math.pow(1+cdi,pct)-1,monthlyRate=Math.pow(1+annualRate,1/12)-1,targetNominal=goal*Math.pow(1+inflation,years),tax=months>24?.15:months>12?.175:months>6?.20:.225;
 const netAt=contribution=>{let balance=initial;for(let m=0;m<months;m++)balance=balance*(1+monthlyRate)+contribution;const invested=initial+contribution*months;return balance-Math.max(0,balance-invested)*tax};
 let low=0,high=Math.max(1,targetNominal/months);for(let i=0;i<100;i++){const mid=(low+high)/2;if(netAt(mid)<targetNominal)low=mid;else high=mid}
 const monthly=(low+high)/2,nominal=netAt(monthly),real=nominal/Math.pow(1+inflation,years),monthlyIncome=goal*.04/12,ratio=inssCeiling?.value?monthlyIncome/inssCeiling.value:null;
 box.innerHTML='<div class="goal-highlight"><span class="muted small">Aporte mensal estimado</span><strong>'+money(monthly)+'</strong><span class="muted small">por '+months+' meses ('+years+' anos)</span></div><div class="goal-metrics"><div><span>Meta em valores de hoje</span><strong>'+money(goal)+'</strong></div><div><span>Meta nominal no futuro</span><strong>'+money(targetNominal)+'</strong></div><div><span>Patrimônio líquido projetado</span><strong>'+money(nominal)+'</strong></div><div><span>Patrimônio em dinheiro de hoje</span><strong>'+money(real)+'</strong></div><div><span>Renda mensal ilustrativa (regra de 4% a.a.)</span><strong>'+money(monthlyIncome)+'</strong></div><div><span>Equivalente ao teto do INSS ('+(inssCeiling?.year||'—')+')</span><strong>'+(ratio===null?'Indisponível':ratio.toFixed(2).replace('.',',')+' ×')+'</strong></div></div><p class="muted small">Teto do INSS: '+(inssCeiling?money(inssCeiling.value)+' · referência '+inssCeiling.year+' · tabela atualizada em '+inssCeiling.updatedAt+' · fonte verificada em '+new Date(inssCeiling.verifiedAt).toLocaleDateString('pt-BR')+(inssCeiling.stale?' · último valor válido; atualização pendente':' · fonte atualizada'):'não disponível')+'. <a href="'+(inssCeiling?.sourceUrl||'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal')+'" target="_blank" rel="noopener">Consultar fonte oficial</a></p><p class="muted small">CDI considerado: '+(cdi*100).toFixed(2).replace('.',',')+'% a.a.; rentabilidade bruta equivalente: '+(annualRate*100).toFixed(2).replace('.',',')+'% a.a.; IPCA: '+(inflation*100).toFixed(2).replace('.',',')+'% a.a. A renda ilustrativa usa retirada de 4% ao ano sobre a meta real, não é uma promessa de renda.</p>';
}
$('calculate-goal').addEventListener('click',calculateGoal);
['goal-current-age','goal-target-age','goal-target','goal-initial','goal-cdi','goal-cdi-percent','goal-inflation'].forEach(id=>$(id).addEventListener('input',()=>{if($('goal-results').querySelector('.goal-highlight'))calculateGoal()}));
$('selic').addEventListener('input',()=>{$('goal-cdi').value=(Math.max(0,Number($('selic').value)||0)*.99).toFixed(2);$('goal-cdi').dispatchEvent(new Event('input',{bubbles:true}))});
$('inflation').addEventListener('input',()=>{$('goal-inflation').value=$('inflation').value;$('goal-inflation').dispatchEvent(new Event('input',{bubbles:true}))});

bindViewTabs();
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
function updateDurationLabel(){
 const unit=$('duration-unit').value;
 $('duration').max=unit==='years'?60:720;
}
function changeDuration(delta){
 const input=$('duration'),max=$('duration-unit').value==='years'?60:720;
 input.value=String(Math.min(max,Math.max(1,(Number(input.value)||1)+delta)));
 updateDurationLabel();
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
(async()=>{const [v,ceiling]=await Promise.all([loadIndicators(),loadInssCeiling()]);inssCeiling=ceiling;if(v.selic!==undefined){$('selic').value=v.selic.toFixed(2);$('goal-cdi').value=(v.selic*.99).toFixed(2)}if(v.inflation!==undefined){$('inflation').value=v.inflation.toFixed(2);$('goal-inflation').value=v.inflation.toFixed(2)}$('data-status').textContent=Object.keys(v).length?'Indicadores consultados no Banco Central':'API indisponível · taxas editáveis';if($('goal-results').querySelector('.goal-highlight'))calculateGoal();render()})().catch(()=>$('data-status').textContent='API indisponível · taxas editáveis');

// Ações fixas fora dos painéis/abas: evita que stacking contexts escondam os botões.
const actionDock=document.createElement('div');
actionDock.id='global-action-dock';
actionDock.setAttribute('aria-label','Ações da calculadora');
document.documentElement.append(actionDock);
const projectionButton=document.querySelector('#simulation-form > #calculate-projection, #simulation-form > button.primary');
const goalButton=$('calculate-goal');
if(projectionButton){
 projectionButton.addEventListener('click',event=>{
  event.preventDefault();
  $('simulation-form').requestSubmit();
 });
 actionDock.append(projectionButton);
}
if(goalButton) actionDock.append(goalButton);
function updateGlobalActionDock(){
 const goalActive=$('tab-goal').getAttribute('aria-selected')==='true';
 actionDock.classList.toggle('goal-active',goalActive);
}
document.querySelectorAll('.view-tab').forEach(tab=>tab.addEventListener('click',updateGlobalActionDock));
updateGlobalActionDock();
