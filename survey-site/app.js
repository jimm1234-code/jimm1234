const statements = window.Q_STATEMENTS;
const distribution = [
  { score: -4, capacity: 2 }, { score: -3, capacity: 4 }, { score: -2, capacity: 5 },
  { score: -1, capacity: 6 }, { score: 0, capacity: 6 }, { score: 1, capacity: 6 },
  { score: 2, capacity: 5 }, { score: 3, capacity: 4 }, { score: 4, capacity: 2 }
];
const state = {
  step: 0, presortIndex: 0, presort: {}, placements: {}, selectedId: null, filter: "all",
  profile: {}, reasons: {}, completedAt: null
};

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const toast = (message) => {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
};
const saveDraft = () => localStorage.setItem("qsort-draft-v1", JSON.stringify(state));
const escapeCsv = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;

function showStep(next) {
  state.step = next;
  $$(".step").forEach((el, i) => el.classList.toggle("active", i === next));
  $("#progress-label").textContent = `${next + 1} / 6`;
  $("#progress-bar").style.width = `${((next + 1) / 6) * 100}%`;
  if (next === 2) renderPresort();
  if (next === 3) renderBoard();
  if (next === 4) renderExtremes();
  if (next === 5) {
    renderReview();
    $("#download-panel").hidden = !state.completedAt;
  }
  saveDraft();
  scrollTo({ top: 0, behavior: "smooth" });
}

function collectProfile() {
  const form = $("#profile-form");
  if (!form.reportValidity()) return false;
  state.profile = Object.fromEntries(new FormData(form).entries());
  state.profile.participantId = window.QsortSupabase?.enabled ? "" : `LOCAL_${Date.now()}`;
  return true;
}

function renderPresort() {
  const card = statements[state.presortIndex];
  $("#presort-card").innerHTML = card
    ? `<span class="card-number">${String(card.id).padStart(2, "0")}</span><div><p>${card.text}</p></div>`
    : `<div><p>모든 진술문의 사전분류를 마쳤습니다.</p><small>각 묶음의 수를 확인한 뒤 Q-sort 보드로 이동하세요.</small></div>`;
  const values = Object.values(state.presort);
  ["agree", "neutral", "disagree"].forEach(p => $(`#count-${p}`).textContent = `${values.filter(v => v === p).length}개`);
  $("#presort-count").textContent = values.length;
  $('[data-step="2"] [data-next]').disabled = values.length !== statements.length;
}

function renderBoard() {
  const board = $("#q-board");
  board.innerHTML = distribution.map(({ score, capacity }) => {
    const ids = Object.entries(state.placements).filter(([, v]) => v === score).map(([id]) => Number(id));
    return `<section class="q-column" data-score="${score}">
      ${Array.from({ length: capacity }, (_, i) => {
        const s = statements.find(x => x.id === ids[i]);
        return `<button class="q-slot ${s ? "filled" : ""}" data-score="${score}" data-id="${s?.id ?? ""}">
          ${s ? `<strong>${String(s.id).padStart(2, "0")}</strong><p>${s.text}</p>` : ""}
        </button>`;
      }).join("")}
      <div class="q-column-header"><strong>${score > 0 ? "+" : ""}${score}</strong><small>${ids.length} / ${capacity}</small></div>
    </section>`;
  }).join("");
  renderPool();
  const placed = Object.keys(state.placements).length;
  $("#board-count").textContent = `${placed} / 40`;
  $('[data-step="3"] [data-next]').disabled = placed !== statements.length;
}

function renderPool() {
  const placed = new Set(Object.keys(state.placements).map(Number));
  const available = statements.filter(s => !placed.has(s.id) && (state.filter === "all" || state.presort[s.id] === state.filter));
  $("#pool-count").textContent = statements.length - placed.size;
  $("#card-pool").innerHTML = available.map(s => `<button class="pool-card ${state.selectedId === s.id ? "selected" : ""}" data-id="${s.id}">
    <p><span class="card-number">${String(s.id).padStart(2, "0")}</span>${s.text}</p>
  </button>`).join("") || `<p class="fine-print">이 조건에 해당하는 대기 카드가 없습니다.</p>`;
}

function placeSelected(score) {
  if (!state.selectedId) return toast("먼저 왼쪽 대기 목록에서 카드를 선택해 주세요.");
  const config = distribution.find(d => d.score === score);
  const used = Object.values(state.placements).filter(v => v === score).length;
  if (used >= config.capacity) return toast(`${score > 0 ? "+" : ""}${score} 열이 가득 찼습니다.`);
  state.placements[state.selectedId] = score;
  state.selectedId = null;
  renderBoard(); saveDraft();
}

function renderExtremes() {
  const group = score => statements.filter(s => state.placements[s.id] === score);
  $("#extreme-summary").innerHTML = `
    <h3>가장 동의함 (+4)</h3><ol>${group(4).map(s => `<li>${s.text}</li>`).join("")}</ol>
    <h3>가장 동의하지 않음 (−4)</h3><ol>${group(-4).map(s => `<li>${s.text}</li>`).join("")}</ol>`;
  $("#reason-positive").value = state.reasons.positive || "";
  $("#reason-negative").value = state.reasons.negative || "";
  $("#additional-comment").value = state.reasons.additional || "";
}

function collectReasons() {
  const positive = $("#reason-positive"), negative = $("#reason-negative");
  if (!positive.value.trim() || !negative.value.trim()) return toast("양극단 배치 이유를 모두 작성해 주세요."), false;
  state.reasons = { positive: positive.value.trim(), negative: negative.value.trim(), additional: $("#additional-comment").value.trim() };
  return true;
}

function renderReview() {
  const areaCounts = Object.entries(state.placements).reduce((acc, [id, score]) => {
    const area = statements.find(s => s.id === Number(id)).area;
    acc[area] = (acc[area] || 0) + score; return acc;
  }, {});
  const topArea = Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0];
  $("#review-summary").innerHTML = `<div class="review-list">
    <div><span>참여자 코드</span><strong>제출 후 자동 발급</strong></div>
    <div><span>배치한 진술문</span><strong>${Object.keys(state.placements).length}개</strong></div>
    <div><span>가장 높은 영역 점수</span><strong>${topArea?.[0] ?? "-"} (${topArea?.[1] ?? 0})</strong></div>
  </div>`;
}

function responseData() {
  return {
    studyId: "culture-content-phd-motivation-qsort-v1",
    completedAt: state.completedAt,
    profile: state.profile,
    distribution: distribution,
    presort: statements.map(s => ({ ...s, pile: state.presort[s.id] })),
    qsort: statements.map(s => ({ ...s, score: state.placements[s.id] })).sort((a, b) => a.id - b.id),
    postSort: state.reasons
  };
}

function download(content, filename, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}

function csvData() {
  const header = ["participant_id","completed_at","statement_id","area","statement","presort_pile","qsort_score","semester","age_group","occupation","background","reason_positive","reason_negative","additional_comment"];
  const rows = statements.map(s => [
    state.profile.participantId,state.completedAt,s.id,s.area,s.text,state.presort[s.id],state.placements[s.id],
    state.profile.semester,state.profile.ageGroup,state.profile.occupation,state.profile.background,
    state.reasons.positive,state.reasons.negative,state.reasons.additional
  ]);
  return "\ufeff" + [header, ...rows].map(r => r.map(escapeCsv).join(",")).join("\n");
}

$("#consent").addEventListener("change", e => $('[data-step="0"] [data-next]').disabled = !e.target.checked);
$$("[data-next]").forEach(btn => btn.addEventListener("click", () => {
  if (state.step === 1 && !collectProfile()) return;
  if (state.step === 4 && !collectReasons()) return;
  showStep(Math.min(5, state.step + 1));
}));
$$("[data-prev]").forEach(btn => btn.addEventListener("click", () => showStep(Math.max(0, state.step - 1))));
$$("[data-pile]").forEach(btn => btn.addEventListener("click", () => {
  const s = statements[state.presortIndex]; if (!s) return;
  state.presort[s.id] = btn.dataset.pile; state.presortIndex++;
  renderPresort(); saveDraft();
}));
$("#presort-reset").addEventListener("click", () => { state.presort = {}; state.presortIndex = 0; renderPresort(); saveDraft(); });
$("#board-reset").addEventListener("click", () => { state.placements = {}; state.selectedId = null; renderBoard(); saveDraft(); });
$("#card-pool").addEventListener("click", e => {
  const card = e.target.closest(".pool-card"); if (!card) return;
  state.selectedId = Number(card.dataset.id); renderPool();
});
$("#q-board").addEventListener("click", e => {
  const slot = e.target.closest(".q-slot"); if (!slot) return;
  if (slot.dataset.id) { delete state.placements[slot.dataset.id]; renderBoard(); saveDraft(); }
  else placeSelected(Number(slot.dataset.score));
});
$$("[data-filter]").forEach(btn => btn.addEventListener("click", () => {
  state.filter = btn.dataset.filter; $$("[data-filter]").forEach(b => b.classList.toggle("active", b === btn)); renderPool();
}));
$("#final-confirm").addEventListener("change", e => $("#submit-response").disabled = !e.target.checked);
$("#submit-response").addEventListener("click", async event => {
  const button = event.currentTarget;
  state.completedAt = new Date().toISOString(); saveDraft();
  button.disabled = true; button.textContent = "제출 중...";
  try {
    let result;
    if (window.QsortSupabase?.enabled) {
      result = await window.QsortSupabase.submit(responseData());
    } else {
      const response = await fetch("/api/responses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(responseData()) });
      result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "서버에 응답을 저장하지 못했습니다.");
    }
    state.submissionId = result.submissionId;
    state.profile.participantId = result.participantId || state.profile.participantId;
    saveDraft();
    $("#submission-title").textContent = "응답이 제출되었습니다";
    $("#submission-message").textContent = `참여자 코드 ${state.profile.participantId}로 등록되었습니다. 잠시 후 첫 화면으로 이동합니다.`;
    toast("응답을 안전하게 제출했습니다.");
    setTimeout(() => {
      localStorage.removeItem("qsort-draft-v1");
      location.href = "index.html";
    }, 3000);
  } catch (error) {
    $("#submission-title").textContent = "서버 제출을 완료하지 못했습니다";
    $("#submission-message").textContent = `${error.message} 아래 파일을 내려받아 연구자에게 전달해 주세요.`;
    toast("제출 오류가 발생했습니다. 결과 파일을 보관해 주세요.");
  } finally {
    $("#download-panel").hidden = false; button.textContent = "응답 제출 완료";
  }
});
$("#download-json").addEventListener("click", () => download(JSON.stringify(responseData(), null, 2), `${state.profile.participantId}_qsort.json`, "application/json"));
$("#download-csv").addEventListener("click", () => download(csvData(), `${state.profile.participantId}_qsort.csv`, "text/csv;charset=utf-8"));
$("#new-response").addEventListener("click", () => {
  localStorage.removeItem("qsort-draft-v1");
  location.reload();
});

const draft = localStorage.getItem("qsort-draft-v1");
if (draft) {
  try {
    Object.assign(state, JSON.parse(draft));
    Object.entries(state.profile).forEach(([key, value]) => { const el = $(`[name="${key}"]`); if (el) el.value = value; });
    toast("이전에 작성하던 응답을 불러왔습니다.");
  } catch {}
}
showStep(state.step || 0);
