function renderManagerCharts(netRev, bookSum, paySum, adminComm, docFee, btFee, cashSum, transferSum, cardSum) {
  const bCtx = document.getElementById('mgrOverviewBarChart')?.getContext('2d');
  if (bCtx) {
    if (mgrBarChart) mgrBarChart.destroy();
    mgrBarChart = new Chart(bCtx, {
      type: 'bar',
      data: {
        labels: ['รายได้รวมสุทธิ', 'ยอดจอง', 'ชำระหน้าคลินิก', 'คอมแอดมิน', 'ค่ามือหมอ', 'ค่ามือ BT'],
        datasets: [{
          label: 'บาท',
          data: [netRev, bookSum, paySum, adminComm, docFee, btFee],
          backgroundColor: ['#581c87', '#c026d3', '#7e22ce', '#a855f7', '#e879f9', '#6b21a8'],
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }

  const dCtx = document.getElementById('mgrChannelDoughnutChart')?.getContext('2d');
  if (dCtx) {
    if (mgrDoughnutChart) mgrDoughnutChart.destroy();
    mgrDoughnutChart = new Chart(dCtx, {
      type: 'doughnut',
      data: {
        labels: ['เงินสด', 'เงินโอน', 'บัตรเครดิต'],
        datasets: [{
          data: [cashSum, transferSum, cardSum],
          backgroundColor: ['#7e22ce', '#c026d3', '#e9d5ff']
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });
  }
}

function renderManagerView(selectedDate) {
  if (!db) return;
  const monthStr = document.getElementById('mgrMonthFilter')?.value || selectedDate.slice(0, 7);

  const dBookings = db.bookings.filter(b => getBookingRecordDate(b) === selectedDate && !b.isCourseUse);
  const dPays = db.payments.filter(p => p.date === selectedDate);
  const dRefs = db.refunds.filter(r => r.date === selectedDate);

  const dBookSum = dBookings.reduce((s, b) => s + Number(b.amount || 0), 0);
  const dPaySum = dPays.reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);
  const dRefSum = dRefs.reduce((s, r) => s + Number(r.amount || 0), 0);
  const dNetRev = dBookSum + dPaySum - dRefSum;

  const dAdminBills = dBookings.reduce((s, b) => s + Number(b.billsCount || 0), 0);
  const dAdminComm = dAdminBills * ADMIN_BILL_COMMISSION_RATE;
  const dDocFee = dPays.reduce((s, p) => s + Number(p.doctorFee || 0), 0);
  const dBtFee = dPays.reduce((s, p) => s + Number(p.btFee || 0), 0);

  const mBookings = db.bookings.filter(b => getBookingRecordDate(b).startsWith(monthStr) && !b.isCourseUse);
  const mPays = db.payments.filter(p => (p.date || '').startsWith(monthStr));
  const mRefs = db.refunds.filter(r => (r.date || '').startsWith(monthStr));

  const mBookSum = mBookings.reduce((s, b) => s + Number(b.amount || 0), 0);
  const mPaySum = mPays.reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);
  const mRefSum = mRefs.reduce((s, r) => s + Number(r.amount || 0), 0);
  const mNetRev = mBookSum + mPaySum - mRefSum;

  const mAdminBills = mBookings.reduce((s, b) => s + Number(b.billsCount || 0), 0);
  const mAdminComm = mAdminBills * ADMIN_BILL_COMMISSION_RATE;
  const mDocFee = mPays.reduce((s, p) => s + Number(p.doctorFee || 0), 0);
  const mBtFee = mPays.reduce((s, p) => s + Number(p.btFee || 0), 0);

  const dailyRevEl = document.getElementById('mgrDailyTotalRev');
  if (dailyRevEl) dailyRevEl.textContent = baht(dNetRev);
  const dailySubEl = document.getElementById('mgrDailyRevSub');
  if (dailySubEl) dailySubEl.textContent = `จอง ${baht(dBookSum)} + หน้าคลินิก ${baht(dPaySum)} - คืน ${baht(dRefSum)}`;

  const monthlyRevEl = document.getElementById('mgrMonthlyTotalRev');
  if (monthlyRevEl) monthlyRevEl.textContent = baht(mNetRev);
  const monthlySubEl = document.getElementById('mgrMonthlyRevSub');
  if (monthlySubEl) monthlySubEl.textContent = `${monthStr}`;

  const monthlyBookEl = document.getElementById('mgrMonthlyBookingRev');
  if (monthlyBookEl) monthlyBookEl.textContent = baht(mBookSum);
  const monthlyBillsEl = document.getElementById('mgrMonthlyBookingBills');
  if (monthlyBillsEl) monthlyBillsEl.textContent = `${mAdminBills} บิล`;

  const monthlyPayEl = document.getElementById('mgrMonthlyClinicPay');
  if (monthlyPayEl) monthlyPayEl.textContent = baht(mPaySum);

  const commMonEl = document.getElementById('mgrAdminCommMonthly');
  if (commMonEl) commMonEl.textContent = baht(mAdminComm);
  const commDayEl = document.getElementById('mgrAdminCommDaily');
  if (commDayEl) commDayEl.textContent = `รายวัน (${selectedDate}): ${baht(dAdminComm)}`;

  const docMonEl = document.getElementById('mgrDoctorFeeMonthly');
  if (docMonEl) docMonEl.textContent = baht(mDocFee);
  const docDayEl = document.getElementById('mgrDoctorFeeDaily');
  if (docDayEl) docDayEl.textContent = `รายวัน (${selectedDate}): ${baht(dDocFee)}`;

  const btMonEl = document.getElementById('mgrBtFeeMonthly');
  if (btMonEl) btMonEl.textContent = baht(mBtFee);
  const btDayEl = document.getElementById('mgrBtFeeDaily');
  if (btDayEl) btDayEl.textContent = `รายวัน (${selectedDate}): ${baht(dBtFee)}`;

  const monthlyAdminStats = computeAdminCommissionMap('', monthStr);
  const mgrCommGrid = document.getElementById('mgrAdminCommBreakdownGrid');
  if (mgrCommGrid) {
    mgrCommGrid.innerHTML = db.admins.map(adm => {
      const st = monthlyAdminStats[adm] || { bills: 0, oldBills: 0, newBills: 0, commission: 0, bookingAmount: 0 };
      return `
        <div class="rounded-2xl border border-purple-100 bg-purple-50/50 p-3.5">
          <div class="flex items-center justify-between">
            <span class="text-sm font-extrabold text-purple-950">${escapeHtml(adm)}</span>
            <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-900 text-white">${st.bills} บิล</span>
          </div>
          <div class="text-lg font-extrabold text-fuchsia-800 mt-1">${baht(st.commission)}</div>
          <div class="text-[11px] text-purple-700 mt-0.5">เก่า ${st.oldBills} บิล • ใหม่ ${st.newBills} บิล</div>
        </div>
      `;
    }).join('');
  }

  const cashSum = mPays.filter(p => p.channel === 'เงินสด').reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);
  const transferSum = mPays.filter(p => p.channel === 'เงินโอน').reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);
  const cardSum = mPays.filter(p => p.channel === 'บัตรเครดิต').reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);

  renderManagerCharts(mNetRev, mBookSum, mPaySum, mAdminComm, mDocFee, mBtFee, cashSum, transferSum, cardSum);
}