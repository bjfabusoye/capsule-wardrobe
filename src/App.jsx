import { useState, useRef, useEffect } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES     = ["Tops","Bottoms","Outerwear","Dresses & Jumpsuits","Shoes","Accessories","Bags"];
const SEASONS        = ["All Season","Spring/Summer","Fall/Winter"];
const PIECE_STATUS   = ["Want","Ordered","Owned"];
const GARMENT_STATUS = ["Considering","Cart","Ordered","Owned"];

const P_COLORS = {
  Want:    { bg:"#f3ede3", text:"#9c7a4a", dot:"#d4a96a" },
  Ordered: { bg:"#e3ecf3", text:"#3a6a8c", dot:"#5a9abf" },
  Owned:   { bg:"#e3f3ea", text:"#3a7a52", dot:"#5abf7a" },
};
const G_COLORS = {
  Considering: { bg:"#f3ede3", text:"#9c7a4a", dot:"#d4a96a" },
  Cart:        { bg:"#f0e8f3", text:"#7a4a9c", dot:"#b06ad4" },
  Ordered:     { bg:"#e3ecf3", text:"#3a6a8c", dot:"#5a9abf" },
  Owned:       { bg:"#e3f3ea", text:"#3a7a52", dot:"#5abf7a" },
};

const T = {
  bg:"#f8f5f0", card:"#ffffff", accent:"#c8a882",
  dark:"#2c2420", mid:"#8a7060", light:"#e8e0d5", border:"#ede5d8",
};

// ─── Persistence helpers ──────────────────────────────────────────────────────
const STORAGE_KEYS = { pieces: "cw_pieces", garments: "cw_garments", ids: "cw_ids" };

const DEFAULT_PIECES = [
  { id:1, name:"White T-Shirt",           category:"Tops",      season:"All Season",  status:"Want", notes:"Crisp, heavyweight cotton", color:"#f0ede8", image:null },
  { id:2, name:"Straight-Leg Dark Jeans", category:"Bottoms",   season:"All Season",  status:"Want", notes:"High waist, versatile",     color:"#2c3e50", image:null },
  { id:3, name:"Camel Trench Coat",       category:"Outerwear", season:"Fall/Winter", status:"Want", notes:"Knee length, belted",       color:"#c8a882", image:null },
];
const DEFAULT_GARMENTS = [
  { id:1, pieceId:1, name:"Pima Crew Tee",      store:"Buck Mason", price:"$58",  status:"Considering", url:"https://buckmason.com", notes:"Heavyweight pima cotton" },
  { id:2, pieceId:1, name:"Organic Cotton Tee", store:"H&M",        price:"$12",  status:"Cart",        url:"https://hm.com",        notes:"Budget option" },
  { id:3, pieceId:2, name:"Barrel-Leg Jean",    store:"Madewell",   price:"$138", status:"Cart",        url:"https://madewell.com",  notes:"Perfect wash, 27 inseam" },
];

function loadState() {
  try {
    const pieces   = JSON.parse(localStorage.getItem(STORAGE_KEYS.pieces));
    const garments = JSON.parse(localStorage.getItem(STORAGE_KEYS.garments));
    const ids      = JSON.parse(localStorage.getItem(STORAGE_KEYS.ids));
    return {
      pieces:        pieces   || DEFAULT_PIECES,
      garments:      garments || DEFAULT_GARMENTS,
      nextPieceId:   ids?.nextPieceId   ?? 4,
      nextGarmentId: ids?.nextGarmentId ?? 10,
    };
  } catch {
    return { pieces: DEFAULT_PIECES, garments: DEFAULT_GARMENTS, nextPieceId: 4, nextGarmentId: 10 };
  }
}

function saveState(pieces, garments, nextPieceId, nextGarmentId) {
  try {
    localStorage.setItem(STORAGE_KEYS.pieces,   JSON.stringify(pieces));
    localStorage.setItem(STORAGE_KEYS.garments, JSON.stringify(garments));
    localStorage.setItem(STORAGE_KEYS.ids,      JSON.stringify({ nextPieceId, nextGarmentId }));
  } catch (e) {
    console.warn("Could not save to localStorage:", e);
  }
}

const _saved = loadState();
let nextPieceId   = _saved.nextPieceId;
let nextGarmentId = _saved.nextGarmentId;

// ─── Shared helpers ───────────────────────────────────────────────────────────
const iStyle = {
  width:"100%", padding:"10px 12px", border:`1px solid ${T.border}`,
  fontSize:13, fontFamily:"Georgia,serif", background:T.bg,
  color:T.dark, boxSizing:"border-box", outline:"none",
};
const iconBtn = {
  background:"transparent", border:`1px solid ${T.border}`, color:T.mid,
  width:28, height:28, cursor:"pointer", fontSize:13,
  display:"flex", alignItems:"center", justifyContent:"center",
};

function parsePrice(str) {
  if (!str) return 0;
  const n = parseFloat(str.replace(/[^0-9.]/g,""));
  return isNaN(n) ? 0 : n;
}
function fmtTotal(num) {
  return "$" + num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,",");
}

function Field({ label, children }) {
  return (
    <div>
      <div style={{ fontSize:10, letterSpacing:"0.15em", color:T.mid, textTransform:"uppercase", marginBottom:6 }}>{label}</div>
      {children}
    </div>
  );
}
function PriceInput({ value, onChange }) {
  // Strip everything except digits and a single decimal point, then prefix with $
  const handle = e => {
    const raw = e.target.value.replace(/[^0-9.]/g, "");
    // Allow only one decimal point
    const parts = raw.split(".");
    const clean = parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : raw;
    onChange(clean === "" ? "" : "$" + clean);
  };
  return (
    <input
      value={value}
      onChange={handle}
      placeholder="$0.00"
      style={iStyle}
    />
  );
}
function StatusBadge({ status, colors, onClick }) {
  const c = colors[status] || colors[Object.keys(colors)[0]];
  return (
    <button onClick={onClick} title="Click to cycle"
      style={{ display:"flex", alignItems:"center", gap:6, background:c.bg, border:"none", padding:"5px 10px", cursor:"pointer", color:c.text, fontSize:11, letterSpacing:"0.08em", whiteSpace:"nowrap" }}>
      <div style={{ width:6, height:6, borderRadius:"50%", background:c.dot, flexShrink:0 }} />
      {status}
    </button>
  );
}
function Modal({ title, subtitle, onClose, children }) {
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.55)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:100, padding:20 }}>
      <div style={{ background:T.card, width:"100%", maxWidth:500, padding:40, maxHeight:"90vh", overflowY:"auto" }}>
        <div style={{ fontSize:11, letterSpacing:"0.2em", color:T.accent, textTransform:"uppercase", marginBottom:4 }}>{title}</div>
        {subtitle && <div style={{ fontSize:12, color:T.mid, marginBottom:4 }}>{subtitle}</div>}
        <h2 style={{ margin:"0 0 28px", fontSize:22, fontWeight:400 }}>Details</h2>
        <div style={{ display:"flex", flexDirection:"column", gap:18 }}>{children}</div>
      </div>
    </div>
  );
}
function ModalActions({ onSave, onCancel, label }) {
  return (
    <div style={{ display:"flex", gap:12, marginTop:8 }}>
      <button onClick={onSave} style={{ flex:1, background:T.dark, color:"#f8f5f0", border:"none", padding:14, fontSize:13, fontFamily:"Georgia,serif", letterSpacing:"0.1em", cursor:"pointer" }}>{label}</button>
      <button onClick={onCancel} style={{ padding:"14px 20px", background:"transparent", border:`1px solid ${T.border}`, color:T.mid, fontSize:13, fontFamily:"Georgia,serif", cursor:"pointer" }}>Cancel</button>
    </div>
  );
}

// ─── Piece thumbnail ──────────────────────────────────────────────────────────
function PieceThumb({ piece, size = 36 }) {
  return piece.image
    ? <img src={piece.image} alt={piece.name} style={{ width:size, height:size, borderRadius:"50%", objectFit:"cover", border:"2px solid rgba(0,0,0,0.08)", flexShrink:0 }} />
    : <div style={{ width:size, height:size, borderRadius:"50%", background:piece.color, border:"2px solid rgba(0,0,0,0.08)", flexShrink:0 }} />;
}

const ACTIVE_STATUSES = new Set(["Considering","Cart"]);

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT
// ═══════════════════════════════════════════════════════════════════════════════
export default function CapsuleWardrobe() {
  const [pieces,   setPieces]   = useState(_saved.pieces);
  const [garments, setGarments] = useState(_saved.garments);
  const [page, setPage]         = useState("home");
  const [activePieceId, setActivePieceId] = useState(null);

  // Persist whenever pieces or garments change
  useEffect(() => {
    saveState(pieces, garments, nextPieceId, nextGarmentId);
  }, [pieces, garments]);

  const addPiece         = p   => { const id = nextPieceId++; setPieces(prev => [...prev, {...p, id}]); };
  const editPiece        = p   => setPieces(prev => prev.map(x => x.id===p.id ? p : x));
  const deletePiece      = id  => { setPieces(prev=>prev.filter(x=>x.id!==id)); setGarments(prev=>prev.filter(g=>g.pieceId!==id)); };
  const cyclePieceStatus = id  => setPieces(prev=>prev.map(x=>x.id===id?{...x,status:PIECE_STATUS[(PIECE_STATUS.indexOf(x.status)+1)%PIECE_STATUS.length]}:x));

  // After any garment mutation, check if all remaining items for a piece
  // are in "Ordered" or "Owned" — if so, auto-promote the piece.
  // Pieces are never auto-demoted (vice versa rule).
  const maybeSyncPiece = (updatedGarments, pieceId) => {
    const remaining = updatedGarments.filter(g => g.pieceId === pieceId);
    if (remaining.length === 0) return; // nothing to infer from
    const allDone = remaining.every(g => !ACTIVE_STATUSES.has(g.status));
    if (!allDone) return;
    const allOwned   = remaining.every(g => g.status === "Owned");
    const targetStatus = allOwned ? "Owned" : "Ordered";
    setPieces(prev => prev.map(p => {
      if (p.id !== pieceId) return p;
      // Only promote, never demote
      const currentIdx = PIECE_STATUS.indexOf(p.status);
      const targetIdx  = PIECE_STATUS.indexOf(targetStatus);
      return targetIdx > currentIdx ? {...p, status: targetStatus} : p;
    }));
  };

  const addGarment   = g => { const id = nextGarmentId++; setGarments(prev => [...prev, {...g, id}]); };
  const editGarment  = g => setGarments(prev => prev.map(x => x.id===g.id ? g : x));

  // Truly removes — deleted items are gone and do not factor into any sync
  const deleteGarment = id => setGarments(prev => prev.filter(x => x.id !== id));

  const cycleGarmentStatus = id => setGarments(prev => {
    const next = prev.map(x => x.id===id ? {...x, status:GARMENT_STATUS[(GARMENT_STATUS.indexOf(x.status)+1)%GARMENT_STATUS.length]} : x);
    const pieceId = prev.find(x=>x.id===id)?.pieceId;
    if (pieceId != null) maybeSyncPiece(next, pieceId);
    return next;
  });

  const setGarmentStatus = (id, status) => setGarments(prev => {
    const next = prev.map(x => x.id===id ? {...x, status} : x);
    const pieceId = prev.find(x=>x.id===id)?.pieceId;
    if (pieceId != null) maybeSyncPiece(next, pieceId);
    return next;
  });

  // Bulk-set multiple garments to a status in one pass, then sync all affected pieces
  const bulkSetGarmentStatus = (ids, status) => setGarments(prev => {
    const idSet = new Set(ids);
    const next = prev.map(x => idSet.has(x.id) ? {...x, status} : x);
    const affectedPieceIds = [...new Set(prev.filter(x=>idSet.has(x.id)).map(x=>x.pieceId))];
    // Use a microtask so setPieces sees the already-committed garments state
    setTimeout(() => affectedPieceIds.forEach(pid => maybeSyncPiece(next, pid)), 0);
    return next;
  });
  const cartItems = garments.filter(g => g.status === "Cart");
  const cartCount = cartItems.length;

  const openPiece = id => { setActivePieceId(id); setPage("piece"); };
  const goHome    = () => { setPage("home"); setActivePieceId(null); };
  const goCart    = () => setPage("cart");

  if (page === "cart") {
    return <CartPage pieces={pieces} garments={garments} cartItems={cartItems} onBack={goHome} onCycleGarment={cycleGarmentStatus} onSetGarmentStatus={setGarmentStatus} onBulkSetStatus={bulkSetGarmentStatus} onDeleteGarment={deleteGarment} />;
  }
  if (page === "piece" && activePieceId) {
    const piece = pieces.find(p=>p.id===activePieceId);
    if (!piece) { goHome(); return null; }
    return (
      <PiecePage
        piece={piece} garments={garments.filter(g=>g.pieceId===activePieceId)}
        cartCount={cartCount}
        onBack={goHome} onGoCart={goCart}
        onAddGarment={g=>addGarment({...g,pieceId:activePieceId})}
        onEditGarment={editGarment} onDeleteGarment={deleteGarment} onCycleGarment={cycleGarmentStatus}
      />
    );
  }
  return (
    <HomePage
      pieces={pieces} garments={garments} cartCount={cartCount}
      onOpenPiece={openPiece} onGoCart={goCart}
      onAddPiece={addPiece} onEditPiece={editPiece} onDeletePiece={deletePiece} onCyclePiece={cyclePieceStatus}
    />
  );
}

// ─── Cart Button (shared) ─────────────────────────────────────────────────────
function CartBtn({ count, onClick }) {
  return (
    <button onClick={onClick} style={{ display:"flex", alignItems:"center", gap:8, background:"transparent", border:`1px solid rgba(200,168,130,0.5)`, color:T.accent, padding:"10px 18px", fontSize:12, fontFamily:"Georgia,serif", letterSpacing:"0.12em", cursor:"pointer", textTransform:"uppercase", position:"relative" }}>
      <span style={{ fontSize:16 }}>🛒</span>
      Cart
      {count > 0 && (
        <span style={{ background:T.accent, color:T.dark, borderRadius:"50%", width:18, height:18, fontSize:10, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700 }}>{count}</span>
      )}
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HOME PAGE
// ═══════════════════════════════════════════════════════════════════════════════
function HomePage({ pieces, garments, cartCount, onOpenPiece, onGoCart, onAddPiece, onEditPiece, onDeletePiece, onCyclePiece }) {
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterStatus,   setFilterStatus]   = useState("All");
  const [view,           setView]           = useState("grid");
  const [showForm,       setShowForm]       = useState(false);
  const [editingPiece,   setEditingPiece]   = useState(null);
  const [form,           setForm]           = useState({ name:"", category:"Tops", season:"All Season", status:"Want", notes:"", color:"#c8a882", image:null });
  const fileRef = useRef();

  const counts   = PIECE_STATUS.reduce((a,s)=>({...a,[s]:pieces.filter(p=>p.status===s).length}),{});
  const filtered = pieces.filter(p=>(filterCategory==="All"||p.category===filterCategory)&&(filterStatus==="All"||p.status===filterStatus));
  const garmentCount = id => garments.filter(g=>g.pieceId===id).length;

  const openAdd  = () => { setEditingPiece(null); setForm({name:"",category:"Tops",season:"All Season",status:"Want",notes:"",color:"#c8a882",image:null}); setShowForm(true); };
  const openEdit = p  => { setEditingPiece(p.id); setForm({...p}); setShowForm(true); };
  const save = () => {
    if (!form.name.trim()) return;
    editingPiece ? onEditPiece({...form, id:editingPiece}) : onAddPiece(form);
    setShowForm(false);
  };
  const handleImage = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setForm(f => ({...f, image:ev.target.result}));
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ minHeight:"100vh", background:T.bg, fontFamily:"'Georgia',serif", color:T.dark }}>
      {/* Header */}
      <div style={{ background:T.dark, padding:"32px 40px 28px", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", inset:0, backgroundImage:"repeating-linear-gradient(45deg,transparent,transparent 20px,rgba(200,168,130,.04) 20px,rgba(200,168,130,.04) 21px)", pointerEvents:"none" }} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:16 }}>
          <div>
            <div style={{ fontSize:11, letterSpacing:"0.25em", color:T.accent, textTransform:"uppercase", marginBottom:6 }}>My Collection</div>
            <h1 style={{ margin:0, fontSize:36, fontWeight:400, color:"#f8f5f0", letterSpacing:"-0.5px" }}>Capsule Wardrobe</h1>
            <div style={{ marginTop:8, fontSize:13, color:"#a09080" }}>{pieces.length} pieces · {garments.length} items tracked</div>
          </div>
          <div style={{ display:"flex", gap:12, alignItems:"center" }}>
            <CartBtn count={cartCount} onClick={onGoCart} />
            <button onClick={openAdd} style={{ background:T.accent, border:"none", color:T.dark, padding:"12px 24px", fontSize:13, fontFamily:"Georgia,serif", letterSpacing:"0.1em", cursor:"pointer", fontWeight:600 }}>+ Add Piece</button>
          </div>
        </div>
        <div style={{ display:"flex", gap:24, marginTop:28, flexWrap:"wrap" }}>
          {PIECE_STATUS.map(s=>(
            <div key={s} style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ width:8, height:8, borderRadius:"50%", background:P_COLORS[s].dot }} />
              <span style={{ fontSize:12, color:"#a09080", letterSpacing:"0.05em" }}>{counts[s]} {s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div style={{ padding:"18px 40px", background:T.card, borderBottom:`1px solid ${T.border}`, display:"flex", gap:10, flexWrap:"wrap", alignItems:"center" }}>
        <div style={{ fontSize:11, letterSpacing:"0.15em", color:T.mid, textTransform:"uppercase", marginRight:4 }}>Filter</div>
        {["All",...CATEGORIES].map(c=>(
          <button key={c} onClick={()=>setFilterCategory(c)} style={{ padding:"5px 12px", fontSize:11, border:`1px solid ${filterCategory===c?T.accent:T.border}`, background:filterCategory===c?T.accent:"transparent", color:filterCategory===c?T.dark:T.mid, cursor:"pointer", fontFamily:"Georgia,serif" }}>{c}</button>
        ))}
        <div style={{ width:1, height:18, background:T.border, margin:"0 4px" }} />
        {["All",...PIECE_STATUS].map(s=>(
          <button key={s} onClick={()=>setFilterStatus(s)} style={{ padding:"5px 12px", fontSize:11, border:`1px solid ${filterStatus===s?T.dark:T.border}`, background:filterStatus===s?T.dark:"transparent", color:filterStatus===s?"#f8f5f0":T.mid, cursor:"pointer", fontFamily:"Georgia,serif" }}>{s}</button>
        ))}
        <div style={{ marginLeft:"auto", display:"flex", gap:6 }}>
          {["grid","list"].map(v=>(
            <button key={v} onClick={()=>setView(v)} style={{ padding:"5px 10px", border:`1px solid ${view===v?T.dark:T.border}`, background:view===v?T.dark:"transparent", color:view===v?"#f8f5f0":T.mid, fontSize:10, cursor:"pointer", letterSpacing:"0.1em", textTransform:"uppercase" }}>{v}</button>
          ))}
        </div>
      </div>

      {/* Grid/List */}
      <div style={{ padding:"32px 40px" }}>
        {filtered.length===0 && (
          <div style={{ textAlign:"center", padding:"80px 0", color:T.mid }}>
            <div style={{ fontSize:40, marginBottom:12 }}>✦</div>
            <div style={{ fontSize:14, letterSpacing:"0.1em" }}>No pieces yet. Add your first item.</div>
          </div>
        )}
        {view==="grid" ? (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:20 }}>
            {filtered.map(p=><PieceCard key={p.id} piece={p} gCount={garmentCount(p.id)} onOpen={onOpenPiece} onEdit={openEdit} onDelete={onDeletePiece} onCycle={onCyclePiece} />)}
          </div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
            {filtered.map(p=><PieceRow key={p.id} piece={p} gCount={garmentCount(p.id)} onOpen={onOpenPiece} onEdit={openEdit} onDelete={onDeletePiece} onCycle={onCyclePiece} />)}
          </div>
        )}
      </div>

      {/* Modal */}
      {showForm && (
        <Modal title={editingPiece?"Edit Piece":"New Piece"} onClose={()=>setShowForm(false)}>
          <Field label="Name"><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. White T-Shirt" style={iStyle} /></Field>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Field label="Category">
              <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} style={iStyle}>
                {CATEGORIES.map(c=><option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Season">
              <select value={form.season} onChange={e=>setForm({...form,season:e.target.value})} style={iStyle}>
                {SEASONS.map(s=><option key={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Field label="Status">
              <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} style={iStyle}>
                {PIECE_STATUS.map(s=><option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Color Swatch">
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <input type="color" value={form.color} onChange={e=>setForm({...form,color:e.target.value})} style={{ width:44, height:38, border:"none", cursor:"pointer", background:"none", padding:0 }} />
                <span style={{ fontSize:12, color:T.mid }}>{form.color}</span>
              </div>
            </Field>
          </div>
          {/* Image upload */}
          <Field label="Photo (optional — overrides color swatch)">
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              {form.image && <img src={form.image} alt="" style={{ width:48, height:48, borderRadius:"50%", objectFit:"cover", border:`2px solid ${T.border}` }} />}
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <button type="button" onClick={()=>fileRef.current.click()} style={{ padding:"8px 14px", background:"transparent", border:`1px solid ${T.border}`, color:T.mid, fontSize:12, fontFamily:"Georgia,serif", cursor:"pointer" }}>
                  {form.image ? "Change Photo" : "Upload Photo"}
                </button>
                {form.image && <button type="button" onClick={()=>setForm(f=>({...f,image:null}))} style={{ padding:"6px 14px", background:"transparent", border:`1px solid #f0c0b0`, color:"#c06050", fontSize:11, fontFamily:"Georgia,serif", cursor:"pointer" }}>Remove</button>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleImage} style={{ display:"none" }} />
            </div>
          </Field>
          <Field label="Notes"><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Style notes..." style={iStyle} /></Field>
          <ModalActions onSave={save} onCancel={()=>setShowForm(false)} label={editingPiece?"Save Changes":"Add to Wardrobe"} />
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PIECE DETAIL PAGE
// ═══════════════════════════════════════════════════════════════════════════════
function PiecePage({ piece, garments, cartCount, onBack, onGoCart, onAddGarment, onEditGarment, onDeleteGarment, onCycleGarment }) {
  const [showForm,       setShowForm]       = useState(false);
  const [editingGarment, setEditingGarment] = useState(null);
  const [form, setForm] = useState({ name:"", store:"", price:"", url:"", status:"Considering", notes:"" });

  const openAdd  = () => { setEditingGarment(null); setForm({name:"",store:"",price:"",url:"",status:"Considering",notes:""}); setShowForm(true); };
  const openEdit = g  => { setEditingGarment(g.id); setForm({...g}); setShowForm(true); };
  const save = () => { if (!form.name.trim()) return; editingGarment ? onEditGarment({...form,id:editingGarment}) : onAddGarment(form); setShowForm(false); };

  const owned       = garments.filter(g=>g.status==="Owned").length;
  const considering = garments.filter(g=>g.status==="Considering").length;
  const inCart      = garments.filter(g=>g.status==="Cart").length;

  return (
    <div style={{ minHeight:"100vh", background:T.bg, fontFamily:"'Georgia',serif", color:T.dark }}>
      <div style={{ background:T.dark, padding:"28px 40px", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", inset:0, backgroundImage:"repeating-linear-gradient(45deg,transparent,transparent 20px,rgba(200,168,130,.04) 20px,rgba(200,168,130,.04) 21px)", pointerEvents:"none" }} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:12, marginBottom:20 }}>
          <button onClick={onBack} style={{ background:"transparent", border:`1px solid rgba(200,168,130,0.4)`, color:T.accent, padding:"6px 14px", fontSize:11, letterSpacing:"0.15em", cursor:"pointer", fontFamily:"Georgia,serif", textTransform:"uppercase" }}>← Back</button>
          <CartBtn count={cartCount} onClick={onGoCart} />
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:16 }}>
          <div style={{ display:"flex", alignItems:"center", gap:20 }}>
            <PieceThumb piece={piece} size={52} />
            <div>
              <div style={{ fontSize:11, letterSpacing:"0.2em", color:T.accent, textTransform:"uppercase", marginBottom:4 }}>{piece.category} · {piece.season}</div>
              <h1 style={{ margin:0, fontSize:30, fontWeight:400, color:"#f8f5f0" }}>{piece.name}</h1>
              {piece.notes && <div style={{ fontSize:13, color:"#a09080", marginTop:4 }}>{piece.notes}</div>}
            </div>
          </div>
          <button onClick={openAdd} style={{ background:T.accent, border:"none", color:T.dark, padding:"12px 24px", fontSize:13, fontFamily:"Georgia,serif", letterSpacing:"0.1em", cursor:"pointer", fontWeight:600 }}>+ Add Item</button>
        </div>
        <div style={{ display:"flex", gap:20, marginTop:22, flexWrap:"wrap" }}>
          <span style={{ fontSize:12, color:"#a09080" }}>{garments.length} item{garments.length!==1?"s":""} tracked</span>
          {inCart>0       && <span style={{ fontSize:12, color:"#b06ad4" }}>· {inCart} in cart</span>}
          {owned>0        && <span style={{ fontSize:12, color:"#5abf7a" }}>· {owned} owned</span>}
          {considering>0  && <span style={{ fontSize:12, color:"#d4a96a" }}>· {considering} considering</span>}
        </div>
      </div>

      <div style={{ padding:"24px 40px 0", display:"flex", alignItems:"center", gap:10 }}>
        <div style={{ height:1, flex:1, background:T.border }} />
        <span style={{ fontSize:11, color:T.mid, letterSpacing:"0.15em", textTransform:"uppercase" }}>Items from Stores</span>
        <div style={{ height:1, flex:1, background:T.border }} />
      </div>

      <div style={{ padding:"24px 40px 60px" }}>
        {garments.length===0 && (
          <div style={{ textAlign:"center", padding:"60px 0", color:T.mid }}>
            <div style={{ fontSize:32, marginBottom:10 }}>✦</div>
            <div style={{ fontSize:14, letterSpacing:"0.08em" }}>No items yet. Add an item from a store.</div>
          </div>
        )}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {garments.map(g=><GarmentCard key={g.id} garment={g} onEdit={openEdit} onDelete={onDeleteGarment} onCycle={onCycleGarment} />)}
        </div>
      </div>

      {showForm && (
        <Modal title={editingGarment?"Edit Item":"Add Item"} subtitle={`for ${piece.name}`} onClose={()=>setShowForm(false)}>
          <Field label="Item Name"><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Pima Crew Tee" style={iStyle} /></Field>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Field label="Store / Brand"><input value={form.store} onChange={e=>setForm({...form,store:e.target.value})} placeholder="e.g. Buck Mason" style={iStyle} /></Field>
            <Field label="Price"><PriceInput value={form.price} onChange={val=>setForm({...form,price:val})} /></Field>
          </div>
          <Field label="Product URL"><input value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://..." style={iStyle} /></Field>
          <Field label="Status">
            <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} style={iStyle}>
              {GARMENT_STATUS.map(s=><option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Notes"><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Size, color, fit notes..." style={iStyle} /></Field>
          <ModalActions onSave={save} onCancel={()=>setShowForm(false)} label={editingGarment?"Save Changes":"Add Item"} />
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CART PAGE
// ═══════════════════════════════════════════════════════════════════════════════
function CartPage({ pieces, garments, cartItems, onBack, onCycleGarment, onSetGarmentStatus, onBulkSetStatus, onDeleteGarment }) {
  // Group cart items by pieceId
  const pieceIds = [...new Set(cartItems.map(g=>g.pieceId))];
  const total    = cartItems.reduce((sum,g)=>sum+parsePrice(g.price), 0);

  return (
    <div style={{ minHeight:"100vh", background:T.bg, fontFamily:"'Georgia',serif", color:T.dark }}>
      {/* Header */}
      <div style={{ background:T.dark, padding:"28px 40px", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", inset:0, backgroundImage:"repeating-linear-gradient(45deg,transparent,transparent 20px,rgba(200,168,130,.04) 20px,rgba(200,168,130,.04) 21px)", pointerEvents:"none" }} />
        <button onClick={onBack} style={{ background:"transparent", border:`1px solid rgba(200,168,130,0.4)`, color:T.accent, padding:"6px 14px", fontSize:11, letterSpacing:"0.15em", cursor:"pointer", fontFamily:"Georgia,serif", marginBottom:20, textTransform:"uppercase" }}>← Back to Wardrobe</button>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:16 }}>
          <div>
            <div style={{ fontSize:11, letterSpacing:"0.25em", color:T.accent, textTransform:"uppercase", marginBottom:6 }}>Shopping</div>
            <h1 style={{ margin:0, fontSize:36, fontWeight:400, color:"#f8f5f0", letterSpacing:"-0.5px" }}>My Cart</h1>
            <div style={{ marginTop:8, fontSize:13, color:"#a09080" }}>{cartItems.length} item{cartItems.length!==1?"s":""} across {pieceIds.length} piece{pieceIds.length!==1?"s":""}</div>
          </div>
          {/* Total */}
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:11, letterSpacing:"0.2em", color:T.accent, textTransform:"uppercase", marginBottom:4 }}>Estimated Total</div>
            <div style={{ fontSize:34, fontWeight:400, color:"#f8f5f0", letterSpacing:"-0.5px" }}>{fmtTotal(total)}</div>
            <div style={{ fontSize:11, color:"#706050", marginTop:2 }}>based on listed prices</div>
          </div>
        </div>
      </div>

      {/* Empty */}
      {cartItems.length===0 && (
        <div style={{ textAlign:"center", padding:"80px 0", color:T.mid }}>
          <div style={{ fontSize:40, marginBottom:12 }}>🛒</div>
          <div style={{ fontSize:14, letterSpacing:"0.1em" }}>Your cart is empty. Mark items as "Cart" to add them here.</div>
        </div>
      )}

      {/* Grouped by piece */}
      <div style={{ padding:"32px 40px", display:"flex", flexDirection:"column", gap:28 }}>
        {pieceIds.map(pid => {
          const piece      = pieces.find(p=>p.id===pid);
          const pieceItems = cartItems.filter(g=>g.pieceId===pid);
          const pieceTotal = pieceItems.reduce((s,g)=>s+parsePrice(g.price),0);
          if (!piece) return null;
          return (
            <div key={pid} style={{ background:T.card, border:`1px solid ${T.border}`, overflow:"hidden" }}>
              {/* Piece header */}
              <div style={{ padding:"18px 24px", background:"#faf7f2", borderBottom:`1px solid ${T.border}`, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                  <PieceThumb piece={piece} size={34} />
                  <div>
                    <div style={{ fontSize:15, fontWeight:400 }}>{piece.name}</div>
                    <div style={{ fontSize:11, color:T.mid, marginTop:2, letterSpacing:"0.04em" }}>{piece.category} · {piece.season}</div>
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:11, color:T.mid, letterSpacing:"0.1em", textTransform:"uppercase" }}>Subtotal</div>
                  <div style={{ fontSize:20, color:T.dark, fontWeight:400 }}>{fmtTotal(pieceTotal)}</div>
                </div>
              </div>
              {/* Items */}
              <div style={{ display:"flex", flexDirection:"column" }}>
                {pieceItems.map((g,i)=>(
                  <div key={g.id} style={{ padding:"16px 24px", display:"flex", alignItems:"center", gap:16, borderTop: i>0 ? `1px solid ${T.border}` : "none", flexWrap:"wrap" }}>
                    <div style={{ flex:1, minWidth:160 }}>
                      {/* Clicking item name opens store URL */}
                      {g.url && g.url.startsWith("http") ? (
                        <a href={g.url} target="_blank" rel="noopener noreferrer"
                          style={{ fontSize:14, color:T.dark, textDecoration:"none", borderBottom:`1px solid ${T.accent}`, paddingBottom:1, cursor:"pointer" }}
                          title={`Open ${g.store}`}>
                          {g.name} ↗
                        </a>
                      ) : (
                        <span style={{ fontSize:14 }}>{g.name}</span>
                      )}
                      <div style={{ fontSize:11, color:T.mid, marginTop:3, letterSpacing:"0.06em", textTransform:"uppercase" }}>{g.store}</div>
                      {g.notes && <div style={{ fontSize:11, color:T.mid, marginTop:4 }}>{g.notes}</div>}
                    </div>
                    <div style={{ fontSize:15, color:T.accent, fontWeight:600, minWidth:50, textAlign:"right" }}>{g.price || "—"}</div>
                    <StatusBadge status={g.status} colors={G_COLORS} onClick={()=>onSetGarmentStatus(g.id,"Ordered")} />
                    <button onClick={()=>onSetGarmentStatus(g.id,"Considering")} style={{...iconBtn, color:"#c0604a"}} title="Remove from cart">✕</button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Grand total row */}
        {cartItems.length > 0 && (
          <div style={{ background:T.dark, padding:"22px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:16 }}>
            <div style={{ display:"flex", gap:10 }}>
              <button
                onClick={()=>onBulkSetStatus(cartItems.map(g=>g.id),"Considering")}
                style={{ padding:"10px 18px", background:"transparent", border:"1px solid rgba(200,168,130,0.3)", color:"#a09080", fontSize:11, fontFamily:"Georgia,serif", letterSpacing:"0.1em", cursor:"pointer", textTransform:"uppercase" }}>
                Clear Cart
              </button>
              <button
                onClick={()=>onBulkSetStatus(cartItems.map(g=>g.id),"Ordered")}
                style={{ padding:"10px 18px", background:T.accent, border:"none", color:T.dark, fontSize:11, fontFamily:"Georgia,serif", letterSpacing:"0.1em", cursor:"pointer", fontWeight:600, textTransform:"uppercase" }}>
                Mark All as Ordered
              </button>
            </div>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:2 }}>
              <div style={{ fontSize:12, letterSpacing:"0.2em", color:"#a09080", textTransform:"uppercase" }}>Grand Total · {cartItems.length} items</div>
              <div style={{ fontSize:28, color:"#f8f5f0", fontWeight:400 }}>{fmtTotal(total)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Piece Card (home grid) ───────────────────────────────────────────────────
function PieceCard({ piece, gCount, onOpen, onEdit, onDelete, onCycle }) {
  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div onClick={()=>onOpen(piece.id)} style={{ padding:"22px 22px 14px", cursor:"pointer", flex:1 }}>
        <div style={{ display:"flex", gap:12, marginBottom:10 }}>
          <PieceThumb piece={piece} size={32} />
          <div style={{ flex:1 }}>
            <div style={{ fontSize:15, fontWeight:400, lineHeight:1.3, color:T.dark }}>{piece.name}</div>
            <div style={{ fontSize:11, color:T.mid, marginTop:3, letterSpacing:"0.04em" }}>{piece.category} · {piece.season}</div>
          </div>
        </div>
        {piece.notes && <div style={{ fontSize:12, color:T.mid, lineHeight:1.5 }}>{piece.notes}</div>}
        <div style={{ marginTop:12, display:"flex", alignItems:"center", gap:5 }}>
          <span style={{ fontSize:11, color:T.accent, letterSpacing:"0.06em" }}>
            {gCount>0 ? `${gCount} item${gCount>1?"s":""}` : "Tap to add items"}
          </span>
          <span style={{ fontSize:14, color:T.accent }}>›</span>
        </div>
      </div>
      <div style={{ borderTop:`1px solid ${T.border}`, padding:"10px 16px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <StatusBadge status={piece.status} colors={P_COLORS} onClick={()=>onCycle(piece.id)} />
        <div style={{ display:"flex", gap:4 }}>
          <button onClick={e=>{e.stopPropagation();onEdit(piece);}} style={iconBtn}>✎</button>
          <button onClick={e=>{e.stopPropagation();onDelete(piece.id);}} style={{...iconBtn,color:"#c0604a"}}>✕</button>
        </div>
      </div>
    </div>
  );
}

// ─── Piece Row (home list) ────────────────────────────────────────────────────
function PieceRow({ piece, gCount, onOpen, onEdit, onDelete, onCycle }) {
  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, padding:"14px 22px", display:"flex", alignItems:"center", gap:14 }}>
      <PieceThumb piece={piece} size={22} />
      <div onClick={()=>onOpen(piece.id)} style={{ flex:1, cursor:"pointer" }}>
        <div style={{ fontSize:14 }}>{piece.name}</div>
        {piece.notes && <div style={{ fontSize:11, color:T.mid, marginTop:2 }}>{piece.notes}</div>}
      </div>
      <div style={{ fontSize:11, color:T.mid, minWidth:80 }}>{piece.category}</div>
      <div onClick={()=>onOpen(piece.id)} style={{ fontSize:11, color:T.accent, cursor:"pointer", minWidth:90 }}>
        {gCount>0 ? `${gCount} item${gCount>1?"s":""} →` : "Add items →"}
      </div>
      <StatusBadge status={piece.status} colors={P_COLORS} onClick={()=>onCycle(piece.id)} />
      <div style={{ display:"flex", gap:4 }}>
        <button onClick={()=>onEdit(piece)} style={iconBtn}>✎</button>
        <button onClick={()=>onDelete(piece.id)} style={{...iconBtn,color:"#c0604a"}}>✕</button>
      </div>
    </div>
  );
}

// ─── Garment Card ─────────────────────────────────────────────────────────────
function GarmentCard({ garment, onEdit, onDelete, onCycle }) {
  const hasUrl = garment.url && garment.url.startsWith("http");
  return (
    <div style={{ background:T.card, border:`1px solid ${T.border}`, padding:"20px 24px", display:"flex", gap:20, alignItems:"flex-start", flexWrap:"wrap" }}>
      <div style={{ flex:1, minWidth:200 }}>
        <div style={{ display:"flex", alignItems:"baseline", gap:10, flexWrap:"wrap" }}>
          <div onClick={()=>onEdit(garment)} style={{ fontSize:16, fontWeight:400, cursor:"pointer", borderBottom:`1px dashed ${T.border}`, paddingBottom:1 }}>{garment.name}</div>
          {garment.price && <div style={{ fontSize:13, color:T.accent, fontWeight:600 }}>{garment.price}</div>}
        </div>
        <div style={{ fontSize:11, color:T.mid, marginTop:4, letterSpacing:"0.08em", textTransform:"uppercase" }}>{garment.store}</div>
        {garment.notes && <div style={{ fontSize:12, color:T.mid, marginTop:8, lineHeight:1.5 }}>{garment.notes}</div>}
        {hasUrl && (
          <a href={garment.url} target="_blank" rel="noopener noreferrer"
            style={{ display:"inline-flex", alignItems:"center", gap:5, marginTop:10, fontSize:11, color:T.accent, textDecoration:"none", letterSpacing:"0.08em", borderBottom:`1px solid ${T.accent}`, paddingBottom:1 }}>
            View Product ↗
          </a>
        )}
      </div>
      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8, flexShrink:0 }}>
        <StatusBadge status={garment.status} colors={G_COLORS} onClick={()=>onCycle(garment.id)} />
        <div style={{ display:"flex", gap:4 }}>
          <button onClick={()=>onEdit(garment)} style={iconBtn}>✎</button>
          <button onClick={()=>onDelete(garment.id)} style={{...iconBtn,color:"#c0604a"}}>✕</button>
        </div>
      </div>
    </div>
  );
}
