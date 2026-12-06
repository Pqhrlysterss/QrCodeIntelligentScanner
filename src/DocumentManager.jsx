import React, { useEffect, useState } from "react";
import { FileUp, FileText, Trash2, ExternalLink } from "lucide-react";

export default function DocumentManager({ supabase, user }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = async () => {
    const { data, error } = await supabase.from("qscans_documents")
      .select("id,file_name,mime_type,file_size,status,storage_path,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    if (error) setMessage("Could not load documents: " + error.message);
    else setItems(data || []);
  };
  useEffect(() => { refresh(); }, [user.id]);

  const upload = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { setMessage("Maximum file size is 20 MB."); return; }
    setBusy(true); setMessage("");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = user.id + "/" + Date.now() + "-" + safeName;
    try {
      const { error: storageError } = await supabase.storage.from("qscans-private")
        .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (storageError) throw storageError;
      const { error: rowError } = await supabase.from("qscans_documents").insert({
        user_id: user.id, file_name: file.name, storage_path: path,
        mime_type: file.type || null, file_size: file.size,
        status: "uploaded", metadata: { source: "workspace_upload" }
      });
      if (rowError) {
        await supabase.storage.from("qscans-private").remove([path]);
        throw rowError;
      }
      await refresh();
      setMessage("Document uploaded to your private QScans storage.");
    } catch (e) {
      setMessage("Upload failed: " + (e.message || "Please try again."));
    } finally { setBusy(false); }
  };
  const open = async item => {
    const { data, error } = await supabase.storage.from("qscans-private").createSignedUrl(item.storage_path, 60);
    if (error) setMessage("Could not open file: " + error.message);
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };
  const remove = async item => {
    if (!window.confirm("Delete " + item.file_name + " permanently?")) return;
    const { error: storageError } = await supabase.storage.from("qscans-private").remove([item.storage_path]);
    if (storageError) { setMessage("Could not delete file: " + storageError.message); return; }
    const { error } = await supabase.from("qscans_documents").delete().eq("id", item.id).eq("user_id", user.id);
    if (error) setMessage("File removed, but its record could not be deleted: " + error.message);
    else { setItems(current => current.filter(x => x.id !== item.id)); setMessage("Document deleted."); }
  };
  return <div className="panel module-panel">
    <div className="panel-heading"><div><h2>Your private documents</h2><p>Upload and manage documents in your private account storage. Maximum 20 MB per file.</p></div><span className="preview-label">{items.length} FILES</span></div>
    <div className="document-upload"><label className="upload-btn"><input type="file" accept="image/*,.pdf,.doc,.docx,.txt,.xlsx,.pptx" onChange={upload} disabled={busy}/><span><FileUp size={16}/>{busy ? "Uploading…" : "Upload document"}</span></label><small>Only your signed-in account can access these files.</small></div>
    {message && <div className="notice">{message}</div>}
    <div className="history-list">{items.length ? items.map(item => <div className="history-row" key={item.id}>
      <div className="history-row-main"><b><FileText size={14}/> {item.file_name}</b><span>{item.mime_type || "File"} · {item.file_size ? (item.file_size / 1048576).toFixed(2) + " MB" : "Size unavailable"}</span><small>{new Date(item.created_at).toLocaleString()}</small></div>
      <div className="document-actions"><button className="secondary-btn" onClick={() => open(item)}><ExternalLink size={14}/> Open</button><button className="secondary-btn" onClick={() => remove(item)}><Trash2 size={14}/> Delete</button></div>
    </div>) : <div className="history-empty">No documents uploaded yet.</div>}</div>
  </div>;
}
