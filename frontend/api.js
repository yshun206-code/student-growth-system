/* ============================================================
   API 请求封装层
   - 统一 baseURL / 错误处理 / JSON 解析 / 字段归一化
   - 后端地址可通过 window.API_BASE_URL 覆盖（见 config.js）
   ============================================================ */

const API = (() => {
  const BASE = (window.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

  async function request(path, options = {}) {
    const { method = 'GET', body, params } = options;
    let url = BASE + path;
    if (params) {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') qs.append(k, v);
      });
      const s = qs.toString();
      if (s) url += '?' + s;
    }
    const init = {
      method,
      headers: { Accept: 'application/json' },
    };
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(url, init);
    } catch (e) {
      throw new Error(`无法连接后端服务（${BASE}）。请在项目根目录运行 python -m uvicorn backend.main:app --reload，再打开该服务的 /frontend/ 页面。`);
    }
    let payload = null;
    const text = await res.text();
    if (text) {
      try { payload = JSON.parse(text); } catch (_) { payload = text; }
    }
    if (!res.ok) {
      let msg = `请求失败（HTTP ${res.status}）`;
      if (payload && typeof payload === 'object') {
        const d = payload.detail;
        if (typeof d === 'string') msg = d;
        else if (Array.isArray(d)) msg = d.map(x => x.msg || JSON.stringify(x)).join('；');
        else if (payload.message) msg = payload.message;
      }
      const err = new Error(msg);
      err.status = res.status;
      err.payload = payload;
      throw err;
    }
    return payload;
  }

  // 归一化列表：兼容 原生数组 / {items} / {data} / {results} / {list}
  function normalizeList(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === 'object') {
      for (const k of ['items', 'data', 'results', 'list', 'records']) {
        if (Array.isArray(payload[k])) return payload[k];
      }
    }
    return [];
  }

  // 学生字段归一化（后端真实字段：student_id / student_name / class_name）
  function normalizeStudent(s) {
    return {
      id: s.student_id ?? s.id ?? s.sid ?? '',
      studentId: s.student_id ?? s.studentId ?? s.sid ?? s.no ?? s.id ?? '',
      name: s.student_name ?? s.name ?? '',
      college: s.college ?? s.department ?? s.college_name ?? '',
      major: s.major ?? s.major_name ?? '',
      grade: s.grade ?? s.grade_name ?? '',
      className: s.class_name ?? s.classname ?? s.klass ?? '',
      gender: s.gender ?? '',
      raw: s,
    };
  }

  // 记录字段归一化
  // 后端真实字段：record_id / student_id / semester / record_type(中文) /
  //   record_name / record_detail(对象) / source_system / source_record_id /
  //   review_status(中文：待审核/已通过/已退回) / is_valid
  function normalizeRecord(r) {
    return {
      id: r.record_id ?? r.id ?? r.rid ?? '',
      studentId: r.student_id ?? r.studentId ?? r.sid ?? '',
      studentName: r.student_name ?? r.name ?? '',
      semester: r.semester ?? r.term ?? '',
      recordType: r.record_type ?? r.recordType ?? r.type ?? '',
      recordName: r.record_name ?? r.name ?? '',
      status: r.review_status ?? r.status ?? r.audit_status ?? '待审核',
      reviewComment: r.review_comment ?? r.comment ?? r.remark ?? '',
      createdAt: r.created_at ?? r.createdAt ?? r.create_time ?? '',
      content: r.record_detail ?? r.content ?? r.payload ?? r.detail ?? r,
      sourceSystem: r.source_system ?? '',
      sourceRecordId: r.source_record_id ?? '',
      isValid: r.is_valid,
      raw: r,
    };
  }

  // 画像字段归一化
  // 后端真实字段（GET /api/profiles 返回 semester_profile 表原始行）：
  //   profile_id / student_id / semester / academic_score / practice_score /
  //   fitness_score / innovation_score / data_status(对象) / rule_version /
  //   data_cutoff_at / calculated_at
  // 注意后端维度叫 fitness_score（不是 physical_score）
  const DIM_LABEL = {
    academic_score: '学业成绩', practice_score: '实践活动',
    fitness_score: '体质健康', innovation_score: '创新成果',
  };
  function normalizeProfile(p) {
    if (!p) return null;
    const dims = p.scores ?? p.dimensions ?? p.scores_detail ?? p;
    const get = (...keys) => {
      for (const k of keys) {
        const v = dims[k];
        if (v !== undefined && v !== null) return v;
      }
      return null;
    };
    const num = (v) => (v === '' || v === undefined || v === null ? null : Number(v));
    // data_status 原始为 {academic_score:'完整', fitness_score:'暂无数据', ...}，转成中文标签展示
    let dataStatus = p.data_status ?? p.dataStatus ?? p.missing_fields ?? null;
    if (dataStatus && typeof dataStatus === 'object' && !Array.isArray(dataStatus)) {
      dataStatus = Object.fromEntries(
        Object.entries(dataStatus).map(([k, v]) => [DIM_LABEL[k] || k, v])
      );
    }
    return {
      id: p.profile_id ?? p.id ?? '',
      studentId: p.student_id ?? p.studentId ?? p.sid ?? '',
      studentName: p.student_name ?? p.name ?? '',
      semester: p.semester ?? p.term ?? '',
      scores: {
        academic: num(get('academic_score', 'academic', '学业', '学业成绩', 'course', 'study')),
        practice: num(get('practice_score', 'practice', '实践', '实践活动', 'activity')),
        physical: num(get('fitness_score', 'physical_score', 'physical', '体质', '体质健康', 'health')),
        innovation: num(get('innovation_score', 'innovation', '创新', '创新成果', 'creative')),
      },
      dataStatus,
      generatedAt: p.calculated_at ?? p.generated_at ?? p.generatedAt ?? p.created_at ?? p.create_time ?? '',
      dataCutoffAt: p.data_cutoff_at ?? '',
      ruleVersion: p.rule_version ?? '',
      raw: p,
    };
  }

  return {
    BASE,
    request,
    normalizeList,
    normalizeStudent,
    normalizeRecord,
    normalizeProfile,

    // -------- 学生 --------
    async getStudents(params) {
      const data = await request('/api/students', { params });
      return normalizeList(data).map(normalizeStudent);
    },
    async createStudent(payload) {
      // 后端 Student 模型必填：student_id / student_name / class_name
      const body = {
        student_id: payload.student_id,
        student_name: payload.student_name ?? payload.name ?? '',
        class_name: payload.class_name ?? payload.className ?? '',
      };
      return request('/api/students', { method: 'POST', body });
    },

    // -------- 成长记录 --------
    async getRecords(params) {
      const data = await request('/api/records', { params });
      return normalizeList(data).map(normalizeRecord);
    },
    async createRecord(payload) {
      return request('/api/records', { method: 'POST', body: payload });
    },
    async reviewRecord(recordId, payload) {
      return request(`/api/records/${encodeURIComponent(recordId)}/review`, { method: 'PATCH', body: payload });
    },

    // -------- 画像 --------
    async generateProfile(payload) {
      return request('/api/profiles', { method: 'POST', body: payload });
    },
    async getLatestProfile(params) {
      let data;
      try {
        data = await request('/api/profiles', { params });
      } catch (err) {
        if (err.status === 404) return null;
        throw err;
      }
      if (Array.isArray(data)) return data.length ? normalizeProfile(data[data.length - 1]) : null;
      return normalizeProfile(data);
    },

    // 健康检查（用于导航栏状态灯）
    async ping() {
      try { await request('/openapi.json'); return true; } catch (_) { return false; }
    },
  };
})();

