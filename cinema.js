/* ==========================================================================
   GOEL ELECTRIC WORK — VIDEO INTRO
   Plays the brand intro video (media/goel-intro.mp4) full-screen at normal
   speed. When it finishes, the "GOEL ELECTRIC WORK" logo card fades in on
   top of the closing frame and holds for a few seconds so it's easy to
   read, then the whole intro cross-fades into the website.
   Falls back straight to the site if "reduce motion" is on, or if the
   video fails to load/play for any reason.
   ========================================================================== */

const HOLD_SECONDS = 3;     // how long the "GOEL ELECTRIC WORK" card stays up
const FADE_SECONDS = 0.9;   // cross-fade into the website

const cinema = document.getElementById("cinema");
const video = document.getElementById("cinema-video");
const loadingEl = document.getElementById("cinema-loading");
const skipBtn = document.getElementById("skipIntro");
const soundBtn = document.getElementById("soundToggle");
const logoOverlay = document.getElementById("logoOverlay");

function skipStraightToSite(){
    if(!cinema) return;
    cinema.remove();
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if(!cinema || !video){
    // markup missing — site was visible from the start
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
} else if(reduceMotion){
    skipStraightToSite();
} else {
    document.body.classList.add("intro-active");
}

let introEnded = false;
function endIntro(){
    if(introEnded) return;
    introEnded = true;
    clearTimeout(safetyTimer);
    document.body.classList.remove("intro-active");
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
    if(cinema){
        cinema.classList.add("fade-out");
        setTimeout(() => cinema.remove(), FADE_SECONDS * 1000 + 100);
    }
}

// Hard safety net: never let visitors get stuck behind the intro, even if
// the video never fires the events we're expecting (slow network, codec
// issue on some odd device, etc).
const safetyTimer = setTimeout(() => {
    if(document.body.classList.contains("intro-active")) endIntro();
}, 18000);

if(video && cinema && !reduceMotion){

    // Always play at normal speed — never sped up.
    video.playbackRate = 1;

    if(loadingEl){
        video.addEventListener("loadeddata", () => { loadingEl.style.display = "none"; }, { once:true });
    }

    // If the video can't play at all, don't block the site behind it.
    video.addEventListener("error", () => endIntro());

    // Video visually ends — bring in the "GOEL ELECTRIC WORK" card over
    // the closing frame, hold it so it's easy to read, then fade to site.
    video.addEventListener("ended", () => {
        if(logoOverlay) logoOverlay.classList.add("show");
        setTimeout(endIntro, HOLD_SECONDS * 1000);
    });

    // Try to play WITH sound first (works if the browser already trusts
    // this page, e.g. a returning visitor). Browsers routinely block this
    // on a fresh visit — that's expected, not an error — so fall back to
    // a silent autoplay and let the visitor opt in with a tap.
    video.muted = false;
    const playAttempt = video.play();
    if(playAttempt && typeof playAttempt.catch === "function"){
        playAttempt.catch(() => {
            video.muted = true;
            video.play().catch(() => endIntro());
        });
    }

    function syncSoundUI(){
        const isPlaying = !video.muted && !video.paused;
        if(soundBtn){
            soundBtn.setAttribute("aria-pressed", String(!isPlaying));
            soundBtn.innerHTML = isPlaying
                ? '<i class="fa-solid fa-volume-high"></i>'
                : '<i class="fa-solid fa-volume-xmark"></i>';
            soundBtn.classList.toggle("needs-tap", !isPlaying && !introEnded);
        }
    }
    syncSoundUI();
    video.addEventListener("volumechange", syncSoundUI);
    video.addEventListener("play", syncSoundUI);

    if(soundBtn){
        soundBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            video.muted = !video.muted;
            if(!video.muted) video.play().catch(() => {});
            syncSoundUI();
        });
    }

    // A tap anywhere else on the page also unlocks sound — matches how
    // browsers only allow audio after a user gesture.
    ["pointerdown", "touchstart", "click", "keydown"].forEach(evt => {
        window.addEventListener(evt, () => {
            if(!introEnded && video.muted){
                video.muted = false;
                video.play().catch(() => {});
                syncSoundUI();
            }
        }, { passive:true, capture:true });
    });
}

if(skipBtn){
    skipBtn.addEventListener("click", endIntro);
}
