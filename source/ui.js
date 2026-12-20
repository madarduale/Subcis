// Small touches of motion: a pop on a counter, and a shower of gold stars to celebrate.
const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

export function pop(el, cls = "pop") {
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

export function celebrate(count = 26) {
  if (calm() || !document.body) return;
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  const shapes = ["✦", "✧", "★", "۞", "✶"];
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.textContent = shapes[i % shapes.length];
    s.style.setProperty("--x", `${Math.round(Math.random() * 100)}vw`);
    s.style.setProperty("--d", `${(1.6 + Math.random() * 1.4).toFixed(2)}s`);
    s.style.setProperty("--delay", `${(Math.random() * 0.5).toFixed(2)}s`);
    s.style.setProperty("--r", `${Math.round(Math.random() * 540 - 270)}deg`);
    s.style.setProperty("--s", `${(0.8 + Math.random() * 1.1).toFixed(2)}`);
    s.className = i % 3 === 0 ? "g" : i % 3 === 1 ? "e" : "c";
    box.append(s);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3600);
}
