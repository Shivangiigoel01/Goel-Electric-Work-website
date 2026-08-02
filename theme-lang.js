/* ==========================================================================
   GOEL ELECTRIC WORK — Theme (light/dark) + Language (English/Hindi) toggles
   --------------------------------------------------------------------------
   - Applies saved preferences immediately (before the rest of the page
     paints) so there's no flash of the wrong theme/language on reload.
   - Both toggle buttons live in the header, always visible on mobile and
     desktop (not hidden inside the collapsible nav menu).
   - Language works by reading data-hi / data-hi-html / data-hi-placeholder
     attributes already present on translatable elements. The original
     English/Hinglish text already sitting in the DOM is captured once and
     reused as the "English" side of the toggle — no separate data-en
     attributes needed in the HTML.
   ========================================================================== */

(function(){
    const THEME_KEY = "gew_theme";       // 'light' | 'dark'
    const LANG_KEY = "gew_lang";         // 'en' | 'hi'

    /* ---------------------------- THEME ---------------------------- */

    function getSavedTheme(){
        try { return localStorage.getItem(THEME_KEY); } catch(e) { return null; }
    }
    function saveTheme(theme){
        try { localStorage.setItem(THEME_KEY, theme); } catch(e) { /* ignore */ }
    }
    function applyTheme(theme){
        document.body.classList.toggle("dark-mode", theme === "dark");
        const btn = document.getElementById("themeToggle");
        if(btn){
            btn.setAttribute("aria-pressed", String(theme === "dark"));
            btn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
            btn.innerHTML = theme === "dark"
                ? '<i class="fa-solid fa-sun"></i>'
                : '<i class="fa-solid fa-moon"></i>';
        }
        saveTheme(theme);
    }

    // Apply saved theme as early as possible (this script runs right at the
    // top of <body>, before most content has painted) to avoid a flash.
    const savedTheme = getSavedTheme() || "light";
    document.body.classList.toggle("dark-mode", savedTheme === "dark");

    /* --------------------------- LANGUAGE --------------------------- */

    function getSavedLang(){
        try { return localStorage.getItem(LANG_KEY); } catch(e) { return null; }
    }
    function saveLang(lang){
        try { localStorage.setItem(LANG_KEY, lang); } catch(e) { /* ignore */ }
    }

    function captureOriginals(){
        document.querySelectorAll("[data-hi]").forEach(el => {
            if(el.dataset.en === undefined) el.dataset.en = el.textContent;
        });
        document.querySelectorAll("[data-hi-html]").forEach(el => {
            if(el.dataset.enHtml === undefined) el.dataset.enHtml = el.innerHTML;
        });
        document.querySelectorAll("[data-hi-placeholder]").forEach(el => {
            if(el.dataset.enPlaceholder === undefined) el.dataset.enPlaceholder = el.getAttribute("placeholder") || "";
        });
    }

    function applyLanguage(lang){
        document.querySelectorAll("[data-hi]").forEach(el => {
            el.textContent = lang === "hi" ? el.dataset.hi : el.dataset.en;
        });
        document.querySelectorAll("[data-hi-html]").forEach(el => {
            el.innerHTML = lang === "hi" ? el.dataset.hiHtml : el.dataset.enHtml;
        });
        document.querySelectorAll("[data-hi-placeholder]").forEach(el => {
            el.setAttribute("placeholder", lang === "hi" ? el.dataset.hiPlaceholder : el.dataset.enPlaceholder);
        });

        document.documentElement.setAttribute("lang", lang === "hi" ? "hi" : "en");
        document.body.classList.toggle("lang-hi", lang === "hi");

        const btn = document.getElementById("langToggle");
        if(btn){
            btn.setAttribute("aria-pressed", String(lang === "hi"));
            btn.classList.toggle("active", lang === "hi");
        }
        saveLang(lang);
    }

    /* --------------------------- WIRE UP --------------------------- */

    function init(){
        captureOriginals();

        const savedLang = getSavedLang() || "en";
        applyLanguage(savedLang);
        applyTheme(savedTheme); // re-apply now that the button exists, to set its icon/label

        const themeBtn = document.getElementById("themeToggle");
        if(themeBtn){
            themeBtn.addEventListener("click", () => {
                const next = document.body.classList.contains("dark-mode") ? "light" : "dark";
                applyTheme(next);
            });
        }

        const langBtn = document.getElementById("langToggle");
        if(langBtn){
            langBtn.addEventListener("click", () => {
                const next = document.body.classList.contains("lang-hi") ? "en" : "hi";
                applyLanguage(next);
            });
        }
    }

    if(document.readyState === "loading"){
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
