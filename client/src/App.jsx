import { useState, useRef, useCallback, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

// ── Shadcn-style design tokens ──────────────────────────────────────────────
const theme = {
  bg: "#09090b",
  surface: "#18181b",
  surfaceHover: "#27272a",
  border: "#27272a",
  borderLight: "#3f3f46",
  text: "#fafafa",
  muted: "#a1a1aa",
  accent: "#6366f1",
  accentHover: "#4f46e5",
  accentMuted: "#1e1b4b",
  green: "#22c55e",
  greenMuted: "#052e16",
  red: "#ef4444",
  redMuted: "#2d0a0a",
  yellow: "#eab308",
  yellowMuted: "#1a1200",
};

// ── Utility ──────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 9);
const fmt = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
};
const timeAgo = (ts) => {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
};

// ── Badge ────────────────────────────────────────────────────────────────────
function Badge({ state }) {
  const map = {
    waiting:   { bg: theme.yellowMuted, color: theme.yellow, label: "Waiting" },
    active:    { bg: theme.accentMuted, color: theme.accent, label: "Processing" },
    completed: { bg: theme.greenMuted,  color: theme.green,  label: "Completed" },
    failed:    { bg: theme.redMuted,    color: theme.red,    label: "Failed" },
  };
  const s = map[state] || map.waiting;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "2px 10px", borderRadius: 999, fontSize: 11, fontWeight: 600,
      letterSpacing: "0.04em", textTransform: "uppercase",
      background: s.bg, color: s.color,
    }}>
      <span style={{
        width: 6, height: 6, borderRadius: "50%", background: s.color,
        ...(state === "active" ? { animation: "pulse 1.2s ease-in-out infinite" } : {})
      }} />
      {s.label}
    </span>
  );
}

// ── Progress Bar ─────────────────────────────────────────────────────────────
function ProgressBar({ value, color = theme.accent }) {
  return (
    <div style={{
      width: "100%", height: 4, background: theme.border, borderRadius: 2, overflow: "hidden"
    }}>
      <div style={{
        height: "100%", borderRadius: 2,
        width: `${value}%`,
        background: color,
        transition: "width 0.4s cubic-bezier(.4,0,.2,1)",
      }} />
    </div>
  );
}

// ── Upload Zone ───────────────────────────────────────────────────────────────
function UploadZone({ onAdd }) {
  const [drag, setDrag] = useState(false);
  const inputRef = useRef();

  const handle = (files) => {
    [...files].forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const jobMeta = {
        id: uid(),
        name: file.name,
        size: file.size,
        type: file.type,
        state: "waiting",
        progress: 0,
        addedAt: Date.now(),
        jobId: null,
        result: null,
        error: null,
        attempts: 0,
      };
      onAdd(jobMeta, file);
    });
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
      onClick={() => inputRef.current.click()}
      style={{
        border: `1.5px dashed ${drag ? theme.accent : theme.borderLight}`,
        borderRadius: 12,
        padding: "40px 24px",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 10,
        cursor: "pointer", transition: "all 0.2s",
        background: drag ? theme.accentMuted : "transparent",
        userSelect: "none",
      }}
    >
      <input
        ref={inputRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => handle(e.target.files)}
      />
      <UploadIcon size={36} color={drag ? theme.accent : theme.muted} />
      <div style={{ textAlign: "center" }}>
        <div style={{ color: theme.text, fontWeight: 600, fontSize: 14 }}>
          Drop images here or <span style={{ color: theme.accent }}>browse</span>
        </div>
        <div style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}>
          PNG, JPG, WEBP — will be resized to 500px · 70% JPEG quality
        </div>
      </div>
    </div>
  );
}

// ── Job Row ───────────────────────────────────────────────────────────────────
function JobRow({ job, onRetry, onRemove, onDownload }) {
  const progressColor =
    job.state === "completed" ? theme.green :
    job.state === "failed"    ? theme.red   : theme.accent;

  return (
    <div style={{
      background: theme.surface,
      border: `1px solid ${theme.border}`,
      borderRadius: 10,
      padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 10,
      transition: "border-color 0.15s",
    }}
      onMouseEnter={(e) => e.currentTarget.style.borderColor = theme.borderLight}
      onMouseLeave={(e) => e.currentTarget.style.borderColor = theme.border}
    >
      {/* Top row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {job.previewUrl ? (
          <img
            src={job.previewUrl}
            alt={job.name}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              objectFit: "cover",
              border: `1px solid ${theme.border}`,
              flexShrink: 0,
            }}
          />
        ) : (
          <FileIcon type={job.type} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            color: theme.text, fontSize: 13, fontWeight: 500,
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"
          }}>
            {job.name}
          </div>
          <div style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>
            {fmt(job.size)} · {timeAgo(job.addedAt)}
            {job.jobId && <span style={{ marginLeft: 8, opacity: 0.6 }}>#{job.jobId}</span>}
          </div>
        </div>
        <Badge state={job.state} />
        <div style={{ display: "flex", gap: 4 }}>
          {job.state === "failed" && (
            <IconButton title="Retry" onClick={() => onRetry(job.id)}>
              <RetryIcon />
            </IconButton>
          )}
          <IconButton title="Remove" onClick={() => onRemove(job.id)}>
            <XIcon />
          </IconButton>
        </div>
      </div>

      {/* Progress */}
      {(job.state === "active" || job.state === "completed" || job.state === "failed") && (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ProgressBar value={job.progress} color={progressColor} />
          <span style={{ fontSize: 11, color: theme.muted, minWidth: 32, textAlign: "right" }}>
            {job.progress}%
          </span>
        </div>
      )}

      {/* Error message */}
      {job.error && (
        <div style={{
          fontSize: 11, color: theme.red, background: theme.redMuted,
          borderRadius: 6, padding: "6px 10px",
        }}>
          {job.error}
          {job.attempts > 0 && (
            <span style={{ marginLeft: 8, color: theme.muted }}>
              · Attempt {job.attempts}/3
            </span>
          )}
        </div>
      )}

      {/* Result + Download button */}
      {job.state === "completed" && job.result?.url && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: theme.greenMuted, borderRadius: 6, padding: "8px 10px", gap: 8,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            <CheckIcon size={12} />
            <code style={{
              fontSize: 11, color: theme.green,
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            }}>
              {job.result.url}
            </code>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDownload(job);
            }}
            style={{
              display: "inline-flex", alignItems: "center", gap: 5,
              padding: "5px 12px", borderRadius: 6, flexShrink: 0,
              background: theme.green, color: "#000",
              fontSize: 11, fontWeight: 700, textDecoration: "none",
              letterSpacing: "0.02em", border: "none", cursor: "pointer",
              transition: "opacity 0.15s",
            }}
            onMouseEnter={(e) => e.currentTarget.style.opacity = "0.85"}
            onMouseLeave={(e) => e.currentTarget.style.opacity = "1"}
          >
            <DownloadIcon size={11} />
            Download
          </button>
        </div>
      )}
    </div>
  );
}

// ── Stats Bar ─────────────────────────────────────────────────────────────────
function StatsBar({ jobs }) {
  const counts = jobs.reduce((acc, j) => { acc[j.state] = (acc[j.state] || 0) + 1; return acc; }, {});
  const stats = [
    { label: "Total",      value: jobs.length,            color: theme.text },
    { label: "Waiting",    value: counts.waiting || 0,    color: theme.yellow },
    { label: "Processing", value: counts.active || 0,     color: theme.accent },
    { label: "Completed",  value: counts.completed || 0,  color: theme.green },
    { label: "Failed",     value: counts.failed || 0,     color: theme.red },
  ];
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
      gap: 1, background: theme.border, borderRadius: 10, overflow: "hidden",
      border: `1px solid ${theme.border}`
    }}>
      {stats.map((s) => (
        <div key={s.label} style={{ background: theme.surface, padding: "12px 16px", textAlign: "center" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: s.color, letterSpacing: "-0.02em" }}>
            {s.value}
          </div>
          <div style={{ fontSize: 11, color: theme.muted, textTransform: "uppercase", letterSpacing: "0.06em", marginTop: 2 }}>
            {s.label}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [jobs, setJobs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [concurrency] = useState(5);
  const pollersRef = useRef({});
  const fileMapRef = useRef({});

  const updateJob = useCallback((id, patch) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  // ── Poll GET /job/:jobId every second until terminal state ────────────────
  const startPolling = useCallback((localId, jobId) => {
    if (pollersRef.current[localId]) clearInterval(pollersRef.current[localId]);

    pollersRef.current[localId] = setInterval(async () => {
      try {
        const res = await fetch(`${API}/job/${jobId}`);
        if (!res.ok) throw new Error("Job not found");
        const data = await res.json();

        updateJob(localId, {
          state: data.state,
          progress: data.progress ?? 0,
          result: data.result ?? null,   // { output, url }
        });

        if (data.state === "completed" || data.state === "failed") {
          clearInterval(pollersRef.current[localId]);
          delete pollersRef.current[localId];

          if (data.state === "failed") {
            updateJob(localId, {
              error: "Processing failed after 3 attempts",
              attempts: 3,
            });
          }
        }
      } catch (err) {
        clearInterval(pollersRef.current[localId]);
        delete pollersRef.current[localId];
        updateJob(localId, { state: "failed", error: err.message });
      }
    }, 1000);
  }, [updateJob]);

  // ── POST /upload with the real File object ────────────────────────────────
  const uploadFile = useCallback(async (localId, file) => {
    const formData = new FormData();
    formData.append("image", file);

    try {
      updateJob(localId, { state: "active", progress: 0 });

      const res = await fetch(`${API}/upload`, { method: "POST", body: formData });
      if (!res.ok) throw new Error(`Upload failed: ${res.statusText}`);

      const data = await res.json();
      // data = { message, jobId, imagePath }

      updateJob(localId, { jobId: data.jobId });
      startPolling(localId, data.jobId);
    } catch (err) {
      updateJob(localId, { state: "failed", error: err.message, attempts: 1 });
    }
  }, [updateJob, startPolling]);

  // ── Called by UploadZone ──────────────────────────────────────────────────
  const addJobs = useCallback((jobMeta, file) => {
    const previewUrl = URL.createObjectURL(file);
    fileMapRef.current[jobMeta.id] = { file, previewUrl };
    setJobs((prev) => [...prev, { ...jobMeta, previewUrl }]);
    uploadFile(jobMeta.id, file);
  }, [uploadFile]);

  // ── Retry: re-upload the original file ───────────────────────────────────
  const retryJob = useCallback((id) => {
    const item = fileMapRef.current[id];
    if (!item?.file) return;
    updateJob(id, { state: "waiting", progress: 0, error: null, attempts: 0, result: null, jobId: null });
    uploadFile(id, item.file);
  }, [updateJob, uploadFile]);

  // ── Remove job and stop its poller ────────────────────────────────────────
  const removeJob = (id) => {
    if (pollersRef.current[id]) { clearInterval(pollersRef.current[id]); delete pollersRef.current[id]; }
    if (fileMapRef.current[id]?.previewUrl) {
      URL.revokeObjectURL(fileMapRef.current[id].previewUrl);
    }
    delete fileMapRef.current[id];
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const retryFailed = () => {
    jobs.filter((j) => j.state === "failed").forEach((j) => retryJob(j.id));
  };

  const clearCompleted = () => {
    const done = jobs.filter((j) => j.state === "completed");
    done.forEach((j) => {
      if (pollersRef.current[j.id]) {
        clearInterval(pollersRef.current[j.id]);
        delete pollersRef.current[j.id];
      }
      if (fileMapRef.current[j.id]?.previewUrl) {
        URL.revokeObjectURL(fileMapRef.current[j.id].previewUrl);
      }
      delete fileMapRef.current[j.id];
    });
    setJobs((prev) => prev.filter((j) => j.state !== "completed"));
  };

  const clearAll = () => {
    Object.values(pollersRef.current).forEach(clearInterval);
    pollersRef.current = {};
    Object.values(fileMapRef.current).forEach((item) => {
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    fileMapRef.current = {};
    setJobs([]);
  };

  const downloadProcessed = async (job) => {
    if (!job?.result?.url) return;
    try {
      const response = await fetch(`${API}${job.result.url}`);
      if (!response.ok) throw new Error("Failed to download file");

      const blob = await response.blob();
      const extFromType = blob.type.split("/")[1] || "jpg";
      const extFromName = job.name.split(".").pop();
      const extension = extFromName || extFromType;

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `processed-${job.name.replace(/\.[^/.]+$/, "")}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      updateJob(job.id, { error: error.message || "Download failed" });
    }
  };

  useEffect(() => () => {
    Object.values(pollersRef.current).forEach(clearInterval);
    Object.values(fileMapRef.current).forEach((item) => {
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
  }, []);

  const filtered = (filter === "all" ? jobs : jobs.filter((j) => j.state === filter)).filter((j) =>
    j.name.toLowerCase().includes(search.toLowerCase())
  );
  const filters  = ["all", "waiting", "active", "completed", "failed"];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Geist:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${theme.bg}; color: ${theme.text}; font-family: 'Geist', sans-serif; }
        @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.4 } }
        @keyframes spin { to { transform: rotate(360deg) } }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${theme.bg}; }
        ::-webkit-scrollbar-thumb { background: ${theme.border}; border-radius: 3px; }
      `}</style>

      <div style={{ minHeight: "100vh", padding: "40px 24px", maxWidth: 780, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <ImageIcon size={20} color={theme.accent} />
            <h1 style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
              Image Processing Queue
            </h1>
            <span style={{
              marginLeft: "auto", fontSize: 11, color: theme.muted,
              background: theme.surface, border: `1px solid ${theme.border}`,
              padding: "3px 10px", borderRadius: 999,
            }}>
              Concurrency · {concurrency}
            </span>
          </div>
          <p style={{ color: theme.muted, fontSize: 13 }}>
            Drop images to queue them for processing via BullMQ · Sharp · Redis
          </p>
        </div>

        {/* Upload */}
        <div style={{ marginBottom: 20 }}>
          <UploadZone onAdd={addJobs} />
        </div>

        {/* Stats */}
        {jobs.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <StatsBar jobs={jobs} />
          </div>
        )}

        {/* Filter + Actions */}
        {jobs.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 4 }}>
              {filters.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  style={{
                    padding: "4px 12px", borderRadius: 6,
                    border: `1px solid ${filter === f ? theme.accent : theme.border}`,
                    background: filter === f ? theme.accentMuted : "transparent",
                    color: filter === f ? theme.accent : theme.muted,
                    fontSize: 12, fontWeight: 500, cursor: "pointer",
                    textTransform: "capitalize", transition: "all 0.15s",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files..."
              style={{
                marginLeft: 8,
                minWidth: 170,
                padding: "6px 10px",
                borderRadius: 6,
                border: `1px solid ${theme.border}`,
                background: theme.surface,
                color: theme.text,
                fontSize: 12,
                outline: "none",
              }}
            />
            <button
              onClick={retryFailed}
              style={{
                padding: "4px 12px", borderRadius: 6,
                border: `1px solid ${theme.border}`, background: "transparent",
                color: theme.muted, fontSize: 12, cursor: "pointer", transition: "all 0.15s",
              }}
            >
              Retry failed
            </button>
            <button
              onClick={clearCompleted}
              style={{
                padding: "4px 12px", borderRadius: 6,
                border: `1px solid ${theme.border}`, background: "transparent",
                color: theme.muted, fontSize: 12, cursor: "pointer", transition: "all 0.15s",
              }}
            >
              Clear completed
            </button>
            <button
              onClick={clearAll}
              style={{
                marginLeft: "auto", padding: "4px 12px", borderRadius: 6,
                border: `1px solid ${theme.border}`, background: "transparent",
                color: theme.muted, fontSize: 12, cursor: "pointer", transition: "all 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = theme.red; e.currentTarget.style.borderColor = theme.red; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = theme.muted; e.currentTarget.style.borderColor = theme.border; }}
            >
              Clear all
            </button>
          </div>
        )}

        {/* Job List */}
        {filtered.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {filtered.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                onRetry={retryJob}
                onRemove={removeJob}
                onDownload={downloadProcessed}
              />
            ))}
          </div>
        ) : jobs.length > 0 ? (
          <EmptyState message={`No ${filter} jobs`} />
        ) : (
          <EmptyState message="No jobs yet — drop images above to start" />
        )}

        {/* Footer */}
        <div style={{
          marginTop: 40, paddingTop: 20, borderTop: `1px solid ${theme.border}`,
          display: "flex", justifyContent: "space-between", alignItems: "center",
          color: theme.muted, fontSize: 11,
        }}>
          <span>BullMQ · Sharp · Redis · Express</span>
          <a href={`${API}/admin/queues`} target="_blank" rel="noreferrer"
            style={{ color: theme.accent, textDecoration: "none" }}>
            Bull Board ↗
          </a>
        </div>
      </div>
    </>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────
function EmptyState({ message }) {
  return (
    <div style={{
      textAlign: "center", padding: "48px 24px",
      color: theme.muted, fontSize: 13,
      border: `1px dashed ${theme.border}`, borderRadius: 10,
    }}>
      {message}
    </div>
  );
}

// ── Icon Button ───────────────────────────────────────────────────────────────
function IconButton({ children, onClick, title }) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        width: 28, height: 28, borderRadius: 6, border: `1px solid ${theme.border}`,
        background: "transparent", color: theme.muted, cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center",
        transition: "all 0.15s",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = theme.borderLight; e.currentTarget.style.color = theme.text; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = theme.border; e.currentTarget.style.color = theme.muted; }}
    >
      {children}
    </button>
  );
}

// ── File Icon ─────────────────────────────────────────────────────────────────
function FileIcon({ type }) {
  const ext = type?.split("/")[1]?.toUpperCase().slice(0, 4) || "IMG";
  return (
    <div style={{
      width: 36, height: 36, borderRadius: 8, background: theme.accentMuted,
      border: `1px solid ${theme.border}`, display: "flex", alignItems: "center",
      justifyContent: "center", flexShrink: 0,
      fontSize: 9, fontWeight: 700, color: theme.accent, fontFamily: "monospace",
      letterSpacing: "0.04em",
    }}>
      {ext}
    </div>
  );
}

// ── SVG Icons ─────────────────────────────────────────────────────────────────
const svg = (d, vb = "0 0 24 24") => ({ size = 16, color = "currentColor", style = {} }) => (
  <svg width={size} height={size} viewBox={vb} fill="none" stroke={color}
    strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" style={style}>
    {d}
  </svg>
);

const UploadIcon = svg(<><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></>);
const XIcon = () => <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const RetryIcon = () => <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.5"/></svg>;
const CheckIcon = ({ size = 14 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>;
const DownloadIcon = ({ size = 14 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;
const ImageIcon = ({ size = 16, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
    <circle cx="8.5" cy="8.5" r="1.5"/>
    <polyline points="21 15 16 10 5 21"/>
  </svg>
);