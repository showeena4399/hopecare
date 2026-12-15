function addAdminMember() {
  const input = document.getElementById('newAdminNameInput');
  const name = (input?.value || '').trim();
  if (!name || !db) return;
  if (!db.admins.includes(name)) {
    db.admins.push(name);
  }
  input.value = '';
  saveLocalDb();
  renderAll();
  showToast(`เพิ่มแอดมิน ${name} แล้ว`);
}

function setCommDefaultMonthToToday(silent = false) {
  const today = getTodayISO();
  const startEl = document.getElementById('commStartDate');
  const endEl = document.getElementById('commEndDate');
  if (startEl) startEl.value = getFirstDayOfMonthISO(today);
  if (endEl) endEl.value = today;
  if (!silent) renderAdminCommissionTab();
}

function setCommTodayOnly() {
  const today = getTodayISO();
  const startEl = document.getElementById('commStartDate');
  const endEl = document.getElementById('commEndDate');
  if (startEl) startEl.value = today;
  if (endEl) endEl.value = today;
  renderAdminCommissionTab();
}

function onCommDateRangeChange(changedField = 'start') {
  const startEl = document.getElementById('commStartDate');
  const endEl = document.getElementById('commEndDate');
  if (startEl && endEl && startEl.value && endEl.value && startEl.value > endEl.value) {
    if (changedField === 'end') startEl.value = endEl.value;
    else endEl.value = startEl.value;
  }
  renderAdminCommissionTab();
}

function computeAdminCommissionMapByRange(startDate = '', endDate = '') {
  const stats = {};
  (db?.admins || DEFAULT_ADMINS).forEach(adm => {
    stats[adm] = { bills: 0, oldBills: 0, newBills: 0, commission: 0, bookingAmount: 0 };
  });

  (db?.bookings || []).forEach(b => {
    const adm = b.adminName || 'sho';
    if (!stats[adm]) {
      stats[adm] = { bills: 0, oldBills: 0, newBills: 0, commission: 0, bookingAmount: 0 };
    }
    const refDate = getBookingRecordDate(b);
    const matchStart = !startDate || (refDate && refDate >= startDate);
    const matchEnd = !endDate || (refDate && refDate <= endDate);
    if (matchStart && matchEnd && !b.isCourseUse) {
      const bills = Number(b.billsCount || 0);
      stats[adm].bills += bills;
      if (b.customerType === 'ลูกค้าใหม่') stats[adm].newBills += bills;
      else stats[adm].oldBills += bills;
      stats[adm].commission += bills * ADMIN_BILL_COMMISSION_RATE;
      stats[adm].bookingAmount += Number(b.amount || 0);
    }
  });

  return stats;
}

function computeAdminCommissionMap(dateFilter = '', monthFilter = '') {
  const stats = {};
  (db?.admins || DEFAULT_ADMINS).forEach(adm => {
    stats[adm] = { bills: 0, oldBills: 0, newBills: 0, commission: 0, bookingAmount: 0 };
  });

  (db?.bookings || []).forEach(b => {
    const adm = b.adminName || 'sho';
    if (!stats[adm]) {
      stats[adm] = { bills: 0, oldBills: 0, newBills: 0, commission: 0, bookingAmount: 0 };
    }
    const refDate = getBookingRecordDate(b);
    const matchDate = !dateFilter || refDate === dateFilter;
    const matchMonth = !monthFilter || refDate.startsWith(monthFilter);
    if (matchDate && matchMonth && !b.isCourseUse) {
      const bills = Number(b.billsCount || 0);
      stats[adm].bills += bills;
      if (b.customerType === 'ลูกค้าใหม่') stats[adm].newBills += bills;
      else stats[adm].oldBills += bills;
      stats[adm].commission += bills * ADMIN_BILL_COMMISSION_RATE;
      stats[adm].bookingAmount += Number(b.amount || 0);
    }
  });

  return stats;
}

function renderAdminCommissionTab() {
  const tbody = document.getElementById('adminCommissionTableBody');
  const tfoot = document.getElementById('adminCommissionTableFoot');
  if (!tbody || !tfoot) return;

  const today = getTodayISO();
  const startEl = document.getElementById('commStartDate');
  const endEl = document.getElementById('commEndDate');

  if (startEl && !startEl.value) startEl.value = getFirstDayOfMonthISO(today);
  if (endEl && !endEl.value) endEl.value = today;

  const startDate = startEl ? startEl.value : getFirstDayOfMonthISO(today);
  const endDate = endEl ? endEl.value : today;

  const labelEl = document.getElementById('commPeriodSummaryLabel');
  if (labelEl) {
    labelEl.textContent = (startDate && endDate && startDate === endDate)
      ? `ข้อมูลวันที่ ${formatThaiShortDate(startDate)}`
      : `ข้อมูลช่วงวันที่ ${formatThaiShortDate(startDate)} ถึง ${formatThaiShortDate(endDate)}`;
  }

  const statsMap = computeAdminCommissionMapByRange(startDate, endDate);
  const adminList = Object.keys(statsMap);

  let totalBills = 0;
  let totalOld = 0;
  let totalNew = 0;
  let totalBookingAmt = 0;
  let totalComm = 0;

  const rowsHtml = adminList.map((adm, idx) => {
    const st = statsMap[adm];
    totalBills += st.bills;
    totalOld += st.oldBills;
    totalNew += st.newBills;
    totalBookingAmt += st.bookingAmount;
    totalComm += st.commission;

    return `
      <tr class="hover:bg-purple-50/70 transition">
        <td class="py-3 px-4 font-bold text-purple-600">${idx + 1}</td>
        <td class="py-3 px-4 font-extrabold text-purple-950">${escapeHtml(adm)}</td>
        <td class="py-3 px-4 text-center">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-purple-100 text-purple-900">${st.bills} บิล</span>
        </td>
        <td class="py-3 px-4 text-center font-bold text-purple-800">${st.oldBills} บิล</td>
        <td class="py-3 px-4 text-center font-bold text-fuchsia-700">${st.newBills} บิล</td>
        <td class="py-3 px-4 text-right font-semibold text-purple-900">${baht(st.bookingAmount)}</td>
        <td class="py-3 px-4 text-right font-extrabold text-fuchsia-800 text-sm">${baht(st.commission)}</td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rowsHtml;
  tfoot.innerHTML = `
    <tr class="bg-purple-50 font-extrabold text-purple-950 border-t-2 border-purple-200">
      <td colspan="2" class="py-3 px-4">รวมทั้งหมด (${adminList.length} แอดมิน)</td>
      <td class="py-3 px-4 text-center">${totalBills} บิล</td>
      <td class="py-3 px-4 text-center text-purple-800">${totalOld} บิล</td>
      <td class="py-3 px-4 text-center text-fuchsia-700">${totalNew} บิล</td>
      <td class="py-3 px-4 text-right">${baht(totalBookingAmt)}</td>
      <td class="py-3 px-4 text-right text-fuchsia-900 text-base">${baht(totalComm)}</td>
    </tr>
  `;

  const totalBillsCard = document.getElementById('commTotalBillsCard');
  const oldBillsCard = document.getElementById('commOldBillsCard');
  const newBillsCard = document.getElementById('commNewBillsCard');
  const totalBahtCard = document.getElementById('commTotalBahtCard');
  if (totalBillsCard) totalBillsCard.textContent = `${totalBills} บิล`;
  if (oldBillsCard) oldBillsCard.textContent = `${totalOld} บิล`;
  if (newBillsCard) newBillsCard.textContent = `${totalNew} บิล`;
  if (totalBahtCard) totalBahtCard.textContent = baht(totalBookingAmt);

  const navCommBadge = document.getElementById('navAdminCommBadge');
  if (navCommBadge) navCommBadge.textContent = `${totalBills} บิล`;
}

window.addEventListener('DOMContentLoaded', async () => {
  if (window.__appPartialsReady) {
    try { await window.__appPartialsReady; } catch (e) {}
  }
  setCommDefaultMonthToToday(true);
});