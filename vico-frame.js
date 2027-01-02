/* Profile picture rings: diamond ring for everyone, special ones for Top Gifter and Top Host. */
window.VicoFrame = (function () {
  var pos = { diamond: [50, 50, 68], gifter: [50, 49.6, 55], host: [50, 49.6, 55] };
  function apply(holder, photo, kind, size) {
    var p = pos[kind], box = document.createElement("span"), ring = new Image();
    box.style.cssText = "position:relative;display:inline-block;vertical-align:middle;width:" + size + "px;height:" + size + "px";
    photo.style.cssText = "position:absolute;left:" + (p[0] - p[2] / 2) + "%;top:" + (p[1] - p[2] / 2) + "%;width:" + p[2] + "%;height:" + p[2] + "%;border-radius:50%;object-fit:cover;overflow:hidden;display:grid;place-items:center;background:#1457d9;color:#fff;margin:0;border:0";
    ring.src = "p-frame" + kind + ".png?v=2"; ring.alt = kind === "diamond" ? "" : "Top " + kind;
    ring.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;border:0;border-radius:0;background:none";
    box.appendChild(photo); box.appendChild(ring); holder.appendChild(box);
  }
  var tops = Promise.all(["gifters", "hosts"].map(function (k) {
    return fetch("/api/ranking/" + k).then(function (r) { return r.json(); }).then(function (d) { return ((d.ranking || [])[0] || {}).handle; }).catch(function () {});
  }));
  return { apply: apply, kindOf: function (handle) { return tops.then(function (t) { return handle && t[0] === handle ? "gifter" : handle && t[1] === handle ? "host" : "diamond"; }); } };
})();
