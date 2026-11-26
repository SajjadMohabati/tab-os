const titleEl = document.getElementById("sp-title");
const frameEl = document.getElementById("sp-frame");
const emptyEl = document.getElementById("sp-empty");
const reloadBtn = document.getElementById("sp-reload");
const openBtn = document.getElementById("sp-open");

let currentUrl = "";

function applyTarget(url, title) {
  if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) {
    frameEl.style.display = "none";
    emptyEl.style.display = "flex";
    return;
  }
  currentUrl = url;
  titleEl.textContent = title || url;
  emptyEl.style.display = "none";
  frameEl.style.display = "block";
  frameEl.src = url;
}

chrome.storage.local.get(["tabos_sidepanel_url", "tabos_sidepanel_title"], (res) => {
  applyTarget(res.tabos_sidepanel_url || "", res.tabos_sidepanel_title || "");
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.tabos_sidepanel_url || changes.tabos_sidepanel_title) {
    chrome.storage.local.get(["tabos_sidepanel_url", "tabos_sidepanel_title"], (res) => {
      applyTarget(res.tabos_sidepanel_url || "", res.tabos_sidepanel_title || "");
    });
  }
});

reloadBtn.addEventListener("click", () => {
  if (currentUrl) frameEl.src = currentUrl;
});

openBtn.addEventListener("click", () => {
  if (currentUrl) chrome.tabs.create({ url: currentUrl });
});
