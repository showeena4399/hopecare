function buildTimeSlotOptionsHtml(selectedVal = '11:00') {
  const items = [];
  let idx = 0;
  for (let mins = 11 * 60; mins <= 20 * 60; mins += 30) {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    const timeStr = `${h}:${m}`;
    const isPurpleRow = idx % 2 === 0;
    const bgHex = isPurpleRow ? '#f3e8ff' : '#ffffff';
    const fgHex = '#2e1065';
    const selAttr = timeStr === selectedVal ? 'selected' : '';
    items.push(`<option value="${timeStr}" ${selAttr} style="background-color:${bgHex};color:${fgHex};font-weight:700;">${timeStr} น.</option>`);
    idx++;
  }
  const unschedSel = selectedVal === 'ยังไม่นัดเวลา' ? 'selected' : '';
  items.push(`<option value="ยังไม่นัดเวลา" ${unschedSel} style="background-color:#fef3c7;color:#78350f;font-weight:700;">ยังไม่นัดเวลา</option>`);
  return items.join('');
}

function populateTimeSlotsPurpleWhite() {
  const admEl = document.getElementById('admTimeSlot');
  const editEl = document.getElementById('editTimeSlot');
  const reschedEl = document.getElementById('rescheduleNewTimeSlot');
  if (admEl) admEl.innerHTML = buildTimeSlotOptionsHtml('11:00');
  if (editEl) editEl.innerHTML = buildTimeSlotOptionsHtml('11:00');
  if (reschedEl) reschedEl.innerHTML = buildTimeSlotOptionsHtml('11:00');
}

function createCourseRowElement(containerId, value = '') {
  const row = document.createElement('div');
  row.className = 'flex items-center gap-2 course-item-row';

  const inputWrap = document.createElement('div');
  inputWrap.className = 'relative flex-1';

  const input = document.createElement('input');
  input.type = 'text';
  input.required = true;
  input.autocomplete = 'off';
  input.value = value;
  input.placeholder = 'เลือกรายการ หรือพิมพ์รายการใหม่';
  input.className = 'w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-400';

  const dropdown = document.createElement('div');
  dropdown.className = 'hidden absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-purple-200 rounded-xl shadow-lg max-h-44 overflow-y-auto scroll-thin';

  const renderCourseSuggestions = () => {
    const q = input.value.trim().toLowerCase();
    const catalog = (db && Array.isArray(db.courseCatalog)) ? db.courseCatalog : DEFAULT_COURSES;
    const matches = q ? catalog.filter(c => c.toLowerCase().includes(q)) : catalog;

    if (!matches.length) {
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }

    dropdown.innerHTML = matches.map(item => `
      <button
        type="button"
        class="w-full text-left px-3 py-2 text-xs sm:text-sm font-semibold text-purple-950 hover:bg-purple-100 transition cursor-pointer border-b border-purple-50 last:border-b-0"
      >${escapeHtml(item)}</button>
    `).join('');

    dropdown.querySelectorAll('button').forEach((btn, i) => {
      btn.onmousedown = (ev) => {
        ev.preventDefault();
        input.value = matches[i];
        dropdown.classList.add('hidden');
      };
    });

    dropdown.classList.remove('hidden');
  };

  input.addEventListener('focus', renderCourseSuggestions);
  input.addEventListener('input', renderCourseSuggestions);
  input.addEventListener('blur', () => setTimeout(() => dropdown.classList.add('hidden'), 150));

  inputWrap.appendChild(input);
  inputWrap.appendChild(dropdown);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.title = 'เพิ่มรายการ';
  addBtn.textContent = '+';
  addBtn.className = 'w-9 h-9 shrink-0 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-extrabold text-base flex items-center justify-center transition cursor-pointer';
  addBtn.onclick = () => addCourseRow(containerId);

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.title = 'ลบรายการนี้';
  removeBtn.innerHTML = '&times;';
  removeBtn.className = 'w-9 h-9 shrink-0 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-extrabold text-base flex items-center justify-center transition cursor-pointer';
  removeBtn.onclick = () => {
    const container = document.getElementById(containerId);
    if (container && container.querySelectorAll('.course-item-row').length > 1) {
      row.remove();
    } else {
      input.value = '';
    }
  };

  row.appendChild(inputWrap);
  row.appendChild(addBtn);
  row.appendChild(removeBtn);
  return row;
}

function addCourseRow(containerId, value = '') {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.appendChild(createCourseRowElement(containerId, value));
}

function initAdminCourseRows(values = ['']) {
  const container = document.getElementById('admCoursesContainer');
  if (!container) return;
  container.innerHTML = '';
  (values.length ? values : ['']).forEach(v => addCourseRow('admCoursesContainer', v));
}

function getCourseValues(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return [];
  return Array.from(container.querySelectorAll('input[type="text"]'))
    .map(el => el.value.trim())
    .filter(Boolean);
}

function toggleHoldBookingMode() {
  admIsHoldBooking = !admIsHoldBooking;
  applyHoldBookingUI();
}

function applyHoldBookingUI() {
  const btn = document.getElementById('admHoldBookingBtn');
  const dateEl = document.getElementById('admDate');
  const timeEl = document.getElementById('admTimeSlot');
  const dateWrap = document.getElementById('admDateFieldWrap');
  const timeWrap = document.getElementById('admTimeFieldWrap');
  if (!btn || !dateEl || !timeEl) return;

  if (admIsHoldBooking) {
    btn.className = 'px-4 py-1.5 rounded-xl border-2 border-purple-950 bg-purple-900 text-white text-xs sm:text-sm font-extrabold shadow-sm transition cursor-pointer';
    btn.innerHTML = '&#10003; จองเก็บ';
    dateEl.value = '';
    timeEl.value = 'ยังไม่นัดเวลา';
    if (dateWrap) dateWrap.classList.add('opacity-50');
    if (timeWrap) timeWrap.classList.add('opacity-50');
  } else {
    btn.className = 'px-4 py-1.5 rounded-xl border-2 border-purple-300 bg-white hover:bg-purple-50 text-purple-900 text-xs sm:text-sm font-extrabold transition cursor-pointer';
    btn.textContent = 'จองเก็บ';
    if (timeEl.value === 'ยังไม่นัดเวลา') timeEl.value = '11:00';
    if (dateWrap) dateWrap.classList.remove('opacity-50');
    if (timeWrap) timeWrap.classList.remove('opacity-50');
  }
}

function compressImageFile(file, maxWidth = 900, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleSlipUpload(event, target) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;

  const listRef = target === 'adm' ? admPendingSlips : editPendingSlips;
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const compressed = await compressImageFile(file);
      listRef.push(compressed);
    } catch (err) {
      showToast('ไม่สามารถอ่านไฟล์รูปภาพบางไฟล์ได้');
    }
  }

  event.target.value = '';
  renderSlipsPreview(target);
  showToast(`แนบรูปสลิปแล้ว (${listRef.length} รูป)`);
}

function removePendingSlip(target, idx) {
  if (target === 'adm') {
    admPendingSlips.splice(idx, 1);
  } else {
    editPendingSlips.splice(idx, 1);
  }
  renderSlipsPreview(target);
}

function renderSlipsPreview(target) {
  const container = document.getElementById(target === 'adm' ? 'admSlipsPreview' : 'editSlipsPreview');
  const list = target === 'adm' ? admPendingSlips : editPendingSlips;
  if (!container) return;

  if (!list.length) {
    container.innerHTML = `<span class="text-xs text-purple-400">ยังไม่ได้แนบรูปสลิป</span>`;
    return;
  }

  container.innerHTML = list.map((src, idx) => `
    <div class="relative group w-20 h-20 rounded-xl overflow-hidden border-2 border-purple-200 bg-white shadow-sm">
      <img
        src="${src}"
        alt="สลิป ${idx + 1}"
        onclick="openSlipGalleryDirect('${target}')"
        class="w-full h-full object-cover cursor-pointer hover:opacity-90 transition"
      />
      <button
        type="button"
        onclick="removePendingSlip('${target}', ${idx})"
        class="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center shadow cursor-pointer"
        title="ลบรูปนี้"
      >&times;</button>
    </div>
  `).join('');
}

function openSlipGalleryDirect(target) {
  const list = target === 'adm' ? admPendingSlips : editPendingSlips;
  showSlipViewer('รูปสลิปที่กำลังแนบ', `ทั้งหมด ${list.length} รูป`, list);
}

function openBookingSlipsModal(bookingId) {
  const bk = db?.bookings?.find(b => b.id === bookingId);
  if (!bk || !bk.slips || !bk.slips.length) return;
  showSlipViewer(
    `สลิปของ ${bk.customerName}${bk.hn ? ` (${bk.hn})` : ''}`,
    `ยอดจอง ${baht(bk.amount)} • แนบทั้งหมด ${bk.slips.length} รูป`,
    bk.slips
  );
}

function showSlipViewer(title, subtitle, images) {
  const titleEl = document.getElementById('slipViewerTitle');
  const subEl = document.getElementById('slipViewerSub');
  const gallery = document.getElementById('slipViewerGallery');
  const modal = document.getElementById('slipViewerModal');
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = subtitle;
  if (gallery) {
    gallery.innerHTML = images.map((src, i) => `
      <div class="rounded-2xl overflow-hidden border border-purple-200 bg-purple-50/40 p-2 space-y-1">
        <div class="text-[11px] font-bold text-purple-700 px-1">สลิปรูปที่ ${i + 1}</div>
        <img src="${src}" alt="สลิป ${i + 1}" class="w-full max-h-[60vh] object-contain rounded-xl bg-white" />
      </div>
    `).join('');
  }
  if (modal) modal.classList.remove('hidden');
}

function closeSlipViewerModal() {
  const modal = document.getElementById('slipViewerModal');
  if (modal) modal.classList.add('hidden');
}

function toggleCourseUseMode(prefix) {
  const checkbox = document.getElementById(prefix === 'adm' ? 'admIsCourseUse' : 'editIsCourseUse');
  const isChecked = checkbox ? checkbox.checked : false;
  const payWrapper = document.getElementById(prefix === 'adm' ? 'admPaymentFieldsWrapper' : 'editPaymentFieldsWrapper');
  const slipsWrapper = document.getElementById(prefix === 'adm' ? 'admSlipsFieldWrapper' : 'editSlipsFieldWrapper');
  const amountEl = document.getElementById(prefix === 'adm' ? 'admAmount' : 'editAmount');
  const billsEl = document.getElementById(prefix === 'adm' ? 'admBillsCount' : 'editBillsCount');
  if (!payWrapper || !amountEl || !billsEl) return;

  if (isChecked) {
    payWrapper.classList.add('hidden');
    if (slipsWrapper) slipsWrapper.classList.add('hidden');
    amountEl.required = false;
    billsEl.required = false;
    amountEl.value = 0;
    billsEl.value = 0;
    if (prefix === 'adm') {
      const oldRadio = document.querySelector('input[name="admCustomerType"][value="ลูกค้าเก่า"]');
      if (oldRadio) oldRadio.checked = true;
    }
  } else {
    payWrapper.classList.remove('hidden');
    if (slipsWrapper) slipsWrapper.classList.remove('hidden');
    amountEl.required = true;
    billsEl.required = true;
    if (prefix === 'adm' && (!billsEl.value || Number(billsEl.value) === 0)) {
      billsEl.value = 1;
      updateAdminBillPreview();
    }
  }
}

function onAdmCustomerTypeChange() {
  const checked = document.querySelector('input[name="admCustomerType"]:checked')?.value || '';
  const oldBox = document.getElementById('admOldCustomerBox');
  const courseUseWrap = document.getElementById('admCourseUseWrap');
  const courseUseCheckbox = document.getElementById('admIsCourseUse');
  const statusEl = document.getElementById('admHnMatchStatus');

  if (checked === 'ลูกค้าเก่า') {
    if (oldBox) oldBox.classList.remove('hidden');
    if (courseUseWrap) courseUseWrap.classList.remove('hidden');
  } else {
    if (oldBox) oldBox.classList.add('hidden');
    if (courseUseWrap) courseUseWrap.classList.add('hidden');
    if (courseUseCheckbox && courseUseCheckbox.checked) {
      courseUseCheckbox.checked = false;
      toggleCourseUseMode('adm');
    }
    if (statusEl) statusEl.textContent = '';
  }
}

function applyCustomerToAdminForm(found) {
  if (!found) return;
  document.getElementById('admHnInput').value = normalizeHn(found.hn);
  document.getElementById('admCustomerName').value = found.name;
  document.getElementById('admPhone').value = sanitizePhone(found.phone);
  const statusEl = document.getElementById('admHnMatchStatus');
  if (statusEl) {
    statusEl.textContent = `${found.hn ? normalizeHn(found.hn) + ' • ' : ''}${sanitizePhone(found.phone)} • ${found.name}`;
  }
  hideDropdown('admOldCustomerDropdown');
  hideDropdown('admHnSearchDropdown');
}

function onOldCustomerLookupInput() {
  const inputEl = document.getElementById('admOldCustomerLookup');
  const dropdown = document.getElementById('admOldCustomerDropdown');
  const statusEl = document.getElementById('admHnMatchStatus');
  if (!inputEl || !dropdown || !db) return;

  const raw = inputEl.value.trim();
  if (!raw) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    if (statusEl) statusEl.textContent = '';
    return;
  }

  const rawLower = raw.toLowerCase();
  const rawDigits = sanitizePhone(raw);
  const matches = (db.customers || []).filter(c =>
    c.name.toLowerCase().includes(rawLower) ||
    (rawDigits.length >= 2 && sanitizePhone(c.phone).includes(rawDigits)) ||
    (c.hn && normalizeHn(c.hn).toLowerCase().includes(rawLower))
  );

  if (!matches.length) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    if (statusEl) statusEl.textContent = 'ไม่พบข้อมูล';
    return;
  }

  if (statusEl) statusEl.textContent = '';
  dropdown.innerHTML = matches.slice(0, 6).map(c => `
    <button
      type="button"
      class="w-full text-left px-3.5 py-2 text-xs hover:bg-purple-100 border-b border-purple-50 last:border-b-0 transition cursor-pointer"
    >
      <span class="font-extrabold text-purple-950">${escapeHtml(c.name)}</span>
      <span class="text-purple-700 font-bold ml-1.5">${sanitizePhone(c.phone)}</span>
      ${c.hn ? `<span class="text-fuchsia-700 font-bold ml-1.5">${escapeHtml(normalizeHn(c.hn))}</span>` : ''}
    </button>
  `).join('');

  dropdown.querySelectorAll('button').forEach((btn, idx) => {
    btn.onmousedown = (ev) => {
      ev.preventDefault();
      inputEl.value = matches[idx].name || sanitizePhone(matches[idx].phone);
      applyCustomerToAdminForm(matches[idx]);
    };
  });

  dropdown.classList.remove('hidden');
}

function onHnSearchInput() {
  const inputEl = document.getElementById('admHnInput');
  const dropdown = document.getElementById('admHnSearchDropdown');
  if (!inputEl || !dropdown || !db) return;

  const raw = inputEl.value.trim();
  if (!raw) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    return;
  }

  const q = normalizeHn(raw).toLowerCase();
  const matches = (db.customers || []).filter(c =>
    c.hn && normalizeHn(c.hn).toLowerCase().includes(q)
  );

  if (!matches.length) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    return;
  }

  dropdown.innerHTML = matches.slice(0, 6).map(c => `
    <button
      type="button"
      class="w-full text-left px-3 py-2 text-xs hover:bg-purple-100 border-b border-purple-50 last:border-b-0 transition cursor-pointer"
    >
      <div class="font-extrabold text-purple-900">${escapeHtml(normalizeHn(c.hn))}</div>
      <div class="text-[11px] text-purple-600">${escapeHtml(c.name)} • ${sanitizePhone(c.phone)}</div>
    </button>
  `).join('');

  dropdown.querySelectorAll('button').forEach((btn, idx) => {
    btn.onmousedown = (ev) => {
      ev.preventDefault();
      applyCustomerToAdminForm(matches[idx]);
    };
  });

  dropdown.classList.remove('hidden');
}

function autoFillOldCustomer(prefix) {
  if (!db) return;
  const inputEl = document.getElementById(prefix === 'adm' ? 'admOldCustomerLookup' : 'saleHnInput');
  const statusEl = document.getElementById('admHnMatchStatus');
  const raw = (inputEl?.value || '').trim();
  const rawLower = normalizeHn(raw).toLowerCase();
  const rawDigits = sanitizePhone(raw);

  if (!raw) {
    if (prefix === 'adm' && statusEl) statusEl.textContent = '';
    return;
  }

  const found =
    db.customers.find(c => c.hn && normalizeHn(c.hn).toLowerCase() === rawLower) ||
    (rawDigits.length >= 3 ? db.customers.find(c => sanitizePhone(c.phone).includes(rawDigits)) : null) ||
    db.customers.find(c => c.name.toLowerCase().includes(raw.toLowerCase()));

  if (found) {
    if (prefix === 'adm') {
      applyCustomerToAdminForm(found);
    } else {
      if (found.hn) document.getElementById('saleHnInput').value = normalizeHn(found.hn);
      document.getElementById('saleCustomerName').value = found.name;
      document.getElementById('salePhone').value = sanitizePhone(found.phone);
    }
  } else if (prefix === 'adm' && statusEl) {
    statusEl.textContent = 'ไม่พบข้อมูล';
  }
}

function ensureCustomerRecord(hnRaw, name, phone, customerType, noteText) {
  const cleanName = (name || '').trim();
  const cleanPhone = sanitizePhone(phone);
  const hn = normalizeHn(hnRaw);

  let existing = null;
  if (hn) {
    existing = db.customers.find(c => normalizeHn(c.hn) === hn);
  }
  if (!existing && cleanPhone.length === 10) {
    existing = db.customers.find(c => sanitizePhone(c.phone) === cleanPhone);
  }
  if (!existing && cleanName) {
    existing = db.customers.find(c => c.name.trim().toLowerCase() === cleanName.toLowerCase());
  }

  if (existing) {
    if (hn) existing.hn = hn;
    if (cleanPhone.length === 10) existing.phone = cleanPhone;
    if (cleanName) existing.name = cleanName;
    if (noteText) existing.note = noteText;
    return existing.hn || '';
  }

  db.customers.unshift({
    hn: hn || '',
    name: cleanName,
    phone: cleanPhone,
    source: customerType || 'ลูกค้าใหม่',
    note: noteText || ''
  });
  return hn || '';
}

function updateAdminBillPreview() {
  const billsEl = document.getElementById('admBillsCount');
  const previewEl = document.getElementById('admBillPreviewText');
  if (!billsEl || !previewEl) return;
  const bills = Math.max(0, parseInt(billsEl.value || '0', 10));
  previewEl.textContent = `ค่าคอม: ${baht(bills * ADMIN_BILL_COMMISSION_RATE)}`;
}

function openSelectAdminModal() {
  if (!pendingBookingDraft) return;
  chosenFinalAdmin = '';
  document.getElementById('confirmFinalBookingBtn').disabled = true;

  const d = pendingBookingDraft;
  const timeDisplay = d.timeSlot === 'ยังไม่นัดเวลา' ? 'ยังไม่นัดเวลา' : `${d.timeSlot} น.`;
  const schedSummary = d.isHeld ? `<strong>ยังไม่นัดวัน</strong>` : `นัดวันที่ ${d.date} • ${timeDisplay}`;

  document.getElementById('pendingBookingSummaryBox').innerHTML = `
    <div class="font-extrabold text-purple-950 text-sm">${escapeHtml(d.customerName)} • โทร ${d.phone}</div>
    <div class="text-purple-800">รายการ (${d.courses.length}): <strong>${escapeHtml(d.course)}</strong></div>
    <div class="text-purple-700">${schedSummary} • นัดแพทย์: <strong>${d.doctorOption}</strong></div>
    <div class="pt-1 font-bold ${d.isCourseUse ? 'text-amber-800' : 'text-fuchsia-800'}">
      ${d.isCourseUse ? 'ลูกค้าใช้คอร์ส' : `ยอดจอง: ${baht(d.amount)} • ${d.billsCount} บิล • สลิป ${d.slips.length} รูป`}
    </div>
  `;

  renderSelectAdminModalDropdown();
  document.getElementById('selectAdminModal').classList.remove('hidden');
}

function renderSelectAdminModalDropdown() {
  const sel = document.getElementById('selectAdminModalSelect');
  if (!sel || !db) return;
  const optionsHtml = [
    `<option value="" style="background-color:#ffffff;color:#6b21a8;font-weight:700;">-- เลือกแอดมิน --</option>`
  ];
  db.admins.forEach((adm, idx) => {
    const bgHex = idx % 2 === 0 ? '#f3e8ff' : '#ffffff';
    optionsHtml.push(
      `<option value="${escapeHtml(adm)}" style="background-color:${bgHex};color:#2e1065;font-weight:700;">${idx + 1}. ${escapeHtml(adm)}</option>`
    );
  });
  sel.innerHTML = optionsHtml.join('');
  sel.value = '';
}

function onSelectFinalAdminChange() {
  const sel = document.getElementById('selectAdminModalSelect');
  chosenFinalAdmin = sel ? sel.value : '';
  document.getElementById('confirmFinalBookingBtn').disabled = !chosenFinalAdmin;
}

function closeSelectAdminModal() {
  const modal = document.getElementById('selectAdminModal');
  if (modal) modal.classList.add('hidden');
}

async function finalizeBookingWithAdmin() {
  if (!pendingBookingDraft || !chosenFinalAdmin) return;

  const d = pendingBookingDraft;
  const resolvedHn = ensureCustomerRecord(d.hnRaw, d.customerName, d.phone, d.customerType, d.channel);
  saveNewCoursesToCatalog(d.courses);

  showToast('กำลังอัปโหลดสลิปและบันทึกข้อมูล...');
  const uploadedSlips = await uploadSlipsToSupabase(d.slips);

  const newBooking = {
    id: 'BK-' + Date.now().toString().slice(-5),
    adminName: chosenFinalAdmin,
    hn: resolvedHn,
    customerName: d.customerName,
    phone: d.phone,
    customerType: d.customerType,
    isCourseUse: d.isCourseUse,
    channel: d.channel,
    date: d.date,
    bookedDate: d.bookedDate || getTodayISO(),
    timeSlot: d.timeSlot,
    doctorOption: d.doctorOption,
    courses: d.courses,
    course: d.course,
    amount: d.amount,
    billsCount: d.billsCount,
    slips: uploadedSlips,
    note: d.note,
    isHeld: Boolean(d.isHeld),
    lastEditedBy: ''
  };

  const savedRow = await insertBookingToSupabase(newBooking);
  if (savedRow?.id) newBooking.id = savedRow.id;
  await upsertCustomerToSupabase(resolvedHn, d.customerName, d.phone, d.customerType, d.channel);

  db.bookings.unshift(newBooking);
  saveLocalDb();

  const savedAdmin = chosenFinalAdmin;
  pendingBookingDraft = null;
  chosenFinalAdmin = '';
  admPendingSlips = [];
  admIsHoldBooking = false;

  const formEl = document.getElementById('adminBookingForm');
  if (formEl) formEl.reset();
  document.querySelectorAll('input[name="admCustomerType"]').forEach(el => { el.checked = false; });
  const lineRadio = document.querySelector('input[name="admChannel"][value="Line"]');
  if (lineRadio) lineRadio.checked = true;
  document.querySelectorAll('input[name="admDoctorOption"]').forEach(el => { el.checked = false; });
  const courseUseEl = document.getElementById('admIsCourseUse');
  if (courseUseEl) courseUseEl.checked = false;
  onAdmCustomerTypeChange();
  toggleCourseUseMode('adm');
  applyHoldBookingUI();
  document.getElementById('admDate').value = '';
  document.getElementById('admBillsCount').value = 1;
  document.getElementById('admHnMatchStatus').textContent = '';
  initAdminCourseRows(['']);
  renderSlipsPreview('adm');
  updateAdminBillPreview();

  closeSelectAdminModal();
  renderAll();
  showToast(`บันทึกใบจองโดยแอดมิน ${savedAdmin} เรียบร้อยแล้ว`);
}

function openEditBookingModal(bookingId) {
  const bk = db?.bookings?.find(b => b.id === bookingId);
  if (!bk) return;

  document.getElementById('editBookingId').value = bk.id;
  document.getElementById('editHn').value = bk.hn || '';
  document.getElementById('editCustomerName').value = bk.customerName || '';
  document.getElementById('editPhone').value = sanitizePhone(bk.phone);

  const editCoursesBox = document.getElementById('editCoursesContainer');
  editCoursesBox.innerHTML = '';
  const coursesList = Array.isArray(bk.courses) && bk.courses.length ? bk.courses : [bk.course || ''];
  coursesList.forEach(item => addCourseRow('editCoursesContainer', item));

  document.getElementById('editDate').value = bk.date || '';
  document.getElementById('editTimeSlot').innerHTML = buildTimeSlotOptionsHtml(bk.timeSlot || '11:00');

  const docVal = normalizeDoctorOption(bk.doctorOption);
  const docRadio = document.querySelector(`input[name="editDoctorOption"][value="${docVal}"]`);
  if (docRadio) docRadio.checked = true;

  document.getElementById('editAmount').value = bk.amount ?? 0;
  document.getElementById('editBillsCount').value = bk.billsCount ?? 0;

  const payWrapper = document.getElementById('editPaymentFieldsWrapper');
  const slipsWrapper = document.getElementById('editSlipsFieldWrapper');
  if (bk.isCourseUse) {
    payWrapper.classList.add('hidden');
    if (slipsWrapper) slipsWrapper.classList.add('hidden');
    document.getElementById('editAmount').required = false;
    document.getElementById('editBillsCount').required = false;
  } else {
    payWrapper.classList.remove('hidden');
    if (slipsWrapper) slipsWrapper.classList.remove('hidden');
    document.getElementById('editAmount').required = true;
    document.getElementById('editBillsCount').required = true;
  }

  editPendingSlips = Array.isArray(bk.slips) ? [...bk.slips] : [];
  renderSlipsPreview('edit');

  document.getElementById('editNote').value = bk.note || '';
  document.getElementById('editEditorNameInput').value = '';
  syncEditConfirmButtonState();

  document.getElementById('editBookingModal').classList.remove('hidden');
}

function closeEditBookingModal() {
  const modal = document.getElementById('editBookingModal');
  if (modal) modal.classList.add('hidden');
}

function syncEditConfirmButtonState() {
  const editorName = (document.getElementById('editEditorNameInput')?.value || '').trim();
  const btn = document.getElementById('confirmEditBookingBtn');
  if (btn) btn.disabled = editorName.length === 0;
}

async function deleteBooking(id) {
  if (!db) return;
  db.bookings = db.bookings.filter(b => b.id !== id);
  saveLocalDb();
  await deleteBookingInSupabase(id);
  renderAll();
  showToast('ลบรายการแล้ว');
}

function renderAdminView(selectedDate) {
  const tbody = document.getElementById('adminBookingsTableBody');
  if (!tbody || !db) return;

  const dailyBookings = db.bookings.filter(b => getBookingRecordDate(b) === selectedDate && !b.isCourseUse);
  const dailyBills = dailyBookings.reduce((s, b) => s + Number(b.billsCount || 0), 0);
  const dailySum = dailyBookings.reduce((s, b) => s + Number(b.amount || 0), 0);

  const billsEl = document.getElementById('admDailyBillsCount');
  const sumEl = document.getElementById('admDailyBookingSum');
  if (billsEl) billsEl.textContent = `${dailyBills} บิล`;
  if (sumEl) sumEl.textContent = baht(dailySum);

  const formattedToday = formatThaiShortDate(selectedDate);
  const b1 = document.getElementById('admTodayDateBadge1');
  const b2 = document.getElementById('admTodayDateBadge2');
  if (b1) b1.textContent = formattedToday;
  if (b2) b2.textContent = formattedToday;

  if (!db.bookings.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="py-6 text-center text-purple-400">ยังไม่มีรายการจอง</td></tr>`;
    return;
  }

  tbody.innerHTML = db.bookings.map(b => {
    const typeBadge = b.customerType === 'ลูกค้าใหม่'
      ? 'bg-fuchsia-100 text-fuchsia-800'
      : 'bg-purple-100 text-purple-800';
    const courseUseBadge = b.isCourseUse
      ? `<span class="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">ใช้คอร์ส</span>`
      : '';

    const timeDisplay = b.timeSlot && b.timeSlot !== 'ยังไม่นัดเวลา' ? `${b.timeSlot} น.` : 'ยังไม่นัดเวลา';
    const schedText = b.isHeld || !b.date
      ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">เก็บวันนัด</span>`
      : `${b.date} • <strong>${timeDisplay}</strong>`;

    const editedMeta = b.lastEditedBy
      ? `<div class="text-[11px] text-fuchsia-700 font-semibold mt-0.5">ผู้แก้ล่าสุด: ${escapeHtml(b.lastEditedBy)}</div>`
      : '';

    const coursesList = Array.isArray(b.courses) && b.courses.length ? b.courses : [b.course || '-'];
    const coursesHtml = coursesList.map(item =>
      `<span class="inline-block mr-1 mb-1 px-2 py-0.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 text-xs font-semibold">${escapeHtml(item)}</span>`
    ).join('');

    const docText = normalizeDoctorOption(b.doctorOption);
    const docBadgeCls = docText === 'พบ' ? 'bg-purple-900 text-white' : 'bg-purple-100 text-purple-800';

    const paymentCellHtml = b.isCourseUse
      ? `<span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">ใช้คอร์ส</span>`
      : `<div class="font-bold text-purple-950">${baht(b.amount)}</div><div class="text-xs font-bold text-fuchsia-800">${b.billsCount} บิล</div>`;

    const slipCount = Array.isArray(b.slips) ? b.slips.length : 0;
    const slipCellHtml = slipCount > 0
      ? `<button type="button" onclick="openBookingSlipsModal('${b.id}')" class="px-2.5 py-1 rounded-lg bg-fuchsia-100 hover:bg-fuchsia-200 text-fuchsia-900 text-xs font-extrabold cursor-pointer transition">ดูสลิป (${slipCount})</button>`
      : `<span class="text-xs text-purple-400">-</span>`;

    return `
      <tr class="hover:bg-purple-50/50">
        <td class="py-2.5 px-3 font-extrabold text-purple-950">${escapeHtml(b.adminName || 'sho')}</td>
        <td class="py-2.5 px-3">
          <div class="font-bold text-purple-900">${b.hn ? escapeHtml(b.hn) : '<span class="text-[11px] text-amber-700">รอใส่ HN หน้าคลินิก</span>'}</div>
          <div class="flex flex-wrap gap-1 mt-0.5">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${typeBadge}">${escapeHtml(b.customerType || 'ลูกค้าเก่า')}</span>
            ${courseUseBadge}
          </div>
        </td>
        <td class="py-2.5 px-3">
          <div class="font-semibold text-purple-950">${escapeHtml(b.customerName)}</div>
          <div class="text-xs font-bold text-purple-600 tracking-wide">${sanitizePhone(b.phone)}</div>
          ${editedMeta}
        </td>
        <td class="py-2.5 px-3">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-purple-900 text-white">${escapeHtml(b.channel || 'Line')}</span>
        </td>
        <td class="py-2.5 px-3 font-semibold text-purple-900 whitespace-nowrap">${schedText}</td>
        <td class="py-2.5 px-3 max-w-[220px]">${coursesHtml}</td>
        <td class="py-2.5 px-3">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${docBadgeCls}">
            ${docText}
          </span>
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap">${paymentCellHtml}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">${slipCellHtml}</td>
        <td class="py-2.5 px-3 whitespace-nowrap space-x-2">
          <button type="button" onclick="openEditBookingModal('${b.id}')" class="px-2.5 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 text-xs font-bold cursor-pointer">แก้ไข</button>
          <button type="button" onclick="deleteBooking('${b.id}')" class="text-xs text-rose-600 hover:underline font-semibold cursor-pointer">ลบ</button>
        </td>
      </tr>
    `;
  }).join('');
}

window.addEventListener('DOMContentLoaded', async () => {
  if (window.__appPartialsReady) {
    try { await window.__appPartialsReady; } catch (e) {}
  }

  populateTimeSlotsPurpleWhite();
  initAdminCourseRows(['']);
  renderSlipsPreview('adm');
  onAdmCustomerTypeChange();
  applyHoldBookingUI();
  updateAdminBillPreview();

  const adminBookingForm = document.getElementById('adminBookingForm');
  if (adminBookingForm) {
    adminBookingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!activeSession || activeSession.role !== 'Admin') return;

      const customerType = document.querySelector('input[name="admCustomerType"]:checked')?.value || '';
      if (!customerType) {
        showToast('กรุณาเลือกประเภทลูกค้า');
        return;
      }

      const phone = sanitizePhone(document.getElementById('admPhone').value);
      if (phone.length !== 10) {
        showToast('กรุณากรอกเบอร์โทรให้ครบ 10 หลัก');
        document.getElementById('admPhone').focus();
        return;
      }

      const courses = getCourseValues('admCoursesContainer');
      if (!courses.length) {
        showToast('กรุณากรอกรายการที่จองอย่างน้อย 1 รายการ');
        return;
      }

      const isCourseUse = customerType === 'ลูกค้าเก่า' && document.getElementById('admIsCourseUse').checked;
      const channel = document.querySelector('input[name="admChannel"]:checked')?.value || 'Line';
      const name = document.getElementById('admCustomerName').value.trim();
      const hnRaw = normalizeHn(document.getElementById('admHnInput').value);
      const rawDate = admIsHoldBooking ? '' : document.getElementById('admDate').value;
      const isHeld = admIsHoldBooking || !rawDate;
      const date = isHeld ? '' : rawDate;
      const timeSlot = isHeld ? 'ยังไม่นัดเวลา' : (document.getElementById('admTimeSlot').value || 'ยังไม่นัดเวลา');
      const doctorOption = document.querySelector('input[name="admDoctorOption"]:checked')?.value || '';
      if (!doctorOption) {
        showToast('กรุณาเลือกนัดแพทย์ (พบ / ไม่พบ)');
        return;
      }
      const amount = isCourseUse ? 0 : Math.max(0, Number(document.getElementById('admAmount').value || 0));
      const billsCount = isCourseUse ? 0 : Math.max(0, parseInt(document.getElementById('admBillsCount').value || '0', 10));
      const note = document.getElementById('admNote').value.trim();

      pendingBookingDraft = {
        hnRaw,
        customerName: name,
        phone,
        customerType,
        isCourseUse,
        isHeld,
        channel,
        date,
        bookedDate: getTodayISO(),
        timeSlot,
        doctorOption,
        courses,
        course: courses.join(', '),
        amount,
        billsCount,
        slips: isCourseUse ? [] : [...admPendingSlips],
        note
      };

      openSelectAdminModal();
    });
  }

  const editBookingForm = document.getElementById('editBookingForm');
  if (editBookingForm) {
    editBookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editorName = (document.getElementById('editEditorNameInput').value || '').trim();
      if (!editorName) {
        syncEditConfirmButtonState();
        return;
      }

      const phone = sanitizePhone(document.getElementById('editPhone').value);
      if (phone.length !== 10) {
        showToast('กรุณากรอกเบอร์โทรให้ครบ 10 หลัก (ตัวเลขเท่านั้น)');
        return;
      }

      const courses = getCourseValues('editCoursesContainer');
      if (!courses.length) {
        showToast('กรุณากรอกรายการที่จองอย่างน้อย 1 รายการ');
        return;
      }

      const id = document.getElementById('editBookingId').value;
      const idx = db.bookings.findIndex(b => b.id === id);
      if (idx === -1) return;

      const existing = db.bookings[idx];
      const newDate = document.getElementById('editDate').value;
      const newTime = document.getElementById('editTimeSlot').value;
      const isCourseUse = existing.isCourseUse;
      const doctorOption = document.querySelector('input[name="editDoctorOption"]:checked')?.value || existing.doctorOption || 'พบ';
      const newHn = normalizeHn(document.getElementById('editHn').value);
      const newName = document.getElementById('editCustomerName').value.trim();

      saveNewCoursesToCatalog(courses);
      const uploadedSlips = isCourseUse ? [] : await uploadSlipsToSupabase(editPendingSlips);

      const updatedBooking = {
        ...existing,
        hn: newHn,
        customerName: newName,
        phone,
        courses,
        course: courses.join(', '),
        date: newDate,
        isHeld: !newDate,
        timeSlot: newTime,
        doctorOption,
        amount: isCourseUse ? 0 : Math.max(0, Number(document.getElementById('editAmount').value || 0)),
        billsCount: isCourseUse ? 0 : Math.max(0, parseInt(document.getElementById('editBillsCount').value || '0', 10)),
        slips: uploadedSlips,
        note: document.getElementById('editNote').value.trim(),
        lastEditedBy: editorName
      };

      db.bookings[idx] = updatedBooking;
      ensureCustomerRecord(newHn, newName, phone, existing.customerType, existing.channel);
      saveLocalDb();

      await updateBookingInSupabase(updatedBooking);
      await upsertCustomerToSupabase(newHn, newName, phone, existing.customerType, existing.channel);

      closeEditBookingModal();
      renderAll();
      showToast(`บันทึกการแก้ไขโดย ${editorName} แล้ว`);
    });
  }
});