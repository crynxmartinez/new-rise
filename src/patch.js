// Updates a page in place. Elements that did not change stay the same
// elements, so a button is never swapped out while someone presses it.
const same = (a, b) =>
  a.nodeType === b.nodeType &&
  a.nodeName === b.nodeName &&
  (a.nodeName !== "CANVAS" || a.dataset.icon === b.dataset.icon);

function patchAttributes(old, next) {
  // Changing a canvas would wipe its picture.
  if (old.nodeName === "CANVAS") return;
  for (const { name } of [...old.attributes])
    if (!next.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of [...next.attributes])
    if (old.getAttribute(name) !== value) old.setAttribute(name, value);
}
function patchNode(old, next) {
  if (!same(old, next)) return old.replaceWith(next);
  if (old.nodeType !== 1) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return;
  }
  patchAttributes(old, next);
  patchChildren(old, next);
}
function patchChildren(old, next) {
  const from = [...old.childNodes],
    to = [...next.childNodes];
  to.forEach((node, i) =>
    from[i] ? patchNode(from[i], node) : old.append(node),
  );
  for (const extra of from.slice(to.length)) extra.remove();
}
export function patchPage(element, html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  patchChildren(element, template.content);
}
