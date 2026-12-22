// Test-only view for the browser suite "shell": plain markup with the data attributes app.mjs reads.
// tests/serve_fixture.py --test-view copies it in as static/view-sheet.mjs and view-diary.mjs of its scratch app.
import {esc, rows, isDone} from "./core.mjs";

const status = s => `<p id="sync">${s.sync.live === "on" ? "live · in sync" : `offline · ${s.sync.queue} changes will sync`}</p>`
  + (s.update ? `<p id="update">A new version is ready. <button data-a="reload">reload</button></p>` : "")
  + (s.toast ? `<p id="toast">${esc(s.toast.m)}${s.toast.undo ? ` <button data-a="undo">undo</button>` : ""}</p>` : "");

const screens = {
  unpaired: s => `<section id="unpaired"><h1>This device isn't paired yet</h1>${s.gate.err ? `<p id="err">${esc(s.gate.err)}</p>` : ""}
    <form data-f="paste"><input name="link" aria-label="pairing link"><button>open link</button></form></section>`,
  pair: s => `<section id="pair"><h1>Pair this device as ${esc(s.pair.name)}?</h1><form data-f="pair">
    <input name="dn" maxlength="30" value="${esc(s.pair.dn)}"><select name="kind">${s.pair.kinds.map(k => `<option${k === s.pair.kind ? " selected" : ""}>${k}</option>`).join("")}</select>
    <button id="claim"${s.gate.busy ? " disabled" : ""}>pair this device</button><button type="button" data-a="notme">not me</button></form></section>`,
  pick: s => `<section id="pick"><h1>Who's planning today?</h1>${s.profiles.map(p => `<button data-a="who" data-k="${esc(p.id)}">${esc(p.name)}</button>`).join("")}</section>`,
  devices: s => `<section id="devices"><ul>${(s.devices || []).map(d => `<li data-id="${esc(d.id)}"><b>${esc(d.name)}</b>${d.me ? " (this device)" : ""} <small>${esc(d.seen)} · ${esc(d.paired)}</small>
    ${s.rm === d.id ? `<button data-a="rmok" data-k="${esc(d.id)}">${d.me ? "sign out" : "remove"}</button><button data-a="rmx">keep</button>` : `<button data-a="rmdev" data-k="${esc(d.id)}">${d.me ? "sign out" : "remove"}</button>`}</li>`).join("")}</ul>
    ${s.pairLink ? `<div id="qrp">${s.pairLink.out ? "<p id=out>this link ran out</p>" : `<p id="link">${esc(s.pairLink.link)}</p><b class="qrc">${s.pairLink.left}</b>
      <svg id="qr" viewBox="0 0 ${s.qr.size} ${s.qr.size}" role="img" aria-label="QR code"><path d="${s.qr.d}"/></svg>`}<button data-a="qrx">cancel link</button></div>` : `<button data-a="qr">pair a new device</button>`}
    <button data-a="go" data-k="day">back</button></section>`,
  day: s => `<section id="day" data-user="${esc(s.me)}"><h1>${esc(s.name)} · ${esc(s.date)}</h1>
    <ul>${rows(s).map(r => `<li><button data-a="tick" data-k="${esc(r.k)}" aria-pressed="${isDone(s, r)}">${esc(r.l)}</button></li>`).join("")}</ul>
    <nav><button data-a="go" data-k="devices">my devices</button><button data-a="csv">download CSV</button><button data-a="backup">download backup</button>
    <label>restore backup<input type="file" data-f="file"></label>${s.profiles.length > 1 ? `<button data-a="switch">switch person</button>` : ""}</nav>
    ${s.restore ? `<div id="restore"><p>Restore the backup from ${esc(s.restore.when)}?</p><button data-a="rstok">restore</button><button data-a="rstx">cancel</button></div>` : ""}</section>`,
};

export function render(s) {
  return (screens[s.view] || screens.day)(s) + status(s);
}

export function tick(root, s) {
  const c = root.querySelector(".qrc");
  if (c && s.pairLink) c.textContent = s.pairLink.left;
}
