import{readFile,writeFile}from'node:fs/promises';

const sourceUrl='https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal';
const response=await fetch(sourceUrl,{headers:{'user-agent':'InvestLab-INSS-ceiling-updater/1.0'}});
if(!response.ok)throw new Error('INSS source returned HTTP '+response.status);
const html=await response.text();
const text=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ');
const yearMatch=text.match(/TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE (20\d{2})/i);
const updatedMatch=text.match(/Atualizado em (\d{2}\/\d{2}\/\d{4})/i);
const ceilingMatch=text.match(/De\s*R\$\s*[\d.]+,\d{2}\s*a\s*R\$\s*([\d.]+,\d{2})/i);
if(!yearMatch||!updatedMatch||!ceilingMatch)throw new Error('Não foi possível identificar ano, data de atualização e teto na tabela oficial; arquivo mantido sem alteração.');
const value=Number(ceilingMatch[1].replace(/\./g,'').replace(',','.'));
if(!Number.isFinite(value)||value<1000)throw new Error('Valor de teto inválido; arquivo mantido sem alteração.');
const path=new URL('../data/inss-ceiling.json',import.meta.url);
let previous={};
try{previous=JSON.parse(await readFile(path,'utf8'))}catch{}
const next={value,year:Number(yearMatch[1]),updatedAt:updatedMatch[1],sourceUrl,verifiedAt:new Date().toISOString()};
if(previous.value===next.value&&previous.year===next.year&&previous.updatedAt===next.updatedAt){
  console.log('Teto do INSS sem alteração:',next.year,next.value);
}else{
  await writeFile(path,JSON.stringify(next,null,2)+'\n');
  console.log('Teto do INSS atualizado:',next);
}
