(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const login = $('networkLogin'), netSelect = $('networkSelect'), enter = $('networkEnter');
  const workspace = $('networkWorkspace'), editor = $('branchEditor'), branchSelect = $('branchSelect');
  const status = $('networkStatus'), preview = $('branchPreview'), branchStatus = $('branchStatus');
  const { days, modes, statuses, normalize, isTime, key } = NetworkSettings;
  const networks = new Map();
  let network = null, branch = null, dirty = false;
  const sessionKey = 'secretbox:demo-network:selection:v1';
  function say(message = '', error = false) {
    status.textContent = message;
    status.classList.toggle('is-error', error);
  }
  function remember() {
    try { sessionStorage.setItem(sessionKey, JSON.stringify({ network, branch })); } catch { /* optional */ }
  }
  function read() {
    const row = networks.get(network)?.branches.find(item => item.id === branch);
    return normalize(BranchHours.stored(row), row?.hours);
  }
  function option(value, label) { return new Option(label, value); }
  function el(tag, cls, value) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value) e.textContent = value;
    return e;
  }

  function timeField(label, id) {
    const wrap = el('label', 'network-time');
    wrap.htmlFor = id;
    wrap.append(el('span', '', label.split(': ')[1]));
    const input = el('input');
    input.type = 'time'; input.id = id; input.step = 60; input.setAttribute('aria-label', label);
    wrap.append(input);
    return { wrap, input };
  }

  const dayControls = days.map((name, i) => {
    const row = el('div', 'network-day');
    const label = el('label', 'network-day-label', name);
    const mode = el('select');
    mode.id = 'day-mode-' + i;
    label.htmlFor = mode.id;
    for (const [value, caption] of modes) mode.append(option(value, caption));
    const custom = el('div', 'network-custom');
    const open = timeField(name + ': открытие', 'day-open-' + i);
    const close = timeField(name + ': закрытие', 'day-close-' + i);
    custom.append(open.wrap, close.wrap);
    row.append(label, mode, custom);
    $('hoursRows').append(row);
    function sync() {
      custom.hidden = mode.value !== 'hours';
      open.input.disabled = close.input.disabled = custom.hidden;
      open.input.required = close.input.required = !custom.hidden;
      close.input.setCustomValidity('');
    }
    mode.addEventListener('change', sync);
    close.input.addEventListener('input', () => close.input.setCustomValidity(''));
    open.input.addEventListener('input', () => close.input.setCustomValidity(''));
    return { mode, open: open.input, close: close.input, sync };
  });

  function updatePreview(record) {
    const count = record.days.filter(d => d.mode !== 'unknown').length;
    preview.textContent = 'Сохранено в демо: ' + statuses.get(record.status) + ' · Дней с настроенными часами: ' + count + ' из 7';
    preview.dataset.status = record.status;
  }
  function showBranch(id) {
    branch = id;
    branchSelect.value = id;
    const saved = read();
    branchStatus.value = saved.status;
    dayControls.forEach((control, i) => {
      const day = saved.days[i];
      control.mode.value = day.mode;
      control.open.value = day.start || BranchHours.defaultDay().start;
      control.close.value = day.end || BranchHours.defaultDay().end;
      control.sync();
    });
    updatePreview(saved);
    dirty = false;
    remember();
    say();
  }

  function enterNetwork(id, wantedBranch = null) {
    const entry = networks.get(id);
    if (!entry) return;
    network = id;
    netSelect.value = id;
    $('networkName').textContent = entry.name;
    branchSelect.replaceChildren(...entry.branches.map(row => option(row.id, row.address)));
    login.hidden = true;
    workspace.hidden = false;
    editor.hidden = !entry.branches.length;
    $('networkEmpty').hidden = Boolean(entry.branches.length);
    if (entry.branches.length) {
      showBranch(entry.branches.some(row => row.id === wantedBranch) ? wantedBranch : entry.branches[0].id);
      branchSelect.focus();
    } else {
      branch = null; dirty = false; remember(); say();
      $('networkExit').focus();
    }
  }
  const mayDiscard = () => !dirty || window.confirm('Есть несохранённые изменения. Продолжить без сохранения?');
  netSelect.addEventListener('change', () => { enter.disabled = !networks.has(netSelect.value); });
  login.addEventListener('submit', event => { event.preventDefault(); enterNetwork(netSelect.value); });
  $('networkExit').addEventListener('click', () => {
    if (!mayDiscard()) return;
    dirty = false; network = branch = null; remember();
    workspace.hidden = true; login.hidden = false; netSelect.focus(); say();
  });
  branchSelect.addEventListener('change', () => {
    if (mayDiscard()) showBranch(branchSelect.value);
    else branchSelect.value = branch;
  });
  editor.addEventListener('input', event => { if (event.target !== branchSelect) { dirty = true; say(); } });
  editor.addEventListener('submit', event => {
    event.preventDefault();
    if (!branch || !networks.get(network)?.branches.some(row => row.id === branch)) return;
    const weekly = [];
    for (const control of dayControls) {
      const mode = control.mode.value, start = control.open.value, end = control.close.value;
      if (mode === 'hours' && (!isTime(start) || !isTime(end) || start === end)) {
        control.close.setCustomValidity('Укажи разные часы открытия и закрытия или выбери «Круглосуточно».');
        control.close.reportValidity();
        return;
      }
      weekly.push(mode === 'hours' ? { mode, start, end } : { mode });
    }
    const record = normalize({ status: branchStatus.value, days: weekly });
    try { localStorage.setItem(key(network, branch), JSON.stringify(record)); }
    catch { say('Не удалось сохранить правки. Проверь, разрешено ли хранилище браузера.', true); return; }
    dirty = false;
    updatePreview(record);
    say('Сохранено в этом браузере.');
  });

  (async () => {
    try {
      const [config, catalogue] = await Promise.all([API.getConfig(), API.getCafes().catch(() => ({ cafes: [] }))]);
      let branches = [];
      try { branches = await API.getAllBranches(config.branchesApiUrl); }
      catch {
        say('Не удалось загрузить филиалы с карты. Обнови страницу и попробуй снова.', true);
        return;
      }
      for (const cafe of catalogue.cafes) {
        if (cafe.id !== 'test1') networks.set(API.branchNetworkKey(cafe), { name: cafe.name, branches: [] });
      }
      for (const row of branches) {
        const id = row.shop.trim().toLowerCase();
        if (!networks.has(id)) networks.set(id, { name: row.shop, branches: [] });
        networks.get(id).branches.push(row);
      }
      const entries = [...networks].sort((a, b) => a[1].name.localeCompare(b[1].name, 'ru'));
      netSelect.replaceChildren(option('', 'Выбери сеть'), ...entries.map(([id, entry]) => option(id, entry.name)));
      netSelect.disabled = !entries.length;
      if (!entries.length) { say('Сети пока не добавлены.'); return; }
      let saved;
      try { saved = JSON.parse(sessionStorage.getItem(sessionKey)); } catch { /* optional */ }
      if (saved?.network) enterNetwork(saved.network, saved.branch);
    } catch { say('Не удалось загрузить демо-кабинет. Попробуй обновить страницу.', true); }
  })();
})();
