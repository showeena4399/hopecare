function shiftCalendarMonth(deltaMonths) {
  calendarMonthCursor = new Date(calendarMonthCursor.getFullYear(), calendarMonthCursor.getMonth() + deltaMonths, 15);
  renderAppointmentsTab();
}

function selectCalendarDate(isoDate) {
  selectedCalendarDate = isoDate;
  calendarMonthCursor = new Date(isoDate + 'T12:00:00');
  renderAppointmentsTab();
}

function renderAppointmentsTab() {
  if (!db) return;
  const scheduled = db.bookings.filter(b => !b.isHeld && b.date);
  const held = db.bookings.filter(b => b.isHeld || !b.date);

  const apptBadge = document.getElementById('navApptCountBadge');
  if (apptBadge) apptBadge.textContent = scheduled.length;

  const year = calendarMonthCursor.getFullYear();
  const month = calendarMonthCursor.getMonth();
  const monthNamesThai = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const monthLabelEl = document.getElementById('calMonthLabel');
  if (monthLabelEl) monthLabelEl.textContent = `${monthNamesThai[month]} ${year + 543}`;

  const countByDate = {};
  scheduled.forEach(b => {
    countByDate[b.date] = (countByDate[b.date] || 0) + 1;
  });

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayISO = getTodayISO();

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(`<div class="h-16 rounded-xl bg-purple-50/30 border border-transparent"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const iso = `${year}-${mm}-${dd}`;
    const cnt = countByDate[iso] || 0;
    const isSelected = iso === selectedCalendarDate;
    const isToday = iso === todayISO;

    const boxStyle = isSelected
      ? 'bg-purple-900 text-white border-purple-950 shadow-md'
      : cnt > 0
        ? 'bg-purple-50 hover:bg-purple-100 text-purple-950 border-purple-300'
        : 'bg-white hover:bg-purple-50/70 text-purple-800 border-purple-100';

    const countPillStyle = isSelected
      ? 'bg-fuchsia-400 text-purple-950'
      : cnt > 0
        ? 'bg-purple-700 text-white'
        : 'bg-purple-100/70 text-purple-500';

    cells.push(`
      <button
        type="button"
        onclick="selectCalendarDate('${iso}')"
        class="h-16 rounded-xl border p-1.5 flex flex-col justify-between items-start text-left transition cursor-pointer ${boxStyle}"
      >
        <div class="w-full flex items-center justify-between">
          <span class="text-xs font-extrabold">${day}</span>
          ${isToday ? `<span class="text-[9px] px-1.5 rounded bg-fuchsia-500 text-white font-bold">วันนี้</span>` : ''}
        </div>
        <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${countPillStyle}">
          ${cnt} นัด
        </span>
      </button>
    `);
  }

  const calGrid = document.getElementById('dailyCalendarGrid');
  if (calGrid) calGrid.innerHTML = cells.join('');

  const dateTitleEl = document.getElementById('selectedCalDateTitle');
  if (dateTitleEl) dateTitleEl.textContent = selectedCalendarDate;

  const dayList = scheduled
    .filter(b => b.date === selectedCalendarDate)
    .sort((a, b) => {
      const ta = (!a.timeSlot || a.timeSlot === 'ยังไม่นัดเวลา') ? '99:99' : a.timeSlot;
      const tb = (!b.timeSlot || b.timeSlot === 'ยังไม่นัดเวลา') ? '99:99' : b.timeSlot;
      return ta.localeCompare(tb);
    });

  const countBadge = document.getElementById('selectedCalCountBadge');
  const summaryEl = document.getElementById('selectedCalDateSummary');
  if (countBadge) countBadge.textContent = `${dayList.length} คน`;
  if (summaryEl) summaryEl.textContent = `${dayList.length} รายการ`;

  const dayContainer = document.getElementById('selectedDayAppointmentsList');
  if (dayContainer) {
    if (!dayList.length) {
      dayContainer.innerHTML = `
        <div class="rounded-xl border border-dashed border-purple-200 p-8 text-center text-xs text-purple-400">
          ไม่มีรายชื่อลูกค้าในวันที่ ${selectedCalendarDate}
        </div>
      `;
    } else {
      dayContainer.innerHTML = dayList.map((b, idx) => {
        const rowBg = idx % 2 === 0 ? 'bg-purple-50/75 border-purple-200' : 'bg-white border-purple-200/80';
        const timeBadgeText = (!b.timeSlot || b.timeSlot === 'ยังไม่นัดเวลา') ? 'ยังไม่นัดเวลา' : `${b.timeSlot} น.`;
        const docText = normalizeDoctorOption(b.doctorOption);
        const slipCnt = Array.isArray(b.slips) ? b.slips.length : 0;

        return `
          <div class="rounded-2xl border p-3.5 ${rowBg} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-1 rounded-lg bg-purple-900 text-white text-xs font-extrabold">${timeBadgeText}</span>
                <span class="text-sm font-extrabold text-purple-950">${escapeHtml(b.customerName)}</span>
                ${b.hn ? `<span class="text-xs font-bold text-purple-700">(${escapeHtml(b.hn)})</span>` : `<span class="text-[11px] font-bold text-amber-700">(รอใส่ HN)</span>`}
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800">${escapeHtml(b.adminName || 'sho')}</span>
              </div>
              <div class="text-xs text-purple-900 font-semibold">
                รายการที่จอง: <span class="text-fuchsia-800 font-extrabold">${escapeHtml(b.course)}</span> •
                นัดแพทย์: <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${docText === 'พบ' ? 'bg-purple-800 text-white' : 'bg-purple-200/80 text-purple-900'}">${docText}</span>
              </div>
              <div class="text-[11px] text-purple-600">
                โทร: <strong>${sanitizePhone(b.phone)}</strong> • ${escapeHtml(b.channel || 'Line')} ${b.note ? `• ${escapeHtml(b.note)}` : ''}
              </div>
            </div>

            <div class="flex sm:flex-col items-end justify-between gap-2 shrink-0">
              ${slipCnt > 0 ? `<button type="button" onclick="openBookingSlipsModal('${b.id}')" class="px-3 py-1.5 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 text-fuchsia-900 text-xs font-extrabold cursor-pointer">ดูสลิป (${slipCnt})</button>` : ''}
              <button
                type="button"
                onclick="openRescheduleModal('${b.id}')"
                class="px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold shadow-sm transition cursor-pointer"
              >
                เลื่อนนัด / เก็บวันนัด
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  const heldBadge = document.getElementById('heldCountBadge');
  if (heldBadge) heldBadge.textContent = `${held.length} รายการ`;

  const heldContainer = document.getElementById('heldAppointmentsList');
  if (heldContainer) {
    if (!held.length) {
      heldContainer.innerHTML = `
        <div class="col-span-full rounded-xl border border-dashed border-purple-200 p-6 text-center text-xs text-purple-400">
          ไม่มีรายการในเก็บวันนัด
        </div>
      `;
    } else {
      heldContainer.innerHTML = held.map(b => `
        <div class="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 flex flex-col justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-purple-950">${escapeHtml(b.customerName)} ${b.hn ? `(${escapeHtml(b.hn)})` : ''}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200 text-amber-950">ยังไม่นัดวัน</span>
            </div>
            <div class="text-xs font-bold text-fuchsia-800">รายการที่จอง: ${escapeHtml(b.course)}</div>
            <div class="text-[11px] text-purple-700">
              ${escapeHtml(b.adminName || 'sho')} • ${escapeHtml(b.channel || 'Line')} • นัดแพทย์: ${normalizeDoctorOption(b.doctorOption)} • โทร ${sanitizePhone(b.phone)}
            </div>
          </div>
          <button
            type="button"
            onclick="openRescheduleModal('${b.id}')"
            class="w-full py-2 rounded-xl bg-purple-800 hover:bg-purple-900 text-white text-xs font-extrabold transition cursor-pointer"
          >
            กำหนดวันนัดใหม่ / เลื่อนนัด
          </button>
        </div>
      `).join('');
    }
  }
}

function openRescheduleModal(bookingId) {
  const bk = db?.bookings?.find(b => b.id === bookingId);
  if (!bk) return;

  document.getElementById('rescheduleBookingId').value = bk.id;
  document.getElementById('rescheduleNewDate').value = bk.date || selectedCalendarDate || getTodayISO();
  document.getElementById('rescheduleNewTimeSlot').innerHTML = buildTimeSlotOptionsHtml(bk.timeSlot || '11:00');

  const curTime = (!bk.timeSlot || bk.timeSlot === 'ยังไม่นัดเวลา') ? 'ยังไม่นัดเวลา' : `${bk.timeSlot} น.`;
  document.getElementById('rescheduleCustomerSummary').innerHTML = `
    <div class="font-extrabold text-purple-950 text-sm">${escapeHtml(bk.customerName)} ${bk.hn ? `(${escapeHtml(bk.hn)})` : ''} • ${escapeHtml(bk.channel || 'Line')}</div>
    <div class="text-purple-800">รายการที่จอง: <strong>${escapeHtml(bk.course)}</strong> • นัดแพทย์: <strong>${normalizeDoctorOption(bk.doctorOption)}</strong></div>
    <div class="text-purple-600">${bk.isHeld || !bk.date ? 'เก็บวันนัด (ยังไม่นัดวัน)' : `${bk.date} • ${curTime}`}</div>
  `;

  document.getElementById('rescheduleModal').classList.remove('hidden');
}

function closeRescheduleModal() {
  const modal = document.getElementById('rescheduleModal');
  if (modal) modal.classList.add('hidden');
}

async function holdAppointmentWithoutDate() {
  if (!db) return;
  const id = document.getElementById('rescheduleBookingId')?.value;
  const idx = db.bookings.findIndex(b => b.id === id);
  if (idx === -1) return;

  const updated = {
    ...db.bookings[idx],
    date: '',
    timeSlot: 'ยังไม่นัดเวลา',
    isHeld: true
  };

  db.bookings[idx] = updated;
  saveLocalDb();
  await updateBookingInSupabase(updated);

  closeRescheduleModal();
  renderAll();
  showToast('ย้ายไปที่เก็บวันนัด (ยังไม่นัดวัน) แล้ว');
}

window.addEventListener('DOMContentLoaded', async () => {
  if (window.__appPartialsReady) {
    try { await window.__appPartialsReady; } catch (e) {}
  }

  const rescheduleForm = document.getElementById('rescheduleDateForm');
  if (rescheduleForm) {
    rescheduleForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!db) return;
      const id = document.getElementById('rescheduleBookingId').value;
      const newDate = document.getElementById('rescheduleNewDate').value;
      const newTime = document.getElementById('rescheduleNewTimeSlot').value;

      const idx = db.bookings.findIndex(b => b.id === id);
      if (idx === -1 || !newDate) return;

      const updated = {
        ...db.bookings[idx],
        date: newDate,
        timeSlot: newTime,
        isHeld: false
      };

      db.bookings[idx] = updated;
      saveLocalDb();
      await updateBookingInSupabase(updated);

      selectedCalendarDate = newDate;
      calendarMonthCursor = new Date(newDate + 'T12:00:00');
      closeRescheduleModal();
      renderAll();
      showToast(`บันทึกวันนัด ${newDate} ${newTime === 'ยังไม่นัดเวลา' ? 'ยังไม่นัดเวลา' : newTime + ' น.'} แล้ว`);
    });
  }
});