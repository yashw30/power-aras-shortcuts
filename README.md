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
| Ctrl+Left / Ctrl+Right | Previous / next Aras tab (not while typing in a text box) |
| Alt+Left / Alt+Right | Previous / next relationship tab of the open item |
| Alt+W | Close current tab (Ctrl+W is reserved by the browser) |
| Ctrl+Shift+A | Open the Nash AML tool in a new browser tab |
| Ctrl+/ | Cheat-sheet where each shortcut can be switched on or off (saved in the browser; Ctrl+Shift+I is off by default) |

Install: add `aras-shortcuts.user.js` (a small loader) in Tampermonkey. It fetches `output/compiled.js` from this repo, so edit that file to change behaviour. Only acts on pages whose top URL contains `/Client/`.

## Changing the keys

Press **Ctrl+/** to open the cheat-sheet. Click a key box (for example `Ctrl+E`), press the new combination, and it is saved. A changed key shows in bold with a **reset** link back to the default. The combination must include Ctrl, Alt or Meta, and cannot duplicate another shortcut or `Ctrl+/`. Keys are stored in the browser's localStorage (`aras-shortcuts-keys`).
