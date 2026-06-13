const $ = selector => document.querySelector(selector);
const state = { token: sessionStorage.getItem("qsort-admin-token") || "", responses: [], selectedId: null, cloud: Boolean(window.QsortSupabase?.enabled) };
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
const toast = message => {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
};

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}), ...(options.headers || {}) }
  });
  if (response.status === 401 && path !== "/api/admin/login") logout();
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}

function normalizeCloudRow(row) {
  const data = row.response_data || {};
  return {
    submissionId: row.submission_id,
    participantId: row.participant_id,
    receivedAt: row.received_at,
    semester: data.profile?.semester || "",
    ageGroup: data.profile?.ageGroup || "",
    occupation: data.profile?.occupation || "",
    background: data.profile?.background || "",
    profile: data.profile || {},
    postSort: data.postSort || {},
    qsort: data.qsort || []
  };
}

function setView(loggedIn) {
  $("#login-view").hidden = loggedIn; $("#dashboard-view").hidden = !loggedIn; $("#logout").hidden = !loggedIn;
}

function logout() {
  state.token = ""; sessionStorage.removeItem("qsort-admin-token"); setView(false);
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

async function loadResponses() {
  if (state.cloud) {
    state.responses = (await window.QsortSupabase.list(state.token)).map(normalizeCloudRow);
  } else {
    state.responses = (await request("/api/admin/responses")).responses;
  }
  $("#response-count").textContent = state.responses.length;
  $("#latest-date").textContent = state.responses[0] ? new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric" }).format(new Date(state.responses[0].receivedAt)) : "-";
  renderList();
}

function renderList() {
  const query = $("#search").value.trim().toLowerCase();
  const rows = state.responses.filter(row => row.participantId.toLowerCase().includes(query));
  $("#response-list").innerHTML = rows.length ? rows.map(row => `
    <button class="response-item ${state.selectedId === row.submissionId ? "active" : ""}" data-id="${row.submissionId}">
      <span><small>참여자 코드</small><strong>${escapeHtml(row.participantId)}</strong></span>
      <span><small>제출 일시</small>${formatDate(row.receivedAt)}</span>
      <span><small>재학 학기</small>${escapeHtml(row.semester || "-")}</span>
    </button>`).join("") : `<div class="no-responses">제출된 응답이 없습니다.</div>`;
}

async function showDetail(id) {
  state.selectedId = id; renderList();
  const row = state.cloud ? state.responses.find(item => item.submissionId === id) : await request(`/api/admin/responses/${id}`);
  $("#response-detail").innerHTML = `
    <div class="detail-head"><div><p class="eyebrow">PARTICIPANT RESPONSE</p><h2>${escapeHtml(row.profile.participantId)}</h2><small>${formatDate(row.receivedAt)}</small></div><button class="danger" data-delete="${row.submissionId}">응답 삭제</button></div>
    <div class="detail-meta">
      <div><span>재학 학기</span>${escapeHtml(row.profile.semester || "-")}</div><div><span>연령대</span>${escapeHtml(row.profile.ageGroup || "-")}</div>
      <div><span>직업</span>${escapeHtml(row.profile.occupation || "-")}</div><div><span>이전 전공·실무</span>${escapeHtml(row.profile.background || "-")}</div>
    </div>
    <section class="detail-section"><h3>사후 응답</h3><div class="reason-block"><strong>가장 동의한 이유</strong><p>${escapeHtml(row.postSort.positive)}</p></div><div class="reason-block"><strong>가장 동의하지 않은 이유</strong><p>${escapeHtml(row.postSort.negative)}</p></div>${row.postSort.additional ? `<div class="reason-block"><strong>추가 의견</strong><p>${escapeHtml(row.postSort.additional)}</p></div>` : ""}</section>
    <section class="detail-section"><h3>Q-sort 점수</h3>${row.qsort.sort((a,b) => b.score-a.score || a.id-b.id).map(item => `<div class="score-row"><strong>${item.score > 0 ? "+" : ""}${item.score}</strong><span>Q${String(item.id).padStart(2,"0")}</span><span>${escapeHtml(item.text)}</span></div>`).join("")}</section>`;
}

$("#login-form").addEventListener("submit", async event => {
  event.preventDefault(); $("#login-error").textContent = "";
  try {
    const form = new FormData(event.currentTarget);
    if (state.cloud) {
      const data = await window.QsortSupabase.login(form.get("email"), form.get("password"));
      state.token = data.access_token;
    } else {
      const data = await request("/api/admin/login", { method: "POST", body: JSON.stringify({ password: form.get("password") }) });
      state.token = data.token;
    }
    sessionStorage.setItem("qsort-admin-token", state.token); setView(true); await loadResponses();
  } catch (error) { $("#login-error").textContent = error.message; }
});
$("#logout").addEventListener("click", logout);
$("#refresh").addEventListener("click", () => loadResponses().then(() => toast("응답 목록을 새로고침했습니다.")).catch(error => toast(error.message)));
$("#search").addEventListener("input", renderList);
$("#response-list").addEventListener("click", event => {
  const item = event.target.closest("[data-id]"); if (item) showDetail(item.dataset.id).catch(error => toast(error.message));
});
$("#response-detail").addEventListener("click", async event => {
  const button = event.target.closest("[data-delete]"); if (!button) return;
  if (!confirm("이 응답을 영구 삭제하시겠습니까?")) return;
  try {
    if (state.cloud) await window.QsortSupabase.remove(state.token, button.dataset.delete);
    else await request(`/api/admin/responses/${button.dataset.delete}`, { method: "DELETE" });
    state.selectedId = null; $("#response-detail").innerHTML = `<div class="empty-detail"><p>응답이 삭제되었습니다.</p></div>`; await loadResponses(); toast("응답을 삭제했습니다.");
  }
  catch (error) { toast(error.message); }
});
$("#export").addEventListener("click", async () => {
  try {
    if (state.cloud) {
      const quote = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
      const header = ["submission_id","participant_id","received_at","statement_id","area","statement","presort_pile","qsort_score","semester","age_group","occupation","background","reason_positive","reason_negative","additional_comment"];
      const rows = state.responses.flatMap(row => row.qsort.map(item => [row.submissionId,row.participantId,row.receivedAt,item.id,item.area,item.text,"",item.score,row.semester,row.ageGroup,row.occupation,row.background,row.postSort.positive,row.postSort.negative,row.postSort.additional]));
      const blob = new Blob(["\ufeff" + [header, ...rows].map(row => row.map(quote).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "qsort-responses.csv"; a.click(); URL.revokeObjectURL(a.href);
    } else {
      const response = await fetch("/api/admin/export.csv", { headers: { Authorization: `Bearer ${state.token}` } });
      if (!response.ok) throw new Error("CSV를 내려받지 못했습니다.");
      const a = document.createElement("a"); a.href = URL.createObjectURL(await response.blob()); a.download = "qsort-responses.csv"; a.click(); URL.revokeObjectURL(a.href);
    }
  } catch (error) { toast(error.message); }
});

if (state.token) { setView(true); loadResponses().catch(logout); } else setView(false);
