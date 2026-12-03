// app/(screens)/quotes.js
import { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, Alert, RefreshControl } from "react-native";
import { useTranslation } from "../../src/hooks/i18n/index.js";
import { useProfile } from "../../src/hooks/useProfile";
import { getQuotes, getClients, createQuote, updateQuote, deleteQuote, createJob } from "../../src/lib/db";
import { sendQuoteEmail } from "../../src/lib/notifications";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import { Card, Btn, Badge, EmptyState, Spinner, Sheet, Field, Input, SelectPicker } from "../../src/components/UI";
import { T, SS, fmt, fmtDate, today } from "../../src/styles/tokens";


const STATUS_COLOR = { draft:"gray", sent:"blue", viewed:"amber", accepted:"green", declined:"red", converted:"green" };

const LINE_TYPE_VALUES = ["labour", "material", "other"];

function calcTotals(lines, vatRate = 0) {
  const subtotal = lines.reduce((s,l) => s + (parseFloat(l.quantity)||0) * (parseFloat(l.unit_price)||0), 0);
  const vat_amount = Math.round(subtotal * (vatRate/100) * 100) / 100;
  const total    = subtotal + vat_amount;
  const matCost  = lines.filter(l=>l.type==="material").reduce((s,l) => s+(parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0), 0);
  const margin_pct = total > 0 ? Math.round(((total - matCost) / total) * 100) : 0;
  return { subtotal: Math.round(subtotal*100)/100, vat_amount, total: Math.round(total*100)/100, margin_pct };
}

const EMPTY_LINE = () => ({ id: Math.random().toString(36).slice(2), description: "", type: "labour", quantity: "1", unit_price: "" });

// ── PDF ────────────────────────────────────────────────
const pdfEsc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const PDF_STATUS = {
  draft:     ["BROUILLON", "DRAFT", "#6b6460"],
  sent:      ["ENVOYÉ", "SENT", "#1d4ed8"],
  viewed:    ["VU PAR LE CLIENT", "VIEWED", "#b45309"],
  accepted:  ["ACCEPTÉ", "ACCEPTED", "#15803d"],
  declined:  ["REFUSÉ", "DECLINED", "#b91c1c"],
  converted: ["CONVERTI EN INTERVENTION", "CONVERTED TO JOB", "#15803d"],
};

function buildQuoteHtml(q, profile, lang) {
  const fr = lang === "fr";
  const L = (a, b) => (fr ? a : b);
  const p = profile ?? {};
  const cl = q.client ?? {};
  const lines = Array.isArray(q.line_items) ? q.line_items : [];
  const vatRate = Number(q.vat_rate) || 0;
  const [stFr, stEn, stColor] = PDF_STATUS[q.status] ?? PDF_STATUS.draft;

  const rows = lines.map((l) => {
    const qty = Number(l.quantity) || 0;
    const price = Number(l.unit_price) || 0;
    const total = l.total != null ? Number(l.total) : qty * price;
    return `<tr><td>${pdfEsc(l.description || "—")}</td><td class="c">${pdfEsc(qty)}</td><td class="r">${pdfEsc(fmt(price))}</td><td class="r"><b>${pdfEsc(fmt(total))}</b></td></tr>`;
  }).join("");

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
  @page { margin: 36px; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color:#131211; font-size:13px; }
  .top { display:flex; justify-content:space-between; align-items:flex-start; }
  .brand { font-size:22px; font-weight:800; color:#E8500A; }
  .muted { color:#6b6460; }
  h1 { font-size:20px; margin:0 0 4px; text-align:right; }
  .right { text-align:right; }
  .r { text-align:right; } .c { text-align:center; }
  .status { display:inline-block; margin-top:6px; padding:3px 10px; border-radius:6px; font-weight:700; font-size:11px; color:${stColor}; border:1px solid ${stColor}; }
  .box { background:#f7f6f3; border-radius:8px; padding:12px 14px; margin-top:26px; }
  .label { font-size:10px; font-weight:700; letter-spacing:.5px; text-transform:uppercase; color:#6b6460; margin-bottom:4px; }
  .title { font-size:16px; font-weight:800; margin-top:26px; }
  table.items { width:100%; border-collapse:collapse; margin-top:14px; }
  table.items th { text-align:left; font-size:10px; letter-spacing:.5px; text-transform:uppercase; color:#6b6460; border-bottom:1px solid #d8d4cc; padding:8px 4px; }
  table.items th.r { text-align:right; } table.items th.c { text-align:center; }
  table.items td { padding:10px 4px; border-bottom:1px solid #eee; vertical-align:top; }
  .totals { margin-top:14px; margin-left:auto; width:55%; }
  .totals div { display:flex; justify-content:space-between; padding:3px 0; }
  .grand { border-top:2px solid #131211; margin-top:6px; padding-top:8px !important; font-size:17px; font-weight:800; }
  .grand span:last-child { color:#E8500A; }
  .sign { margin-top:26px; padding:12px 14px; border-radius:8px; background:#ecfdf3; color:#15803d; font-weight:700; }
  .foot { margin-top:24px; font-size:11px; color:#6b6460; white-space:pre-wrap; }
</style></head>
<body>
  <div class="top">
    <div>
      <div class="brand">${pdfEsc(p.name || "Vimen")}</div>
      <div class="muted">${pdfEsc([p.trade, p.email, p.phone].filter(Boolean).join(" · "))}</div>
    </div>
    <div class="right">
      <h1>${L("DEVIS", "QUOTE")} ${pdfEsc(q.quote_number)}</h1>
      <div class="muted">${L("Émis le", "Issued")} ${pdfEsc(fmtDate(q.created_at))}</div>
      ${q.valid_until ? `<div class="muted">${L("Valable jusqu'au", "Valid until")} ${pdfEsc(fmtDate(q.valid_until))}</div>` : ""}
      <div class="status">${fr ? stFr : stEn}</div>
    </div>
  </div>

  <div class="box">
    <div class="label">${L("Préparé pour", "Prepared for")}</div>
    <div style="font-size:15px;font-weight:700">${pdfEsc(cl.name || "—")}</div>
    ${cl.email ? `<div class="muted">${pdfEsc(cl.email)}</div>` : ""}
    ${cl.address ? `<div class="muted">${pdfEsc(cl.address)}</div>` : ""}
  </div>

  ${q.title ? `<div class="title">${pdfEsc(q.title)}</div>` : ""}

  <table class="items">
    <tr><th>${L("Description", "Description")}</th><th class="c">${L("Qté", "Qty")}</th><th class="r">${L("Prix unitaire", "Unit price")}</th><th class="r">${L("Total", "Total")}</th></tr>
    ${rows}
  </table>

  <div class="totals">
    <div><span class="muted">${L("Sous-total", "Subtotal")}</span><span>${pdfEsc(fmt(q.subtotal))}</span></div>
    ${vatRate > 0 || Number(q.vat_amount) > 0 ? `<div><span class="muted">${L("TVA", "VAT")} (${pdfEsc(vatRate)}%)</span><span>${pdfEsc(fmt(q.vat_amount))}</span></div>` : ""}
    <div class="grand"><span>${L("Total", "Total")}</span><span>${pdfEsc(fmt(q.total))}</span></div>
  </div>

  ${q.signed_at ? `<div class="sign">${L("Accepté et signé par", "Accepted and signed by")} ${pdfEsc(q.signed_by || "—")} ${L("le", "on")} ${pdfEsc(fmtDate(q.signed_at))}</div>` : ""}

  ${q.notes ? `<div class="foot">${pdfEsc(q.notes)}</div>` : ""}
</body></html>`;
}

// Copie le PDF généré (nom aléatoire) vers un fichier nommé, ex. « QUO-003.pdf ».
// expo-file-system a deux API selon la version d'Expo : on essaie l'ancienne
// (copyAsync), puis la nouvelle (File / Paths). Si ni l'une ni l'autre ne marche,
// on garde le fichier d'origine : le partage fonctionne, juste avec un nom aléatoire.
async function copyToNamedFile(uri, name) {
  try {
    if (FileSystem.cacheDirectory && FileSystem.copyAsync) {
      const to = FileSystem.cacheDirectory + name;
      await FileSystem.copyAsync({ from: uri, to });
      return to;
    }
  } catch (_) { /* API retirée ou dépréciée : on passe à la nouvelle */ }
  try {
    if (FileSystem.File && FileSystem.Paths) {
      const dest = new FileSystem.File(FileSystem.Paths.cache, name);
      if (dest.exists) dest.delete();
      new FileSystem.File(uri).copy(dest);
      return dest.uri;
    }
  } catch (_) { /* on garde le nom d'origine */ }
  return uri;
}

export default function QuotesScreen() {
  const { t: tr, lang } = useTranslation();
  const L = (fr, en) => (lang === "fr" ? fr : en);
  const [pdfBusy, setPdfBusy] = useState(false);
  const { profile }   = useProfile();
  const [quotes,  setQuotes]  = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab,     setTab]     = useState("active");
  const [sheet,   setSheet]   = useState(null); // null | "add" | quote obj
  const [lines,   setLines]   = useState([EMPTY_LINE()]);
  const [form,    setForm]    = useState({});
  const [saving,  setSaving]  = useState(false);
  const [signSheet, setSignSheet] = useState(null);
  const [signName,  setSignName]  = useState("");

  const lineTypeLabels = LINE_TYPE_VALUES.map(v => tr(`quotes.lineTypes.${v}`));

  const load = useCallback(async (refresh=false) => {
    if (!profile?.id) return;
    if (refresh) setRefreshing(true); else setLoading(true);
    const [{ data:q }, { data:c }] = await Promise.all([getQuotes(profile.id), getClients(profile.id)]);
    setQuotes(q??[]); setClients(c??[]);
    if (refresh) setRefreshing(false); else setLoading(false);
  }, [profile?.id]);

  useEffect(() => { load(); }, [load]);

  const active   = quotes.filter(q=>["draft","sent","viewed","accepted"].includes(q.status));
  const archived = quotes.filter(q=>["declined","converted"].includes(q.status));
  const current  = tab==="active" ? active : archived;

  function openAdd() {
    setForm({ client_id: clients[0]?.id??"", title:"", notes:"", valid_until:"", vat_rate:"0" });
    setLines([EMPTY_LINE()]);
    setSheet("add");
  }

  function updateLine(id, key, val) {
    setLines(prev => prev.map(l => l.id===id ? {...l,[key]:val} : l));
  }

  async function handleSave() {
    if (!form.title || !form.client_id) { Alert.alert(tr("quotes.screen.alerts.clientTitleRequired")); return; }
    const vatRateNum = parseFloat(form.vat_rate) || 0;
    const totals = calcTotals(lines, vatRateNum);
    const line_items = lines.map(l=>({ description:l.description, type:l.type, quantity:parseFloat(l.quantity)||0, unit_price:parseFloat(l.unit_price)||0, total:Math.round((parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*100)/100 }));
    setSaving(true);
    const { data, error } = await createQuote(profile.id, { ...form, ...totals, line_items, status:"draft" });
    setSaving(false);
    if (error) { Alert.alert(tr("quotes.screen.alerts.failedCreate")); return; }
    setQuotes(prev => [data, ...prev]);
    setSheet(null);
  }

  async function handleSign(quote) {
    if (!signName.trim()) { Alert.alert(tr("quotes.screen.alerts.enterClientName")); return; }
    const { data } = await updateQuote(quote.id, { status:"accepted", signed_at:new Date().toISOString(), signed_by:signName });
    if (data) setQuotes(prev=>prev.map(q=>q.id===quote.id?data:q));
    setSignSheet(null); setSignName("");
    Alert.alert(tr("quotes.screen.alerts.acceptedTitle"), tr("quotes.screen.alerts.signedByMessage", { name: signName }));
  }

  async function handleDelete(id) {
    Alert.alert(tr("quotes.deleteConfirm.title"), tr("quotes.deleteConfirm.message"),[
      {text:tr("quotes.screen.common.cancel"),style:"cancel"},
      {text:tr("quotes.screen.common.delete"),style:"destructive",onPress:async()=>{
        await deleteQuote(id);
        setQuotes(prev=>prev.filter(q=>q.id!==id));
      }}
    ]);
  }

  // Crée le PDF du devis puis ouvre le menu de partage (enregistrer, envoyer, imprimer...)
  async function handleDownloadPdf(quote) {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const client = { ...(getClient(quote.client_id ?? quote.client?.id) ?? {}), ...(quote.client ?? {}) };
      const { uri } = await Print.printToFileAsync({ html: buildQuoteHtml({ ...quote, client }, profile, lang) });
      const safeName = String(quote.quote_number || "devis").replace(/[^A-Za-z0-9._-]/g, "_");
      const fileUri = await copyToNamedFile(uri, `${safeName}.pdf`);
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(L("PDF créé", "PDF created"), fileUri);
        return;
      }
      await Sharing.shareAsync(fileUri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: quote.quote_number });
    } catch (err) {
      console.error("[QuotesScreen] PDF error:", err);
      Alert.alert(L("Impossible de créer le PDF.", "Could not create the PDF."));
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleSendEmail(quote) {
    const client = getClient(quote.client_id ?? quote.client?.id);
    if (!client?.email) { Alert.alert(tr("quotes.noClientEmail") || "This client has no email address."); return; }
    const result = await sendQuoteEmail(quote, client, profile);
    if (result.success) {
      Alert.alert(tr("quotes.emailedTitle") || "Sent!", tr("quotes.emailedSentTo", { email: client.email }) || `Quote sent to ${client.email}`);
      if (quote.status === "draft") {
        const { data } = await updateQuote(quote.id, { status: "sent" });
        if (data) setQuotes(prev => prev.map(q => q.id === quote.id ? data : q));
      }
    } else {
      Alert.alert(tr("quotes.emailFailedTitle") || "Failed to send", result.error);
    }
  }

  // Crée VRAIMENT un chantier — avant, cette fonction changeait juste le
  // statut sur "converted" et affichait une alerte "chantier créé"
  // mensongère, sans jamais toucher la table jobs.
  async function convertToJob(quote) {
    Alert.alert(tr("quotes.screen.alerts.convertTitle"), tr("quotes.screen.alerts.convertMessage"),[
      {text:tr("quotes.screen.common.cancel"),style:"cancel"},
      {text:tr("quotes.screen.common.convert"),onPress:async()=>{
        try {
          const { data: newJob, error: jobErr } = await createJob(profile.id, {
            client_id: quote.client_id,
            title: quote.title,
            date: today(),
            time: "09:00",
            duration: 4,
            status: "scheduled",
            notes: `From quote ${quote.quote_number}`,
            amount: quote.total,
          });
          if (jobErr) throw jobErr;
          const { data: updatedQuote, error: quoteErr } = await updateQuote(quote.id, { status: "converted", job_id: newJob.id });
          if (quoteErr) throw quoteErr;
          setQuotes(prev => prev.map(q => q.id === quote.id ? updatedQuote : q));
          Alert.alert(tr("quotes.screen.alerts.jobCreated"));
        } catch (err) {
          console.error("[QuotesScreen] convert to job error:", err);
          Alert.alert(tr("quotes.screen.alerts.errorConverting") || "Could not create the job. Please try again.");
        }
      }}
    ]);
  }

  if (loading) return <Spinner/>;
  const getClient = id => clients.find(c=>c.id===id);

  return (
    <View style={{ flex:1, backgroundColor:T.bg }}>
      {/* Stats */}
      <View style={[SS.row, { gap:10, padding:16, paddingBottom:0 }]}>
        {[
          { label:tr("quotes.screen.stats.totalQuoted"), val:fmt(quotes.reduce((s,q)=>s+Number(q.total),0)) },
          { label:tr("quotes.screen.stats.accepted"),    val:fmt(quotes.filter(q=>["accepted","converted"].includes(q.status)).reduce((s,q)=>s+Number(q.total),0)) },
          { label:tr("quotes.screen.stats.conversion"),  val:quotes.length>0?`${Math.round((quotes.filter(q=>["accepted","converted"].includes(q.status)).length/quotes.length)*100)}%`:"—" },
        ].map(m=>(
          <View key={m.label} style={{ flex:1, backgroundColor:T.surface, borderRadius:T.r.md, padding:12, borderWidth:1, borderColor:T.border }}>
            <Text style={{ fontSize:10, fontWeight:"700", color:T.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:4 }}>{m.label}</Text>
            <Text style={{ fontSize:18, fontWeight:"800" }}>{m.val}</Text>
          </View>
        ))}
      </View>

      {/* Tabs */}
      <View style={[SS.row, { margin:16, backgroundColor:T.surface2, borderRadius:T.r.md, padding:3 }]}>
        {[
          ["active", tr("quotes.screen.tabs.activeWithCount", { count: active.length })],
          ["archived", tr("quotes.screen.tabs.archivedWithCount", { count: archived.length })],
        ].map(([id,label])=>(
          <TouchableOpacity key={id} onPress={()=>setTab(id)} style={{ flex:1, paddingVertical:7, borderRadius:T.r.sm, alignItems:"center", backgroundColor:tab===id?T.surface:"transparent" }}>
            <Text style={{ fontSize:13, fontWeight:tab===id?"700":"400", color:tab===id?T.text:T.muted }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal:16, paddingBottom:100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={T.brand}/>}>
        {current.length===0
          ? <EmptyState icon="📋" message={tr("quotes.empty")} action={<Btn size="sm" onPress={openAdd}>{tr("quotes.screen.createQuoteBtn")}</Btn>}/>
          : current.map(q=>{
              const cl = getClient(q.client_id??q.client?.id);
              return (
                <Card key={q.id} style={{ marginBottom:10 }}>
                  <View style={SS.spaceBetween}>
                    <View style={{ flex:1 }}>
                      <Text style={{ fontSize:13, fontWeight:"700", color:T.brand, marginBottom:2 }}>{q.quote_number}</Text>
                      <Text style={{ fontSize:15, fontWeight:"600" }} numberOfLines={1}>{q.title}</Text>
                      <Text style={{ fontSize:12, color:T.muted, marginTop:2 }}>{cl?.name??""}{q.valid_until?` · ${tr("quotes.screen.validTo", { date: fmtDate(q.valid_until) })}`:""}</Text>
                    </View>
                    <View style={{ alignItems:"flex-end", gap:6 }}>
                      <Text style={{ fontSize:18, fontWeight:"800", color:T.brand }}>{fmt(q.total)}</Text>
                      <View style={[SS.row, { gap:6 }]}>
                        <Text style={{ fontSize:12, fontWeight:"700", color:q.margin_pct>25?T.green:T.amber }}>{q.margin_pct}%</Text>
                        <Badge color={STATUS_COLOR[q.status]??"gray"}>{tr(`quotes.status.${q.status}`)}</Badge>
                      </View>
                    </View>
                  </View>
                  <View style={[SS.row, { marginTop:10, gap:8, flexWrap:"wrap" }]}>
                    {["draft","sent","viewed"].includes(q.status) && <Btn size="sm" variant="success" onPress={()=>{setSignSheet(q);setSignName("");}}>✍️ {tr("quotes.screen.signBtn")}</Btn>}
                    {["draft","sent","viewed"].includes(q.status) && <Btn size="sm" variant="ghost" onPress={()=>handleSendEmail(q)}>📧 {tr("quotes.emailShort") || "Email"}</Btn>}
                    <Btn size="sm" variant="ghost" disabled={pdfBusy} onPress={()=>handleDownloadPdf(q)}>📄 PDF</Btn>
                    {q.status==="accepted" && !q.job_id && <Btn size="sm" onPress={()=>convertToJob(q)}>{tr("quotes.preview.convertToJob")}</Btn>}
                    <Btn size="sm" variant="danger" onPress={()=>handleDelete(q.id)}>{tr("quotes.screen.deleteBtn")}</Btn>
                  </View>
                </Card>
              );
            })
        }
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity onPress={openAdd} style={{ position:"absolute", bottom:24, right:20, width:56, height:56, borderRadius:28, backgroundColor:T.brand, alignItems:"center", justifyContent:"center", shadowColor:"#000", shadowOpacity:0.2, shadowRadius:8, elevation:6 }}>
        <Text style={{ fontSize:28, color:"#fff", lineHeight:32 }}>+</Text>
      </TouchableOpacity>

      {/* Add quote sheet */}
      <Sheet visible={sheet==="add"} onClose={()=>setSheet(null)} title={tr("quotes.modal.newTitle")} height="92%">
        <Field label={tr("quotes.fields.client")}><SelectPicker value={clients.find(c=>c.id===form.client_id)?.name??""} options={clients.map(c=>c.name)} onChange={name=>{const cl=clients.find(c=>c.name===name);if(cl)setForm(p=>({...p,client_id:cl.id}));}}/></Field>
        <Field label={tr("quotes.fields.quoteTitle")}><Input value={form.title??""} onChangeText={v=>setForm(p=>({...p,title:v}))} placeholder={tr("quotes.screen.quoteTitlePlaceholder")} autoFocus/></Field>
        <Field label={tr("quotes.fields.validUntil")}><Input value={form.valid_until??""} onChangeText={v=>setForm(p=>({...p,valid_until:v}))} placeholder={tr("quotes.screen.validUntilPlaceholder")}/></Field>

        <Text style={[{ fontSize:13, fontWeight:"700", color:T.muted, marginBottom:8, textTransform:"uppercase" }]}>{tr("quotes.lineItems.label")}</Text>
        {lines.map((l,i)=>(
          <View key={l.id} style={{ backgroundColor:T.surface2, borderRadius:T.r.md, padding:10, marginBottom:8 }}>
            <Input value={l.description} onChangeText={v=>updateLine(l.id,"description",v)} placeholder={tr("quotes.screen.linePlaceholder", { index: i+1 })} style={{ marginBottom:8 }}/>
            <View style={[SS.row, { gap:8 }]}>
              <View style={{ flex:2 }}>
                <SelectPicker
                  value={tr(`quotes.lineTypes.${l.type}`)}
                  options={lineTypeLabels}
                  onChange={label=>{
                    const idx = lineTypeLabels.indexOf(label);
                    updateLine(l.id, "type", LINE_TYPE_VALUES[idx] ?? l.type);
                  }}
                />
              </View>
              <View style={{ flex:1 }}><Input value={l.quantity} onChangeText={v=>updateLine(l.id,"quantity",v)} placeholder={tr("quotes.lineItems.qtyPlaceholder")} keyboardType="decimal-pad"/></View>
              <View style={{ flex:1 }}><Input value={l.unit_price} onChangeText={v=>updateLine(l.id,"unit_price",v)} placeholder={tr("quotes.lineItems.unitPricePlaceholder")} keyboardType="decimal-pad"/></View>
            </View>
            <View style={[SS.spaceBetween, { marginTop:6 }]}>
              <Text style={{ fontSize:13, color:T.muted }}>{tr("quotes.screen.lineTotal")}</Text>
              <Text style={{ fontSize:14, fontWeight:"700" }}>{fmt((parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0))}</Text>
            </View>
          </View>
        ))}
        <Btn variant="ghost" size="sm" onPress={()=>setLines(p=>[...p,EMPTY_LINE()])} style={{ marginBottom:12 }}>{tr("quotes.lineItems.addLine")}</Btn>

        <View style={[SS.spaceBetween, { marginBottom:12 }]}>
          <Text style={{ fontSize:13, color:T.muted }}>{tr("quotes.fields.vatRate") || "VAT rate (%)"}</Text>
          <View style={{ width:80 }}>
            <Input value={form.vat_rate??"0"} onChangeText={v=>setForm(p=>({...p,vat_rate:v}))} keyboardType="decimal-pad" />
          </View>
        </View>

        {lines.length>0 && (()=>{
          const t = calcTotals(lines, parseFloat(form.vat_rate)||0);
          return (
            <View style={{ backgroundColor:T.surface2, borderRadius:T.r.md, padding:12, marginBottom:12 }}>
              <View style={SS.spaceBetween}><Text style={{ color:T.muted }}>{tr("quotes.totals.subtotal")}</Text><Text style={{ fontWeight:"700" }}>{fmt(t.subtotal)}</Text></View>
              {t.vat_amount>0 && <View style={SS.spaceBetween}><Text style={{ color:T.muted }}>{tr("quotes.preview.vatLine", { rate: form.vat_rate }) || `VAT (${form.vat_rate}%)`}</Text><Text style={{ fontWeight:"700" }}>{fmt(t.vat_amount)}</Text></View>}
              <View style={SS.spaceBetween}><Text style={{ color:T.muted }}>{tr("quotes.screen.estMargin")}</Text><Text style={{ fontWeight:"700", color:t.margin_pct>25?T.green:T.amber }}>{t.margin_pct}%</Text></View>
              <View style={[SS.spaceBetween, { borderTopWidth:1, borderTopColor:T.border, paddingTop:8, marginTop:4 }]}><Text style={{ fontWeight:"800", fontSize:15 }}>{tr("quotes.totals.total")}</Text><Text style={{ fontWeight:"900", fontSize:18, color:T.brand }}>{fmt(t.total)}</Text></View>
            </View>
          );
        })()}
        <Field label={tr("quotes.fields.notesForClient")}><Input value={form.notes??""} onChangeText={v=>setForm(p=>({...p,notes:v}))} multiline numberOfLines={2} placeholder={tr("quotes.screen.notesPlaceholder")}/></Field>
        <Btn onPress={handleSave} disabled={saving}>{saving?tr("quotes.screen.creating"):tr("quotes.actions.createQuote")}</Btn>
      </Sheet>

      {/* Sign sheet */}
      <Sheet visible={!!signSheet} onClose={()=>setSignSheet(null)} title={tr("quotes.screen.signSheet.title")} height="45%">
        {signSheet && (
          <>
            <View style={{ backgroundColor:T.surface2, borderRadius:T.r.md, padding:12, marginBottom:16 }}>
              <Text style={{ fontWeight:"700", fontSize:14 }}>{signSheet.title}</Text>
              <Text style={{ fontSize:13, color:T.muted, marginTop:2 }}>{tr("quotes.screen.signSheet.totalLabel", { amount: fmt(signSheet.total) })}</Text>
            </View>
            <Field label={tr("quotes.screen.signSheet.fullNameLabel")}>
              <Input value={signName} onChangeText={setSignName} placeholder="Sarah Mitchell" autoFocus/>
            </Field>
            <Text style={{ fontSize:12, color:T.muted, marginBottom:12, lineHeight:18 }}>{tr("quotes.screen.signSheet.confirmText")}</Text>
            <Btn onPress={()=>handleSign(signSheet)}>✍️ {tr("quotes.preview.signature.signBtn")}</Btn>
          </>
        )}
      </Sheet>
    </View>
  );
}