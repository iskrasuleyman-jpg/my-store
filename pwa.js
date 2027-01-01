// Работа без интернета и подсказка, как поставить на экран «Домой» (открывается по ссылке ?install)
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
if (new URLSearchParams(location.search).has("install") && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches) {
  const show = () => {
    const d = document.createElement("div");
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-label", "Как установить");
    d.style.cssText = "position:fixed;z-index:2147483647;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));max-width:440px;margin:auto;background:#fff;color:#000;border-radius:18px;padding:18px;box-shadow:0 8px 40px rgba(0,0,0,.45);font:400 16px/1.4 -apple-system,system-ui,sans-serif;text-align:left;user-select:none";
    d.innerHTML = '<b style="font-size:18px">Поставить на телефон</b><ol style="margin:8px 0 12px;padding-left:22px"><li>Нажми «Поделиться» <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0066d6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg></li><li>Выбери «На экран „Домой“»</li><li>Нажми «Добавить»</li></ol><p style="margin:0 0 12px;color:#6c6c72;font-size:14px">Если такого пункта нет, открой эту страницу в Safari.</p>';
    const b = document.createElement("button");
    b.textContent = "Понятно";
    b.style.cssText = "display:block;width:100%;min-height:46px;border:0;border-radius:12px;background:#0066d6;color:#fff;font:600 16px -apple-system,system-ui,sans-serif";
    b.onclick = () => d.remove();
    d.append(b);
    for (const t of ["pointerdown", "touchstart", "click", "keydown"]) d.addEventListener(t, e => e.stopPropagation());
    document.body.append(d);
  };
  document.body ? show() : addEventListener("DOMContentLoaded", show);
}
