const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number.isFinite(v)?v:0);

// Faixas simplificadas em meses: até 6m = 22,5%; até 12m = 20%;
// até 24m = 17,5%; acima de 24m = 15%.
function taxRate(months){
 const period=Math.max(0,Number(months)||0);
 if(period<=6)return .225;
 if(period<=12)return .20;
 if(period<=24)return .175;
 return .15;
}
function futureRate(base,year,scenario){if(scenario==='conservative')return Math.max(.04,base*(1-.035*Math.min(year,8)));if(scenario==='optimistic')return Math.min(.25,base*(1+.015*Math.min(year,8)));return base}
function simulate(p){
 const keys=['poupanca','tesouro','cdb','tesouroIpca','cdbIpca'];
 const balances=Object.fromEntries(keys.map(k=>[k,p.initial]));
 const series=Object.fromEntries(keys.map(k=>[k,[]]));
 let invested=p.initial;
 const cdbMultiplier=Math.min(3,Math.max(.01,Number(p.cdb)||100)/100);
 const ipcaTreasurySpread=Math.max(0,Number(p.tesouroIpca)||0);
 const ipcaCdbSpread=Math.max(0,Number(p.cdbIpca)||0);
 for(let m=1;m<=p.months;m++){
  const year=Math.ceil(m/12),selic=futureRate(p.selic,year,p.scenario),cdi=selic*.99;
  const selicM=Math.pow(1+selic,1/12)-1,cdiM=Math.pow(1+cdi,1/12)-1;
  const cdbM=Math.pow(1+cdiM,cdbMultiplier)-1;
  const ipcaTreasuryRate=(1+p.inflation)*(1+ipcaTreasurySpread)-1;
  const ipcaCdbRate=(1+p.inflation)*(1+ipcaCdbSpread)-1;
  const treasuryIpcaM=Math.pow(1+ipcaTreasuryRate,1/12)-1;
  const cdbIpcaM=Math.pow(1+ipcaCdbRate,1/12)-1;
  const deposit=p.frequency==='monthly'?p.contribution:(m%12===0?p.contribution:0);
  invested+=deposit;
  const savingsM=Math.pow(1+.7*selic,1/12)-1;
  balances.poupanca=(balances.poupanca+deposit)*(1+savingsM);
  balances.tesouro=(balances.tesouro+deposit)*(1+selicM);
  balances.cdb=(balances.cdb+deposit)*(1+cdbM);
  balances.tesouroIpca=(balances.tesouroIpca+deposit)*(1+treasuryIpcaM);
  balances.cdbIpca=(balances.cdbIpca+deposit)*(1+cdbIpcaM);
  if(m%Math.max(1,Math.floor(p.months/120))===0||m===p.months){
   for(const k of keys){const gross=balances[k],tax=k==='poupanca'?0:Math.max(0,gross-invested)*taxRate(m);series[k].push({month:m,nominal:gross-tax})}
  }
 }
 const summary=keys.map(key=>{const gross=balances[key],tax=key==='poupanca'?0:Math.max(0,gross-invested)*taxRate(p.months),net=gross-tax;return{key,net,real:net/Math.pow(1+p.inflation,p.months/12),profit:net-invested}});
 return{series,summary,invested}
}
export{money,simulate,taxRate};