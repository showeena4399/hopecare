function refreshCustomerDatalist() {
  const dl = document.getElementById('oldCustomerSuggestionsList');
  if (!dl || !db) return;
  dl.innerHTML = db.customers
    .map(c => `<option value="${escapeHtml(c.hn || c.name)}">${sanitizePhone(c.phone)} • ${escapeHtml(c.name)}</option>`)
    .join('');
}

async function quickAssignCustomerHn(idx) {
  if (!db) return;
  const c = db.customers[idx];
  if (!c) return;
  const inputEl = document.getElementById(`quickHnInput-${idx}`);
  const nextHn = normalizeHn(inputEl ? inputEl.value : '');
  if (!nextHn) {
    showToast('กรุณากรอกเลข HN ก่อนบันทึก');
    return;
  }

  c.hn = nextHn;
  for (const bk of db.bookings) {
    if (!bk.hn && ((c.phone && sanitizePhone(bk.phone) === sanitizePhone(c.phone)) || bk.customerName === c.name)) {
      bk.hn = nextHn;
      await updateBookingInSupabase(bk);
    }
  }

  saveLocalDb();
  await upsertCustomerToSupabase(nextHn, c.name, c.phone, c.source, c.note);
  renderAll();
  showToast(`บันทึกเลข HN ${nextHn} ให้ ${c.name} แล้ว`);
}

function renderCustomersTable() {
  const tbody = document.getElementById('customersTableBody');
  if (!tbody || !db) return;

  const q = (document.getElementById('masterCustomerSearch')?.value || '').trim().toLowerCase();
  const qDigits = sanitizePhone(q);
  const navBadge = document.getElementById('navBadgeCount');
  if (navBadge) navBadge.textContent = db.bookings.length;

  const list = db.customers.filter(c => {
    if (!q) return true;
    return (
      (c.hn && c.hn.toLowerCase().includes(q)) ||
      c.name.toLowerCase().includes(q) ||
      (qDigits && sanitizePhone(c.phone).includes(qDigits))
    );
  });

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-purple-400">ไม่พบข้อมูล</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((c, idx) => `
    <tr class="hover:bg-purple-50/50">
      <td class="py-2.5 px-3 font-extrabold text-purple-900">${c.hn ? escapeHtml(c.hn) : `<span class="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">ยังไม่ใส่ HN</span>`}</td>
      <td class="py-2.5 px-3 font-bold text-purple-950 tracking-wide">${sanitizePhone(c.phone)}</td>
      <td class="py-2.5 px-3 font-semibold text-purple-900">${escapeHtml(c.name)}</td>
      <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">${escapeHtml(c.source)}</span></td>
      <td class="py-2.5 px-3">
        <div class="flex items-center gap-1.5">
          <input id="quickHnInput-${idx}" type="text" value="${escapeHtml(c.hn || '')}" placeholder="HN1001" class="w-24 rounded-lg border border-purple-200 px-2 py-1 text-xs font-bold" />
          <button type="button" onclick="quickAssignCustomerHn(${idx})" class="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer">บันทึก</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderStaffAccountsTable() {
  const tbody = document.getElementById('staffAccountsTableBody');
  if (!tbody) return;
  const list = db?.staffAccounts || DEFAULT_STAFF_ACCOUNTS;
  tbody.innerHTML = list.map(acc => `
    <tr class="hover:bg-purple-50/50">
      <td class="py-2.5 px-3 font-extrabold text-purple-950">${escapeHtml(acc.name)}</td>
      <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-900">${escapeHtml(acc.role)}</span></td>
      <td class="py-2.5 px-3 font-mono text-xs text-purple-800">${escapeHtml(acc.code)}</td>
      <td class="py-2.5 px-3">
        <button type="button" onclick="deleteStaffAccount('${acc.id}')" class="text-xs text-rose-600 hover:underline font-semibold cursor-pointer">ลบ</button>
      </td>
    </tr>
  `).join('');
}

async function deleteStaffAccount(id) {
  if (!db) return;
  db.staffAccounts = (db.staffAccounts || []).filter(a => a.id !== id);
  saveLocalDb();
  await deleteStaffAccountInSupabase(id);
  renderStaffAccountsQuickLogin();
  renderStaffAccountsTable();
  showToast('ลบบัญชีแล้ว');
}

window.addEventListener('DOMContentLoaded', async () => {
  if (window.__appPartialsReady) {
    try { await window.__appPartialsReady; } catch (e) {}
  }

  const addStaffForm = document.getElementById('addStaffAccountForm');
  if (addStaffForm) {
    addStaffForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!db) return;
      const name = document.getElementById('newStaffName').value.trim();
      const role = document.getElementById('newStaffRole').value;
      const code = document.getElementById('newStaffCode').value.trim();
      if (!name || !code) return;

      const newAcc = {
        id: 'acc-' + Date.now().toString().slice(-5),
        name,
        role,
        code
      };

      const savedRow = await insertStaffAccountToSupabase(newAcc);
      if (savedRow?.id) newAcc.id = savedRow.id;

      db.staffAccounts.push(newAcc);
      saveLocalDb();
      e.target.reset();
      renderStaffAccountsQuickLogin();
      renderStaffAccountsTable();
      showToast(`เพิ่มบัญชีรายบุคคล ${name} (${role}) แล้ว`);
    });
  }
});