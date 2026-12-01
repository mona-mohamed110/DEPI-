import { Fragment, useEffect, useState } from "react";
import DayPicker from "./DayPicker.jsx";
import { useLab } from "./LabContext.jsx";
import * as api from "../../api/lab.js";
const { fileType, openResultFile } = api;
import Icon from "../../components/Icon.jsx";

/* ---------- الصفحة ---------- */
export default function LabFiles() {
  const { t, testName, requests, fmtDateTime, toast, act, refresh } = useLab();
  const [day, setDay] = useState("");
  const [hist, setHist] = useState(null);
  const open = (q, i) => openResultFile(q, i).catch(() => toast(t("error")));
  const [name, setName] = useState("");
  const [dates, setDates] = useState([]);
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null); // { id, status, notes, remove: [], files: [] }
  const [busy, setBusy] = useState(false);
  // مهلة التعديل (٥ دقائق من الرفع): نحسب المتبقي من وقت وصول البيانات ونحدّثه كل ثانية
  const [stamp, setStamp] = useState(Date.now());
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id); }, []);
  const leftOf = (q) => Math.max(0, (q.editLeftMs || 0) - (Date.now() - stamp));
  useEffect(() => {
    if (!edit) return;
    const q = rows.find((x) => x.id === edit.id);
    if (q && leftOf(q) <= 0) { setEdit(null); toast(t("err_result_edit_closed")); }
  });
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const startEdit = (q) => { setEdit({ id: q.id, status: q.resultStatus || "normal", notes: q.notes || "", remove: [], files: [], names: q.files || [] }); };
  const keptCount = edit ? edit.names.length - edit.remove.length + edit.files.length : 0;
  const saveEdit = async () => {
    if (!edit || keptCount < 1) return toast(t("lr_keep_one"));
    setBusy(true);
    const r = await act(() => api.editResult(edit.id, { files: edit.files, notes: edit.notes, status: edit.status, remove: edit.remove }), "lr_saved");
    setBusy(false);
    if (r) { setEdit(null); refresh(); }
  };

  // الأيام المحفوظة في الداتا (الأيام اللي فيها نتايج بس هي اللي تتفعل في التقويم)
  useEffect(() => { api.getResultDates().then(setDates).catch(() => {}); }, [requests]);

  // الفلترة بالاسم واليوم عن طريق الـ API
  useEffect(() => {
    let off = false;
    const h = setTimeout(() => {
      api.getResults({ name, date: day }).then((r) => { if (!off) { setStamp(Date.now()); setRows(r); } }).catch(() => toast(t("error")));
    }, 250);
    return () => { off = true; clearTimeout(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, day, requests]);

  return (
    <section>
      <h1>{t("lf_title")}</h1>
      <p className="sub">{t("lf_sub")}</p>
      <div className="card">
        <div className="filters">
          <div className="search">
            <Icon name="search" size={18} />
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("searchPh")} />
          </div>
          <DayPicker value={day} dates={dates} onChange={setDay} />
        </div>
        <div className="scroll">
          <table>
            <thead><tr>
              <th>{t("orderNo")}</th><th>{t("patient")}</th><th>{t("exam")}</th><th>{t("resultCol")}</th><th>{t("filesCol")}</th><th>{t("uploadDate")}</th><th></th>
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={7} className="sub">{t("noResults")}</td></tr> : rows.map((q) => (
                <Fragment key={q.id}><tr>
                  <td>#{q.id}</td><td><b>{q.name}</b></td><td>{testName(q.test)}</td>
                  <td>
                    <span className={`badge ${!q.resultStatus || q.resultStatus === "normal" ? "ok" : q.resultStatus === "high" ? "dg" : "wn"}`}>{t(`rs_${q.resultStatus || "normal"}`)}</span>
                    <div className="sub" style={{ margin: "6px 0 0", maxWidth: 260, whiteSpace: "pre-wrap" }}>{q.notes || t("noNotes")}</div>
                  </td>
                  <td>{(q.files || []).map((f, i) => (
                    <button type="button" key={i} className="btn s o" style={{ margin: "2px" }} title={f} onClick={() => open(q, i)}>
                      <Icon name="file" size={14} />{fileType(f)} {i + 1}
                    </button>
                  ))}</td>
                  <td>
                    {fmtDateTime(q.uploadedAt)}
                    {q.editHistory?.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <button type="button" className="btn s o" onClick={() => setHist(hist === q.id ? null : q.id)}>
                          <Icon name="clock" size={14} />{t("lf_edited")}: {fmtDateTime(q.editHistory[q.editHistory.length - 1].at)}
                        </button>
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {leftOf(q) > 0 ? (
                      <>
                        <button type="button" className="btn s o" onClick={() => startEdit(q)}><Icon name="edit" size={14} />{t("lr_edit")}</button>{" "}
                        <small className="sub" dir="ltr" style={{ display: "block", margin: "4px 0" }}>{t("lf_edit_left", { t: mmss(leftOf(q)) })}</small>
                      </>
                    ) : <small className="sub" style={{ display: "block", margin: "0 0 6px", whiteSpace: "normal" }}>{t("lf_edit_closed")}</small>}
                  </td>
                </tr>
                {hist === q.id && (
                  <tr><td colSpan={7}>
                    <div className="card" style={{ background: "var(--pr2)" }}>
                      <b>{t("lf_history")}</b>
                      {[...q.editHistory].reverse().map((e, i) => (
                        <div key={i} className="row" style={{ padding: "6px 0" }}>
                          <Icon name="edit" size={16} />
                          <div className="m">{fmtDateTime(e.at)} — {[...new Set(e.changes)].map((c) => t(`lf_ch_${c}`)).join("، ")}</div>
                        </div>
                      ))}
                    </div>
                  </td></tr>
                )}
                {edit?.id === q.id && (
                  <tr><td colSpan={7}>
                    <div className="card" style={{ background: "var(--pr2)" }}>
                      <label>{t("resStatus")}</label>
                      <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                        {["normal", "low", "high", "followup"].map((k) => <option key={k} value={k}>{t(`rs_${k}`)}</option>)}
                      </select>
                      <label>{t("notes")}</label>
                      <textarea rows={3} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
                      <label>{t("files")}</label>
                      {edit.names.map((f, i) => {
                        const gone = edit.remove.includes(i);
                        return (
                          <div className="row" key={i} style={{ padding: "6px 0", opacity: gone ? 0.45 : 1 }}>
                            <Icon name="clip" size={16} />
                            <div className="m" dir="ltr" style={{ textAlign: "start", textDecoration: gone ? "line-through" : "none" }}>{f}</div>
                            <button type="button" className="btn s o" onClick={() => setEdit({ ...edit, remove: gone ? edit.remove.filter((x) => x !== i) : [...edit.remove, i] })}>{gone ? t("lr_undo") : t("lr_remove_file")}</button>
                          </div>
                        );
                      })}
                      {edit.files.map((f, i) => (
                        <div className="row" key={`n${i}`} style={{ padding: "6px 0" }}>
                          <Icon name="upload" size={16} />
                          <div className="m" dir="ltr" style={{ textAlign: "start" }}>{f.name}</div>
                          <button type="button" className="btn s o" onClick={() => setEdit({ ...edit, files: edit.files.filter((_, j) => j !== i) })}>{t("lr_remove_file")}</button>
                        </div>
                      ))}
                      <label className="btn s o" style={{ display: "inline-flex", marginTop: 8, cursor: "pointer" }}>
                        <input type="file" multiple accept=".pdf,.dcm,image/*" style={{ display: "none" }} onChange={(e) => { setEdit({ ...edit, files: [...edit.files, ...e.target.files] }); e.target.value = ""; }} />
                        <Icon name="plus" size={14} />{t("lr_add_files")}
                      </label>
                      <div className="btn-row">
                        <button type="button" className="btn" disabled={busy} onClick={saveEdit}>{busy ? t("loading") : t("lr_save")}</button>
                        <button type="button" className="btn o" onClick={() => setEdit(null)}>{t("lr_cancel")}</button>
                      </div>
                    </div>
                  </td></tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
