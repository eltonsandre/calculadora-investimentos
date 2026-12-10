import { money, simulate } from './calculator.js';
import { loadIndicators } from './economic-data.js';

const $ = id => document.getElementById(id);
const labels = {
  poupanca: 'Poupança',
  tesouro: 'Tesouro Selic',
  cdb: 'CDB (% do CDI)',
  tesouroIpca: 'Tesouro IPCA+',
  cdbIpca: 'CDB IPCA+'
};
const SHARED_PREMISES_KEY = 'investlab-shared-premises-v1';
let chart = null;

function saveSharedPremises() {
  try {
    localStorage.setItem(SHARED_PREMISES_KEY, JSON.stringify({
      selic: Number($('selic').value) || 0,
      inflation: Number($('inflation').value) || 0,
      cdb: Number($('cdb').value) || 100
    }));
  } catch (error) {
    // A simulação continua funcionando mesmo se o navegador bloquear o armazenamento.
  }
}

function params() {
  const unit = $('duration-unit').value;
  const limit = unit === 'years' ? 60 : 720;
  const duration = Math.min(limit, Math.max(1, Number($('duration').value) || 1));
  return {
    initial: Math.max(0, Number($('initial').value) || 0),
    contribution: Math.max(0, Number($('contribution').value) || 0),
    frequency: $('frequency').value,
    months: unit === 'years' ? duration * 12 : duration,
    selic: Math.max(0, Number($('selic').value) || 0) / 100,
    inflation: Number($('inflation').value || 0) / 100,
    cdb: Math.min(300, Math.max(1, Number($('cdb').value) || 100)),
    tesouroIpca: Math.min(30, Math.max(0, Number($('tesouro-ipca').value) || 0)) / 100,
    cdbIpca: Math.min(30, Math.max(0, Number($('cdb-ipca').value) || 0)) / 100,
    scenario: $('scenario').value
  };
}

function draw(series) {
  if (!window.Chart || !$('growth-chart')) return;
  const colors = {
    poupanca: '#f5c979',
    tesouro: '#83b8ff',
    cdb: '#7ce0b2',
    tesouroIpca: '#c49bff',
    cdbIpca: '#ff9f80'
  };
  const datasets = Object.entries(series).map(([key, values]) => ({
    label: labels[key],
    data: values.map(point => ({ x: point.month / 12, y: point.nominal })),
    borderColor: colors[key],
    borderWidth: 2,
    pointRadius: 0,
    tension: .25
  }));
  if (chart) chart.destroy();
  chart = new Chart($('growth-chart'), {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: '#b8c7d8', usePointStyle: true, boxWidth: 7 } },
        tooltip: { callbacks: { label: context => context.dataset.label + ': ' + money(context.parsed.y) } }
      },
      scales: {
        x: {
          type: 'linear',
          title: { display: true, text: 'Anos', color: '#94a6bc' },
          ticks: { color: '#94a6bc' },
          grid: { color: '#26364d' }
        },
        y: {
          ticks: { color: '#94a6bc', callback: value => money(value) },
          grid: { color: '#26364d' }
        }
      }
    }
  });
}

function monthlyRates(p) {
  const year = Math.ceil(p.months / 12);
  const selic = p.scenario === 'conservative'
    ? Math.max(.04, p.selic * (1 - .035 * Math.min(year, 8)))
    : p.scenario === 'optimistic'
      ? Math.min(.25, p.selic * (1 + .015 * Math.min(year, 8)))
      : p.selic;
  const cdi = selic * .99;
  const effective = annual => Math.pow(1 + annual, 1 / 12) - 1;
  return {
    poupanca: effective(.7 * selic),
    tesouro: effective(selic),
    cdb: Math.pow(1 + effective(cdi), Math.min(3, Math.max(.01, p.cdb / 100))) - 1,
    tesouroIpca: effective((1 + p.inflation) * (1 + p.tesouroIpca) - 1),
    cdbIpca: effective((1 + p.inflation) * (1 + p.cdbIpca) - 1)
  };
}

function render() {
  const p = params();
  const result = simulate(p);
  $('total-invested').textContent = money(result.invested);
  $('result-period').textContent = p.months % 12 === 0
    ? (p.months / 12) + ' anos'
    : p.months + ' meses';

  const best = [...result.summary].sort((a, b) => b.net - a.net)[0];
  $('winner-name').textContent = labels[best.key];
  $('winner-value').textContent = money(best.net);

  const rates = monthlyRates(p);
  const monthlyTaxFactor = 1 - (p.months <= 6 ? .225 : p.months <= 12 ? .20 : p.months <= 24 ? .175 : .15);
  $('comparison-body').innerHTML = [...result.summary]
    .sort((a, b) => b.profit - a.profit || b.net - a.net)
    .map((item, index) => {
      const monthlyGross = item.net * rates[item.key];
      const monthlyNet = monthlyGross * (item.key === 'poupanca' ? 1 : monthlyTaxFactor);
      return `
        <tr>
          <td><span class="ranking">${index + 1}º</span> ${labels[item.key]}</td>
          <td>${money(item.net)}</td>
          <td>${money(item.real)}</td>
          <td>${money(item.profit)}</td>
          <td>${money(monthlyNet)}</td>
        </tr>
      `;
    }).join('');

  draw(result.series);
}

function bindStepper(id, step, min, max, renderOnChange = true) {
  const input = $(id);
  const decrease = $(id + '-decrease');
  const increase = $(id + '-increase');
  if (!input || !decrease || !increase) return;

  const change = delta => {
    const current = Number(input.value) || 0;
    const next = Math.min(max, Math.max(min, Math.round((current + delta) * 100) / 100));
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  decrease.addEventListener('click', () => change(-step));
  increase.addEventListener('click', () => change(step));
  input.addEventListener('input', () => {
    if (renderOnChange) render();
  });
}

function setActiveTab(activeId) {
  const tabs = [
    { button: $('tab-simulation'), panel: $('simulation-view') },
    { button: $('tab-comparison'), panel: $('comparison-view') }
  ];
  tabs.forEach(({ button, panel }) => {
    const active = button.id === activeId;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    panel.hidden = !active;
  });
  if (activeId === 'tab-comparison') render();
}

$('tab-simulation').addEventListener('click', () => setActiveTab('tab-simulation'));
$('tab-comparison').addEventListener('click', () => setActiveTab('tab-comparison'));

$('simulation-form').addEventListener('submit', event => {
  event.preventDefault();
  render();
});

bindStepper('initial', 10, 0, Number.MAX_SAFE_INTEGER);
bindStepper('contribution', 10, 0, Number.MAX_SAFE_INTEGER);
bindStepper('selic', .25, 0, 100);
bindStepper('inflation', .25, -10, 100);
bindStepper('cdb', 1, 1, 300);
bindStepper('tesouro-ipca', .25, 0, 30);
bindStepper('cdb-ipca', .25, 0, 30);

['selic', 'inflation', 'cdb'].forEach(id => {
  $(id).addEventListener('input', saveSharedPremises);
});

function updateDurationLimit() {
  $('duration').max = $('duration-unit').value === 'years' ? 60 : 720;
}
function changeDuration(delta) {
  const input = $('duration');
  const max = $('duration-unit').value === 'years' ? 60 : 720;
  input.value = String(Math.min(max, Math.max(1, (Number(input.value) || 1) + delta)));
  render();
}
$('duration-decrease').addEventListener('click', () => changeDuration(-1));
$('duration-increase').addEventListener('click', () => changeDuration(1));
$('duration').addEventListener('input', () => {
  updateDurationLimit();
  render();
});
$('duration-unit').addEventListener('change', () => {
  updateDurationLimit();
  const max = Number($('duration').max);
  $('duration').value = String(Math.min(Number($('duration').value) || 1, max));
  render();
});
$('frequency').addEventListener('change', render);
$('scenario').addEventListener('change', render);

['initial', 'contribution'].forEach(id => {
  $(id).addEventListener('input', () => {
    if ($(id).value === '' || Number($(id).value) >= 0) render();
  });
});

updateDurationLimit();
setActiveTab('tab-simulation');
render();

(async () => {
  try {
    const indicators = await loadIndicators();
    if (indicators.selic !== undefined) $('selic').value = indicators.selic.toFixed(2);
    if (indicators.inflation !== undefined) $('inflation').value = indicators.inflation.toFixed(2);
    saveSharedPremises();
    $('data-status').textContent = Object.keys(indicators).length
      ? 'Indicadores consultados no Banco Central'
      : 'API indisponível · taxas editáveis';
    render();
  } catch (error) {
    $('data-status').textContent = 'API indisponível · taxas editáveis';
  }
})();

const actionDock = document.createElement('div');
actionDock.id = 'global-action-dock';
actionDock.setAttribute('aria-label', 'Ações da calculadora');
document.documentElement.append(actionDock);

const projectionButton = document.querySelector('#simulation-form button.primary');
if (projectionButton) {
  projectionButton.addEventListener('click', event => {
    event.preventDefault();
    $('simulation-form').requestSubmit();
  });
  actionDock.append(projectionButton);
}
