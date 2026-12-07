const CACHE_KEY='investlab.inss-ceiling.v1';
const CACHE_TTL=7*24*60*60*1000;
const DATA_URL=new URL('../data/inss-ceiling.json',import.meta.url);
const OFFICIAL_SOURCE='https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal';

function readCache(){
  try{
    const raw=localStorage.getItem(CACHE_KEY);
    if(!raw)return null;
    const parsed=JSON.parse(raw);
    return Number.isFinite(parsed.value)&&parsed.value>0?parsed:null;
  }catch{return null}
}
function writeCache(data){
  try{localStorage.setItem(CACHE_KEY,JSON.stringify(data))}catch{}
}
async function loadInssCeiling(){
  const cached=readCache(),now=Date.now();
  if(cached&&now-cached.checkedAt<CACHE_TTL)return{...cached,stale:false};
  try{
    const response=await fetch(DATA_URL.href+'?v='+now,{cache:'no-store'});
    if(!response.ok)throw new Error('Arquivo de referência indisponível');
    const data=await response.json();
    if(!Number.isFinite(data.value)||data.value<=0||!Number.isInteger(data.year)||!data.updatedAt)throw new Error('Dados do teto inválidos');
    const fresh={...data,sourceUrl:data.sourceUrl||OFFICIAL_SOURCE,checkedAt:now};
    writeCache(fresh);
    return{...fresh,stale:false};
  }catch(error){
    console.warn('Não foi possível atualizar o teto do INSS:',error);
    if(cached)return{...cached,stale:true};
    return null;
  }
}
export{loadInssCeiling};
