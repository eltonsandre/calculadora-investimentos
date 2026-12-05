const base='https://api.bcb.gov.br/dados/serie/bcdata.sgs.';
async function latest(code){const r=await fetch(base+code+'/dados/ultimos/1?formato=json');if(!r.ok)throw Error('BCB indisponível');const rows=await r.json();if(!rows.length)throw Error('Série vazia');return Number(String(rows[0].valor).replace(',','.'))}
async function loadIndicators(){const out={};await Promise.all([['selic',432],['inflation',433]].map(async([key,code])=>{try{out[key]=await latest(code)}catch(e){console.warn('Falha ao obter '+key,e)}}));return out}
export{loadIndicators};