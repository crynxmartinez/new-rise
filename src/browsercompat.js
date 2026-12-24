import "core-js/actual/global-this";
import "core-js/actual/array/at";
import "core-js/actual/array/flat";
import "core-js/actual/array/flat-map";
import "core-js/actual/string/at";
import "core-js/actual/string/replace-all";
import "core-js/actual/object/from-entries";
import "core-js/actual/object/has-own";
import dialog from "dialog-polyfill";

if (
  typeof window.HTMLDialogElement === "undefined" ||
  !window.HTMLDialogElement.prototype.showModal
) {
  document.documentElement.classList.add("legacy-dialog");
  for (const element of document.querySelectorAll("dialog"))
    dialog.registerDialog(element);
}

const canvas = window.CanvasRenderingContext2D?.prototype;
if (canvas && !canvas.roundRect) {
  canvas.roundRect = function (x, y, w, h, radius) {
    const r = Math.min(Math.abs(w) / 2, Math.abs(h) / 2, radius);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}
