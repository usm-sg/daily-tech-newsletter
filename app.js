const DATA_URL = "data/news.json";
let stories = [];
let selected = new Set();
const $ = id => document.getElementById(id);
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function translateUrl(url){return "https://translate.google.com/translate?sl=auto&tl=my&u="+encodeURIComponent(url);}
function render(){
  const q=$("searchInput").value.toLowerCase(), cat=$("categoryFilter").value;
  const filtered=stories.filter(s=>(!cat||s.category===cat)&&(!q||(s.title+" "+s.source+" "+s.description).toLowerCase().includes(q)));
  $("storyCount").textContent=stories.length; $("selectedCount").textContent=selected.size;
  $("stories").innerHTML=filtered.map(s=>`<article class="story">
    <div class="story-top"><span class="tag">${escapeHtml(s.category||"Other")}</span><span class="meta">${escapeHtml(s.date||"")}</span></div>
    <h3>${escapeHtml(s.title)}</h3><div class="meta">${escapeHtml(s.source||"Source not specified")}</div>
    <p class="desc">${escapeHtml(s.description||"No RSS description supplied.")}</p>
    <div class="links"><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">Original English ↗</a><a href="${escapeHtml(translateUrl(s.url))}" target="_blank" rel="noopener">Open in Burmese translation ↗</a></div>
    <label class="pick"><input type="checkbox" data-pick="${escapeHtml(s.id)}" ${selected.has(s.id)?"checked":""}> Include in newsletter</label>
  </article>`).join("")||'<p class="empty">No matching stories. Run the GitHub Action to collect news.</p>';
  document.querySelectorAll("[data-pick]").forEach(el=>el.addEventListener("change",e=>{const id=e.target.dataset.pick;e.target.checked?selected.add(id):selected.delete(id);renderEditor();$("selectedCount").textContent=selected.size;}));
  renderEditor();
}
function renderEditor(){
 const chosen=stories.filter(s=>selected.has(s.id));
 $("selectedCount").textContent=selected.size;
 $("editorList").innerHTML=chosen.length?chosen.map(s=>`<article class="edit-card" data-editor="${escapeHtml(s.id)}">
  <h3>${escapeHtml(s.title)}</h3><div class="meta">${escapeHtml(s.source||"")} · ${escapeHtml(s.date||"")}</div>
  <label>English summary<textarea data-field="en" placeholder="Write an original summary in your own words…"></textarea></label>
  <label>မြန်မာဘာသာ အကျဉ်းချုပ်<textarea data-field="my" placeholder="မြန်မာဘာသာဖြင့် ကိုယ်ပိုင်အကျဉ်းချုပ် ရေးပါ…"></textarea></label>
  <label>Why it matters<textarea data-field="why" placeholder="Explain the significance for readers…"></textarea></label>
  <label>Image source / licence (optional)<input data-field="image" placeholder="Image URL, creator and licence / permission details"></label>
  <div class="links"><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">Original article</a><a href="${escapeHtml(translateUrl(s.url))}" target="_blank" rel="noopener">Burmese translation link</a></div>
 </article>`).join(""):'<p class="empty">No stories selected yet.</p>';
}
function exportHtml(){
 const cards=[...document.querySelectorAll(".edit-card")].map(card=>{
  const id=card.dataset.editor,s=stories.find(x=>x.id===id),v=f=>card.querySelector(`[data-field="${f}"]`)?.value||"";
  return `<article><h2>${escapeHtml(s.title)}</h2><p><small>${escapeHtml(s.source||"")} · ${escapeHtml(s.date||"")}</small></p><h3>English</h3><p>${escapeHtml(v("en")).replace(/\n/g,"<br>")}</p><h3>မြန်မာဘာသာ</h3><p>${escapeHtml(v("my")).replace(/\n/g,"<br>")}</p><h3>Why it matters</h3><p>${escapeHtml(v("why")).replace(/\n/g,"<br>")}</p>${v("image")?`<p><small>Image source/licence: ${escapeHtml(v("image"))}</small></p>`:""}<p><a href="${escapeHtml(s.url)}">Read original in English</a> · <a href="${escapeHtml(translateUrl(s.url))}">ဖတ်ရန် မြန်မာဘာသာပြန်</a></p></article><hr>`;
 }).join("\n");
 const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Daily Tech Newsletter</title><body><main style="max-width:850px;margin:30px auto;padding:0 18px;font:16px/1.65 Arial,sans-serif"><h1>Daily Technology News | နေ့စဉ် နည်းပညာသတင်း</h1><p>${new Date().toLocaleDateString()}</p>${cards}<p>${escapeHtml($("editorialNote").value)}</p><footer>Summaries are independently written. Please verify facts and image permissions before publication.</footer></main></body></html>`;
 const blob=new Blob([html],{type:"text/html;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="daily-tech-newsletter.html";a.click();URL.revokeObjectURL(a.href);
}
async function load(){try{const r=await fetch(DATA_URL+"?t="+Date.now());if(!r.ok)throw Error("News data not found");const d=await r.json();stories=d.stories||[];$("updatedAt").textContent=d.updated_at?"Last collected: "+d.updated_at:"News feed data loaded.";render();}catch(e){stories=[];$("updatedAt").textContent="No collected news yet. Run the GitHub Actions workflow after uploading the project.";render();}}
$("searchInput").addEventListener("input",render);$("categoryFilter").addEventListener("change",render);$("refreshBtn").addEventListener("click",load);$("exportBtn").addEventListener("click",exportHtml);load();