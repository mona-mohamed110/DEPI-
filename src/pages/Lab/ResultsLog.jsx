import { useEffect, useState } from "react";
import DayPicker from "./DayPicker.jsx";
import { useLab } from "./LabContext.jsx";
import * as api from "../../api/lab.js";
const { fileType, openResultFile, dayKey } = api;
import Icon from "../../components/Icon.jsx";

export default function ResultsLog() {
  const { t, testName, requests, fmtDateTime, toast, day, setDay } = useLab();
  const open = (q, i) => openResultFile(q, i).catch(() => toast(t("error")));
  const [tab, setTab] = useState("results");
  const [name, setName] = useState("");
  const [dates, setDates] = useState([]);
  const [rows, setRows] = useState([]);
  const [acts, setActs] = useState([]);
  const [aDay, setADay] = useState("");

  useEffect(() => { api.getResultDates().then(setDates).catch(() => {}); }, [requests]);
  useEffect(() => {
    let off = false;
    const h = setTimeout(() => {
      api.getResults({ name, date: day }).then((r) => !off && setRows(r)).catch(() => toast(t("error")));
    }, 250);
    return () => { off = true; clearTimeout(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, day, requests]);
  useEffect(() => {
    if (tab !== "activity") return;
    api.getActivity().then(setActs).catch(() => toast(t("error")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, requests]);

  const actDates = [...new Set(acts.map((a) => dayKey(a.at)))];
  const shown = acts.filter((a) => (!aDay || dayKey(a.at) === aDay) && (!name || (a.patient || "").toLowerCase().includes(name.toLowerCase())));
  const detail = (a) => {
    if (a.action === "edit_result") return (a.detail || "").split(",").filter(Boolean).map((c) => t(`lf_ch_${c}`)).join("، ");
    if (a.action === "update_profile") return (a.detail || "").split(",").filter(Boolean).map((c) => t(`lal_p_${c.split(".")[0]}`)).join("، ");
    if (a.action === "upload") return a.detail ? t("lal_files_n", { n: a.detail }) : "";
    return a.detail || "";
  };

  return (
    <section>
      <h1>{t("logTitle")}</h1>
      <p className="sub">{t("logSub")}</p>
      <div className="btn-row" style={{ marginBottom: 12 }}>
        <button type="button" className={`btn s ${tab === "results" ? "" : "o"}`} onClick={() => setTab("results")}>{t("lal_tab_results")}</button>
        <button type="button" className={`btn s ${tab === "activity" ? "" : "o"}`} onClick={() => setTab("activity")}>{t("lal_tab_activity")}</button>
      </div>
      <div className="card">
        <div className="filters">
          <div className="search">
            <Icon name="search" size={18} />
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("searchPh")} />
          </div>
          {tab === "results" ? <DayPicker value={day} dates={dates} onChange={setDay} /> : <DayPicker value={aDay} dates={actDates} onChange={setADay} />}
        </div>
        <div className="scroll">
          {tab === "results" ? (
            <table>
              <thead><tr>
                <th>{t("orderNo")}</th><th>{t("patient")}</th><th>{t("exam")}</th><th>{t("resultCol")}</th><th>{t("filesCol")}</th><th>{t("uploadDate")}</th>
              </tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={6} className="sub">{t("noResults")}</td></tr> : rows.map((q) => (
                  <tr key={q.id}>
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
                    <td>{fmtDateTime(q.uploadedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table>
              <thead><tr><th>{t("lal_time")}</th><th>{t("lal_action")}</th><th>{t("patient")}</th><th>{t("exam")}</th><th>{t("lal_detail")}</th></tr></thead>
              <tbody>
                {shown.length === 0 ? <tr><td colSpan={5} className="sub">{t("lal_empty")}</td></tr> : shown.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(a.at)}</td>
                    <td><span className="badge">{t(`lal_${a.action}`)}</span></td>
                    <td>{a.patient || "—"}</td>
                    <td>{a.test ? testName(a.test) : "—"}</td>
                    <td className="sub">{detail(a) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
