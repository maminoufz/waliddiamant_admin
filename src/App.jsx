
import { useState, useRef, useEffect } from "react";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ── Firebase config – replace with your own credentials ──────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyAoCIHBSwBpre2kfyF8teTKkRdRZyeLl9E",
  authDomain: "webapp-ce0ce.firebaseapp.com",
  databaseURL: "https://webapp-ce0ce-default-rtdb.firebaseio.com",
  projectId: "webapp-ce0ce",
  storageBucket: "webapp-ce0ce.appspot.com",
  messagingSenderId: "389804133548",
  appId: "1:389804133548:web:af04ba2bbc64afa969e309"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ── Cloudinary config ────────────────────────────────────────────────────────
const CLOUD_NAME = 'defzbntg6';
const UPLOAD_PRESET = 'walid_products';

// ── Style tokens ─────────────────────────────────────────────────────────────
const S = {
  gold: "#D4AF37",
  dark: "#0a0a0a",
  dark2: "#111",
  dark3: "#0d0d0d",
  text: "#f5f0e8",
  muted: "#9e9680",
  dim: "#6e6a5e",
  border: "rgba(212,175,55,0.18)",
  borderHover: "rgba(212,175,55,0.5)",
  danger: "#e24b4a",
  success: "#1D9E75",
};

const CATEGORIES = ["colliers", "bracelets", "bagues", "boucles", "montres", "autre"];
const BADGES = ["", "Nouveau", "Bestseller", "Exclusif", "Coup de Cœur", "Promo"];

const emptyForm = {
  name: "", subtitle: "", price: "", badge: "", category: "colliers",
  description: "", details: ["", "", "", "", ""], rating: "", reviews: "",
  imageFile: null, imagePreview: null, quantity: "",
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function Label({ children, required }) {
  return (
    <label style={{ fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: S.muted, display: "block", marginBottom: "6px" }}>
      {children} {required && <span style={{ color: S.gold }}>*</span>}
    </label>
  );
}

function Input({ value, onChange, placeholder, type = "text", error }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      type={type} value={value} onChange={onChange} placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        width: "100%", background: "#1a1a1a", boxSizing: "border-box",
        border: `1px solid ${error ? S.danger : focused ? S.gold : "rgba(212,175,55,0.25)"}`,
        borderRadius: "3px", padding: "11px 14px", color: S.text,
        fontSize: "14px", outline: "none", fontFamily: "inherit",
      }}
    />
  );
}

function Select({ value, onChange, children, error }) {
  const [focused, setFocused] = useState(false);
  return (
    <select value={value} onChange={onChange}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{
        width: "100%", background: "#1a1a1a", boxSizing: "border-box",
        border: `1px solid ${error ? S.danger : focused ? S.gold : "rgba(212,175,55,0.25)"}`,
        borderRadius: "3px", padding: "11px 14px", color: S.text,
        fontSize: "14px", outline: "none", fontFamily: "inherit", cursor: "pointer",
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23D4AF37' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
        backgroundRepeat: "no-repeat", backgroundPosition: "right 14px center", paddingRight: "36px",
        appearance: "none",
      }}>{children}</select>
  );
}

function Textarea({ value, onChange, placeholder, rows = 4 }) {
  const [focused, setFocused] = useState(false);
  return (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{
        width: "100%", background: "#1a1a1a", boxSizing: "border-box",
        border: `1px solid ${focused ? S.gold : "rgba(212,175,55,0.25)"}`,
        borderRadius: "3px", padding: "11px 14px", color: S.text,
        fontSize: "14px", outline: "none", fontFamily: "inherit",
        resize: "vertical", lineHeight: 1.6,
      }}
    />
  );
}

// ── Upload image via Cloudinary ───────────────────────────────────────────────
async function uploadImageToCloudinary(file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData }
  );
  
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Upload failed.');
  return data.secure_url;
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function WalidAdmin() {
  const [tab, setTab] = useState("add"); // "add" | "list"
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null); // null | "loading" | "success" | "error"
  const [statusMsg, setStatusMsg] = useState("");
  const [products, setProducts] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderFilter, setOrderFilter] = useState("pending");
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const fileRef = useRef();

  // Load data when switching tabs
  useEffect(() => {
    if (tab === "list") loadProducts();
    if (tab === "orders") loadOrders();
  }, [tab]);

  async function loadProducts() {
    setLoadingList(true);
    try {
      const snap = await getDocs(collection(db, "products"));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setProducts(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingList(false);
    }
  }

  async function loadOrders() {
    setLoadingOrders(true);
    try {
      const snap = await getDocs(collection(db, "commonde"));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setOrders(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingOrders(false);
    }
  }

  async function updateOrderStatus(id, newStatus) {
    try {
      await updateDoc(doc(db, "commonde", id), { status: newStatus });
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
    } catch (e) {
      alert("Erreur lors de la mise à jour: " + e.message);
    }
  }

  function setField(key, val) {
    setForm(prev => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: "" }));
  }

  function setDetail(i, val) {
    const d = [...form.details];
    d[i] = val;
    setForm(prev => ({ ...prev, details: d }));
  }

  function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setErrors(prev => ({ ...prev, image: "Fichier image requis" })); return; }
    if (file.size > 5 * 1024 * 1024) { setErrors(prev => ({ ...prev, image: "Max 5 MB" })); return; }
    const url = URL.createObjectURL(file);
    setForm(prev => ({ ...prev, imageFile: file, imagePreview: url }));
    setErrors(prev => ({ ...prev, image: "" }));
  }

  function validate() {
    const e = {};
    if (!form.name.trim()) e.name = "Nom requis";
    if (!form.subtitle.trim()) e.subtitle = "Sous-titre requis";
    if (!form.price.trim()) e.price = "Prix requis";
    if (!form.category) e.category = "Catégorie requise";
    if (!form.quantity.toString().trim()) e.quantity = "Quantité requise";
    if (!form.description.trim()) e.description = "Description requise";
    if (!form.imageFile) e.image = "Image requise";
    if (form.rating && (isNaN(parseFloat(form.rating)) || parseFloat(form.rating) < 0 || parseFloat(form.rating) > 5)) e.rating = "Note entre 0 et 5";
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }

    setStatus("loading");
    setStatusMsg("Envoi de l'image vers Cloudinary...");

    try {
      // 1. Upload image via Cloudinary
      const imageUrl = await uploadImageToCloudinary(form.imageFile);
      setStatusMsg("Enregistrement dans Firestore...");

      // 2. Save product data + image URL to Firestore
      const details = form.details.filter(d => d.trim() !== "");
      const data = {
        name: form.name.trim(),
        subtitle: form.subtitle.trim(),
        price: form.price.trim(),
        badge: form.badge || null,
        category: form.category,
        quantity: parseInt(form.quantity, 10) || 0,
        description: form.description.trim(),
        details,
        rating: parseFloat(form.rating) || 4.5,
        reviews: parseInt(form.reviews) || 0,
        imageUrl,
        createdAt: serverTimestamp(),
      };
      const docRef = await addDoc(collection(db, "products"), data);

      setStatus("success");
      setStatusMsg(`Produit enregistré ! ID: ${docRef.id}`);
      setForm(emptyForm);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      console.error(err);
      setStatus("error");
      setStatusMsg(err.message || "Erreur lors de l'enregistrement");
    }
  }

  async function deleteProduct(id) {
    if (!window.confirm("Supprimer ce produit ?")) return;
    setDeleting(id);
    try {
      await deleteDoc(doc(db, "products", id));
      setProducts(prev => prev.filter(p => p.id !== id));
    } catch (e) {
      alert("Erreur: " + e.message);
    } finally {
      setDeleting(null);
    }
  }

  const btnStyle = (primary) => ({
    background: primary ? S.gold : "transparent",
    color: primary ? S.dark : S.muted,
    border: `1px solid ${primary ? S.gold : "rgba(212,175,55,0.3)"}`,
    borderRadius: "2px", padding: "10px 22px", fontSize: "12px",
    fontWeight: primary ? 700 : 400, letterSpacing: "0.1em", textTransform: "uppercase",
    cursor: "pointer", transition: "opacity 0.2s",
  });

  return (
    <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif", background: S.dark, minHeight: "100vh", color: S.text }}>
      {/* Header */}
      <div className="header-container" style={{
        background: "rgba(10,10,10,0.97)", borderBottom: `1px solid ${S.border}`,
        padding: "0 2rem", height: "64px", display: "flex", alignItems: "center",
        justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "22px" }}>💎</span>
          <div>
            <span style={{ fontSize: "17px", fontWeight: 700, color: S.gold, letterSpacing: "0.05em" }}>WALID DIAMANT</span>
            <span style={{ fontSize: "11px", color: S.dim, marginLeft: "10px", letterSpacing: "0.15em", textTransform: "uppercase" }}>Admin Panel</span>
          </div>
        </div>
        
        {/* Desktop Nav */}
        <div className="desktop-nav">
          {["add", "list", "orders"].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              background: tab === t ? "rgba(212,175,55,0.12)" : "none",
              border: `1px solid ${tab === t ? S.gold : "transparent"}`,
              color: tab === t ? S.gold : S.muted, borderRadius: "2px",
              padding: "8px 18px", fontSize: "12px", letterSpacing: "0.1em",
              textTransform: "uppercase", cursor: "pointer",
            }}>
              {t === "add" ? "✦ Ajouter" : t === "list" ? "◈ Catalogue" : "📦 Commandes"}
            </button>
          ))}
          <a href="https://walid-diamant.vercel.app/" target="_blank" rel="noreferrer" style={{
            background: "none", border: `1px solid ${S.dim}`,
            color: S.text, borderRadius: "2px", padding: "8px 18px", fontSize: "12px", 
            letterSpacing: "0.1em", textTransform: "uppercase", textDecoration: "none",
            display: "inline-flex", alignItems: "center", gap: "6px"
          }}>
            <span>🌍</span> Visiter Boutique
          </a>
        </div>
        
        {/* Mobile Hamburger */}
        <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)}>
          ☰
        </button>
      </div>

      {/* Sidebar Overlay */}
      <div className={`sidebar-overlay ${isSidebarOpen ? "open" : ""}`} onClick={() => setIsSidebarOpen(false)}></div>
      
      {/* Sidebar Navigation */}
      <div className={`sidebar ${isSidebarOpen ? "open" : ""}`}>
        <div style={{ padding: "20px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${S.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "22px" }}>💎</span>
            <span style={{ fontSize: "16px", fontWeight: 700, color: S.gold, letterSpacing: "0.05em" }}>WALID DIAMANT</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} style={{ background: "none", border: "none", color: S.muted, fontSize: "32px", cursor: "pointer", lineHeight: "1" }}>×</button>
        </div>
        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
          <p style={{ fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: S.dim, margin: "0 0 8px" }}>Menu</p>
          {["add", "list", "orders"].map(t => (
            <button key={t} onClick={() => { setTab(t); setIsSidebarOpen(false); }} style={{
              background: tab === t ? "rgba(212,175,55,0.12)" : "none",
              border: `1px solid ${tab === t ? S.gold : "transparent"}`,
              color: tab === t ? S.gold : S.muted, borderRadius: "4px",
              padding: "14px 18px", fontSize: "14px", letterSpacing: "0.1em",
              textTransform: "uppercase", cursor: "pointer", textAlign: "left"
            }}>
              {t === "add" ? "✦ Ajouter Produit" : t === "list" ? "◈ Catalogue" : "📦 Commandes"}
            </button>
          ))}
          <div style={{ height: "1px", background: S.border, margin: "8px 0" }}></div>
          <a href="https://walid-diamant.vercel.app/" target="_blank" rel="noreferrer" style={{
            background: "none", border: `1px solid ${S.dim}`,
            color: S.text, borderRadius: "4px", padding: "14px 18px", fontSize: "14px", 
            letterSpacing: "0.1em", textTransform: "uppercase", textDecoration: "none",
            display: "flex", alignItems: "center", gap: "10px"
          }}>
            <span style={{ fontSize: "18px" }}>🌍</span> Visiter Boutique
          </a>
        </div>
      </div>

      <div style={{ maxWidth: "780px", margin: "0 auto", padding: "2.5rem 1.5rem" }}>

        {/* ── ADD PRODUCT TAB ──────────────────────────────────────────────── */}
        {tab === "add" && (
          <div>
            <div style={{ marginBottom: "2rem" }}>
              <p style={{ fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: S.gold, margin: "0 0 6px" }}>✦ Nouveau produit</p>
              <h1 style={{ fontSize: "1.8rem", fontWeight: 300, margin: 0 }}>Ajouter un <span style={{ fontWeight: 700, color: S.gold }}>bijou</span></h1>
            </div>

            {/* Status banner */}
            {status && (
              <div style={{
                background: status === "success" ? "rgba(29,158,117,0.1)" : status === "error" ? "rgba(226,75,74,0.1)" : "rgba(212,175,55,0.08)",
                border: `1px solid ${status === "success" ? S.success : status === "error" ? S.danger : S.gold}`,
                borderRadius: "4px", padding: "14px 18px", marginBottom: "1.75rem",
                display: "flex", alignItems: "center", gap: "12px",
              }}>
                <span style={{ fontSize: "20px" }}>{status === "loading" ? "⏳" : status === "success" ? "✅" : "❌"}</span>
                <div>
                  <p style={{ margin: 0, fontSize: "14px", color: status === "success" ? "#5DCAA5" : status === "error" ? "#F09595" : S.gold }}>
                    {status === "loading" ? statusMsg : status === "success" ? "Produit enregistré avec succès !" : "Erreur"}
                  </p>
                  {status !== "loading" && <p style={{ margin: "2px 0 0", fontSize: "12px", color: S.dim }}>{statusMsg}</p>}
                </div>
                {status !== "loading" && (
                  <button onClick={() => setStatus(null)} style={{ marginLeft: "auto", background: "none", border: "none", color: S.dim, cursor: "pointer", fontSize: "18px" }}>×</button>
                )}
              </div>
            )}

            <div style={{ display: "grid", gap: "22px" }}>
              {/* Row: Name + Category */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <Label required>Nom du produit</Label>
                  <Input value={form.name} onChange={e => setField("name", e.target.value)} placeholder="Ex: Collier Or 18K" error={errors.name} />
                  {errors.name && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.name}</p>}
                </div>
                <div>
                  <Label required>Catégorie</Label>
                  <Select value={form.category} onChange={e => setField("category", e.target.value)} error={errors.category}>
                    {CATEGORIES.map(c => <option key={c} value={c} style={{ background: "#111" }}>{c}</option>)}
                  </Select>
                </div>
              </div>

              {/* Subtitle */}
              <div>
                <Label required>Sous-titre</Label>
                <Input value={form.subtitle} onChange={e => setField("subtitle", e.target.value)} placeholder="Ex: Pendentif Diamant Solitaire" error={errors.subtitle} />
                {errors.subtitle && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.subtitle}</p>}
              </div>

              {/* Row: Price + Badge + Quantity */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
                <div>
                  <Label required>Prix</Label>
                  <Input value={form.price} onChange={e => setField("price", e.target.value)} placeholder="Ex: 28 500 DA" error={errors.price} />
                  {errors.price && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.price}</p>}
                </div>
                <div>
                  <Label>Badge</Label>
                  <Select value={form.badge} onChange={e => setField("badge", e.target.value)}>
                    {BADGES.map(b => <option key={b} value={b} style={{ background: "#111" }}>{b || "— Aucun —"}</option>)}
                  </Select>
                </div>
                <div>
                  <Label required>Quantité</Label>
                  <Input value={form.quantity} onChange={e => setField("quantity", e.target.value)} placeholder="Ex: 10" type="number" error={errors.quantity} />
                  {errors.quantity && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.quantity}</p>}
                </div>
              </div>

              {/* Description */}
              <div>
                <Label required>Description</Label>
                <Textarea value={form.description} onChange={e => setField("description", e.target.value)} placeholder="Description complète du bijou..." rows={4} />
                {errors.description && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.description}</p>}
              </div>

              {/* Details */}
              <div>
                <Label>Caractéristiques <span style={{ color: S.dim, textTransform: "none", letterSpacing: 0 }}>(jusqu'à 5)</span></Label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {form.details.map((d, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ color: S.gold, fontSize: "10px", flexShrink: 0 }}>✦</span>
                      <Input value={d} onChange={e => setDetail(i, e.target.value)} placeholder={`Caractéristique ${i + 1}...`} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Row: Rating + Reviews */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <Label>Note <span style={{ color: S.dim, textTransform: "none", letterSpacing: 0 }}>(0–5)</span></Label>
                  <Input value={form.rating} onChange={e => setField("rating", e.target.value)} placeholder="Ex: 4.8" type="number" error={errors.rating} />
                  {errors.rating && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.rating}</p>}
                </div>
                <div>
                  <Label>Nombre d'avis</Label>
                  <Input value={form.reviews} onChange={e => setField("reviews", e.target.value)} placeholder="Ex: 42" type="number" />
                </div>
              </div>

              {/* Image Upload */}
              <div>
                <Label required>Image du produit</Label>
                <div
                  onClick={() => fileRef.current?.click()}
                  style={{
                    border: `2px dashed ${errors.image ? S.danger : form.imagePreview ? S.gold : "rgba(212,175,55,0.3)"}`,
                    borderRadius: "4px", padding: "24px", textAlign: "center",
                    cursor: "pointer", background: form.imagePreview ? "rgba(212,175,55,0.03)" : "#111",
                    transition: "all 0.2s", position: "relative",
                  }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = S.gold}
                  onMouseLeave={e => e.currentTarget.style.borderColor = errors.image ? S.danger : form.imagePreview ? S.gold : "rgba(212,175,55,0.3)"}
                >
                  {form.imagePreview ? (
                    <div>
                      <img src={form.imagePreview} alt="preview" style={{ maxHeight: "200px", maxWidth: "100%", objectFit: "contain", borderRadius: "4px" }} />
                      <p style={{ margin: "10px 0 0", fontSize: "12px", color: S.muted }}>
                        {form.imageFile?.name} — Cliquer pour changer
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p style={{ fontSize: "32px", margin: "0 0 8px" }}>🖼️</p>
                      <p style={{ margin: "0 0 6px", fontSize: "14px", color: S.muted }}>Glisser une image ou <span style={{ color: S.gold }}>cliquer pour parcourir</span></p>
                      <p style={{ margin: 0, fontSize: "12px", color: S.dim }}>JPG, PNG, WebP — max 5 MB</p>
                    </div>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: "none" }} />
                {errors.image && <p style={{ color: S.danger, fontSize: "12px", margin: "4px 0 0" }}>{errors.image}</p>}
              </div>

              {/* FTP info note */}
              <div style={{
                background: "rgba(212,175,55,0.05)", border: `1px solid ${S.border}`,
                borderRadius: "4px", padding: "14px 18px",
                display: "flex", gap: "12px", alignItems: "flex-start",
              }}>
                <span style={{ fontSize: "18px" }}>ℹ️</span>
                <div style={{ fontSize: "12px", color: S.muted, lineHeight: 1.8 }}>
                  <strong style={{ color: S.text }}>Hébergement :</strong> L'image sera envoyée vers <code style={{ color: S.gold, background: "rgba(212,175,55,0.1)", padding: "1px 6px", borderRadius: "2px" }}>shelegante.ct.ws/images/products/</code> via le proxy PHP, puis l'URL sera enregistrée dans Firestore.
                  <br />Déployez <code style={{ color: S.gold, background: "rgba(212,175,55,0.1)", padding: "1px 6px", borderRadius: "2px" }}>upload_proxy.php</code> dans votre <code style={{ color: S.gold }}>htdocs/</code> avant d'utiliser ce formulaire.
                </div>
              </div>

              {/* Submit button */}
              <button
                onClick={handleSubmit}
                disabled={status === "loading"}
                style={{
                  ...btnStyle(true), width: "100%", padding: "15px",
                  fontSize: "13px", opacity: status === "loading" ? 0.6 : 1,
                }}
                onMouseEnter={e => { if (status !== "loading") e.target.style.opacity = "0.88"; }}
                onMouseLeave={e => { e.target.style.opacity = status === "loading" ? "0.6" : "1"; }}
              >
                {status === "loading" ? "⏳ Enregistrement en cours..." : "✦ Enregistrer le produit"}
              </button>
            </div>
          </div>
        )}

        {/* ── PRODUCT LIST TAB ─────────────────────────────────────────────── */}
        {tab === "list" && (
          <div>
            <div style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div>
                <p style={{ fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: S.gold, margin: "0 0 6px" }}>◈ Gestion</p>
                <h1 style={{ fontSize: "1.8rem", fontWeight: 300, margin: 0 }}>Catalogue <span style={{ fontWeight: 700, color: S.gold }}>({products.length})</span></h1>
              </div>
              <button onClick={loadProducts} style={btnStyle(false)}>↻ Actualiser</button>
            </div>

            {loadingList ? (
              <div style={{ textAlign: "center", padding: "4rem", color: S.dim }}>
                <p style={{ fontSize: "32px", margin: "0 0 1rem" }}>⏳</p>
                <p>Chargement depuis Firestore...</p>
              </div>
            ) : products.length === 0 ? (
              <div style={{ textAlign: "center", padding: "4rem", color: S.dim }}>
                <p style={{ fontSize: "48px", margin: "0 0 1rem" }}>📭</p>
                <p>Aucun produit enregistré pour le moment.</p>
                <button onClick={() => setTab("add")} style={{ ...btnStyle(true), marginTop: "1rem" }}>✦ Ajouter le premier produit</button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {products.map(p => (
                  <div key={p.id} style={{
                    background: S.dark2, border: `1px solid ${S.border}`,
                    borderRadius: "4px", padding: "16px 20px",
                    display: "flex", alignItems: "center", gap: "16px",
                    transition: "border-color 0.2s",
                  }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = S.borderHover}
                    onMouseLeave={e => e.currentTarget.style.borderColor = S.border}
                  >
                    {/* Image thumbnail */}
                    <div style={{
                      width: "64px", height: "64px", flexShrink: 0,
                      background: "#0d0d0d", borderRadius: "4px", overflow: "hidden",
                      border: `1px solid ${S.border}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <span style={{ fontSize: "24px" }}>💎</span>
                      )}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: S.text }}>{p.name}</h3>
                        {p.badge && (
                          <span style={{ background: S.gold, color: S.dark, fontSize: "9px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", padding: "2px 8px", borderRadius: "2px" }}>{p.badge}</span>
                        )}
                      </div>
                      <p style={{ margin: "2px 0", fontSize: "13px", color: S.muted }}>{p.subtitle}</p>
                      <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "4px" }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: S.gold }}>{p.price}</span>
                        <span style={{ fontSize: "11px", color: S.dim, background: "rgba(212,175,55,0.08)", padding: "2px 8px", borderRadius: "2px", letterSpacing: "0.08em" }}>{p.category}</span>
                        <span style={{ fontSize: "12px", color: S.dim }}>★ {p.rating} ({p.reviews})</span>
                      </div>
                      {p.imageUrl && (
                        <p style={{ margin: "4px 0 0", fontSize: "11px", color: S.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          🔗 <a href={p.imageUrl} target="_blank" rel="noreferrer" style={{ color: S.gold }}>{p.imageUrl}</a>
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                      <button
                        onClick={() => deleteProduct(p.id)}
                        disabled={deleting === p.id}
                        style={{
                          background: "rgba(226,75,74,0.1)", border: "1px solid rgba(226,75,74,0.3)",
                          color: "#F09595", borderRadius: "2px", padding: "8px 14px",
                          fontSize: "12px", cursor: "pointer", transition: "all 0.2s",
                          opacity: deleting === p.id ? 0.5 : 1,
                        }}
                        onMouseEnter={e => { e.target.style.background = "rgba(226,75,74,0.2)"; }}
                        onMouseLeave={e => { e.target.style.background = "rgba(226,75,74,0.1)"; }}
                      >
                        {deleting === p.id ? "..." : "🗑 Supprimer"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── COMMANDES TAB ─────────────────────────────────────────────── */}
        {tab === "orders" && (
          <div>
            <div style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div>
                <p style={{ fontSize: "11px", letterSpacing: "0.25em", textTransform: "uppercase", color: S.gold, margin: "0 0 6px" }}>◈ Suivi</p>
                <h1 style={{ fontSize: "1.8rem", fontWeight: 300, margin: 0 }}>Commandes <span style={{ fontWeight: 700, color: S.gold }}>({orders.length})</span></h1>
              </div>
              <button onClick={loadOrders} style={btnStyle(false)}>↻ Actualiser</button>
            </div>

            <div style={{ display: "flex", gap: "8px", marginBottom: "1.5rem", overflowX: "auto", paddingBottom: "4px" }}>
              {[{id: "pending", label: "En attente"}, {id: "confirmed", label: "Confirmées"}, {id: "refused", label: "Refusées"}, {id: "all", label: "Toutes"}].map(f => (
                <button key={f.id} onClick={() => setOrderFilter(f.id)} style={{
                  background: orderFilter === f.id ? "rgba(212,175,55,0.12)" : "none",
                  border: `1px solid ${orderFilter === f.id ? S.gold : "rgba(212,175,55,0.3)"}`,
                  color: orderFilter === f.id ? S.gold : S.muted, borderRadius: "2px",
                  padding: "6px 14px", fontSize: "12px", cursor: "pointer",
                }}>
                  {f.label}
                </button>
              ))}
            </div>

            {loadingOrders ? (
              <div style={{ textAlign: "center", padding: "4rem", color: S.dim }}>
                <p style={{ fontSize: "32px", margin: "0 0 1rem" }}>⏳</p>
                <p>Chargement des commandes...</p>
              </div>
            ) : orders.length === 0 ? (
              <div style={{ textAlign: "center", padding: "4rem", color: S.dim }}>
                <p style={{ fontSize: "48px", margin: "0 0 1rem" }}>📦</p>
                <p>Aucune commande pour le moment.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {orders.filter(o => {
                  if (orderFilter === 'all') return true;
                  if (orderFilter === 'pending') return !o.status || o.status === 'pending';
                  return o.status === orderFilter;
                }).map(o => (
                  <div key={o.id} 
                    onClick={() => setExpandedOrderId(expandedOrderId === o.id ? null : o.id)}
                    style={{
                    background: S.dark2, border: `1px solid ${o.status === "confirmed" ? S.success : o.status === "refused" ? S.danger : S.border}`,
                    borderRadius: "4px", padding: "16px 20px",
                    display: "flex", alignItems: "flex-start", gap: "16px",
                    transition: "border-color 0.2s",
                    cursor: "pointer",
                  }}>
                    {/* Image thumbnail (like catalogue) */}
                    <div style={{
                      width: "64px", height: "64px", flexShrink: 0,
                      background: "#0d0d0d", borderRadius: "4px", overflow: "hidden",
                      border: `1px solid ${S.border}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {o.imageUrl ? (
                        <img src={o.imageUrl} alt="Produit" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <span style={{ fontSize: "24px" }}>📦</span>
                      )}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: S.text }}>
                          {o.customerName || "Client inconnu"}
                        </h3>
                        <span style={{ 
                          background: o.status === "confirmed" ? "rgba(29,158,117,0.15)" : o.status === "refused" ? "rgba(226,75,74,0.15)" : "rgba(212,175,55,0.15)", 
                          color: o.status === "confirmed" ? S.success : o.status === "refused" ? S.danger : S.gold, 
                          fontSize: "9px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", padding: "2px 8px", borderRadius: "2px" 
                        }}>
                          {o.status === "confirmed" ? "Confirmée" : o.status === "refused" ? "Refusée" : "En attente"}
                        </span>
                      </div>
                      
                      {expandedOrderId === o.id && (
                        <div style={{ margin: "12px 0", padding: "12px", background: "rgba(0,0,0,0.2)", borderRadius: "4px", border: `1px solid ${S.border}` }}>
                          <p style={{ margin: "0 0 6px", fontSize: "13px", color: S.text }}><strong style={{color: S.gold}}>Téléphone:</strong> {o.phone || "Pas de numéro"}</p>
                          <p style={{ margin: "0", fontSize: "13px", color: S.text, lineHeight: 1.4 }}><strong style={{color: S.gold}}>Adresse:</strong> {o.address ? `${o.address}${o.commune ? ', ' + o.commune : ''}${o.wilaya ? ', ' + o.wilaya : ''}` : "Pas d'adresse"}</p>
                        </div>
                      )}

                      <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "4px" }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: S.gold }}>{o.price ? `${o.price} DA` : o.totalPrice || "N/A"}</span>
                        
                        {o.productName && (
                           <span style={{ fontSize: "11px", color: S.dim, background: "rgba(212,175,55,0.08)", padding: "2px 8px", borderRadius: "2px", letterSpacing: "0.08em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "200px" }}>
                             {o.quantity ? `${o.quantity}x ` : ""}{o.productName}
                           </span>
                        )}
                        <span style={{ fontSize: "12px", color: S.dim }}>
                          {o.createdAt ? new Date(o.createdAt).toLocaleDateString("fr-FR", { day: 'numeric', month: 'short', hour: '2-digit', minute:'2-digit' }) : ""}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                      {o.status !== "confirmed" && (
                        <button
                          onClick={(e) => { e.stopPropagation(); updateOrderStatus(o.id, "confirmed"); }}
                          style={{
                            background: "rgba(29,158,117,0.1)", border: "1px solid rgba(29,158,117,0.3)",
                            color: S.success, borderRadius: "2px", padding: "8px 14px",
                            fontSize: "12px", cursor: "pointer", transition: "all 0.2s"
                          }}
                          onMouseEnter={e => { e.target.style.background = "rgba(29,158,117,0.2)"; }}
                          onMouseLeave={e => { e.target.style.background = "rgba(29,158,117,0.1)"; }}
                        >
                          ✓
                        </button>
                      )}
                      
                      {o.status !== "refused" && (
                        <button
                          onClick={(e) => { e.stopPropagation(); updateOrderStatus(o.id, "refused"); }}
                          style={{
                            background: "rgba(226,75,74,0.1)", border: "1px solid rgba(226,75,74,0.3)",
                            color: S.danger, borderRadius: "2px", padding: "8px 14px",
                            fontSize: "12px", cursor: "pointer", transition: "all 0.2s"
                          }}
                          onMouseEnter={e => { e.target.style.background = "rgba(226,75,74,0.2)"; }}
                          onMouseLeave={e => { e.target.style.background = "rgba(226,75,74,0.1)"; }}
                        >
                          ✗
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ borderTop: `1px solid ${S.border}`, padding: "1.5rem 2rem", textAlign: "center", marginTop: "3rem" }}>
        <p style={{ fontSize: "11px", color: S.dim, margin: 0 }}>💎 WALID DIAMANT — Admin Panel — Données stockées sur Firebase Firestore · Images sur shelegante.ct.ws/images/products/</p>
      </div>
    </div>
  );
}
