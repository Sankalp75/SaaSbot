/**
 * SaasBot embed snippet. Clients paste:
 *   <script src="https://yourapp.com/embed.js" data-client-id="CLIENT_UUID" defer></script>
 * No dependencies.
 */
(function () {
  var script =
    document.currentScript ||
    (function () {
      var all = document.getElementsByTagName("script");
      return all[all.length - 1];
    })();
  var clientId = script.getAttribute("data-client-id");
  if (!clientId) return;

  // Derive the app URL from where this script was loaded — no config needed.
  var appUrl = new URL(script.src, window.location.href).origin;
  var open = false;

  // Fetch client config for the bubble color; fall back to default indigo.
  var bubbleColor = "#6366f1";
  fetch(appUrl + "/api/widget-config/" + clientId)
    .then(function (r) {
      return r.ok ? r.json() : null;
    })
    .then(function (config) {
      if (config && config.primary_color) {
        bubbleColor = config.primary_color;
        bubble.style.background = bubbleColor;
      }
    })
    .catch(function () {});

  // Floating chat button
  var bubble = document.createElement("div");
  bubble.style.cssText =
    "position:fixed;bottom:20px;right:20px;z-index:2147483000;width:56px;height:56px;" +
    "border-radius:50%;background:" + bubbleColor + ";cursor:pointer;display:flex;" +
    "align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.2);" +
    "transition:transform .15s;border:none;";
  bubble.innerHTML =
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="#fff">' +
    '<path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>';
  bubble.addEventListener("mouseenter", function () {
    bubble.style.transform = "scale(1.08)";
  });
  bubble.addEventListener("mouseleave", function () {
    bubble.style.transform = "scale(1)";
  });

  // Chat window iframe
  var frameWrap = document.createElement("div");
  frameWrap.style.cssText =
    "position:fixed;bottom:88px;right:20px;z-index:2147483000;width:380px;height:600px;" +
    "max-height:calc(100vh - 108px);border-radius:12px;overflow:hidden;display:none;" +
    "box-shadow:0 8px 30px rgba(0,0,0,.25);background:#fff;";
  var frame = document.createElement("iframe");
  frame.src = appUrl + "/widget/" + clientId;
  frame.setAttribute("allow", "clipboard-write");
  frame.style.cssText = "width:100%;height:100%;border:none;";
  frameWrap.appendChild(frame);

  bubble.addEventListener("click", function () {
    open = !open;
    frameWrap.style.display = open ? "block" : "none";
    bubble.innerHTML = open
      ? '<svg viewBox="0 0 24 24" width="26" height="26" fill="#fff"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="26" height="26" fill="#fff"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>';
  });

  document.body.appendChild(frameWrap);
  document.body.appendChild(bubble);
})();
