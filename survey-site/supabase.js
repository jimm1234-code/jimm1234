window.QsortSupabase = (() => {
  const config = window.QSORT_CONFIG || {};
  const enabled = Boolean(config.supabaseUrl && config.supabaseAnonKey);
  const baseHeaders = {
    apikey: config.supabaseAnonKey,
    "Content-Type": "application/json"
  };
  const url = path => `${config.supabaseUrl.replace(/\/$/, "")}${path}`;
  const json = async response => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.error_description || data.error || "Supabase 요청에 실패했습니다.");
    return data;
  };
  const authHeaders = token => ({ ...baseHeaders, Authorization: `Bearer ${token || config.supabaseAnonKey}` });

  return {
    enabled,
    async submit(payload) {
      const response = await fetch(url("/rest/v1/rpc/submit_qsort_response"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ p_response_data: payload })
      });
      let rows;
      try {
        rows = await json(response);
      } catch (error) {
        if (error.message.includes("submit_qsort_response")) {
          throw new Error("자동 참여자 코드 설정이 아직 완료되지 않았습니다. 연구자에게 문의해 주세요.");
        }
        throw error;
      }
      return { submissionId: rows[0].submission_id, participantId: rows[0].participant_id, receivedAt: rows[0].received_at };
    },
    async login(email, password) {
      return json(await fetch(url("/auth/v1/token?grant_type=password"), {
        method: "POST", headers: baseHeaders, body: JSON.stringify({ email, password })
      }));
    },
    async list(token) {
      return json(await fetch(url("/rest/v1/qsort_responses?select=submission_id,participant_id,received_at,completed_at,response_data&order=received_at.desc"), { headers: authHeaders(token) }));
    },
    async remove(token, id) {
      await json(await fetch(url(`/rest/v1/qsort_responses?submission_id=eq.${encodeURIComponent(id)}`), {
        method: "DELETE", headers: { ...authHeaders(token), Prefer: "return=representation" }
      }));
      return { ok: true };
    }
  };
})();
