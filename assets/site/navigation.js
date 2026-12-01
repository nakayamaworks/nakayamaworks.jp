(() => {
  "use strict";

  document.querySelectorAll(".mobile-menu").forEach(menu => {
    const summary = menu.querySelector("summary");
    const label = summary.querySelector(".menu-label");
    const syncLabel = () => {
      label.textContent = menu.open ? "閉じる" : "メニュー";
      summary.setAttribute("aria-label", menu.open ? "メニューを閉じる" : "メニューを開く");
    };
    const close = () => {
      menu.open = false;
      syncLabel();
    };

    menu.addEventListener("toggle", syncLabel);
    menu.querySelectorAll("nav a").forEach(link => link.addEventListener("click", close));
    document.addEventListener("pointerdown", event => {
      if (menu.open && !menu.contains(event.target)) close();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && menu.open) {
        close();
        summary.focus();
        event.preventDefault();
      }
    });
    window.matchMedia("(min-width: 761px)").addEventListener("change", event => {
      if (event.matches) close();
    });
    syncLabel();
  });
})();
