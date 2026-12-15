const DEFAULT_SUPABASE_URL = 'https://oxjchyjqhsaenfozwhad.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_j-VZmWq0M9LI1KYwj3dtpQ_BVljhFo9';
const SLIP_BUCKET = 'slips';

const STORAGE_KEY = 'mular_clinic_live_v6';
const REALTIME_CFG_KEY = 'mular_clinic_rt_cfg_v2';

const ADMIN_SHARED_CODE = 'mularadmin';
const DEFAULT_STAFF_ACCOUNTS = [
  { id: 'acc-sale-1', name: 'เซลล์ 1', role: 'Sale', code: 'mularsale1010' },
  { id: 'acc-sale-2', name: 'เซลล์ 2', role: 'Sale', code: 'mularsale1122' },
  { id: 'acc-mgr-1',  name: 'ผู้จัดการ', role: 'Manager', code: 'mularbd4321' },
  { id: 'acc-ceo-1',  name: 'CEO', role: 'CEO', code: 'mularceo9999' }
];

const DEFAULT_ADMINS = ['sho', 'pie', 'kate', 'somo'];
const DEFAULT_COURSES = ['mon 2.5mg', 'mon 5mg', 'mon 7.5mg'];
const ADMIN_BILL_COMMISSION_RATE = 50;

let supabaseClient = null;
let realtimeChannel = null;
let isCloudConnected = false;
let isSyncingCloud = false;

function getRealtimeConfig() {
  try {
    const cfg = JSON.parse(localStorage.getItem(REALTIME_CFG_KEY) || 'null');
    return {
      url: (cfg?.url || DEFAULT_SUPABASE_URL).trim(),
      key: (cfg?.key || DEFAULT_SUPABASE_KEY).trim()
    };
  } catch (e) {
    return { url: DEFAULT_SUPABASE_URL, key: DEFAULT_SUPABASE_KEY };
  }
}

function initSupabaseClient() {
  const cfg = getRealtimeConfig();
  if (!cfg.url || !cfg.key || !window.supabase || typeof window.supabase.createClient !== 'function') {
    supabaseClient = null;
    isCloudConnected = false;
    updateConnectionIndicators();
    return null;
  }

  try {
    supabaseClient = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    isCloudConnected = true;
    subscribeRealtimeChanges();
  } catch (err) {
    console.error('Supabase init error:', err);
    supabaseClient = null;
    isCloudConnected = false;
  }
  updateConnectionIndicators();
  return supabaseClient;
}

function updateConnectionIndicators() {
  const pill = document.getElementById('realtimePill');
  const loginBadge = document.getElementById('loginSyncStatusBadge');
  if (isCloudConnected) {
    if (pill) {
      pill.textContent = 'Supabase Connected';
      pill.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 font-bold';
    }
    if (loginBadge) {
      loginBadge.textContent = 'เชื่อมต่อ Supabase เรียลไทม์แล้ว';
    }
  } else {
    if (pill) {
      pill.textContent = 'Local Mode';
      pill.className = 'text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-100 border border-amber-300/30 font-bold';
    }
    if (loginBadge) {
      loginBadge.textContent = 'โหมดสำรองในเครื่อง';
    }
  }
}

function subscribeRealtimeChanges() {
  if (!supabaseClient) return;
  try {
    if (realtimeChannel) {
      supabaseClient.removeChannel(realtimeChannel);
    }
    realtimeChannel = supabaseClient
      .channel('mular-clinic-realtime-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        if (!isSyncingCloud && typeof syncFromCloud === 'function') syncFromCloud(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, () => {
        if (!isSyncingCloud && typeof syncFromCloud === 'function') syncFromCloud(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => {
        if (!isSyncingCloud && typeof syncFromCloud === 'function') syncFromCloud(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'refunds' }, () => {
        if (!isSyncingCloud && typeof syncFromCloud === 'function') syncFromCloud(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_accounts' }, () => {
        if (!isSyncingCloud && typeof syncFromCloud === 'function') syncFromCloud(false);
      })
      .subscribe();
  } catch (err) {
    console.warn('Realtime subscription warning:', err);
  }
}

function isUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(val || ''));
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const byteStr = atob(parts[1] || '');
  const ab = new ArrayBuffer(byteStr.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteStr.length; i++) {
    ia[i] = byteStr.charCodeAt(i);
  }
  return new Blob([ab], { type: mime });
}

async function uploadSlipsToSupabase(slipsArray) {
  if (!supabaseClient || !Array.isArray(slipsArray) || !slipsArray.length) {
    return slipsArray || [];
  }

  const uploadedUrls = [];
  for (let i = 0; i < slipsArray.length; i++) {
    const item = slipsArray[i];
    if (!item) continue;

    if (typeof item === 'string' && /^https?:\/\//i.test(item)) {
      uploadedUrls.push(item);
      continue;
    }

    if (typeof item === 'string' && item.startsWith('data:image/')) {
      try {
        const blob = dataUrlToBlob(item);
        const ext = blob.type.includes('png') ? 'png' : 'jpg';
        const filePath = `bookings/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

        const { error: upErr } = await supabaseClient.storage
          .from(SLIP_BUCKET)
          .upload(filePath, blob, { contentType: blob.type, upsert: false });

        if (upErr) {
          console.warn('Upload slip to storage failed, keep image data:', upErr.message);
          uploadedUrls.push(item);
        } else {
          const { data: pubData } = supabaseClient.storage
            .from(SLIP_BUCKET)
            .getPublicUrl(filePath);
          uploadedUrls.push(pubData?.publicUrl || item);
        }
      } catch (err) {
        console.warn('Slip upload error:', err);
        uploadedUrls.push(item);
      }
    }
  }
  return uploadedUrls;
}

function parseSlipsField(rawVal) {
  if (Array.isArray(rawVal)) return rawVal.filter(Boolean);
  if (!rawVal) return [];
  if (typeof rawVal === 'string') {
    try {
      const parsed = JSON.parse(rawVal);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch (e) {}
    if (/^https?:\/\//i.test(rawVal) || rawVal.startsWith('data:image/')) {
      return [rawVal];
    }
  }
  return [];
}

async function upsertCustomerToSupabase(hn, name, phone, customerType, noteText) {
  const cleanName = (name || '').trim();
  const cleanPhone = sanitizePhone(phone);
  const cleanHn = normalizeHn(hn) || null;
  if (!supabaseClient || !cleanName) return;

  try {
    let existingRow = null;
    if (cleanHn) {
      const { data } = await supabaseClient.from('customers').select('*').eq('hn_number', cleanHn).maybeSingle();
      existingRow = data;
    }
    if (!existingRow && cleanPhone.length === 10) {
      const { data } = await supabaseClient.from('customers').select('*').eq('phone', cleanPhone).maybeSingle();
      existingRow = data;
    }

    if (existingRow) {
      await supabaseClient.from('customers').update({
        hn_number: cleanHn || existingRow.hn_number,
        full_name: cleanName,
        phone: cleanPhone || existingRow.phone,
        customer_type: customerType || existingRow.customer_type || 'ลูกค้าใหม่',
        notes: noteText || existingRow.notes || ''
      }).eq('id', existingRow.id);
    } else {
      await supabaseClient.from('customers').insert([{
        hn_number: cleanHn,
        full_name: cleanName,
        phone: cleanPhone || null,
        customer_type: customerType || 'ลูกค้าใหม่',
        notes: noteText || ''
      }]);
    }
  } catch (err) {
    console.warn('Upsert customer to Supabase warning:', err);
  }
}

async function insertBookingToSupabase(bkObj) {
  if (!supabaseClient) return null;
  const statusText = bkObj.isCourseUse ? 'ใช้คอร์ส' : (bkObj.isHeld || !bkObj.date ? 'เก็บวันนัด' : 'จองแล้ว');
  const payload = {
    hn_number: bkObj.hn || null,
    customer_name: bkObj.customerName,
    phone: bkObj.phone || null,
    admin_name: bkObj.adminName || 'sho',
    channel: bkObj.channel || 'Line',
    appointment_date: bkObj.date || null,
    appointment_time: bkObj.timeSlot || null,
    booked_date: bkObj.bookedDate || getTodayISO(),
    doctor_name: bkObj.doctorOption || null,
    booking_items: bkObj.course || '',
    booking_amount: Number(bkObj.amount || 0),
    bill_count: Number(bkObj.billsCount || 0),
    slip_url: JSON.stringify(bkObj.slips || []),
    slip_path: Array.isArray(bkObj.slips) && bkObj.slips.length ? bkObj.slips[0] : null,
    status: statusText
  };

  const { data, error } = await supabaseClient
    .from('bookings')
    .insert([payload])
    .select()
    .single();

  if (error) {
    console.error('Insert booking error:', error);
    showToast('บันทึกขึ้นเครื่องแล้ว แต่บันทึกลงตาราง bookings ไม่สำเร็จ: ' + error.message);
    return null;
  }
  return data;
}

async function updateBookingInSupabase(bkObj) {
  if (!supabaseClient || !isUuid(bkObj.id)) return;
  const statusText = bkObj.isCourseUse ? 'ใช้คอร์ส' : (bkObj.isHeld || !bkObj.date ? 'เก็บวันนัด' : 'จองแล้ว');
  const { error } = await supabaseClient
    .from('bookings')
    .update({
      hn_number: bkObj.hn || null,
      customer_name: bkObj.customerName,
      phone: bkObj.phone || null,
      admin_name: bkObj.adminName || 'sho',
      channel: bkObj.channel || 'Line',
      appointment_date: bkObj.date || null,
      appointment_time: bkObj.timeSlot || null,
      doctor_name: bkObj.doctorOption || null,
      booking_items: bkObj.course || '',
      booking_amount: Number(bkObj.amount || 0),
      bill_count: Number(bkObj.billsCount || 0),
      slip_url: JSON.stringify(bkObj.slips || []),
      slip_path: Array.isArray(bkObj.slips) && bkObj.slips.length ? bkObj.slips[0] : null,
      status: statusText
    })
    .eq('id', bkObj.id);

  if (error) console.warn('Update booking error:', error);
}

async function deleteBookingInSupabase(id) {
  if (!supabaseClient || !isUuid(id)) return;
  const { error } = await supabaseClient.from('bookings').delete().eq('id', id);
  if (error) console.warn('Delete booking error:', error);
}

async function insertPaymentToSupabase(payObj) {
  if (!supabaseClient) return null;
  const { data, error } = await supabaseClient
    .from('payments')
    .insert([{
      hn_number: payObj.hn || null,
      customer_name: payObj.customerName,
      service_date: payObj.date || getTodayISO(),
      payment_amount: Number(payObj.paidAtClinic || 0),
      payment_method: payObj.channel || 'เงินโอน',
      doctor_name: payObj.doctorName || '',
      doctor_fee: Number(payObj.doctorFee || 0),
      bt_name: payObj.btName || '',
      bt_fee: Number(payObj.btFee || 0),
      sale_account: activeSession?.label || 'เซลล์'
    }])
    .select()
    .single();

  if (error) console.warn('Insert payment error:', error);
  return data;
}

async function deletePaymentInSupabase(id) {
  if (!supabaseClient || !isUuid(id)) return;
  await supabaseClient.from('payments').delete().eq('id', id);
}

async function insertRefundToSupabase(refObj) {
  if (!supabaseClient) return null;
  const { data, error } = await supabaseClient
    .from('refunds')
    .insert([{
      hn_number: refObj.hn === '-' ? null : refObj.hn,
      customer_name: refObj.customer,
      refund_amount: Number(refObj.amount || 0),
      reason: refObj.reason || '',
      status: 'รอดำเนินการ'
    }])
    .select()
    .single();

  if (error) console.warn('Insert refund error:', error);
  return data;
}

async function deleteRefundInSupabase(id) {
  if (!supabaseClient || !isUuid(id)) return;
  await supabaseClient.from('refunds').delete().eq('id', id);
}

async function insertStaffAccountToSupabase(accObj) {
  if (!supabaseClient) return null;
  const roleDb = accObj.role === 'CEO' ? 'ceo' : (accObj.role === 'Manager' ? 'manager' : 'sale');
  const { data, error } = await supabaseClient
    .from('staff_accounts')
    .insert([{
      username: accObj.code,
      display_name: accObj.name,
      role: roleDb,
      passcode: accObj.code,
      is_active: true
    }])
    .select()
    .single();

  if (error) console.warn('Insert staff account error:', error);
  return data;
}

async function deleteStaffAccountInSupabase(id) {
  if (!supabaseClient || !isUuid(id)) return;
  await supabaseClient.from('staff_accounts').delete().eq('id', id);
}