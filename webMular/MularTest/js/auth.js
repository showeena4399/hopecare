function resolveAccountByInput(rawCode) {
  const clean = String(rawCode || '').trim().toLowerCase();
  if (!clean) return null;

  if (clean === ADMIN_SHARED_CODE.toLowerCase()) {
    return {
      role: 'Admin',
      label: 'แอดมิน (รหัสกลาง)',
      code: ADMIN_SHARED_CODE
    };
  }

  const found = (db?.staffAccounts || DEFAULT_STAFF_ACCOUNTS).find(acc =>
    String(acc.code || '').trim().toLowerCase() === clean ||
    String(acc.name || '').trim().toLowerCase() === clean
  );

  if (found) {
    return {
      role: found.role,
      label: `${found.name} (${found.role})`,
      code: found.code
    };
  }

  return null;
}

function renderStaffAccountsQuickLogin() {
  const box = document.getElementById('individualAccountsQuickList');
  if (!box) return;
  const list = (db?.staffAccounts || DEFAULT_STAFF_ACCOUNTS).slice(0, 6);
  box.innerHTML = list.map(acc => `
    <button
      type="button"
      onclick="quickLoginByCode('${escapeHtml(acc.code)}')"
      class="flex items-center justify-between px-3 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-950 text-xs font-bold transition cursor-pointer"
    >
      <span class="truncate">${escapeHtml(acc.name)}</span>
      <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-fuchsia-700 text-white ml-1 shrink-0">${escapeHtml(acc.role)}</span>
    </button>
  `).join('');
}

function openRealtimeModal() {
  const cfg = getRealtimeConfig();
  const urlEl = document.getElementById('rtUrlInput');
  const keyEl = document.getElementById('rtKeyInput');
  const modalEl = document.getElementById('realtimeModal');
  if (urlEl) urlEl.value = cfg.url;
  if (keyEl) keyEl.value = cfg.key;
  if (modalEl) modalEl.classList.remove('hidden');
}

function closeRealtimeModal() {
  const modalEl = document.getElementById('realtimeModal');
  if (modalEl) modalEl.classList.add('hidden');
}

async function saveRealtimeConfig() {
  const url = (document.getElementById('rtUrlInput')?.value || '').trim();
  const key = (document.getElementById('rtKeyInput')?.value || '').trim();
  localStorage.setItem(REALTIME_CFG_KEY, JSON.stringify({ url, key }));
  initSupabaseClient();
  closeRealtimeModal();
  await syncFromCloud(true);
}

function getSessionFromLocation() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#code=')) {
    const raw = decodeURIComponent(hash.slice(6));
    return resolveAccountByInput(raw);
  }
  try {
    const saved = sessionStorage.getItem('mular_clinic_active_code');
    if (saved) return resolveAccountByInput(saved);
  } catch (e) {}
  return null;
}

function setSessionLocation(matched) {
  try {
    sessionStorage.setItem('mular_clinic_active_code', matched.code);
  } catch (e) {}
  window.location.hash = `code=${encodeURIComponent(matched.code)}`;
}

async function authenticateWithCode(codeInput, silentTabReset = false) {
  const matched = resolveAccountByInput(codeInput);
  const errEl = document.getElementById('loginErrorText');

  if (!matched) {
    if (errEl) errEl.classList.remove('hidden');
    return;
  }

  if (errEl) errEl.classList.add('hidden');
  if (!db) loadLocalDb();
  activeSession = matched;
  setSessionLocation(matched);
  if (!silentTabReset) activeMainTab = 'roleTab';

  const loginScreen = document.getElementById('loginScreen');
  const appScreen = document.getElementById('appScreen');
  const isOnLoginPage = Boolean(loginScreen && !appScreen);

  if (isOnLoginPage) {
    window.location.href = `./app.html#code=${encodeURIComponent(matched.code)}`;
    return;
  }

  if (loginScreen) loginScreen.classList.add('hidden');
  if (appScreen) appScreen.classList.remove('hidden');

  const today = getTodayISO();
  const saleDateEl = document.getElementById('saleDate');
  const mgrMonthEl = document.getElementById('mgrMonthFilter');
  if (saleDateEl && !saleDateEl.value) saleDateEl.value = today;
  if (mgrMonthEl && !mgrMonthEl.value) mgrMonthEl.value = today.slice(0, 7);

  const commStartEl = document.getElementById('commStartDate');
  const commEndEl = document.getElementById('commEndDate');
  if (commStartEl && !commStartEl.value) commStartEl.value = getFirstDayOfMonthISO(today);
  if (commEndEl && !commEndEl.value) commEndEl.value = today;

  applyRoleUI();
  renderAll();
  await syncFromCloud(false);
  showToast(`เข้าสู่ระบบ ${matched.label}`);
}

function quickLoginByCode(code) {
  const codeInput = document.getElementById('loginAccessCode');
  if (codeInput) codeInput.value = code;
  authenticateWithCode(code, false);
}

function logoutSystem() {
  activeSession = null;
  try {
    sessionStorage.removeItem('mular_clinic_active_code');
  } catch (e) {}

  const appScreen = document.getElementById('appScreen');
  const loginScreen = document.getElementById('loginScreen');

  if (appScreen && !loginScreen) {
    window.location.href = './index.html';
    return;
  }

  if (appScreen) appScreen.classList.add('hidden');
  if (loginScreen) loginScreen.classList.remove('hidden');
  const codeInput = document.getElementById('loginAccessCode');
  const errEl = document.getElementById('loginErrorText');
  if (codeInput) codeInput.value = '';
  if (errEl) errEl.classList.add('hidden');
}

function applyRoleUI() {
  if (!activeSession) return;
  const r = activeSession.role;
  const isMgrOrCeo = r === 'Manager' || r === 'CEO';
  const roleBadge = document.getElementById('roleBadge');
  const activeUserInfo = document.getElementById('activeUserInfo');
  const navRoleLabel = document.getElementById('navRoleLabel');
  const roleCardTitle = document.getElementById('roleCardTitle');
  const roleCardSub = document.getElementById('roleCardSub');

  if (roleBadge) roleBadge.textContent = r.toUpperCase();
  if (activeUserInfo) activeUserInfo.textContent = `${activeSession.label}`;

  const navLabel = r === 'Admin'
    ? 'ใบจองลูกค้า'
    : (r === 'Sale' ? 'รับชำระ & ใส่เลข HN' : 'ภาพรวมผู้จัดการ / CEO');

  if (navRoleLabel) navRoleLabel.textContent = navLabel;
  if (roleCardTitle) roleCardTitle.textContent = activeSession.label;
  if (roleCardSub) {
    roleCardSub.textContent = isMgrOrCeo
      ? 'ดูภาพรวมและจัดการบัญชีรายบุคคล'
      : 'ซิงก์ข้อมูลเรียลไทม์ผ่าน Supabase';
  }

  switchMainTab(activeMainTab);
}

function setNavButtonActive(btnId, isActive) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (isActive) {
    btn.className = 'w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-purple-700 text-white flex items-center justify-between transition cursor-pointer';
  } else {
    btn.className = 'w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-purple-900 hover:bg-purple-50 flex items-center justify-between transition cursor-pointer';
  }
}

function switchMainTab(tabName) {
  activeMainTab = tabName;
  setNavButtonActive('navMainTab', tabName === 'roleTab');
  setNavButtonActive('navAdminCommTab', tabName === 'adminCommTab');
  setNavButtonActive('navAppointmentsTab', tabName === 'appointmentsTab');
  setNavButtonActive('navCustomersTab', tabName === 'customersTab');
  setNavButtonActive('navAccountsTab', tabName === 'accountsTab');

  const showRole = tabName === 'roleTab' && activeSession;
  const isMgrOrCeo = activeSession && (activeSession.role === 'Manager' || activeSession.role === 'CEO');

  document.getElementById('adminSection')?.classList.toggle('hidden', !(showRole && activeSession.role === 'Admin'));
  document.getElementById('saleSection')?.classList.toggle('hidden', !(showRole && activeSession.role === 'Sale'));
  document.getElementById('managerSection')?.classList.toggle('hidden', !(showRole && isMgrOrCeo));
  document.getElementById('adminCommSection')?.classList.toggle('hidden', tabName !== 'adminCommTab');
  document.getElementById('appointmentsSection')?.classList.toggle('hidden', tabName !== 'appointmentsTab');
  document.getElementById('customersSection')?.classList.toggle('hidden', tabName !== 'customersTab');
  document.getElementById('accountsSection')?.classList.toggle('hidden', tabName !== 'accountsTab');

  if (tabName === 'adminCommTab' && typeof renderAdminCommissionTab === 'function') {
    renderAdminCommissionTab();
  } else if (tabName === 'appointmentsTab' && typeof renderAppointmentsTab === 'function') {
    renderAppointmentsTab();
  } else if (tabName === 'accountsTab' && typeof renderStaffAccountsTable === 'function') {
    renderStaffAccountsTable();
  } else if (tabName === 'roleTab' && isMgrOrCeo && typeof renderManagerView === 'function') {
    renderManagerView(getTodayISO());
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  loadLocalDb();
  initSupabaseClient();

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const codeVal = document.getElementById('loginAccessCode')?.value || '';
      authenticateWithCode(codeVal, false);
    });
  }

  const appScreen = document.getElementById('appScreen');
  if (appScreen) {
    const sessionFromUrl = getSessionFromLocation();
    if (!sessionFromUrl) {
      window.location.href = './index.html';
      return;
    }

    if (typeof populateTimeSlotsPurpleWhite === 'function') populateTimeSlotsPurpleWhite();
    if (typeof initAdminCourseRows === 'function') initAdminCourseRows(['']);
    if (typeof renderSlipsPreview === 'function') renderSlipsPreview('adm');
    if (typeof onAdmCustomerTypeChange === 'function') onAdmCustomerTypeChange();
    if (typeof applyHoldBookingUI === 'function') applyHoldBookingUI();
    if (typeof setCommDefaultMonthToToday === 'function') setCommDefaultMonthToToday(true);

    activeSession = sessionFromUrl;
    const today = getTodayISO();
    const saleDateEl = document.getElementById('saleDate');
    const mgrMonthEl = document.getElementById('mgrMonthFilter');
    const commStartEl = document.getElementById('commStartDate');
    const commEndEl = document.getElementById('commEndDate');

    if (saleDateEl && !saleDateEl.value) saleDateEl.value = today;
    if (mgrMonthEl && !mgrMonthEl.value) mgrMonthEl.value = today.slice(0, 7);
    if (commStartEl && !commStartEl.value) commStartEl.value = getFirstDayOfMonthISO(today);
    if (commEndEl && !commEndEl.value) commEndEl.value = today;

    applyRoleUI();
    renderAll();
  }

  await syncFromCloud(false);
});