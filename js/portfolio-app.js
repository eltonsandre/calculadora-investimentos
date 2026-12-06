import { createIndexedDbInvestmentRepository } from './infrastructure/persistence/indexeddb-investment-repository.js';

const repository = createIndexedDbInvestmentRepository();
const $ = id => document.getElementById(id);
const list = $('portfolio-list');
const form = $('create-portfolio-form');
const feedback = $('feedback');
const detail = $('portfolio-detail');
const activeKey = 'investlab.activePortfolioId';

function makeId(prefix) {
  if (globalThis.crypto?.randomUUID) return prefix + '-' + globalThis.crypto.randomUUID();
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}
function formatDate(value) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(value));
}
function showFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle('error', isError);
}
async function openPortfolio(id) {
  const portfolio = await repository.getPortfolio(id);
  if (!portfolio) {
    localStorage.removeItem(activeKey);
    throw new Error('Esta carteira não foi encontrada no armazenamento local.');
  }
  localStorage.setItem(activeKey, id);
  $('selected-name').textContent = portfolio.name;
  detail.hidden = false;
  detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
async function renderPortfolios() {
  const portfolios = await repository.listPortfolios();
  list.replaceChildren();
  if (!portfolios.length) {
    const empty = document.createElement('p');
    empty.className = 'muted small';
    empty.textContent = 'Nenhuma carteira criada ainda. Comece criando sua primeira carteira.';
    list.append(empty);
    return;
  }
  for (const portfolio of portfolios) {
    const item = document.createElement('article');
    item.className = 'portfolio-item';
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = portfolio.name;
    const date = document.createElement('small');
    date.textContent = 'Criada em ' + formatDate(portfolio.createdAt);
    info.append(name, date);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Abrir carteira';
    button.addEventListener('click', () => openPortfolio(portfolio.id).catch(error => showFeedback(error.message, true)));
    item.append(info, button);
    list.append(item);
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const name = $('portfolio-name').value.trim();
  if (!name) {
    showFeedback('Informe um nome para a carteira.', true);
    return;
  }
  const now = new Date().toISOString();
  const portfolio = { id: makeId('portfolio'), name, createdAt: now, updatedAt: now, schemaVersion: 1 };
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = 'Criando…';
  try {
    await repository.createPortfolio({ portfolio, lots: [] });
    await renderPortfolios();
    form.reset();
    showFeedback('Carteira criada e salva neste navegador.');
    await openPortfolio(portfolio.id);
  } catch (error) {
    showFeedback('Não foi possível criar a carteira: ' + error.message, true);
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Criar carteira <span>↗</span>';
  }
});
$('close-portfolio').addEventListener('click', () => {
  detail.hidden = true;
  localStorage.removeItem(activeKey);
});
(async function init() {
  try {
    await renderPortfolios();
    const activeId = localStorage.getItem(activeKey);
    if (activeId) await openPortfolio(activeId);
  } catch (error) {
    list.textContent = 'Não foi possível acessar o armazenamento local. ' + error.message;
    showFeedback('Verifique se o navegador permite armazenamento local e IndexedDB.', true);
  }
})();
