function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getFirstDayOfMonthISO(isoDate) {
  const base = isoDate || getTodayISO();
  return `${base.slice(0, 7)}-01`;
}

function addDaysISO(baseISO, deltaDays) {
  const d = new Date(baseISO + 'T12:00:00');
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatThaiShortDate(iso) {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getBookingRecordDate(b) {
  return (b && (b.bookedDate || b.date)) ? String(b.bookedDate || b.date).slice(0, 10) : '';
}

function normalizeHn(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  return s.replace(/^HN[\s-]+/i, 'HN');
}

function sanitizePhone(val) {
  return String(val || '').replace(/\D/g, '').slice(0, 10);
}

function enforcePhoneDigits(inputEl) {
  const cleaned = sanitizePhone(inputEl.value);
  if (inputEl.value !== cleaned) {
    inputEl.value = cleaned;
  }
}

function normalizeDoctorOption(val) {
  if (val === 'พบหมอ' || val === 'พบ') return 'พบ';
  return 'ไม่พบ';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function baht(n) {
  return `฿${Number(n || 0).toLocaleString('th-TH')}`;
}

function createInitialData() {
  return {
    admins: [...DEFAULT_ADMINS],
    courseCatalog: [...DEFAULT_COURSES],
    staffAccounts: [...DEFAULT_STAFF_ACCOUNTS],
    customers: [],
    bookings: [],
    payments: [],
    refunds: []
  };
}

let db = null;
let activeSession = null;
let activeMainTab = 'roleTab';
let selectedCalendarDate = getTodayISO();
let calendarMonthCursor = new Date(getTodayISO() + 'T12:00:00');
let mgrBarChart = null;
let mgrDoughnutChart = null;
let toastTimer = null;

let admIsHoldBooking = false;
let admPendingSlips = [];
let editPendingSlips = [];
let pendingBookingDraft = null;
let chosenFinalAdmin = '';

function showToast(msg) {
  const el = document.getElementById('toastBanner');
  if (!el) return;
  const msgEl = document.getElementById('toastMessage');
  if (msgEl) msgEl.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function hideToast() {
  const el = document.getElementById('toastBanner');
  if (el) el.classList.add('hidden');
}

function hideDropdown(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function saveNewCoursesToCatalog(courseList) {
  if (!db) return;
  if (!db.courseCatalog) db.courseCatalog = [...DEFAULT_COURSES];
  (courseList || []).forEach(item => {
    const clean = String(item || '').trim();
    if (!clean) return;
    const exists = db.courseCatalog.some(c => c.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      db.courseCatalog.push(clean);
    }
  });
}

function normalizeDbShape(rawObj) {
  const base = createInitialData();
  const src = rawObj || {};

  const mergedAdmins = [...DEFAULT_ADMINS];
  (src.admins || []).forEach(a => {
    if (a && !mergedAdmins.includes(a)) mergedAdmins.push(a);
  });

  const mergedCourses = [...DEFAULT_COURSES];
  (src.courseCatalog || []).forEach(c => {
    const clean = String(c || '').trim();
    if (clean && !mergedCourses.some(x => x.toLowerCase() === clean.toLowerCase())) {
      mergedCourses.push(clean);
    }
  });

  const staffAccounts = Array.isArray(src.staffAccounts) && src.staffAccounts.length
    ? src.staffAccounts
    : [...DEFAULT_STAFF_ACCOUNTS];

  const customers = (src.customers || []).map(c => ({
    id: c.id || null,
    hn: normalizeHn(c.hn),
    name: c.name || '',
    phone: sanitizePhone(c.phone),
    source: c.source || 'ลูกค้าใหม่',
    note: c.note || ''
  }));

  const bookings = (src.bookings || []).map(b => {
    const coursesArr = Array.isArray(b.courses) && b.courses.length
      ? b.courses
      : (b.course ? String(b.course).split(',').map(s => s.trim()).filter(Boolean) : ['']);
    return {
      id: b.id || ('BK-' + Math.random().toString(36).slice(2, 7)),
      adminName: b.adminName || 'sho',
      hn: normalizeHn(b.hn),
      customerName: b.customerName || '',
      phone: sanitizePhone(b.phone),
      customerType: b.customerType || 'ลูกค้าใหม่',
      isCourseUse: Boolean(b.isCourseUse),
      channel: b.channel || 'Line',
      date: b.date || '',
      bookedDate: b.bookedDate || b.date || getTodayISO(),
      timeSlot: b.timeSlot || 'ยังไม่นัดเวลา',
      doctorOption: normalizeDoctorOption(b.doctorOption),
      courses: coursesArr,
      course: coursesArr.join(', '),
      amount: Number(b.amount || 0),
      billsCount: Number(b.billsCount || 0),
      slips: Array.isArray(b.slips) ? b.slips : [],
      note: b.note || '',
      isHeld: Boolean(b.isHeld),
      lastEditedBy: b.lastEditedBy || ''
    };
  });

  const payments = (src.payments || []).map(p => ({
    id: p.id || ('PAY-' + Math.random().toString(36).slice(2, 7)),
    hn: normalizeHn(p.hn),
    customerName: p.customerName || '',
    phone: sanitizePhone(p.phone),
    date: p.date || getTodayISO(),
    courseName: p.courseName || '',
    coursePrice: Number(p.coursePrice || 0),
    bookedDeposit: Number(p.bookedDeposit || 0),
    paidAtClinic: Number(p.paidAtClinic || 0),
    channel: p.channel || 'เงินโอน',
    doctorName: p.doctorName || '',
    doctorFee: Number(p.doctorFee || 0),
    btName: p.btName || '',
    btFee: Number(p.btFee || 0)
  }));

  const refunds = (src.refunds || []).map(r => ({
    id: r.id || ('REF-' + Math.random().toString(36).slice(2, 7)),
    date: r.date || getTodayISO(),
    hn: normalizeHn(r.hn) || '-',
    customer: r.customer || '',
    amount: Number(r.amount || 0),
    reason: r.reason || ''
  }));

  return {
    ...base,
    admins: mergedAdmins,
    courseCatalog: mergedCourses,
    staffAccounts,
    customers,
    bookings,
    payments,
    refunds
  };
}

function loadLocalDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    db = raw ? normalizeDbShape(JSON.parse(raw)) : createInitialData();
  } catch (e) {
    db = createInitialData();
  }
  if (typeof renderStaffAccountsQuickLogin === 'function') renderStaffAccountsQuickLogin();
  if (typeof renderStaffAccountsTable === 'function') renderStaffAccountsTable();
}

function saveLocalDb() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    return false;
  }
}

async function syncFromCloud(showNotice = false) {
  if (!supabaseClient) {
    loadLocalDb();
    if (activeSession) renderAll();
    return;
  }

  isSyncingCloud = true;
  try {
    const [custRes, bookRes, payRes, refRes, accRes] = await Promise.all([
      supabaseClient.from('customers').select('*').order('created_at', { ascending: false }),
      supabaseClient.from('bookings').select('*').order('created_at', { ascending: false }),
      supabaseClient.from('payments').select('*').order('created_at', { ascending: false }),
      supabaseClient.from('refunds').select('*').order('created_at', { ascending: false }),
      supabaseClient.from('staff_accounts').select('*').order('created_at', { ascending: true })
    ]);

    const nextDb = normalizeDbShape(db || createInitialData());

    if (!custRes.error && Array.isArray(custRes.data)) {
      nextDb.customers = custRes.data.map(c => ({
        id: c.id,
        hn: normalizeHn(c.hn_number),
        name: c.full_name || '',
        phone: sanitizePhone(c.phone),
        source: c.customer_type || 'ลูกค้าใหม่',
        note: c.notes || ''
      }));
    }

    if (!bookRes.error && Array.isArray(bookRes.data)) {
      nextDb.bookings = bookRes.data.map(b => {
        const coursesArr = b.booking_items
          ? String(b.booking_items).split(',').map(s => s.trim()).filter(Boolean)
          : [''];
        const slipsList = parseSlipsField(b.slip_url);
        const isHeldVal = b.status === 'เก็บวันนัด' || !b.appointment_date;
        return {
          id: b.id,
          adminName: b.admin_name || 'sho',
          hn: normalizeHn(b.hn_number),
          customerName: b.customer_name || '',
          phone: sanitizePhone(b.phone),
          customerType: b.customer_type || (normalizeHn(b.hn_number) ? 'ลูกค้าเก่า' : 'ลูกค้าใหม่'),
          isCourseUse: b.status === 'ใช้คอร์ส',
          channel: b.channel || 'Line',
          date: b.appointment_date ? String(b.appointment_date).slice(0, 10) : '',
          bookedDate: b.booked_date ? String(b.booked_date).slice(0, 10) : getTodayISO(),
          timeSlot: b.appointment_time || 'ยังไม่นัดเวลา',
          doctorOption: normalizeDoctorOption(b.doctor_name),
          courses: coursesArr,
          course: coursesArr.join(', '),
          amount: Number(b.booking_amount || 0),
          billsCount: Number(b.bill_count || 0),
          slips: slipsList,
          note: b.notes || '',
          isHeld: isHeldVal,
          lastEditedBy: b.last_edited_by || ''
        };
      });
    }

    if (!payRes.error && Array.isArray(payRes.data)) {
      nextDb.payments = payRes.data.map(p => ({
        id: p.id,
        hn: normalizeHn(p.hn_number),
        customerName: p.customer_name || '',
        phone: sanitizePhone(p.phone),
        date: p.service_date ? String(p.service_date).slice(0, 10) : getTodayISO(),
        courseName: p.course_name || '',
        coursePrice: Number(p.course_price || 0),
        bookedDeposit: Number(p.booked_deposit || 0),
        paidAtClinic: Number(p.payment_amount || 0),
        channel: p.payment_method || 'เงินโอน',
        doctorName: p.doctor_name || '',
        doctorFee: Number(p.doctor_fee || 0),
        btName: p.bt_name || '',
        btFee: Number(p.bt_fee || 0)
      }));
    }

    if (!refRes.error && Array.isArray(refRes.data)) {
      nextDb.refunds = refRes.data.map(r => ({
        id: r.id,
        date: r.created_at ? String(r.created_at).slice(0, 10) : getTodayISO(),
        hn: normalizeHn(r.hn_number) || '-',
        customer: r.customer_name || '',
        amount: Number(r.refund_amount || 0),
        reason: r.reason || ''
      }));
    }

    if (!accRes.error && Array.isArray(accRes.data) && accRes.data.length) {
      nextDb.staffAccounts = accRes.data.map(a => ({
        id: a.id,
        name: a.display_name || a.username,
        role: (a.role || 'sale').toUpperCase() === 'CEO' ? 'CEO' : ((a.role || 'sale').toLowerCase() === 'manager' ? 'Manager' : 'Sale'),
        code: a.passcode || a.username
      }));
    }

    db = nextDb;
    saveLocalDb();
    if (typeof renderStaffAccountsQuickLogin === 'function') renderStaffAccountsQuickLogin();
    if (typeof renderStaffAccountsTable === 'function') renderStaffAccountsTable();
    if (activeSession) renderAll();
    if (showNotice) showToast('อัปเดตข้อมูลจาก Supabase ล่าสุดแล้ว');
  } catch (err) {
    console.error('Sync from Supabase error:', err);
    if (showNotice) showToast('ไม่สามารถดึงข้อมูลล่าสุดจาก Supabase ได้');
  } finally {
    isSyncingCloud = false;
  }
}

function renderAll() {
  if (!db || !activeSession) return;
  const today = getTodayISO();
  if (typeof refreshCustomerDatalist === 'function') refreshCustomerDatalist();
  if (typeof renderAdminView === 'function') renderAdminView(today);
  if (typeof renderAdminCommissionTab === 'function') renderAdminCommissionTab();
  if (typeof renderSaleView === 'function') renderSaleView(today);
  if ((activeSession.role === 'Manager' || activeSession.role === 'CEO') && typeof renderManagerView === 'function') {
    renderManagerView(today);
  }
  if (typeof renderAppointmentsTab === 'function') renderAppointmentsTab();
  if (typeof renderCustomersTable === 'function') renderCustomersTable();
  if (typeof renderStaffAccountsTable === 'function') renderStaffAccountsTable();
  if (typeof renderStaffAccountsQuickLogin === 'function') renderStaffAccountsQuickLogin();
}
