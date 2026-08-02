// ==========================================================
// 1. NAV: mobile toggle, active link on scroll, back-to-top
// ==========================================================
const navToggle = document.getElementById("navToggle");
const siteNav = document.getElementById("siteNav");

if(navToggle && siteNav){
    navToggle.addEventListener("click", () => {
        const isOpen = siteNav.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    siteNav.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            siteNav.classList.remove("open");
            navToggle.setAttribute("aria-expanded", "false");
        });
    });
}

const topBtn = document.getElementById("topBtn");
if(topBtn){
    topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

const sections = document.querySelectorAll("section[id]");
const navLinks = document.querySelectorAll("#siteNav a");

window.addEventListener("scroll", () => {
    if(topBtn){
        topBtn.style.display = window.scrollY > 400 ? "block" : "none";
    }

    let current = "";
    sections.forEach(section => {
        const top = section.offsetTop - 140;
        if(window.scrollY >= top){ current = section.id; }
    });

    navLinks.forEach(link => {
        link.classList.toggle("active", link.getAttribute("href") === "#" + current);
    });
});

// ==========================================================
// 2. SUBTLE REVEAL-ON-SCROLL (fade + rise once, no repeat)
// ==========================================================
const revealEls = document.querySelectorAll(".reveal-up");
if("IntersectionObserver" in window && revealEls.length){
    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if(entry.isIntersecting){
                entry.target.classList.add("in-view");
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    function startRevealObservers(){
        revealEls.forEach(el => revealObserver.observe(el));
    }

    // The intro's control script is a <script type="module">, which always
    // runs *after* this plain script regardless of source order — so we
    // can't reliably check document.body's classList here yet. Always wait
    // for the explicit signal instead.
    document.addEventListener("gew:siteVisible", startRevealObservers, { once: true });
} else {
    revealEls.forEach(el => el.classList.add("in-view"));
}

// ==========================================================
// 3. ANIMATED COUNTERS
// ==========================================================
const counters = document.querySelectorAll(".counter");
if(counters.length){
    const counterObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if(!entry.isIntersecting) return;
            const counter = entry.target;
            counterObserver.unobserve(counter);

            const target = +counter.getAttribute("data-target");
            const duration = 1400;
            const start = performance.now();

            function tick(now){
                const progress = Math.min((now - start) / duration, 1);
                const value = Math.floor(progress * target);
                counter.innerText = value + "+";
                if(progress < 1){ requestAnimationFrame(tick); }
                else { counter.innerText = target + "+"; }
            }
            requestAnimationFrame(tick);
        });
    }, { threshold: 0.5 });

    function startCounterObservers(){
        counters.forEach(counter => counterObserver.observe(counter));
    }

    // Same reasoning as the reveal observer above: the intro's <script
    // type="module"> always runs after this script, so wait for its
    // explicit signal rather than checking body's classList here.
    document.addEventListener("gew:siteVisible", startCounterObservers, { once: true });
}

// ==========================================================
// 4. QUOTE FORM -> WHATSAPP
// ==========================================================
const form = document.getElementById("quoteForm");

if(form){
    form.addEventListener("submit", function(e){
        e.preventDefault();

        if(!form.checkValidity()){
            form.reportValidity();
            return;
        }

        const name = document.getElementById("name").value;
        const phone = document.getElementById("phone").value;
        const address = document.getElementById("address").value;
        const city = document.getElementById("city").value;
        const service = document.getElementById("service").value;
        const message = document.getElementById("message").value;
        const capacity = document.getElementById("capacity").value;

        const whatsappMessage =
`📩 *Goel Electric Work Lead*
-------------------------
👤 Name: ${name}
📞 Phone: ${phone}
🏠 Address: ${address}
🏙 City: ${city}
⚡ Service: ${service}
🔋 Capacity: ${capacity || "Not mentioned"}
💬 Message: ${message}

👉 Please contact customer ASAP.`;

        const url = "https://wa.me/919927051646?text=" + encodeURIComponent(whatsappMessage);

        const overlay = document.createElement("div");
        overlay.className = "gew-overlay";
        overlay.innerHTML = `
            <div class="gew-modal">
                <div class="gew-modal-icon">✅</div>
                <h2>Thank You!</h2>
                <p>🙏🏼 Shukriya! Aapki details mil gayi hain.<br>
                   <b>Goel Electric Work</b> jald hi aapse contact karega.</p>
                <button id="continueBtn" type="button">Continue to WhatsApp</button>
            </div>
        `;

        document.body.appendChild(overlay);
        form.reset();

        document.getElementById("continueBtn").onclick = function(){
            overlay.remove();
            window.open(url, "_blank", "noopener,noreferrer");
        };
    });
}

// ==========================================================
// 5. COPY PHONE / EMAIL TO CLIPBOARD
// ==========================================================
document.querySelectorAll(".copy-item").forEach(item => {
    const copyText = item.getAttribute("data-copy") || "";
    const type = item.getAttribute("data-type") || "contact";

    item.addEventListener("click", async () => {
        try {
            if(navigator.clipboard && navigator.clipboard.writeText){
                await navigator.clipboard.writeText(copyText);
                showToast(type === "email" ? "Email copied to clipboard." : "Phone number copied to clipboard.");
            }
        } catch (error) {
            showToast("Could not copy — please try again.");
        }
    });
});

function showToast(message){
    const toast = document.createElement("div");
    toast.className = "gew-toast";
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 2200);
}

// ==========================================================
// 6. GET DIRECTIONS
// ==========================================================
const directionsBtn = document.getElementById("directionsBtn");
if(directionsBtn){
    directionsBtn.addEventListener("click", () => {
        const address = "Goel Electric Work, Bisauli Gate, Chandausi, Sambhal, Uttar Pradesh";
        const url = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address);
        window.open(url, "_blank", "noopener,noreferrer");
    });
}

