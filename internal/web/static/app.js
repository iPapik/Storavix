'use strict';
const $=id=>document.getElementById(id);

const ICONS={
layout:'<rect x="3" y="3" width="7" height="8" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/>',
servers:'<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 8h.01M7 17h.01"/>',
drives:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18M7 17h.01M11 17h.01"/>',
network:'<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v6M5 17v-4h14v4"/>',
logs:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
cpu:'<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
memory:'<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 7V5M10 7V5M14 7V5M18 7V5M6 17v2M10 17v2M14 17v2M18 17v2M6 11h1M10 11h1M14 11h1"/>',
drive:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18M7 17h.01M11 17h.01"/>',
gpu:'<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="7" y="8" width="9" height="8" rx="1"/>',
activity:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
thermometer:'<path d="M10 15V5a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0ZM12 10v9"/>',
wifi:'<path d="M2 9a16 16 0 0 1 20 0M5 13a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0"/>',
services:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 4v16"/>',
package:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
radio:'<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>',
refresh:'<path d="M21 3v5h-5M3 21v-5h5M3 12a9 9 0 0 1 15.7-6.3L21 8M21 12a9 9 0 0 1-15.7 6.3L3 16"/>',
menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>'
};
function makeIcon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ui-icon');svg.setAttribute('aria-hidden','true');svg.innerHTML=ICONS[name]||ICONS.info;return svg}
document.querySelectorAll('.sidebar .nav-icon').forEach((el,i)=>el.replaceWith(makeIcon(['layout','servers','network','logs','bell','settings'][i]||'info')));
document.querySelectorAll('.empty-icon').forEach((el,i)=>el.replaceChildren(makeIcon(i===0?'drives':'logs')));
$('menu-toggle').replaceChildren(makeIcon('menu'));
$('systems-refresh').replaceChildren(makeIcon('refresh'),document.createTextNode('Обновить'));

let session = false;
let sessionEpoch = 0;
let activeAccount;

function isAdmin() { return activeAccount?.role === 'admin' && hasFullAccess(); }
function hasFullAccess() { return activeAccount?.scope === 'all'; }
function hasNetworkAccess() { return ['all', 'infrastructure', 'switches'].includes(activeAccount?.scope); }
function hasServerAccess() { return ['all', 'infrastructure', 'servers'].includes(activeAccount?.scope); }
function canManageDevices() { return isAdmin() || activeAccount?.role === 'operator'; }
function canEditDashboard() { return hasFullAccess() && canManageDevices(); }

const pages = {
  overview: ['Обзор инфраструктуры', ''],
  servers: ['Сервера', ''],
  server: ['Данные сервера', ''],
  network: ['Маршрутизаторы и коммутаторы', ''],
  device: ['Сетевое оборудование', 'Порты, скорости, трафик и местоположение'],
  'snmp-events': ['Журнал SNMP', ''],
  syslog: ['Журнал Syslog', ''],
  alerts: ['События и алерты', ''],
  settings: ['Настройки', 'SMTP, Telegram, Syslog и безопасность']
};
let currentRoute = {page: 'overview', id: ''};

function routeFromURL() {
  let [page, id = ''] = location.hash.slice(1).split('/');
  // Preserve bookmarks made before the separate RAID tab was removed.
  if (page === 'storage') return {page: 'servers', id: ''};
  if (page === 'network' && id) page = 'device';
  if (!Object.hasOwn(pages, page) || (['network', 'device', 'snmp-events'].includes(page) && !hasNetworkAccess()) ||
      (['servers', 'server'].includes(page) && !hasServerAccess()) ||
      (page === 'syslog' && !hasFullAccess())) return {page: 'overview', id: ''};
  if (page === 'server' && !/^[a-f0-9]{32}$/.test(id)) return {page: 'servers', id: ''};
  if (page === 'device' && !/^[a-zA-Z0-9_-]{1,48}$/.test(id)) return {page: 'network', id: ''};
  return {page, id: /^[a-zA-Z0-9_-]{1,48}$/.test(id) ? id : ''};
}

function goto(page, id = '') {
  const hash = '#' + page + (id ? '/' + id : '');
  if (location.hash !== hash) location.hash = hash;
  else showRoute();
}

function showRoute() {
  if (!session) return;
  const old = currentRoute;
  const route = routeFromURL();
  currentRoute = route;
  const {page, id} = route;
  const hash = '#' + page + (id ? '/' + id : '');
  if (location.hash && location.hash !== hash) history.replaceState(null, '', hash);
  document.querySelectorAll('[data-page]').forEach(button => {
    const active = button.dataset.page === ({server: 'servers', device: 'network', 'snmp-events': 'network'}[page] || page);
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.page-view').forEach(section =>
    section.classList.toggle('hidden', section.id !== page + '-view'));
  document.querySelector('.heading').classList.toggle('hidden', page === 'servers' || page === 'network');
  const [title, description] = pages[page];
  setPageTitle(title);
  const subtitle = page === 'settings' && !isAdmin() ? '' : description;
  $('page-description').textContent = subtitle;
  $('page-description').classList.toggle('hidden', !subtitle);
  document.querySelector('.sidebar').classList.remove('open');
  if (old.page !== page || old.id !== id) window.scrollTo(0, 0);
  if (page === 'overview' || page === 'alerts') loadMonitoring();
  if (page === 'servers') loadSystems();
  if (page === 'server') loadServer(id, true);
  if (page === 'network' || page === 'device') loadNetwork();
  if (page === 'snmp-events') openSNMPJournal(old.page !== page || old.id !== id, id);
  if (page === 'settings') showSettings(id);
  if (page === 'syslog') openSyslogJournal(old.page !== page);
}

function setPageTitle(title) {
  $('page-title').textContent = title;
  $('breadcrumb').textContent = title;
  document.title = title + ' · Storavix';
}

async function api(url, opts = {}) {
  const epoch = sessionEpoch;
  let response;
  try {
    response = await fetch(url, {...opts, credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', 'X-Storavix-Request': '1', ...opts.headers}});
  } catch (error) {
    throw new Error('Нет соединения с сервером Storavix');
  }
  let body;
  try {
    body = await response.json();
  } catch (error) {
    throw new Error('Неверный ответ сервера');
  }
  if (epoch !== sessionEpoch) throw new Error('Сессия изменилась. Повторите действие.');
  if (!response.ok) {
    if (response.status === 401 && url !== '/api/login') {
      showAuth();
      throw new Error('Сессия истекла. Войдите заново.');
    }
    throw new Error(body.error || 'HTTP ' + response.status);
  }
  return body;
}
function msg(id,text='',error=false){const el=$(id);el.textContent=text;el.classList.toggle('error',error)}
function showAuth() {
  $('shell').classList.add('hidden');
  $('login').classList.remove('hidden');
  if (session) {
    sessionEpoch++;
    resetDashboardSession();
    resetUserForm();
    resetSNMPJournal();
    systemsCache = [];
    locateStatus.clear();
    for (const id of ['systems-grid', 'detail-content', 'network-detail', 'storage-servers', 'syslog-rows', 'users-list']) $(id).replaceChildren();
    $('syslog-filter').reset();
    syslogFilters = {};
    syslogCursor = 0;
    $('network-form').reset();
    $('network-form').classList.add('hidden');
    $('smtp-form').reset();
    $('telegram-form').reset();
    $('telegram-chats').replaceChildren();
    $('telegram-chats').classList.add('hidden');
    $('telegram-alert-rules').replaceChildren();
    msg('telegram-msg', '');
    $('password-form').reset();
  }
  session = false;
  activeAccount = undefined;
}
function showShell(account) {
  if (!account) return showAuth();
  activeAccount = account;
  sessionEpoch++;
  const avatar = $('user-avatar');
  avatar.textContent = account.username.slice(0, 1).toUpperCase();
  avatar.title = account.username;
  document.querySelector('[data-page="network"]').classList.toggle('hidden', !hasNetworkAccess());
  document.querySelector('[data-page="syslog"]').classList.toggle('hidden', !hasFullAccess());
  for (const page of ['servers']) {
    document.querySelector('[data-page="' + page + '"]').classList.toggle('hidden', !hasServerAccess());
  }
  $('network-add').classList.toggle('hidden', !canManageDevices());
  $('network-check').classList.toggle('hidden', !canManageDevices());
  $('syslog-settings-link').classList.toggle('hidden', !isAdmin());
  $('notification-history').classList.toggle('hidden', !hasFullAccess());
  $('dashboard-edit').classList.toggle('hidden', !canEditDashboard());
  $('login').classList.add('hidden');
  $('shell').classList.remove('hidden');
  session = true;
  showRoute();
}
function eventNode(event) {
  const row = document.createElement('div');
  row.className = 'event-list-row';
  const info = document.createElement('div');
  info.append(makeText('strong', event.subject), makeText('small', event.detail, 'muted'));
  if (event.deliveryError) info.append(makeText('small', 'SMTP: ' + event.deliveryError, 'muted'));
  if (event.telegramDeliveryError) info.append(makeText('small', 'Telegram: ' + event.telegramDeliveryError, 'muted'));
  const date = makeText('time', new Date(event.createdAt).toLocaleString('ru-RU'), 'muted');
  date.dateTime = event.createdAt;
  const status = {
    disabled: ['Выключено', 'grey'],
    queued: ['В очереди', 'grey'],
    sending: ['Отправляется', 'grey'],
    unknown: ['Отправка не подтверждена', 'storage-warning'],
    failed: ['Ошибка отправки', 'storage-warning'],
    sent: ['Отправлено', 'green']
  };
  const [label, style] = status[event.delivery] || status[event.delivered ? 'sent' : 'failed'];
  const channels = document.createElement('div');
  channels.append(makeText('span', 'SMTP: ' + label, 'tag ' + style));
  if (event.telegramDelivery) {
    const [tgLabel, tgStyle] = status[event.telegramDelivery] || status.unknown;
    channels.append(makeText('span', 'Telegram: ' + tgLabel, 'tag ' + tgStyle));
  }
  row.append(info, date, channels);
  return row;
}
let mailCertificateRequest = 0;

function resetMailCertificate() {
  mailCertificateRequest++;
  const preview = $('mail-cert-preview');
  preview.replaceChildren();
  preview.classList.add('hidden');
  $('mail-cert-fetch').disabled = false;
}

function renderMailRules(rules, selected, rootId = 'mail-alert-rules') {
  const root = $(rootId);
  root.replaceChildren();
  const groups = new Map();
  for (const rule of rules) {
    if (!groups.has(rule.group)) {
      const group = document.createElement('fieldset');
      group.className = 'smtp-rule-group';
      group.append(makeText('legend', rule.group));
      root.append(group);
      groups.set(rule.group, group);
    }
    const field = document.createElement('label');
    field.className = 'check-field';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = rule.id;
    input.checked = selected.includes(rule.id);
    field.append(input, makeText('span', rule.label));
    groups.get(rule.group).append(field);
  }
}

async function loadMail() {
  try {
    const [c, rules] = await Promise.all([api('/api/settings/mail'), api('/api/settings/mail/events')]);
    $('mail-host').value = c.host || '';
    $('mail-port').value = c.port || 587;
    $('mail-security').value = c.security || 'starttls';
    $('mail-auth').value = c.auth || 'plain';
    $('mail-username').value = c.username || '';
    $('mail-from').value = c.from || '';
    $('mail-recipients').value = c.recipients || '';
    $('mail-ca').value = c.caFile || '';
    $('mail-cert-sha').value = c.certSha256 || '';
    $('mail-server-temp').value = c.serverTempLimit || 80;
    $('mail-switch-temp').value = c.switchTempLimit || 70;
    renderMailRules(rules, c.alerts || []);
    $('mail-password').value = '';
    $('mail-password').placeholder = c.hasSecret ? 'Секрет сохранён — оставьте пустым' : 'Введите пароль или access token';
    resetMailCertificate();
    mailMode();
  } catch (e) { msg('smtp-msg', e.message, true); }
}

function mailMode() {
  const tls = $('mail-security').value !== 'none';
  if (!tls) {
    $('mail-auth').value = 'none';
    if ($('mail-port').value === '587') $('mail-port').value = '25';
  }
  const noAuth = $('mail-auth').value === 'none';
  $('mail-username').disabled = noAuth;
  $('mail-password').disabled = noAuth;
  $('smtp-certificate').classList.toggle('hidden', !tls);
}

function mailDestination() {
  return {
    host: $('mail-host').value.trim(), port: Number($('mail-port').value),
    security: $('mail-security').value, caFile: $('mail-ca').value.trim()
  };
}

function mailForm() {
  const destination = mailDestination();
  return {
    ...destination, auth: $('mail-auth').value, username: $('mail-username').value.trim(),
    password: $('mail-password').value, from: $('mail-from').value.trim(),
    recipients: $('mail-recipients').value.trim(),
    certSha256: destination.security === 'none' ? '' : $('mail-cert-sha').value.trim(),
    alerts: [...$('mail-alert-rules').querySelectorAll('input:checked')].map(input => input.value),
    serverTempLimit: Number($('mail-server-temp').value),
    switchTempLimit: Number($('mail-switch-temp').value)
  };
}

function onMailDestinationChanged() {
  $('mail-cert-sha').value = '';
  resetMailCertificate();
}

$('mail-cert-fetch').addEventListener('click', async () => {
  if (!$('mail-host').reportValidity() || !$('mail-port').reportValidity()) return;
  resetMailCertificate();
  const request = mailCertificateRequest;
  const button = $('mail-cert-fetch');
  button.disabled = true;
  msg('smtp-msg', 'Получаем сертификат SMTP…');
  try {
    const certificate = await api('/api/settings/mail/certificate', {
      method: 'POST', body: JSON.stringify(mailDestination())
    });
    if (request !== mailCertificateRequest) return;
    const preview = $('mail-cert-preview');
    detailRow(preview, 'Сертификат', certificate.subject || '—');
    detailRow(preview, 'Издатель', certificate.issuer || '—');
    detailRow(preview, 'Действует до', new Date(certificate.notAfter).toLocaleString('ru-RU'));
    detailRow(preview, 'SHA‑256', certificate.sha256.toUpperCase());
    if (certificate.trusted) {
      preview.append(makeText('p', 'Цепочка сертификатов проверена.'));
    } else if (certificate.canPin) {
      preview.append(makeText('p', 'Сверьте SHA‑256 с отпечатком на почтовом сервере перед сохранением.', 'muted'),
        action('Использовать отпечаток', () => {
          $('mail-cert-sha').value = certificate.sha256;
          msg('smtp-msg', 'Отпечаток добавлен в форму. Сохраните настройки для дальнейших отправок.');
        }, 'secondary small'));
    } else {
      preview.append(makeText('p', certificate.problem || 'Сертификат не подходит для этого сервера.'));
    }
    preview.classList.remove('hidden');
    msg('smtp-msg', '');
  } catch (e) {
    if (request === mailCertificateRequest) msg('smtp-msg', e.message, true);
  } finally {
    if (request === mailCertificateRequest) button.disabled = false;
  }
});

$('login-form').addEventListener('submit',async e=>{e.preventDefault();msg('login-msg','Выполняется вход...');try{const result=await api('/api/login',{method:'POST',body:JSON.stringify({username:$('login-user').value,password:$('login-pass').value})});$('login-pass').value='';msg('login-msg','');showShell(result.user)}catch(err){msg('login-msg',err.message,true)}});
$('logout').addEventListener('click',async()=>{try{await api('/api/logout',{method:'POST'})}finally{showAuth()}});
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>goto(b.dataset.page)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>goto(b.dataset.goto)));
$('menu-toggle').addEventListener('click',()=>document.querySelector('.sidebar').classList.toggle('open'));
$('alert-refresh').addEventListener('click', () => loadMonitoring());
window.addEventListener('hashchange', showRoute);
function showSettings(name) {
  const allowed = isAdmin() ? ['smtp', 'telegram', 'syslog', 'users', 'account'] : ['account'];
  const tab = allowed.includes(name) ? name : allowed[0];
  document.querySelectorAll('[data-tab]').forEach(button => {
    const active = button.dataset.tab === tab;
    button.classList.toggle('hidden', !allowed.includes(button.dataset.tab));
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    $(button.dataset.tab + '-settings').classList.toggle('hidden', !active);
  });
  if (tab === 'smtp') loadMail();
  if (tab === 'telegram') loadTelegram();
  if (tab === 'syslog') loadSyslogSettings();
  if (tab === 'users') loadAccounts();
}

document.querySelectorAll('[data-tab]').forEach(button =>
  button.addEventListener('click', () => goto('settings', button.dataset.tab)));
$('mail-auth').addEventListener('change', mailMode);
$('mail-host').addEventListener('input', onMailDestinationChanged);
$('mail-port').addEventListener('input', onMailDestinationChanged);
$('mail-ca').addEventListener('input', resetMailCertificate);
$('mail-security').addEventListener('change', () => {
  if ($('mail-security').value === 'tls' && $('mail-port').value === '587') $('mail-port').value = 465;
  if ($('mail-security').value === 'starttls' && $('mail-port').value === '465') $('mail-port').value = 587;
  onMailDestinationChanged();
  mailMode();
});
$('smtp-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await api('/api/settings/mail', {method: 'PUT', body: JSON.stringify(mailForm())});
    msg('smtp-msg', 'Настройки сохранены.');
    await loadMail();
  } catch (err) { msg('smtp-msg', err.message, true); }
});
async function sendTest(endpoint) {
  if (!$('smtp-form').reportValidity()) return;
  const buttons = [$('test-email'), $('test-alert')];
  buttons.forEach(button => button.disabled = true);
  msg('smtp-msg', 'Отправляем письмо…');
  try {
    await api(endpoint, {method: 'POST', body: JSON.stringify(mailForm())});
    msg('smtp-msg', 'Письмо успешно отправлено. Проверьте входящие и папку «Спам».');
  } catch (e) {
    msg('smtp-msg', e.message, true);
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}
$('test-email').addEventListener('click', () => sendTest('/api/settings/mail/test'));
$('test-alert').addEventListener('click', () => sendTest('/api/alerts/test'));
async function loadTelegram() {
  try {
    const [c, rules] = await Promise.all([api('/api/settings/telegram'), api('/api/settings/mail/events')]);
    $('telegram-enabled').checked = c.enabled;
    $('telegram-chat').value = c.chatId || '';
    $('telegram-topic').value = c.topicId || '';
    $('telegram-token').value = '';
    $('telegram-token').placeholder = c.hasToken ? 'Токен сохранён — оставьте пустым' : 'Введите токен от BotFather';
    $('telegram-server-temp').value = c.serverTempLimit || 80;
    $('telegram-switch-temp').value = c.switchTempLimit || 70;
    renderMailRules(rules, c.alerts || [], 'telegram-alert-rules');
    $('telegram-chats').replaceChildren();
    $('telegram-chats').classList.add('hidden');
  } catch (e) { msg('telegram-msg', e.message, true); }
}
function telegramForm() {
  return {enabled: $('telegram-enabled').checked, token: $('telegram-token').value.trim(),
    chatId: $('telegram-chat').value.trim(), topicId: Number($('telegram-topic').value || 0),
    alerts: [...$('telegram-alert-rules').querySelectorAll('input:checked')].map(i => i.value),
    serverTempLimit: Number($('telegram-server-temp').value), switchTempLimit: Number($('telegram-switch-temp').value)};
}
$('telegram-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await api('/api/settings/telegram', {method: 'PUT', body: JSON.stringify(telegramForm())});
    msg('telegram-msg', 'Настройки сохранены.');
    await loadTelegram();
  } catch (e) { msg('telegram-msg', e.message, true); }
});
$('telegram-test').addEventListener('click', async () => {
  if (!$('telegram-form').reportValidity()) return;
  const b = $('telegram-test'); b.disabled = true;
  msg('telegram-msg', 'Отправляем сообщение…');
  try {
    await api('/api/settings/telegram/test', {method: 'POST', body: JSON.stringify(telegramForm())});
    msg('telegram-msg', 'Тестовое сообщение отправлено.');
  } catch (e) { msg('telegram-msg', e.message, true); }
  finally { b.disabled = false; }
});
$('telegram-discover').addEventListener('click', async () => {
  const b = $('telegram-discover'), select = $('telegram-chats');
  b.disabled = true; select.replaceChildren(); select.classList.add('hidden');
  msg('telegram-msg', 'Получаем список чатов…');
  try {
    const chats = await api('/api/settings/telegram/chats', {method: 'POST', body: JSON.stringify({token: $('telegram-token').value.trim()})});
    const placeholder = makeText('option', 'Выберите чат'); placeholder.value = ''; select.append(placeholder);
    for (const chat of chats) {
      const option = makeText('option', chat.id + ' — ' + (chat.title || chat.type)); option.value = chat.id; select.append(option);
    }
    select.classList.toggle('hidden', !chats.length);
    msg('telegram-msg', chats.length ? 'Выберите чат из списка.' : 'Чаты не найдены. Отправьте боту /start и повторите поиск.');
  } catch (e) { msg('telegram-msg', e.message, true); }
  finally { b.disabled = false; }
});
$('telegram-chats').addEventListener('change', () => {
  if ($('telegram-chats').value) $('telegram-chat').value = $('telegram-chats').value;
});
$('password-form').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/account/password',{method:'POST',body:JSON.stringify({old:$('old-password').value,new:$('new-password').value})});$('old-password').value='';$('new-password').value='';msg('password-msg','Пароль изменён, войдите заново.');showAuth()}catch(err){msg('password-msg',err.message,true)}});


const panelAddress=document.getElementById('panel-address');if(panelAddress)panelAddress.textContent=window.location.host;


// Agent-backed system cards: no placeholders and no health claims without measurements.
let systemsCache=[];
const systemsLayoutModes=['large','standard','compact','list'];
let systemsLayout='large';
try { const stored=localStorage.getItem('storavix.systems.layout'); if (systemsLayoutModes.includes(stored)) systemsLayout=stored; } catch (_) {}
$('systems-layout').value=systemsLayout;
const fmtPercent=x=>typeof x==='number'?x.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'—';
const fmtRate=x=>typeof x!=='number'?'—':x>=1048576?(x/1048576).toLocaleString('ru-RU',{maximumFractionDigits:2})+' MB/s':x>=1024?(x/1024).toLocaleString('ru-RU',{maximumFractionDigits:1})+' KB/s':x.toLocaleString('ru-RU',{maximumFractionDigits:0})+' B/s';
const fmtUptime=x=>typeof x!=='number'?'—':x>=86400?Math.floor(x/86400)+' дн.':x>=3600?Math.floor(x/3600)+' ч.':Math.floor(x/60)+' мин.';
function metricRow(icon,title,val,pct,warning=75){const row=document.createElement('div');row.className='system-metric';const ic=document.createElement('span');ic.className='system-icon';ic.replaceChildren(makeIcon(icon));const titleNode=document.createElement('span');titleNode.className='system-label';titleNode.textContent=title;const value=document.createElement('strong');value.className='system-value';value.textContent=val;value.title=val;row.append(ic,titleNode,value);if(pct!==undefined){const bar=document.createElement('div');bar.className='system-bar';const fill=document.createElement('span');fill.className=pct>=warning?'system-fill warning':'system-fill';fill.style.width=(typeof pct==='number'?Math.max(0,Math.min(pct,100)):0)+'%';bar.append(fill);row.append(bar)}return row}
const systemStates = {
  online: 'Онлайн', warn: 'RAID: внимание', critical: 'RAID: критическое',
  stale: 'Данные устарели', offline: 'Нет связи с агентом'
};

function osDisplay(report) {
  const name = report.osName || ({windows: 'Windows', linux: 'Linux'}[report.os] || report.os || '—');
  // Remove repetitive publisher and "Windows Server" prefixes in compact
  // device cards; preserve version and edition (2019 Datacenter, etc.).
  if (report.os === 'windows' || /^(?:Microsoft|Майкрософт|WinS|Windows Server)/i.test(name)) {
    return name.replace(/^(?:(?:Microsoft|Майкрософт)\s+)+/i, '')
      .replace(/^(?:Windows\s+Server|WinS)\s*/i, '').trim() || 'Windows';
  }
  return name;
}

function stateFor(report) {
  const age = Date.now() - Date.parse(report.receivedAt);
  if (age > 10 * 60 * 1000) return 'offline';
  if (age > 2 * 60 * 1000) return 'stale';
  const storage = report.storage;
  const health = mostSevereStorageStatus('active', [
    ...(report.arrays || []), ...(storage?.drives || []), ...(storage?.controllers || [])
  ]);
  if (health === 'inactive' || bmcHealth(report) === 'critical') return 'critical';
  if (storageIssueRank(health) || storage?.sources?.some(source => ['error', 'partial'].includes(source.status)) || bmcHealth(report) === 'warning') return 'warn';
  return 'online';
}

function makeSystemCard(r) {
  const status = stateFor(r);
  const card = document.createElement('a');
  card.className = 'system-card';
  card.href = '#server/' + r.id;
  card.setAttribute('aria-label', 'Подробнее о сервере ' + r.hostname);
  const head = document.createElement('div');
  head.className = 'system-head';
  head.append(makeText('i', '', 'system-dot ' + status), makeText('b', r.hostname),
    makeText('span', systemStates[status], 'system-state state-text ' + status));
  const metrics = document.createElement('div');
  metrics.className = 'system-metrics';
  metrics.append(metricRow('cpu', 'ЦП:', fmtPercent(r.cpuPercent), r.cpuPercent),
    metricRow('memory', 'Память:', fmtPercent(r.memoryPercent), r.memoryPercent),
    metricRow('drive', 'Диск:', fmtPercent(r.diskPercent), r.diskPercent, 90),
    metricRow('network', 'Сеть:', fmtRate(r.networkBytesPerSec)),
    metricRow('clock', 'Время работы:', fmtUptime(r.uptimeSeconds)),
    metricRow('drive', 'RAID:', fmtArrayCount(r)),
    metricRow('servers', 'ОС:', osDisplay(r)),
    metricRow('radio', 'Агент:', r.version || '—'));
  card.append(head, metrics);
  return card;
}
function renderSystems(){const grid=$('systems-grid');const f=$('systems-filter').value.trim().toLowerCase();const systems=systemsCache.filter(x=>x.hostname.toLowerCase().includes(f)||osDisplay(x).toLowerCase().includes(f) || (x.os || '').toLowerCase().includes(f));grid.classList.remove('large-layout','standard-layout','compact-layout','list-layout');grid.classList.add(systemsLayout+'-layout');grid.replaceChildren(...systems.map(makeSystemCard));$('systems-empty').classList.toggle('hidden',systemsCache.length!==0);if(systemsCache.length&&!systems.length){const none=document.createElement('p');none.className='systems-note';none.textContent='По фильтру ничего не найдено.';grid.append(none)}}
let systemsPending = -1;
async function loadSystems() {
  const epoch = sessionEpoch;
  if (systemsPending === epoch) return;
  systemsPending = epoch;
  try {
    systemsCache = await api('/api/agents');
    renderSystems();
    renderStorage();
  } catch (e) {
    if (epoch !== sessionEpoch) return;
    const root = currentRoute.page === 'servers' ? $('systems-grid') : $('storage-servers');
    root.replaceChildren(makeText('p', e.message, 'systems-note'));
  } finally {
    if (systemsPending === epoch) systemsPending = -1;
  }
}

let serverRequest = 0;
async function loadServer(id, first = false) {
  const request = ++serverRequest;
  const content = $('detail-content');
  if (first) content.replaceChildren(makeText('p', 'Загружаем данные сервера…', 'muted'));
  try {
    const report = await api('/api/agents/' + encodeURIComponent(id));
    if (isAdmin() && report.os === 'windows' && report.storage?.drives?.length) {
      try {
        const state = await api('/api/agents/' + encodeURIComponent(id) + '/locate');
        const drive = report.storage.drives.find(d => d.controller === state.controller && d.slot === state.slot && d.serial === state.serial);
        if (drive && state.id) locateStatus.set(locateKey(report, drive), state);
      } catch (_) { /* Older server or lost status; inventory still renders. */ }
    }
    if (currentRoute.page === 'server' && currentRoute.id === id && request === serverRequest) {
      if (!content.querySelector('button:disabled')) renderServer(report);
    }
  } catch (e) {
    if (request === serverRequest && currentRoute.page === 'server' && currentRoute.id === id) {
      content.replaceChildren(makeText('p', e.message, 'muted'));
    }
  }
}

function bmcFresh(report) {
  const age = Date.now() - Date.parse(report.bmc?.collectedAt);
  return Number.isFinite(age) && age >= -60000 && age <= 5*60000 && Date.now()-Date.parse(report.receivedAt) <= 120000;
}
function bmcHealth(report) {
  if (!bmcFresh(report)) return 'unknown';
  const sensors = report.bmc?.sensors || [];
  if (sensors.some(s => s.health === 'critical')) return 'critical';
  if (sensors.some(s => s.health === 'warning')) return 'warning';
  return sensors.length && sensors.every(s => s.health === 'ok') ? 'ok' : 'unknown';
}
function bmcSection(report) {
  if (!report.bmc) return null;
  const b = report.bmc;
  const section = makeSection('Аппаратное состояние · BMC / IPMI');
  const fresh = bmcFresh(report);
  const statuses = {ok:['В норме','green'],warning:['Внимание','storage-warning'],critical:['Критическое','storage-failed'],unknown:['Неизвестно','grey']};
  const source = {'wmi-ipmi':'Microsoft IPMI / WMI','ipmitool':'IPMI / ipmitool'}[b.source] || b.source;
  detailRow(section,'Источник',source);
  detailRow(section,'Последний опрос',new Date(b.collectedAt).toLocaleString('ru-RU'));
  const summary = {ok:'Данные получены',partial:'Частичные данные',unavailable:'BMC недоступен',error:'Ошибка опроса'}[b.status] || 'Неизвестно';
  if (!fresh || b.status !== 'ok') section.append(makeText('p',!fresh ? 'Данные BMC устарели' : summary,'muted'));
  if (b.detail) section.append(makeText('p',b.detail,'muted'));
  if (!b.sensors?.length) return section;
  const groups = {temperature:'Температуры',fan:'Вентиляторы',voltage:'Напряжения',current:'Ток',power:'Питание и мощность',memory:'Оперативная память',processor:'Процессоры',chassis:'Корпус',other:'Другие датчики'};
  for (const [kind,label] of Object.entries(groups)) {
    const sensors = b.sensors.filter(s => s.kind === kind);
    if (!sensors.length) continue;
    section.append(makeText('h4',label));
    section.append(dataTable(['Датчик','Значение','Состояние','Данные BMC'],sensors.map(s => {
      const [caption,color] = fresh ? (statuses[s.health] || statuses.unknown) : ['Устарело','grey'];
      const value = Number.isFinite(s.value) ? s.value.toLocaleString('ru-RU',{maximumFractionDigits:4}) + (s.unit ? ' '+s.unit : '') : '—';
      return [s.name,value,makeText('span',caption,'tag '+color),s.detail || '—'];
    })));
  }
  return section;
}
function fmtTemperature(value) {
  return value.toLocaleString('ru-RU', {maximumFractionDigits: 1}) + ' °C';
}

function renderServer(r) {
  setPageTitle(r.hostname);
  const d = $('detail-content');
  const open = new Set([...d.querySelectorAll('details[open]')].map(node => node.dataset.storageKey));
  const state = stateFor(r);
  const metrics = makeSection('Телеметрия');
  const tiles = document.createElement('div');
  tiles.className = 'server-tiles';
  for (const [key, value] of [
    ['ЦП', fmtPercent(r.cpuPercent)], ['Память', fmtPercent(r.memoryPercent)],
    ['Системный том', fmtPercent(r.diskPercent)], ['Сеть · приём и передача', fmtRate(r.networkBytesPerSec)]
  ]) {
    const tile = document.createElement('div');
    tile.append(makeText('span', key, 'muted'), makeText('strong', value));
    tiles.append(tile);
  }
  metrics.append(tiles);
  detailRow(metrics, 'Состояние', systemStates[state], 'state-text ' + state);
  for (const [key, value] of [
    ['Операционная система', osDisplay(r)], ['Последний отчёт', new Date(r.receivedAt).toLocaleString('ru-RU')],
    ['Описание процессора', r.cpuModel || null],
    ['Физические ядра ЦП', r.cpuCores || null],
    ['Логические процессоры', r.cpuThreads || null],
    ['Температура', r.temperature != null ? fmtTemperature(r.temperature) : null],
    ['Оперативная память', r.memoryBytes ? fmtBytes(r.memoryBytes) : null],
    ['Доступно памяти', r.memoryAvailable != null ? fmtBytes(r.memoryAvailable) : null],
    ['Средняя нагрузка (1, 5, 15 мин.)', r.loadAverage?.length === 3 ? r.loadAverage.join(' / ') : null],
    ['Время работы', fmtUptime(r.uptimeSeconds)], ['Версия агента', r.version], ['ID агента', r.id]
  ]) {
    if (value != null) detailRow(metrics, key, value);
  }
  const diagnostics = makeSection('Агент · диагностика и качество данных');
  if (r.diagnostics) {
    const diag = r.diagnostics;
    for (const [key,value] of [
      ['Последнее измерение', diag.sampleCollectedAt ? new Date(diag.sampleCollectedAt).toLocaleString('ru-RU') : '—'],
      ['Возраст метрик', diag.sampleAgeSeconds != null ? diag.sampleAgeSeconds + ' с' : '—'],
      ['Продолжительность опроса ОС', diag.sampleDurationMs != null ? diag.sampleDurationMs + ' мс' : '—'],
      ['Время работы агента', fmtUptime(diag.agentUptimeSeconds)],
      ['Период отправки', diag.reportIntervalSeconds + ' с'],
      ['Ошибки отправки подряд', diag.sendFailures],
      ['Длительность предыдущего HTTP-запроса', diag.lastSendDurationMs != null ? diag.lastSendDurationMs + ' мс' : '—']
    ]) detailRow(diagnostics,key,value);
  } else {
    diagnostics.append(makeText('p',
      'Подробная диагностика появится после обновления агента до версии 0.2.23 или новее.', 'muted'));
  }
  const receivedAge = Math.max(0, Math.round((Date.now()-Date.parse(r.receivedAt))/1000));
  detailRow(diagnostics, 'Возраст последнего принятого отчёта', receivedAge + ' с');
  const files = makeSection('Файловые системы');
  if (r.volumes?.length) {
    files.append(dataTable(
      ['Том', 'Тип', 'Объём', 'Свободно', 'Занято'],
      r.volumes.map(v => [v.name, v.filesystem || '—', fmtBytes(v.sizeBytes), fmtBytes(v.availableBytes),
        v.sizeBytes ? fmtPercent(100 * (1 - v.availableBytes / v.sizeBytes)) : '—'])
    ));
  } else files.append(makeText('p', 'Агент не передал сведения о томах.', 'muted'));
  const storage = makeSection('RAID и физические диски');
  storage.append(storageInventory(r, open));
  const actions = document.createElement('div');
  actions.className = 'detail-actions';
  const remove = makeText('button', 'Удалить устройство', 'danger-button');
  remove.type = 'button';
  remove.addEventListener('click', async () => {
    if (!confirm('Удалить «' + r.hostname + '» из мониторинга? Для повторного подключения потребуется новый ID агента.')) return;
    remove.disabled = true;
    try {
      await api('/api/agents/' + encodeURIComponent(r.id), {method: 'DELETE'});
      goto('servers');
    } catch (error) {
      alert(error.message);
      remove.disabled = false;
    }
  });
  if (isAdmin()) actions.append(remove);
  const bmc = bmcSection(r);
  d.replaceChildren(metrics, ...(bmc ? [bmc] : []), diagnostics, files, storage, actions);
}

function makeSection(title) {
  const section = document.createElement('section');
  section.className = 'panel';
  section.append(makeText('h2', title));
  return section;
}

$('systems-filter').addEventListener('input', renderSystems);
$('systems-layout').addEventListener('change', () => {
  const selected = $('systems-layout').value;
  if (!systemsLayoutModes.includes(selected)) return;
  systemsLayout = selected;
  try { localStorage.setItem('storavix.systems.layout', selected); } catch (_) {}
  renderSystems();
});
$('systems-refresh').addEventListener('click', loadSystems);
$('server-refresh').addEventListener('click', () => loadServer(currentRoute.id));

function fmtArrayCount(report) {
  if (report.arrays?.length) return String(report.arrays.length);
  if (report.storage?.sources?.some(source => source.name === 'raid-os')) return '—';
  return report.storage?.sources?.some(source => source.status === 'ok') ? '0' : '—';
}

const storageStates = {
  active: ['В норме', 'green'], degraded: ['Деградация', 'storage-warning'],
  rebuilding: ['Восстановление', 'storage-warning'], inactive: ['Недоступно', 'storage-failed'],
  unknown: ['Неизвестно', 'grey'], stale: ['Данные устарели', 'grey']
};
const storageSources = {
  'linux-md': 'Linux MD', 'windows-spaces': 'Storage Spaces',
  'linux-raid-hardware': 'Аппаратный RAID Linux', 'raid-os': 'Контроллеры по данным ОС', 'storcli-perccli': 'StorCLI / PercCLI',
  storcli: 'StorCLI', storcli2: 'StorCLI2', perccli: 'PercCLI', perccli2: 'PercCLI2',
  ssacli: 'HPE SSA CLI', 'inventory-limit': 'Лимит инвентаризации'
};
const storageSourceStates = {
  ok: 'опрошен', partial: 'частичные данные', error: 'ошибка опроса', unavailable: 'недоступен'
};
function makeText(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function fmtBytes(amount) {
  if (typeof amount !== 'number') return '—';
  const units = ['Б', 'КиБ', 'МиБ', 'ГиБ', 'ТиБ', 'ПиБ', 'ЭиБ'];
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit++;
  }
  return amount.toLocaleString('ru-RU', {maximumFractionDigits: 2}) + ' ' + units[unit];
}

function healthTag(status, caption) {
  const [label, color] = storageStates[status] || storageStates.unknown;
  return makeText('span', caption || label, 'tag ' + color);
}

function storageIssueRank(status) {
  return {inactive: 3, degraded: 2, rebuilding: 1}[status] || 0;
}

function mostSevereStorageStatus(initial, items) {
  return items.reduce((status, item) => storageIssueRank(item.status) > storageIssueRank(status) ? item.status : status, initial);
}

function storageSummaryTag(native, effective, affected) {
  const propagated = storageIssueRank(effective) > storageIssueRank(native);
  const label = propagated ? (effective === 'inactive' ? 'Критическое' : 'Внимание') + ' · ' + affected : '';
  return healthTag(effective, label);
}

function detailRow(parent, label, value, valueClass) {
  const row = document.createElement('div');
  row.className = 'detail-row';
  row.append(makeText('span', label), makeText('strong', value, valueClass));
  parent.append(row);
}

function dataTable(columns, rows) {
  const wrap = document.createElement('div');
  wrap.className = 'storage-table-wrap';
  const table = document.createElement('table');
  table.className = 'storage-table';
  const headers = table.createTHead().insertRow();
  for (const column of columns) {
    const header = makeText('th', column);
    header.scope = 'col';
    headers.append(header);
  }

  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value ?? '—';
    }
  }
  wrap.append(table);
  return wrap;
}

const locateStatus = new Map();
function locateKey(report, drive) { return JSON.stringify([report.id, drive.id, drive.serial]); }
function locateCell(report, drive) {
  const box = document.createElement('div');
  const controller = (report.storage?.controllers || []).find(c => c.id === drive.controller);
  const supported = report.os === 'windows' && ['storcli', 'perccli', 'storcli2', 'perccli2'].includes(controller?.source) &&
    /^mega:\/c\d+$/.test(drive.controller) && /^\d*:\d+$/.test(drive.slot || '') && !!drive.serial;
  if (!isAdmin()) return makeText('span', '—', 'muted');
  if (!supported) return makeText('small', 'Недоступно: нет точного адреса/SN или поддерживаемого CLI', 'muted');
  const key = locateKey(report, drive);
  const status = locateStatus.get(key);
  const active = ['queued', 'running'].includes(status?.status);
  const start = makeText('button', 'Locate', 'secondary small');
  const stop = makeText('button', 'Stop Locate', 'secondary small');
  start.type = stop.type = 'button';
  start.disabled = stop.disabled = active;
  const note = makeText('small', status?.message || '', 'storage-cell-note');
  note.setAttribute('role','status');
  const perform = async action => {
    if (active || !isAdmin()) return;
    if (action === 'start' && !window.confirm('Включить индикатор диска на ' + report.hostname + '\n' + drive.controller + ' · слот ' + drive.slot + '\nS/N: ' + drive.serial + '\nСверьте физический диск перед извлечением.')) return;
    const epoch = sessionEpoch;
    start.disabled = stop.disabled = true;
    const path = '/api/agents/' + encodeURIComponent(report.id) + '/locate';
    try {
      let state = await api(path, {method:'POST',body:JSON.stringify({driveId:drive.id,serial:drive.serial,action})});
      if (epoch !== sessionEpoch) return;
      locateStatus.set(key, state);
      note.textContent = state.message;
      for (let i=0; i<40 && ['queued','running'].includes(state.status); i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (epoch !== sessionEpoch) return;
        state = await api(path);
        if (state.id !== locateStatus.get(key)?.id) throw new Error('Команда заменена. Проверьте индикатор физически.');
        locateStatus.set(key,state);
        note.textContent = state.message;
      }
    } catch(e) {
      if (epoch !== sessionEpoch) return;
      locateStatus.set(key,{status:'unknown',message:e.message});
      note.textContent = e.message;
    } finally {
      if (epoch === sessionEpoch) {
        start.disabled = stop.disabled = false;
        if (currentRoute.page === 'server' && currentRoute.id === report.id) loadServer(report.id);
      }
    }
  };
  start.addEventListener('click',()=>perform('start'));
  stop.addEventListener('click',()=>perform('stop'));
  box.append(start,stop,note);
  return box;
}
function fullDriveState(raw) {
  return ({onln:'Online',online:'Online',rbld:'Rebuild',rebuild:'Rebuild',rebuilding:'Rebuild',offln:'Offline',ofln:'Offline',offline:'Offline',ugood:'Unconfigured Good',ubad:'Unconfigured Bad',ghs:'Global Hot Spare',dhs:'Dedicated Hot Spare',msng:'Missing',dgrd:'Degraded',optl:'Optimal',pdgd:'Partially Degraded',ubunsp:'Unconfigured Unsupported',jbod:'JBOD',cprd:'Copyback'})[(raw || '').trim().toLowerCase()] || raw || '';
}
function rebuildDetails(d) {
  const block = document.createElement('div');
  block.className = 'rebuild-detail';
  const status = d.rebuildStatus || 'Rebuild';
  block.append(makeText('small', 'Состояние: ' + status, 'storage-cell-note'));
  if (Number.isFinite(d.progress) && d.progress >= 0 && d.progress <= 100) {
    const bar = document.createElement('progress');
    bar.className = 'rebuild-progress';
    bar.max = 100;
    bar.value = d.progress;
    bar.setAttribute('aria-label', 'Прогресс восстановления');
    block.append(makeText('small', 'Прогресс: ' + fmtPercent(d.progress), 'storage-cell-note'), bar);
  } else block.append(makeText('small', 'Прогресс: нет данных', 'storage-cell-note'));
  const remaining = d.rebuildRemaining;
  block.append(makeText('small', 'Осталось: ' + (remaining ? remaining.replace(/\bDays?\b/gi,'дн.').replace(/\bHours?\b/gi,'ч.').replace(/\bMinutes?\b/gi,'мин.').replace(/\bSeconds?\b/gi,'с.') : 'контроллер не сообщил'), 'storage-cell-note'));
  return block;
}
function driveTable(drives, report) {
  return dataTable(
    ['Слот / устройство', 'Модель', 'Серийный номер', 'Тип', 'Объём', 'Состояние', 'Идентификация'],
    drives.map(d => {
      const health = document.createElement('div');
      const raw = (d.detail || '').split(' · ');
      const native = fullDriveState(raw[0]);
      const isMega = /^mega:\/c\d+$/.test(d.controller);
      const fallback = {active:'Online',degraded:'Degraded',rebuilding:'Rebuild',inactive:'Unavailable',unknown:'Unknown',stale:'Stale'}[d.status] || 'Unknown';
      health.append(healthTag(d.status, isMega && native ? native : fallback));
      if (isMega && raw.length > 1) health.append(makeText('small', raw.slice(1).join(' · '), 'storage-cell-note'));
      else if (!isMega && d.detail) health.append(makeText('small', d.detail, 'storage-cell-note'));
      if (isMega && d.status === 'degraded' && native !== 'Degraded') health.append(makeText('small', 'Degraded', 'storage-cell-note'));
      if (d.status === 'rebuilding') health.append(rebuildDetails(d));
      else if (d.progress != null) health.append(makeText('small', fmtPercent(d.progress), 'storage-cell-note'));
      if (d.temperature != null) health.append(makeText('small', d.temperature + ' °C', 'storage-cell-note'));
      const model = document.createElement('div');
      model.append(makeText('span', d.model || '—'));
      if (d.firmware) model.append(makeText('small', 'FW ' + d.firmware, 'storage-cell-note'));
      return [[d.slot, d.device].filter(Boolean).join(' · ') || '—', model, d.serial || '—',
        [d.interface, d.media].filter(Boolean).join(' / ') || '—', d.sizeBytes ? fmtBytes(d.sizeBytes) : '—', health, locateCell(report, d)];
    })
  );
}

function arrayInfo(array, drives, open, report) {
  const card = document.createElement('details');
  card.className = 'storage-array';
  card.dataset.storageKey = JSON.stringify([array.controller, array.group, array.name]);
  card.open = open.has(card.dataset.storageKey);
  const summary = document.createElement('summary');
  const name = [array.name, array.level, array.group].filter(Boolean).join(' · ');
  const members = (array.members || []).map(id => drives.get(id)).filter(Boolean);
  const effective = mostSevereStorageStatus(array.status, members);
  summary.append(makeText('strong', name), storageSummaryTag(array.status, effective, 'диск'));
  card.append(summary);
  const fields = [
    ['Объём', array.sizeBytes ? fmtBytes(array.sizeBytes) : null],
    ['Ожидается дисков', array.expected || null],
    ['Отсутствует дисков', array.missing || null],
    ['Прогресс', array.progress != null ? fmtPercent(array.progress) : null],
    ['Состояние массива по данным источника', array.detail || storageStates[array.status]?.[0]]
  ];
  for (const [key, value] of fields) if (value != null && value !== '') detailRow(card, key, value);
  if (members.length) card.append(driveTable(members, report));
  else card.append(makeText('p', 'Источник не передал состав массива.', 'muted'));
  return card;
}

function storageInventory(report, open = new Set()) {
  const host = document.createElement('div');
  host.className = 'storage-inventory';
  const inventory = report.storage;
  const arrays = report.arrays || [];
  if (Date.now() - Date.parse(report.receivedAt) > 120000) {
    host.append(makeText('p', 'Сервер вне сети. Показаны последние полученные данные.', 'muted'));
  }
  if (inventory) {
    const sources = document.createElement('p');
    sources.className = 'storage-sources';
    const collected = new Date(inventory.collectedAt);
    sources.append(makeText('strong', 'Опрос хранилища ' + collected.toLocaleString('ru-RU')));
    host.append(sources);
  }
  if (fmtArrayCount(report) !== '—' || (inventory?.drives || []).length) {
    host.append(makeText('p', 'Обнаружено массивов: ' + fmtArrayCount(report) +
      (inventory ? ' · Физических дисков: ' + (inventory.drives || []).length : ''), 'muted'));
  }
  const drives = new Map((inventory?.drives || []).map(drive => [drive.id, drive]));
  const controllers = inventory?.controllers || [];
  for (const c of controllers) {
    const block = document.createElement('div');
    block.className = 'storage-controller';
    const header = document.createElement('div');
    header.className = 'storage-controller-head';
    const list = arrays.filter(a => a.controller === c.id);
    const attached = (inventory.drives || []).filter(drive => drive.controller === c.id);
    const effective = mostSevereStorageStatus(c.status, [...list, ...attached]);
    header.append(makeText('h4', c.model || c.id), storageSummaryTag(c.status, effective, 'хранилище'));
    block.append(header);
    const identity = [storageSources[c.source] || c.source, c.serial && ('S/N ' + c.serial),
      c.firmware && ('FW ' + c.firmware), c.detail].filter(Boolean);
    if (identity.length) block.append(makeText('p', identity.join(' · '), 'muted'));
    if (c.source === 'raid-os') block.append(makeText('p', 'Для состояния массивов и списка физических дисков нужна утилита производителя.', 'muted'));
    for (const a of list) block.append(arrayInfo(a, drives, open, report));
    if (attached.length) {
      const physical = document.createElement('details');
      physical.className = 'storage-array';
      physical.dataset.storageKey = c.id;
      physical.open = open.has(c.id);
      physical.append(makeText('summary', 'Все физические диски (' + attached.length + ')'), driveTable(attached, report));
      block.append(physical);
    }
    host.append(block);
  }
  for (const a of arrays.filter(a => !a.controller)) host.append(arrayInfo(a, drives, open, report));
  if (!controllers.length && !arrays.length) {
    const available = inventory?.sources?.some(source => source.status === 'ok');
    const message = !inventory ? 'Ожидание инвентаризации. Проверьте версию агента.' :
      available ? 'Опрошенные источники не обнаружили RAID-массивы.' : 'Нет доступной инвентаризации RAID.';

    host.append(makeText('p', message, 'muted'));
  }
  return host;
}

function renderStorage() {
  const root = $('storage-servers');
  const filter = $('storage-filter').value.toLowerCase().trim();
  const open = new Set([...root.querySelectorAll('details[open]')].map(node => node.dataset.agent || (node.closest('[data-agent]').dataset.agent + '/' + node.dataset.storageKey)));
  const reports = systemsCache.filter(report =>
    [report.hostname, ...(report.storage?.controllers || []).map(c => c.model)].some(value => value.toLowerCase().includes(filter)));
  if (!reports.length) {
    root.replaceChildren(makeText('p', systemsCache.length ? 'По фильтру ничего не найдено.' : 'Нет подключённых серверов.', 'systems-note'));
    return;
  }
  root.replaceChildren(...reports.map(report => {
    const section = document.createElement('details');
    section.className = 'panel storage-host';
    section.dataset.agent = report.id;
    section.open = open.has(report.id) || (reports.length === 1 && !root.children.length);
    const title = document.createElement('summary');
    const status = stateFor(report);
    title.append(makeText('strong', report.hostname), makeText('span', osDisplay(report), 'muted'),
      makeText('span', systemStates[status], 'state-text ' + status));
    title.append(makeText('span', 'Массивы: ' + fmtArrayCount(report), 'tag grey'));
    const prefix = report.id + '/';
    const expanded = [...open].filter(key => key?.startsWith(prefix)).map(key => key.slice(prefix.length));
    section.append(title, storageInventory(report, new Set(expanded)));
    return section;
  }));
}

$('storage-filter').addEventListener('input', renderStorage);
$('storage-refresh').addEventListener('click', loadSystems);
