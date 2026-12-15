
const DATA_URL = "data/news.json";

let stories = [];
let selected = new Set();

const $ = id => document.getElementById(id);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

// Clean RSS text and decode HTML entities
function cleanRSS(text) {
  const element = document.createElement("textarea");
  element.innerHTML = String(text || "");

  return element.value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Generate a short preliminary summary without AI
function generatePreliminarySummary(description) {
  const text = cleanRSS(description);

  if (!text) {
    return "";
  }

  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];

  // Remove duplicate sentences
  const unique = [];
  const seen = new Set();

  for (const sentence of sentences) {
    const cleaned = sentence.trim();
    const key = cleaned.toLowerCase();

    if (cleaned.length < 15 || seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(cleaned);
  }

  // Short summary: maximum 3 sentences
  let summary = unique.slice(0, 3).join(" ");

  // Avoid excessively long RSS descriptions
  if (summary.length > 550) {
    summary = summary.slice(0, 547).trim() + "...";
  }

  return summary;
}

function articleTranslate(url) {
  return "https://translate.google.com/translate?sl=auto&tl=my&u="
    + encodeURIComponent(url);
}

function summaryTranslate(text) {
  return "https://translate.google.com/?sl=en&tl=my&text="
    + encodeURIComponent(text) + "&op=translate";
}

function render() {
  const query = $("searchInput").value.toLowerCase();
  const category = $("categoryFilter").value;

  const filtered = stories.filter(s =>
    (!category || s.category === category) &&
    (!query || (s.title + " " + s.source + " " +
      s.description).toLowerCase().includes(query))
  );

  $("storyCount").textContent = stories.length;
  $("selectedCount").textContent = selected.size;

  $("stories").innerHTML = filtered.map(s => `
    <article class="story">
      <div class="story-top">
        <span class="tag">${esc(s.category || "Other")}</span>
        <span class="meta">${esc((s.date || "").slice(0,10))}</span>
      </div>

      <h3>${esc(s.title)}</h3>
      <div class="meta">${esc(s.source || "")}</div>
      <p class="desc">${esc(s.description || "No description supplied.")}</p>

      <div class="links">
        <a href="${esc(s.url)}" target="_blank" rel="noopener">
          Original English ↗
        </a>
        <a href="${esc(articleTranslate(s.url))}"
           target="_blank" rel="noopener">
          Burmese article translation ↗
        </a>
      </div>

      <label class="pick">
        <input type="checkbox" data-pick="${esc(s.id)}"
          ${selected.has(s.id) ? "checked" : ""}>
        Include in newsletter
      </label>
    </article>
  `).join("") || '<p class="empty">No matching stories found.</p>';

  document.querySelectorAll("[data-pick]").forEach(el => {
    el.addEventListener("change", e => {
      const id = e.target.dataset.pick;
      e.target.checked ? selected.add(id) : selected.delete(id);
      renderEditor();
      $("selectedCount").textContent = selected.size;
    });
  });

  renderEditor();
}

function renderEditor() {
  const chosen = stories.filter(s => selected.has(s.id));

  $("selectedCount").textContent = selected.size;

  $("editorList").innerHTML = chosen.length
    ? chosen.map(s => `
      <article class="edit-card" data-editor="${esc(s.id)}">
        <h3>${esc(s.title)}</h3>
        <div class="meta">
          ${esc(s.source || "")} · ${esc((s.date || "").slice(0,10))}
        </div>

        <label>
          English summary
          <textarea data-field="en"
            placeholder="Write your own English summary...">${esc(generatePreliminarySummary(s.description))}</textarea>
        </label>

        <div class="edit-actions">
          <button class="small secondary" type="button"
            data-translate="${esc(s.id)}">
            Translate English to Myanmar ↗
          </button>
          <button class="small secondary" type="button"
            data-copy="${esc(s.id)}">
            Copy English summary
          </button>
        </div>

        <label>
          မြန်မာဘာသာ အကျဉ်းချုပ်
          <textarea data-field="my"
            placeholder="မြန်မာဘာသာပြန်ကို ဤနေရာတွင် ကူးထည့်ပြီး စစ်ဆေးပါ။"></textarea>
        </label>

        <label>
          Why it matters
          <textarea data-field="why"
            placeholder="Explain why this news matters to readers..."></textarea>
        </label>

        <label>
          Image source / licence
          <input data-field="image"
            placeholder="Image source, creator and licence">
        </label>

        <div class="links">
          <a href="${esc(s.url)}" target="_blank" rel="noopener">
            Original article
          </a>
          <a href="${esc(articleTranslate(s.url))}"
             target="_blank" rel="noopener">
            Burmese article translation
          </a>
        </div>
      </article>
    `).join("")
    : '<p class="empty">No stories selected yet.</p>';

  document.querySelectorAll("[data-translate]").forEach(button => {
    button.addEventListener("click", () => {
      const card = button.closest(".edit-card");
      const english = card.querySelector('[data-field="en"]').value.trim();

      if (!english) {
        alert("Please enter an English summary first.");
        return;
      }

      window.open(summaryTranslate(english), "_blank", "noopener");
    });
  });

  document.querySelectorAll("[data-copy]").forEach(button => {
    button.addEventListener("click", async () => {
      const text = button.closest(".edit-card")
        .querySelector('[data-field="en"]').value;

      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied!";
      } catch {
        alert("Please select and copy the English summary manually.");
      }
    });
  });
}

function exportNewsletter() {
  const cards = [...document.querySelectorAll(".edit-card")];

  if (!cards.length) {
    alert("Please select at least one story.");
    return;
  }

  const articles = cards.map(card => {
    const story = stories.find(s => s.id === card.dataset.editor);
    const field = name =>
      card.querySelector(`[data-field="${name}"]`)?.value || "";

    return `
      <article>
        <h2>${esc(story.title)}</h2>
        <p><small>${esc(story.source || "")} · ${esc(story.date || "")}</small></p>

        <h3>English Summary</h3>
        <p>${esc(field("en")).replace(/\n/g, "<br>")}</p>

        <h3>မြန်မာဘာသာ အကျဉ်းချုပ်</h3>
        <p>${esc(field("my")).replace(/\n/g, "<br>")}</p>

        <h3>Why It Matters</h3>
        <p>${esc(field("why")).replace(/\n/g, "<br>")}</p>

        ${field("image")
          ? `<p><small>Image source/licence: ${esc(field("image"))}</small></p>`
          : ""}

        <p>
          <a href="${esc(story.url)}">Read original in English</a> |
          <a href="${esc(articleTranslate(story.url))}">မြန်မာဘာသာဖြင့် ဖတ်ရန်</a>
        </p>
      </article>
      <hr>
    `;
  }).join("");

  const html = `
    <!doctype html>
    <html lang="en">
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width">
    <title>Daily Technology News</title>
    <body>
      <main style="max-width:850px;margin:30px auto;padding:0 18px;
        font:16px/1.65 Arial,sans-serif">
        <h1>Daily Technology News | နေ့စဉ် နည်းပညာသတင်း</h1>
        <p>${new Date().toLocaleDateString()}</p>
        ${articles}
        <p>${esc($("editorialNote").value)}</p>
        <footer>Summaries should be independently written and reviewed.
        Please verify facts and image permissions before publication.</footer>
      </main>
    </body>
    </html>
  `;

  const blob = new Blob([html], {
    type: "text/html;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "daily-tech-newsletter.html";
  link.click();
  URL.revokeObjectURL(url);
}

async function loadStories() {
  try {
    const response = await fetch(DATA_URL + "?t=" + Date.now());

    if (!response.ok) throw new Error("News data unavailable");

    const data = await response.json();
    stories = data.stories || [];

    $("updatedAt").textContent = data.updated_at
      ? "Last collected: " + data.updated_at
      : "News data loaded.";

    render();
  } catch (error) {
    stories = [];
    $("updatedAt").textContent =
      "No news data found. Run the GitHub Actions workflow.";
    render();
  }
}

$("searchInput").addEventListener("input", render);
$("categoryFilter").addEventListener("change", render);
$("refreshBtn").addEventListener("click", loadStories);
$("exportBtn").addEventListener("click", exportNewsletter);

loadStories();
