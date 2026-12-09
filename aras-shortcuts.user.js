// ==UserScript==
// @name        Aras Power Shortcuts
// @namespace   aras-power-shortcuts
// @match       *://*/*
// @grant       none
// @version     1.8
// @author      Yash Warunkshe
// @description Keyboard shortcuts for Aras: Ctrl+E Edit, Ctrl+D Done, Ctrl+Shift+D Discard, Ctrl+P Promote, Ctrl+C copy item ID, Ctrl+I new item, Ctrl+Shift+S search grid, Ctrl+Shift+I open ItemType, Ctrl+Left/Right switch tab, Alt+W close tab, Ctrl+Shift+A Nash, Ctrl+/ cheat-sheet (keys can be rebound there)
// ==/UserScript==

setTimeout(
	() =>
		window.aras &&
		fetch(
			"https://raw.githubusercontent.com/yashw30/power-aras-shortcuts/main/output/compiled.js",
		)
			.then((response) => response.text())
			.then(eval)
			.catch((error) => console.log(error)),
	1000,
);
