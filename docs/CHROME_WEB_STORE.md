# Chrome Web Store Submission Guide — TabOS

**Created by Sajjad Mohabati**

## 1. Build the Upload Package
Run:
```bash
pnpm release:zip
```
This creates `release/tab-os-v3.0.0.zip` containing **only** compiled `dist/` files (closed-source, no `.ts`/`.tsx` files).

## 2. Store Listing Copy (Ready to Paste)
- **Name:** `TabOS`
- **Short Summary (≤ 132 chars):**
  `TabOS — Liquid Glass Desktop OS for Chrome New Tab with Dock, Widgets, Multi-Window & DevTools. Created by Sajjad Mohabati.`
- **Category:** Productivity
- **Privacy Policy URL:**
  `https://github.com/SajjadMohabati/tab-os-releases/blob/main/PRIVACY_POLICY.md`

## 3. Permission Justifications (Copy-Paste into Chrome Web Store Privacy Tab)
- **`bookmarks`**: Two-way live sync with the user's Chrome bookmarks and folders inside the TabOS App Drawer and Dock.
- **`history`**: Displays recent browser history inside the optional Tabs & History widget/window so users can reopen or bookmark pages.
- **`sessions`**: Displays recently closed tabs inside the optional Tabs & History panel.
- **`tabs` & `tabGroups`**: Powers TabOS Workspaces (grouping, focusing, saving, and restoring Chrome Tab Groups) and opening bookmarks.
- **`sidePanel`**: Allows users to right-click any bookmark and open it directly in Chrome's Side Panel.
- **`declarativeNetRequest`**: Strips restrictive frame headers only on user-initiated subframes so web apps (e.g., Telegram Web) can open inside TabOS floating multi-window desktop frames and Side Panel.
- **`scripting`**: Auto-submits the user's typed prompt when launching an AI assistant directly from the TabOS Omni Search bar.
- **`storage` & `unlimitedStorage`**: Stores user preferences, custom wallpapers, offline notes, and cached bookmark icons locally.
- **`favicon`**: Renders crisp site icons for Chrome bookmarks.
- **`host_permissions` (`<all_urls>`)**: Required for `declarativeNetRequest` subframe loading in multi-window mode, HD bookmark icon caching, and direct AI prompt handoff.

## 4. Publishing New Closed-Source Releases on GitHub
Whenever you bump `version` in `public/manifest.json` and `package.json`:
1. Run `pnpm release:zip`
2. Publish a new release on `SajjadMohabati/tab-os-releases`:
   ```bash
   gh release create v3.0.1 release/tab-os-v3.0.1.zip \
     --repo SajjadMohabati/tab-os-releases \
     --title "TabOS v3.0.1" \
     --notes "Release notes here. Created by Sajjad Mohabati."
   ```
3. All existing TabOS users will automatically see the **Update v3.0.1** badge in the top bar and can download the new `.zip` directly from GitHub in 1 click!
