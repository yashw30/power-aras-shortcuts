# aras-shortcuts

Tampermonkey userscript with keyboard shortcuts for any Aras Innovator client.

| Keys | Action |
|---|---|
| Ctrl+E | Edit |
| Ctrl+D | Done |
| Ctrl+Shift+D | Discard |
| Ctrl+P | Promote dialog |
| Ctrl+C | Copy item ID (when no text selected) |
| Ctrl+I | New item of current ItemType |
| Ctrl+Shift+S | Open search grid of current ItemType |
| Ctrl+Shift+I | Open the ItemType definition of the current item / search grid (e.g. Part) |
| Alt+Left / Alt+Right | Previous / next Aras tab |
| Alt+W | Close current tab (Ctrl+W is reserved by the browser) |
| Ctrl+Shift+A | Open the Nash AML tool in a new browser tab |
| Ctrl+/ | Show a cheat-sheet of all shortcuts (Esc closes) |

Install: add `aras-shortcuts.user.js` (a small loader) in Tampermonkey. It fetches `output/compiled.js` from this repo, so edit that file to change behaviour. Only acts on pages whose top URL contains `/Client/`.
