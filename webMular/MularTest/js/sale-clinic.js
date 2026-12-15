function renderSaleSearchResults() {
  const q = (document.getElementById('saleCustomerSearchInput')?.value || '').trim().toLowerCase();
  const qDigits = sanitizePhone(q);
  const box = document.getElementById('saleSearchResultsBox');
  const countEl = document.getElementById('saleSearchResultCount');
  if (!box || !db) return;

  const matches = db.customers.filter(c => {
    if (!q) return true;
    return (
      (c.hn && c.hn.toLowerCase().includes(q)) ||
      c.name.toLowerCase().includes(q) ||
      (qDigits && sanitizePhone(c.phone).includes(qDigits))
    );
  });

  if (countEl) countEl.textContent = `${matches.length} ราย`;
  if (!matches.length) {
    box.innerHTML = `<div class="col-span-full text-xs text-purple-400 py-2">ไม่พบข้อมูลลูกค้า</div>`;
    return;
  }

  box.innerHTML = matches.slice(0, 6).map(c => `
    <button
      type="button"
      onclick="selectCustomerForSale('${escapeHtml(c.phone || c.name)}')"
      class="text-left p-3 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100 transition cursor-pointer"
    >
      <div class="text-xs font-extrabold text-purple-950">${escapeHtml(c.name)} • ${sanitizePhone(c.phone)}</div>
      <div class="text-xs text-fuchsia-700 font-bold">${c.hn ? `HN: ${escapeHtml(c.hn)}` : 'ยังไม่มีเลข HN (รอใส่หน้าคลินิก)'}</div>
    </button>
  `).join('');
}

function selectCustomerForSale(keyVal) {
  if (!db) return;
  const c = db.customers.find(item =>
    sanitizePhone(item.phone) === sanitizePhone(keyVal) ||
    item.name === keyVal ||
    item.hn === keyVal
  );
  if (!c) return;
  document.getElementById('saleHnInput').value = c.hn || '';
  document.getElementById('saleCustomerName').value = c.name;
  document.getElementById('salePhone').value = sanitizePhone(c.phone);

  const latestBk = db.bookings.find(b =>
    (c.phone && sanitizePhone(b.phone) === sanitizePhone(c.phone)) ||
    b.customerName === c.name
  );
  if (latestBk) {
    document.getElementById('saleCourseName').value = latestBk.course;
    document.getElementById('saleBookedDeposit').value = latestBk.amount;
    calcSaleRemainingBalance();
  }
  showToast(`ดึงข้อมูล ${c.name} แล้ว`);
}

function calcSaleRemainingBalance() {
  const fullPrice = Number(document.getElementById('saleCoursePrice')?.value || 0);
  const booked = Number(document.getElementById('saleBookedDeposit')?.value || 0);
  const paidToday = Number(document.getElementById('salePaidAtClinic')?.value || 0);
  const balance = fullPrice - booked - paidToday;
  const el = document.getElementById('saleBalancePreview');
  if (!el) return;
  if (balance > 0) {
    el.textContent = `คงเหลือค้างชำระ: ${baht(balance)}`;
    el.className = 'rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-900';
  } else if (balance < 0) {
    el.textContent = `ส่วนต่าง: ${baht(Math.abs(balance))}`;
    el.className = 'rounded-xl bg-purple-100 border border-purple-300 px-3 py-2 text-xs font-bold text-purple-950';
  } else {
    el.textContent = 'ชำระครบแล้ว';
    el.className = 'rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900';
  }
}

async function deletePayment(id) {
  if (!db) return;
  db.payments = db.payments.filter(p => p.id !== id);
  saveLocalDb();
  await deletePaymentInSupabase(id);
  renderAll();
  showToast('ลบรายการแล้ว');
}

async function deleteRefund(id) {
  if (!db) return;
  db.refunds = db.refunds.filter(r => r.id !== id);
  saveLocalDb();
  await deleteRefundInSupabase(id);
  renderAll();
  showToast('ลบรายการแล้ว');
}

function renderSaleView(selectedDate) {
  const feeTbody = document.getElementById('saleDailyFeeTableBody');
  const refTbody = document.getElementById('refundTableBody');
  if (!feeTbody || !refTbody || !db) return;

  const dailyPays = db.payments.filter(p => p.date === selectedDate);
  const dailyRefs = db.refunds.filter(r => r.date === selectedDate);

  const dailyPaid = dailyPays.reduce((s, p) => s + Number(p.paidAtClinic || 0), 0);
  const dailyDocFee = dailyPays.reduce((s, p) => s + Number(p.doctorFee || 0), 0);
  const dailyBtFee = dailyPays.reduce((s, p) => s + Number(p.btFee || 0), 0);
  const dailyRefSum = dailyRefs.reduce((s, r) => s + Number(r.amount || 0), 0);

  document.getElementById('saleDailyPaidSum').textContent = baht(dailyPaid);
  document.getElementById('saleDailyDoctorFee').textContent = baht(dailyDocFee);
  document.getElementById('saleDailyBtFee').textContent = baht(dailyBtFee);
  document.getElementById('saleDailyRefundSum').textContent = baht(dailyRefSum);

  document.getElementById('dailyFeeCapSubtitle').textContent = `${selectedDate}`;
  document.getElementById('dailyFeeCapBadges').innerHTML = `
    <span class="px-3 py-1 rounded-full bg-fuchsia-100 text-fuchsia-900">ค่ามือหมอ: ${baht(dailyDocFee)}</span>
    <span class="px-3 py-1 rounded-full bg-violet-100 text-violet-900">ค่ามือ BT: ${baht(dailyBtFee)}</span>
  `;

  if (!dailyPays.length) {
    feeTbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-purple-400">ไม่มีรายการในวันที่ ${selectedDate}</td></tr>`;
  } else {
    feeTbody.innerHTML = dailyPays.map(p => `
      <tr class="hover:bg-purple-50/50">
        <td class="py-2.5 px-3 font-bold text-purple-900">${escapeHtml(p.hn || '-')}</td>
        <td class="py-2.5 px-3 font-semibold text-purple-950">${escapeHtml(p.customerName)}</td>
        <td class="py-2.5 px-3">
          <div class="font-medium text-purple-900">${escapeHtml(p.courseName)}</div>
          <div class="text-xs text-purple-500">${escapeHtml(p.channel)} (จองแล้ว ${baht(p.bookedDeposit)})</div>
        </td>
        <td class="py-2.5 px-3 font-bold text-purple-950">${baht(p.paidAtClinic)}</td>
        <td class="py-2.5 px-3 font-bold text-fuchsia-800">${baht(p.doctorFee)} <span class="text-xs font-normal text-purple-500">${p.doctorName ? `(${escapeHtml(p.doctorName)})` : ''}</span></td>
        <td class="py-2.5 px-3 font-bold text-violet-800">${baht(p.btFee)} <span class="text-xs font-normal text-purple-500">${p.btName ? `(${escapeHtml(p.btName)})` : ''}</span></td>
        <td class="py-2.5 px-3">
          <button type="button" onclick="deletePayment('${p.id}')" class="text-xs text-rose-600 hover:underline font-semibold cursor-pointer">ลบ</button>
        </td>
      </tr>
    `).join('');
  }

  if (!db.refunds.length) {
    refTbody.innerHTML = `<tr><td colspan="6" class="py-4 text-center text-purple-400">ไม่มีรายการขอเงินคืน</td></tr>`;
  } else {
    refTbody.innerHTML = db.refunds.map(r => `
      <tr class="hover:bg-rose-50/40">
        <td class="py-2 px-3 text-purple-800">${r.date}</td>
        <td class="py-2 px-3 font-bold text-purple-900">${escapeHtml(r.hn)}</td>
        <td class="py-2 px-3 font-semibold text-purple-950">${escapeHtml(r.customer)}</td>
        <td class="py-2 px-3 font-bold text-rose-700">${baht(r.amount)}</td>
        <td class="py-2 px-3 text-purple-800">${escapeHtml(r.reason)}</td>
        <td class="py-2 px-3">
          <button type="button" onclick="deleteRefund('${r.id}')" class="text-xs text-rose-600 hover:underline font-semibold cursor-pointer">ลบ</button>
        </td>
      </tr>
    `).join('');
  }

  renderSaleSearchResults();
}

window.addEventListener('DOMContentLoaded', async () => {
  if (window.__appPartialsReady) {
    try { await window.__appPartialsReady; } catch (e) {}
  }

  const salePaymentForm = document.getElementById('salePaymentForm');
  if (salePaymentForm) {
    salePaymentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeSession || activeSession.role !== 'Sale') return;

      const phone = sanitizePhone(document.getElementById('salePhone').value);
      if (phone.length !== 10) {
        showToast('กรุณากรอกเบอร์โทรให้ครบ 10 หลัก (ตัวเลขเท่านั้น)');
        return;
      }

      const hnRaw = normalizeHn(document.getElementById('saleHnInput').value);
      const name = document.getElementById('saleCustomerName').value.trim();
      const date = document.getElementById('saleDate').value;
      const courseName = document.getElementById('saleCourseName').value.trim();
      const coursePrice = Math.max(0, Number(document.getElementById('saleCoursePrice').value || 0));
      const bookedDeposit = Math.max(0, Number(document.getElementById('saleBookedDeposit').value || 0));
      const paidAtClinic = Math.max(0, Number(document.getElementById('salePaidAtClinic').value || 0));
      const channel = document.getElementById('salePaymentChannel').value;
      const doctorName = document.getElementById('saleDoctorName').value.trim();
      const doctorFee = Math.max(0, Number(document.getElementById('saleDoctorFee').value || 0));
      const btName = document.getElementById('saleBtName').value.trim();
      const btFee = Math.max(0, Number(document.getElementById('saleBtFee').value || 0));

      const resolvedHn = ensureCustomerRecord(hnRaw, name, phone, 'ลูกค้าเก่า', channel);

      if (resolvedHn) {
        for (const bk of db.bookings) {
          if ((!bk.hn) && ((phone && sanitizePhone(bk.phone) === phone) || bk.customerName.toLowerCase() === name.toLowerCase())) {
            bk.hn = resolvedHn;
            await updateBookingInSupabase(bk);
          }
        }
      }

      const newPay = {
        id: 'PAY-' + Date.now().toString().slice(-5),
        hn: resolvedHn || '-',
        customerName: name,
        phone,
        date,
        courseName,
        coursePrice,
        bookedDeposit,
        paidAtClinic,
        channel,
        doctorName,
        doctorFee,
        btName,
        btFee
      };

      const savedPay = await insertPaymentToSupabase(newPay);
      if (savedPay?.id) newPay.id = savedPay.id;
      await upsertCustomerToSupabase(resolvedHn, name, phone, 'ลูกค้าเก่า', channel);

      db.payments.unshift(newPay);
      saveLocalDb();

      e.target.reset();
      document.getElementById('saleDate').value = date;
      document.getElementById('saleBookedDeposit').value = 0;
      document.getElementById('saleDoctorFee').value = 0;
      document.getElementById('saleBtFee').value = 0;
      calcSaleRemainingBalance();
      renderAll();
      showToast(`บันทึกรายรับ ${name} (${baht(paidAtClinic)}) แล้ว`);
    });
  }

  const refundForm = document.getElementById('refundForm');
  if (refundForm) {
    refundForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const hnRaw = normalizeHn(document.getElementById('refHn').value);
      const customer = document.getElementById('refCustomer').value.trim();
      const amount = Math.max(0, Number(document.getElementById('refAmount').value || 0));
      const reason = document.getElementById('refReason').value.trim();
      const refDate = getTodayISO();

      const newRef = {
        id: 'REF-' + Date.now().toString().slice(-5),
        date: refDate,
        hn: hnRaw || '-',
        customer,
        amount,
        reason
      };

      const savedRef = await insertRefundToSupabase(newRef);
      if (savedRef?.id) newRef.id = savedRef.id;

      db.refunds.unshift(newRef);
      saveLocalDb();

      e.target.reset();
      renderAll();
      showToast(`บันทึกขอเงินคืน ${customer} ${baht(amount)} แล้ว`);
    });
  }
});