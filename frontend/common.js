/* ============================================================
   公共 UI 工具：导航、提示、模态框、下拉加载、常量
   ============================================================ */

const TYPE_META = {
  course:     { label: '课程成绩', icon: '📚', cls: 'rt-course', field: 'course_name' },
  practice:   { label: '实践活动', icon: '🧩', cls: 'rt-practice', field: 'activity_name' },
  physical:   { label: '体质测试', icon: '🏃', cls: 'rt-physical', field: 'test_name' },
  innovation: { label: '创新成果', icon: '💡', cls: 'rt-innovation', field: 'achievement_name' },
};
// 常见后端枚举别名
const TYPE_ALIASES = {
  course: 'course', course_score: 'course', academic: 'course', score: 'course', 课程成绩: 'course',
  practice: 'practice', activity: 'practice', 实践活动: 'practice',
  physical: 'physical', physical_test: 'physical', health: 'physical', 体质测试: 'physical',
  innovation: 'innovation', creative: 'innovation', achievement: 'innovation', 创新成果: 'innovation',
};
function typeKey(raw) { return TYPE_ALIASES[raw] || raw || ''; }

const STATUS_META = {
  approved: { label: '已通过', cls: 'badge-approved' },
  pending:  { label: '待审核', cls: 'badge-pending' },
  rejected: { label: '已退回', cls: 'badge-rejected' },
};
function statusKey(raw) {
  const k = String(raw || '').toLowerCase();
  // 后端真实值：待审核 / 已通过 / 已退回
  if (['已通过', 'approved', 'passed', 'accepted', '1', 'true', '通过'].includes(k)) return 'approved';
  if (['已退回', 'rejected', 'returned', 'rejected_back', '0', '退回'].includes(k)) return 'rejected';
  return 'pending';
}
function statusBadge(raw, text) {
  const m = STATUS_META[statusKey(raw)];
  return `<span class="badge ${m.cls}">${text || m.label}</span>`;
}
function recordTypeTag(raw) {
  const key = typeKey(raw);
  const m = TYPE_META[key] || { label: raw || '未知', icon: '📄', cls: '' };
  return `<span class="record-type-tag ${m.cls}"><span class="rt-icon">${m.icon}</span>${m.label}</span>`;
}

/* ---------------- Toast ---------------- */
function toast(message, type = 'info', duration = 3200) {
  let box = document.getElementById('toast-container');
  if (!box) { box = document.createElement('div'); box.id = 'toast-container'; document.body.appendChild(box); }
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="t-icon">${icons[type] || icons.info}</span><span class="t-text"></span>`;
  el.querySelector('.t-text').textContent = message;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(30px)'; el.style.transition = 'all .2s'; setTimeout(() => el.remove(), 220); }, duration);
}

/* ---------------- 模态框 ---------------- */
function openModal(id) { document.getElementById(id)?.classList.add('show'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('show'); }
function initModalDismiss() {
  document.querySelectorAll('.modal-mask').forEach(mask => {
    mask.addEventListener('click', e => { if (e.target === mask) mask.classList.remove('show'); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal-mask.show').forEach(m => m.classList.remove('show')); });
}

/* ---------------- 加载状态 ---------------- */
function setLoading(btn, loading, textWhenLoading = '处理中…') {
  if (!btn) return;
  if (loading) {
    btn.dataset.origin = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${textWhenLoading}`;
  } else {
    btn.disabled = false;
    if (btn.dataset.origin) btn.innerHTML = btn.dataset.origin;
  }
}

/* ---------------- 导航高亮 + 后端状态 ---------------- */
async function initCommon() {
  initModalDismiss();
  // 导航高亮
  const path = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') === path) a.classList.add('active');
  });
  // 后端状态灯
  const el = document.getElementById('apiStatus');
  if (el) {
    const ok = await API.ping();
    el.classList.add(ok ? 'online' : 'offline');
    el.querySelector('.status-text').textContent = ok ? '后端已连接' : '后端未连接';
    el.title = ok ? `已连接 ${API.BASE}` : `未连接 ${API.BASE}，请启动后端服务`;
    if (!ok) toast('后端服务未连接，请确认已启动（默认 127.0.0.1:8000）', 'warning', 5000);
  }
}

/* ---------------- 学生下拉 ---------------- */
async function loadStudentOptions(selectIds, opts = {}) {
  const ids = Array.isArray(selectIds) ? selectIds : [selectIds];
  try {
    const students = await API.getStudents();
    ids.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const old = sel.value;
      const placeholder = opts.placeholder || '请选择学生';
      sel.innerHTML = `<option value="">${placeholder}</option>` +
        students.map(s => `<option value="${esc(s.studentId)}">${esc(s.name)}（${esc(s.studentId)}）</option>`).join('');
      if (old && [...sel.options].some(o => o.value === old)) sel.value = old;
    });
    return students;
  } catch (e) {
    toast(e.message, 'error');
    return [];
  }
}

/* ---------------- 学期显示格式化 ---------------- */
// 将 "2025-2026-2" 格式化为 "2025-2026 第二学期"
// 注意：不能用 replace('-1'/'2')，否则会误匹配年份中的 "-2026"
function formatSemester(t) {
  const m = String(t).match(/^(.*?)-([12])$/);
  return m ? `${m[1]} ${m[2] === '1' ? '第一学期' : '第二学期'}` : String(t);
}

/* ---------------- 学期选项 ---------------- */
function renderSemesterOptions(selectIds) {
  const ids = Array.isArray(selectIds) ? selectIds : [selectIds];

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  // 确定当前学年和学期
  let startYear = month >= 9 ? year : year - 1;
  let term = month >= 9 || month === 1 ? 1 : 2;

  // 自动生成最近五个学期
  const terms = [];

  for (let i = 0; i < 5; i++) {
    terms.push(`${startYear}-${startYear + 1}-${term}`);

    if (term === 1) {
      startYear--;
      term = 2;
    } else {
      term = 1;
    }
  }

  // 为各个下拉框统一填充学期选项
  ids.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;

    const old = sel.value;

    sel.innerHTML = `<option value="">请选择学期</option>` +
      terms.map(t =>
        `<option value="${t}">${formatSemester(t)}</option>`
      ).join('');

    if (old && terms.includes(old)) {
      sel.value = old;
    }
  });

  return terms;
}

/* ---------------- 工具 ---------------- */
function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtTime(v) {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleString('zh-CN', { hour12: false });
}
function readFormValues(formId) {
  const obj = {};
  new FormData(document.getElementById(formId)).forEach((v, k) => { obj[k] = String(v).trim(); });
  return obj;
}
