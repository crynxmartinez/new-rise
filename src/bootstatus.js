(function () {
  var opening = document.getElementById("openingFarm");
  if (!opening) return;
  var label = document.getElementById("openingStage");
  var options = document.getElementById("openingOptions");
  var current = "Loading game files";
  var active = true;
  function stop() {
    active = false;
    clearTimeout(watchdog);
  }
  function fail() {
    if (!active) return;
    stop();
    label.textContent =
      "Could not open the farm. Your saved farm has not been reset.";
    options.hidden = false;
  }
  var watchdog = setTimeout(function () {
    if (!active) return;
    label.textContent = "Still opening: " + current + ".";
    options.hidden = false;
  }, 30000);
  window.newRiseOpening = {
    stage: function (stage) {
      if (!active) return;
      current = stage;
      label.textContent = stage + ".";
    },
    stop: stop,
    fail: fail,
  };
  document.getElementById("openingRetry").onclick = function () {
    location.reload();
  };
  document.getElementById("openingSafe").onclick = function () {
    var url = new URL(location.href);
    url.searchParams.set("safe", "1");
    location.assign(url.href);
  };
  window.addEventListener(
    "error",
    function (event) {
      if (!active) return;
      if ((event.target && event.target.tagName === "SCRIPT") || event.error)
        fail();
    },
    true,
  );
})();
