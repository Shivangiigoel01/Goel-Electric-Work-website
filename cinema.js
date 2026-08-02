/* ==========================================================================
   GOEL ELECTRIC WORK — CINEMATIC 3D INTRO
   A one-time, ~9s short film rendered with Three.js: a golden sunrise over
   hills, a slow cinematic approach to a modern home, a clearly readable
   energy chain — Sunlight -> Solar Panels -> Inverter -> Battery ->
   Stabilizer -> House — lights switching on, a ceiling fan spinning, a
   patient pull-back reveal, and an elegant logo card-out into the website.
   Runs once per browser (localStorage flag). Falls back gracefully to the
   site with no intro if WebGL is unavailable, reduced motion is requested,
   or anything fails to load in time.
   ========================================================================== */

const INTRO_KEY = "gew_intro_seen_v3";
const TOTAL_SECONDS = 13.2;     // active cinematic duration before fade-out
const FADE_SECONDS = 0.9;       // cross-fade into the website

const cinema = document.getElementById("cinema");
const canvas = document.getElementById("cinema-canvas");
const loadingEl = document.getElementById("cinema-loading");
const skipBtn = document.getElementById("skipIntro");
const soundBtn = document.getElementById("soundToggle");
const logoOverlay = document.getElementById("logoOverlay");

function hasSeenIntro(){
    try { return localStorage.getItem(INTRO_KEY) === "true"; }
    catch (e) { return false; }
}

function markIntroSeen(){
    try { localStorage.setItem(INTRO_KEY, "true"); } catch (e) { /* ignore */ }
}

function supportsWebGL(){
    try {
        const c = document.createElement("canvas");
        return !!(window.WebGLRenderingContext &&
            (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
}

function skipStraightToSite(){
    if(!cinema) return;
    markIntroSeen();
    cinema.remove();
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if(!cinema || !canvas){
    // markup missing — site was visible from the start
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
} else if(reduceMotion || !supportsWebGL()){
    skipStraightToSite();
} else {
    document.body.classList.add("intro-active");
    runCinematic().catch(err => {
        console.error("Cinematic intro failed, showing site directly:", err);
        endIntro();
    });
}

// Hard safety net: never let visitors get stuck behind the intro.
const safetyTimer = setTimeout(() => {
    if(document.body.classList.contains("intro-active")) endIntro();
}, 17000);

let introEnded = false;
function endIntro(){
    if(introEnded) return;
    introEnded = true;
    clearTimeout(safetyTimer);
    markIntroSeen();
    document.body.classList.remove("intro-active");
    document.dispatchEvent(new CustomEvent("gew:siteVisible"));
    if(window.GEWAudio){
        window.GEWAudio.stopPad(1.1);
        window.GEWAudio.chime(0.07);
    }
    if(cinema){
        cinema.classList.add("fade-out");
        setTimeout(() => cinema.remove(), FADE_SECONDS * 1000 + 100);
    }
}

if(skipBtn){
    skipBtn.addEventListener("click", endIntro);
}

if(soundBtn && window.GEWAudio){
    const audioEngine = window.GEWAudio;
    audioEngine.armAutoResume();
    const ctx0 = audioEngine.ensureContext();

    // Keep the button's icon + "Tap for sound" hint in sync with what's
    // actually true: sound is only really playing once the AudioContext
    // has been unlocked by a gesture AND isn't manually muted.
    function syncSoundUI(){
        const ctx = audioEngine.ctx;
        const isPlaying = ctx && ctx.state === "running" && !audioEngine.muted;
        soundBtn.setAttribute("aria-pressed", String(!isPlaying));
        soundBtn.innerHTML = isPlaying
            ? '<i class="fa-solid fa-volume-high"></i>'
            : '<i class="fa-solid fa-volume-xmark"></i>';
        soundBtn.classList.toggle("needs-tap", !isPlaying && !introEnded);
    }
    syncSoundUI();
    if(ctx0){ ctx0.addEventListener("statechange", syncSoundUI); }

    soundBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const ctx = audioEngine.ensureContext();
        if(ctx && ctx.state !== "running"){
            // First-ever tap: this *is* the unlock. Just start it — do not
            // treat it as a mute toggle (that was the bug: tapping used to
            // mute a track that hadn't even started yet, so it looked like
            // sound "turned off" and needed a second tap to come back).
            audioEngine.resume();
        } else {
            audioEngine.toggleMute();
        }
        syncSoundUI();
    });

    // A tap anywhere else on the page also unlocks audio — refresh the
    // button so it reflects that immediately, however sound got started.
    ["pointerdown", "touchstart", "click", "keydown"].forEach(evt => {
        window.addEventListener(evt, () => setTimeout(syncSoundUI, 60), { passive: true, capture: true });
    });
}

async function runCinematic(){
    const THREE = await import("three");
    const { EffectComposer } = await import("three/addons/postprocessing/EffectComposer.js");
    const { RenderPass } = await import("three/addons/postprocessing/RenderPass.js");
    const { UnrealBloomPass } = await import("three/addons/postprocessing/UnrealBloomPass.js");
    const { ShaderPass } = await import("three/addons/postprocessing/ShaderPass.js");
    const { BokehPass } = await import("three/addons/postprocessing/BokehPass.js");

    if(loadingEl) loadingEl.style.display = "none";

    // Phones have much weaker GPUs than laptops — the depth-of-field pass in
    // particular is expensive and was the main cause of choppy, half-loaded
    // playback and blocky pixelation on mobile. Detect it once and trim the
    // render pipeline instead of running the full desktop-grade effect chain.
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || Math.min(window.innerWidth, window.innerHeight) < 620;

    /* ---------------------------------------------------------------- */
    /* Renderer / Scene / Camera                                        */
    /* ---------------------------------------------------------------- */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 2 : 1.6));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const fogColor = new THREE.Color(0x0a1830);
    scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.0026);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 3000);

    /* ---------------------------------------------------------------- */
    /* Sky dome (gradient shader) — deep pre-dawn to warm golden sunrise */
    /* ---------------------------------------------------------------- */
    const skyUniforms = {
        topColor: { value: new THREE.Color(0x02040c) },
        bottomColor: { value: new THREE.Color(0x02040c) },
        offset: { value: 60 },
        exponent: { value: 0.62 }
    };
    const skyGeo = new THREE.SphereGeometry(1800, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        fog: false,
        vertexShader: `
            varying vec3 vWorldPosition;
            void main(){
                vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                vWorldPosition = worldPosition.xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            uniform float offset;
            uniform float exponent;
            varying vec3 vWorldPosition;
            void main(){
                float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
                gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
            }
        `
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Sun disc + soft halo (two layered sprites read nicely with bloom)
    const sunTexture = makeRadialTexture(THREE, "#fffaf0", "#ffdf9e", "#f5a623");
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sunTexture, color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sunSprite.scale.set(300, 300, 1);
    sunSprite.position.set(40, -60, -650);
    scene.add(sunSprite);

    const haloTexture = makeRadialTexture(THREE, "#ffe9c2", "#f5a623", "#c9631a");
    const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTexture, color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sunHalo.scale.set(760, 760, 1);
    sunHalo.position.copy(sunSprite.position);
    scene.add(sunHalo);

    // Soft drifting clouds — the sky reads as empty/flat without them, so a
    // handful of layered blobs go a long way toward a lived-in atmosphere
    const cloudTexture = makeRadialTexture(THREE, "rgba(255,255,255,0.95)", "rgba(255,255,255,0.55)", "rgba(255,255,255,0)");
    const cloudGroup = new THREE.Group();
    const cloudLayout = [
        { x: -220, y: 190, z: -520, s: 220, speed: 1.0 },
        { x: 60,   y: 230, z: -600, s: 300, speed: 0.7 },
        { x: 280,  y: 170, z: -480, s: 180, speed: 1.3 },
        { x: -100, y: 260, z: -700, s: 260, speed: 0.5 },
        { x: 180,  y: 300, z: -650, s: 200, speed: 0.9 }
    ];
    cloudLayout.forEach(c => {
        const cloud = new THREE.Sprite(new THREE.SpriteMaterial({
            map: cloudTexture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false
        }));
        cloud.position.set(c.x, c.y, c.z);
        cloud.scale.set(c.s, c.s * 0.42, 1);
        cloud.userData.baseX = c.x;
        cloud.userData.speed = c.speed;
        cloudGroup.add(cloud);
    });
    scene.add(cloudGroup);

    // Warm key light standing in for the sun — casts the long morning shadows
    const sunLight = new THREE.DirectionalLight(0xffd9a0, 0);
    sunLight.position.set(40, -60, -600);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 900;
    sunLight.shadow.camera.left = -120;
    sunLight.shadow.camera.right = 120;
    sunLight.shadow.camera.top = 120;
    sunLight.shadow.camera.bottom = -120;
    sunLight.shadow.bias = -0.0008;
    sunLight.shadow.radius = 3;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Cool ambient fill so shadow sides don't crush to pure black
    const hemi = new THREE.HemisphereLight(0x2a3f66, 0x05070d, 0.28);
    scene.add(hemi);

    // Soft rim/fill that warms up alongside the sunrise for a premium look
    const rimLight = new THREE.PointLight(0xffb066, 0, 220, 2);
    rimLight.position.set(-40, 40, 60);
    scene.add(rimLight);

    /* ---------------------------------------------------------------- */
    /* One-time PMREM environment so metal/glass surfaces pick up soft   */
    /* reflections of the sky instead of looking flat.                  */
    /* ---------------------------------------------------------------- */
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8), skyMat.clone());
    envSky.material.uniforms = {
        topColor: { value: new THREE.Color(0x274b8f) },
        bottomColor: { value: new THREE.Color(0xf5a623) },
        offset: { value: 10 },
        exponent: { value: 0.6 }
    };
    envScene.add(envSky);
    const envTarget = pmremGenerator.fromScene(envScene, 0.06);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    /* ---------------------------------------------------------------- */
    /* Mountains (silhouette ridges)                                    */
    /* ---------------------------------------------------------------- */
    function makeRidge(z, height, color, seed){
        const halfWidth = 1400;
        const segments = 26;
        const shape = new THREE.Shape();
        shape.moveTo(-halfWidth, -50);
        for(let i = 0; i <= segments; i++){
            const x = -halfWidth + (i / segments) * halfWidth * 2;
            const n = Math.sin(i * 0.9 + seed) * 0.5 + Math.sin(i * 0.37 + seed * 2.0) * 0.5;
            const y = height * 0.5 + n * height * 0.5;
            shape.lineTo(x, y);
        }
        shape.lineTo(halfWidth, -50);
        shape.closePath();
        const geo = new THREE.ShapeGeometry(shape);
        const mat = new THREE.MeshBasicMaterial({ color, fog: true });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.z = z;
        return mesh;
    }
    const ridgeFar = makeRidge(-820, 220, 0x14203e, 1.4);
    const ridgeMid = makeRidge(-560, 170, 0x101a34, 3.1);
    const ridgeNear = makeRidge(-320, 120, 0x0c1526, 5.7);
    scene.add(ridgeFar, ridgeMid, ridgeNear);

    /* ---------------------------------------------------------------- */
    /* Ground                                                            */
    /* ---------------------------------------------------------------- */
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x101f34, roughness: 0.95, metalness: 0.0 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);

    /* ---------------------------------------------------------------- */
    /* House                                                             */
    /* ---------------------------------------------------------------- */
    const house = new THREE.Group();
    scene.add(house);

    // warm terracotta walls with a cream accent band — a colourful, lived-in
    // Indian home rather than a flat neutral box
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe8a36b, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(44, 22, 30), wallMat);
    body.position.y = 11;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // cream accent band wrapping the upper wall for contrast
    const accentBandMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.8, metalness: 0.02 });
    const accentBand = new THREE.Mesh(new THREE.BoxGeometry(44.4, 2.4, 30.4), accentBandMat);
    accentBand.position.y = 19.6;
    accentBand.castShadow = true;
    accentBand.receiveShadow = true;
    house.add(accentBand);

    // slim plinth band for a touch more architectural detail — deep teal so
    // the palette reads as intentional, not just brown-on-brown
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1d6e6a, roughness: 0.9 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(44.6, 1.6, 30.6), plinthMat);
    plinth.position.y = 0.8;
    plinth.receiveShadow = true;
    house.add(plinth);

    // hip-style roof via extruded triangle — brick-red tiles instead of navy
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-26, 0);
    roofShape.lineTo(26, 0);
    roofShape.lineTo(0, 15);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 32, bevelEnabled: false });
    roofGeo.translate(0, 0, -16);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x9c3b2e, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.6 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 22;
    roof.castShadow = true;
    roof.receiveShadow = true;
    house.add(roof);

    // small colourful garden — bushes + flower pots along the front, so the
    // ground plane isn't bare and the whole scene feels alive
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f8f4e, roughness: 0.9 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb5502a, roughness: 0.85 });
    const flowerColors = [0xe8455c, 0xf5c518, 0xf5a623, 0xe86bb0];
    const gardenX = [-40, -34, 30, 36];
    gardenX.forEach((gx, i) => {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), bushMat);
        bush.position.set(gx, 2.2, 17);
        bush.scale.y = 0.8;
        bush.castShadow = true;
        bush.receiveShadow = true;
        house.add(bush);

        const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.8, 1.6, 10), potMat);
        pot.position.set(gx + 3.4, 0.8, 17.5);
        pot.castShadow = true;
        house.add(pot);

        const flowerMat = new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.7, emissive: flowerColors[i % flowerColors.length], emissiveIntensity: 0.05 });
        const flower = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), flowerMat);
        flower.position.set(gx + 3.4, 2.1, 17.5);
        house.add(flower);
    });

    // porch overhang + fan
    const porchMat = new THREE.MeshStandardMaterial({ color: 0x1d6e6a, roughness: 0.55 });
    const porch = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 10), porchMat);
    porch.position.set(0, 12, 19);
    porch.castShadow = true;
    porch.receiveShadow = true;
    house.add(porch);

    const porchPostMat = new THREE.MeshStandardMaterial({ color: 0xe8ddc4, roughness: 0.7 });
    [[-9, 22.5], [9, 22.5]].forEach(([x, z]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 11.4, 10), porchPostMat);
        post.position.set(x, 6, z);
        post.castShadow = true;
        house.add(post);
    });

    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 11, 17);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0x2a3958, metalness: 0.4, roughness: 0.4 }));
    fanGroup.add(fanHub);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2d5ac, roughness: 0.45, metalness: 0.1 });
    for(let i = 0; i < 3; i++){
        const blade = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.15, 1.1), bladeMat);
        blade.position.x = 3.2;
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / 3) * Math.PI * 2;
        pivot.add(blade);
        fanGroup.add(pivot);
    }
    house.add(fanGroup);

    // door
    const door = new THREE.Mesh(new THREE.BoxGeometry(6, 11, 0.6), new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6, metalness: 0.05 }));
    door.position.set(0, 5.5, 15.4);
    door.castShadow = true;
    house.add(door);
    const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd7b262, metalness: 0.8, roughness: 0.25, envMapIntensity: 1 }));
    doorHandle.position.set(2.2, 5.5, 15.75);
    house.add(doorHandle);

    // windows (emissive, turn on later) with a slim frame for realism
    const windowGeo = new THREE.BoxGeometry(6.5, 6, 0.4);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd8cba0, roughness: 0.6 });
    const windowDefs = [
        [-14, 13, 15.4], [14, 13, 15.4],
        [-22.3, 13, 4], [-22.3, 13, -4],
        [22.3, 13, 4], [22.3, 13, -4]
    ];
    const windows = windowDefs.map(([x, y, z]) => {
        const mat = new THREE.MeshStandardMaterial({
            color: 0x0a1830, emissive: 0xffd08a, emissiveIntensity: 0, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.5
        });
        const w = new THREE.Mesh(windowGeo, mat);
        w.position.set(x, y, z);
        if(Math.abs(x) > 20) w.rotation.y = Math.PI / 2;
        house.add(w);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(7.1, 6.6, 0.25), frameMat);
        frame.position.copy(w.position);
        frame.rotation.copy(w.rotation);
        frame.position.z += Math.abs(x) > 20 ? 0 : -0.05;
        house.add(frame);
        return w;
    });

    // interior warm light (bleeds onto porch/ground once "on")
    const interiorLight = new THREE.PointLight(0xffb066, 0, 60, 2);
    interiorLight.position.set(0, 12, 6);
    house.add(interiorLight);

    // soft contact shadow (fake AO) under the house, on top of real shadows
    const blob = new THREE.Mesh(
        new THREE.CircleGeometry(34, 24),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.06;
    house.add(blob);

    /* ---------------------------------------------------------------- */
    /* Solar panels on the roof — grid lines + subtle frame for detail   */
    /* ---------------------------------------------------------------- */
    const panelGroup = new THREE.Group();
    const panelMat = new THREE.MeshStandardMaterial({
        color: 0x13233f, metalness: 0.7, roughness: 0.22,
        emissive: 0x2e7be0, emissiveIntensity: 0, envMapIntensity: 1.1
    });
    const panelFrameMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.6, roughness: 0.35, envMapIntensity: 0.8 });
    const panelGeo = new THREE.BoxGeometry(5.6, 0.22, 4.2);
    const panelFrameGeo = new THREE.BoxGeometry(5.8, 0.1, 4.4);
    const cellLineMat = new THREE.LineBasicMaterial({ color: 0x0a1830, transparent: true, opacity: 0.5 });
    for(let row = 0; row < 2; row++){
        for(let col = 0; col < 3; col++){
            const p = new THREE.Mesh(panelGeo, panelMat);
            p.position.set(-6.4 + col * 6.4, 0, -4.6 + row * 4.6);
            p.castShadow = true;
            p.receiveShadow = true;
            panelGroup.add(p);

            const frame = new THREE.Mesh(panelFrameGeo, panelFrameMat);
            frame.position.set(p.position.x, -0.02, p.position.z);
            panelGroup.add(frame);

            // three simple cell-division lines per panel for a manufactured look
            for(let g = -1; g <= 1; g++){
                const pts = [
                    new THREE.Vector3(p.position.x + g * 1.75, 0.12, p.position.z - 2.05),
                    new THREE.Vector3(p.position.x + g * 1.75, 0.12, p.position.z + 2.05)
                ];
                const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
                panelGroup.add(new THREE.Line(lineGeo, cellLineMat));
            }
        }
    }
    panelGroup.rotation.z = THREE.MathUtils.degToRad(-30);
    panelGroup.position.set(13, 29.2, 0);
    house.add(panelGroup);

    /* ---------------------------------------------------------------- */
    /* Energy chain: Sunlight -> Panels -> Inverter -> Battery ->        */
    /* Stabilizer -> House. One continuous, colour-coded cable so the    */
    /* chain reads clearly at a glance.                                  */
    /* ---------------------------------------------------------------- */
    const panelSourcePoint = new THREE.Vector3(12, 28, 0);
    const inverterPos = new THREE.Vector3(-24, 8, 21);
    const batteryPos = new THREE.Vector3(-30, 5, 30);
    const stabilizerPos = new THREE.Vector3(-14, 4, 27);
    const houseEntryPos = new THREE.Vector3(-1, 2.5, 15.6);

    const curve = new THREE.CatmullRomCurve3([
        panelSourcePoint,
        new THREE.Vector3(-4, 18, 8),
        inverterPos,
        batteryPos,
        stabilizerPos,
        houseEntryPos
    ]);

    // Fractional position of each node along the cable, used to colour-code
    // each leg of the journey so the sequence is unmistakable.
    const NODE_U = { panel: 0.0, inverter: 0.34, battery: 0.58, stabilizer: 0.78, house: 1.0 };

    const tubeGeo = new THREE.TubeGeometry(curve, 140, 0.32, 8, false);
    const tubeMat = new THREE.ShaderMaterial({
        transparent: false,
        uniforms: {
            uProgress: { value: 0 },
            uSun: { value: new THREE.Color(0xffe9a8) },
            uInverter: { value: new THREE.Color(0xf5a623) },
            uBattery: { value: new THREE.Color(0x34d0b6) },
            uStabilizer: { value: new THREE.Color(0x4d8dff) },
            uHouse: { value: new THREE.Color(0xffd08a) }
        },
        vertexShader: `
            varying vec2 vUv;
            void main(){
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uProgress;
            uniform vec3 uSun;
            uniform vec3 uInverter;
            uniform vec3 uBattery;
            uniform vec3 uStabilizer;
            uniform vec3 uHouse;
            varying vec2 vUv;
            vec3 chainColor(float u){
                if(u < 0.34) return mix(uSun, uInverter, smoothstep(0.0, 0.34, u));
                if(u < 0.58) return mix(uInverter, uBattery, smoothstep(0.34, 0.58, u));
                if(u < 0.78) return mix(uBattery, uStabilizer, smoothstep(0.58, 0.78, u));
                return mix(uStabilizer, uHouse, smoothstep(0.78, 1.0, u));
            }
            void main(){
                if(vUv.x > uProgress) discard;
                float edge = smoothstep(uProgress - 0.05, uProgress, vUv.x);
                vec3 col = chainColor(vUv.x) * (1.0 + edge * 2.6);
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    house.add(tube);

    // traveling energy particle — the eye-catching "spark" riding the cable
    const particleTexture = makeRadialTexture(THREE, "#ffffff", "#ffd873", "#f5a623");
    const particle = new THREE.Sprite(new THREE.SpriteMaterial({
        map: particleTexture, color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
    }));
    particle.scale.set(3.0, 3.0, 1);
    house.add(particle);

    // broad additive sunbeam that visibly connects the sun to the panels —
    // the very first link in the chain, and the clearest "light falling on
    // the solar panel" beat in the whole intro
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const beamGeo = new THREE.CylinderGeometry(0.6, 9, 80, 12, 1, true);
    const sunbeam = new THREE.Mesh(beamGeo, beamMat);
    sunbeam.position.set(panelSourcePoint.x + 6, panelSourcePoint.y + 36, panelSourcePoint.z - 10);
    sunbeam.rotation.set(THREE.MathUtils.degToRad(18), 0, THREE.MathUtils.degToRad(-8));
    house.add(sunbeam);

    // a slimmer, brighter core beam layered inside the broad one for a
    // crisp sunray look, plus a warm pool of light where it lands on the roof
    const beamCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfff6d9, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const beamCoreGeo = new THREE.CylinderGeometry(0.2, 3, 80, 10, 1, true);
    const sunbeamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
    sunbeamCore.position.copy(sunbeam.position);
    sunbeamCore.rotation.copy(sunbeam.rotation);
    house.add(sunbeamCore);

    const beamPoolMat = new THREE.MeshBasicMaterial({
        map: particleTexture, color: 0xffd873, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
    });
    const sunbeamPool = new THREE.Sprite(beamPoolMat);
    sunbeamPool.position.set(panelSourcePoint.x, panelSourcePoint.y + 1.5, panelSourcePoint.z);
    sunbeamPool.scale.set(16, 16, 1);
    house.add(sunbeamPool);

    function makeNode(color, label){
        const mat = new THREE.MeshStandardMaterial({
            color: 0x30467a, emissive: color, emissiveIntensity: 0.16, roughness: 0.32, metalness: 0.45, envMapIntensity: 0.9
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.4, 4.4), mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return { mat, mesh, label };
    }

    const inverterNode = makeNode(0xf5a623, "inverter");
    inverterNode.mesh.position.copy(inverterPos);
    house.add(inverterNode.mesh);
    // small display strip on the inverter face that lights up with it
    const inverterScreenMat = new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0xf5a623, emissiveIntensity: 0, roughness: 0.3 });
    const inverterScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), inverterScreenMat);
    inverterScreen.position.set(inverterPos.x, inverterPos.y + 0.6, inverterPos.z + 1.71);
    house.add(inverterScreen);

    const batteryNode = makeNode(0x34d0b6, "battery");
    batteryNode.mesh.geometry = new THREE.CylinderGeometry(2.3, 2.3, 5.6, 16);
    batteryNode.mesh.position.copy(batteryPos);
    house.add(batteryNode.mesh);
    const batteryCap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x2a3958, metalness: 0.6, roughness: 0.3 }));
    batteryCap.position.set(batteryPos.x, batteryPos.y + 2.5, batteryPos.z);
    house.add(batteryCap);

    const stabilizerNode = makeNode(0x4d8dff, "stabilizer");
    stabilizerNode.mesh.geometry = new THREE.CylinderGeometry(2.8, 2.8, 3.0, 20);
    stabilizerNode.mesh.position.copy(stabilizerPos);
    house.add(stabilizerNode.mesh);
    const stabilizerDial = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x4d8dff, emissiveIntensity: 0, roughness: 0.3 }));
    stabilizerDial.position.set(stabilizerPos.x, stabilizerPos.y + 0.4, stabilizerPos.z + 2.21);
    house.add(stabilizerDial);

    const nodeGlows = [inverterNode, batteryNode, stabilizerNode];

    /* ---------------------------------------------------------------- */
    /* Gentle atmospheric dust motes — cheap Points system for depth     */
    /* ---------------------------------------------------------------- */
    const moteCount = 46;
    const motePositions = new Float32Array(moteCount * 3);
    for(let i = 0; i < moteCount; i++){
        motePositions[i * 3] = THREE.MathUtils.randFloatSpread(160);
        motePositions[i * 3 + 1] = THREE.MathUtils.randFloat(4, 60);
        motePositions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(160);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
        size: 1.1, color: 0xffe4b0, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, map: makeRadialTexture(THREE, "#fff6da", "#ffd873", "#f5a623")
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    /* ---------------------------------------------------------------- */
    /* Post-processing                                                  */
    /* ---------------------------------------------------------------- */
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight), isMobile ? 0.38 : 0.5, 0.55, 0.42
    );
    composer.addPass(bloomPass);

    // Depth-of-field is the single most expensive pass in this pipeline and
    // was the main reason the intro stuttered / never finished loading
    // smoothly on phones. Skip it on mobile; everything else (the sunbeam,
    // glow, colour grading) still reads fine without it at phone viewing
    // distances.
    const bokehPass = isMobile ? null : new BokehPass(scene, camera, {
        focus: 500, aperture: 0.00004, maxblur: 0.006,
        width: window.innerWidth, height: window.innerHeight
    });
    if(bokehPass) composer.addPass(bokehPass);

    const vignetteShader = {
        uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.5 } },
        vertexShader: `
            varying vec2 vUv;
            void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform float uStrength;
            varying vec2 vUv;
            void main(){
                vec4 texel = texture2D(tDiffuse, vUv);
                vec2 d = vUv - 0.5;
                float vig = 1.0 - dot(d, d) * uStrength;
                gl_FragColor = vec4(texel.rgb * vig, texel.a);
            }
        `
    };
    const vignettePass = new ShaderPass(vignetteShader);
    vignettePass.renderToScreen = true;
    composer.addPass(vignettePass);

    let lastW = window.innerWidth, lastH = window.innerHeight;
    let resizeRAF = null;
    function applyResize(){
        const w = window.innerWidth, h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
        if(typeof bloomPass.setSize === "function") bloomPass.setSize(w, h);
        if(bokehPass && typeof bokehPass.setSize === "function") bokehPass.setSize(w, h);
        lastW = w; lastH = h;
    }
    function resize(){
        // Mobile browsers fire resize events when the address bar
        // shows/hides on scroll — a pure height change under ~120px with no
        // width change isn't a real layout change and was causing a visible
        // jump/zoom mid-playback. Ignore those; still react to real
        // resizes (orientation change, actual window resize).
        const w = window.innerWidth, h = window.innerHeight;
        const widthChanged = w !== lastW;
        const heightChanged = Math.abs(h - lastH) > 120;
        if(!widthChanged && !heightChanged) return;
        if(resizeRAF) cancelAnimationFrame(resizeRAF);
        resizeRAF = requestAnimationFrame(applyResize);
    }
    applyResize();
    window.addEventListener("resize", resize);

    /* ---------------------------------------------------------------- */
    /* Timeline keyframes — patient, slower moves with holds so each     */
    /* beat has room to breathe. Total run time: 9.2s.                   */
    /* ---------------------------------------------------------------- */
    const camKeys = [
        { t: 0.0,  pos: new THREE.Vector3(0, 170, 700),   look: new THREE.Vector3(0, 95, -140), fov: 48 },
        { t: 1.5,  pos: new THREE.Vector3(4, 165, 690),   look: new THREE.Vector3(4, 92, -130), fov: 47 }, // patient hold as sun crests
        { t: 3.1,  pos: new THREE.Vector3(8, 100, 380),   look: new THREE.Vector3(6, 52, -40),  fov: 44 }, // slow push through golden light
        { t: 4.4,  pos: new THREE.Vector3(30, 38, 56),    look: new THREE.Vector3(13, 29, 0),   fov: 40 }, // arriving close on the roof / solar panels
        { t: 5.6,  pos: new THREE.Vector3(-6, 20, 45),    look: new THREE.Vector3(-25, 8, 25),  fov: 38 }, // close pass over inverter + battery
        { t: 6.8,  pos: new THREE.Vector3(-2, 14, 40),    look: new THREE.Vector3(-14, 5, 26),  fov: 38 }, // close pass over stabilizer -> house entry
        { t: 8.1,  pos: new THREE.Vector3(58, 30, 104),   look: new THREE.Vector3(0, 16, 0),    fov: 36 }, // patient pull-back reveal
        { t: 9.2,  pos: new THREE.Vector3(70, 33, 116),   look: new THREE.Vector3(0, 17, 0),    fov: 35 }  // final settle for logo card
    ];

    const skyKeys = [
        { t: 0.0, top: 0x02040c, bottom: 0x02040c },
        { t: 1.8, top: 0x0c1f4d, bottom: 0x4a2450 },
        { t: 3.4, top: 0x24478c, bottom: 0xf28a2e },
        { t: 5.6, top: 0x2a5aa8, bottom: 0xeab568 },
        { t: 7.4, top: 0x2a5fbb, bottom: 0xa8c2e0 },
        { t: 9.2, top: 0x2a5fbb, bottom: 0xa8c2e0 }
    ];

    function smootherstep(t0, t1, x){
        const u = THREE.MathUtils.clamp((x - t0) / (t1 - t0), 0, 1);
        return u * u * u * (u * (u * 6 - 15) + 10);
    }

    function sampleKeys(keys, sec, field, out, isColor){
        if(sec <= keys[0].t) return isColor ? out.set(keys[0][field]) : out.copy(keys[0][field]);
        for(let i = 0; i < keys.length - 1; i++){
            const a = keys[i], b = keys[i + 1];
            if(sec >= a.t && sec <= b.t){
                const u = smootherstep(a.t, b.t, sec);
                if(isColor){
                    const ca = new THREE.Color(a[field]), cb = new THREE.Color(b[field]);
                    return out.copy(ca).lerp(cb, u);
                }
                return out.copy(a[field]).lerp(b[field], u);
            }
        }
        const last = keys[keys.length - 1];
        return isColor ? out.set(last[field]) : out.copy(last[field]);
    }

    function sampleScalar(keys, sec, field){
        if(sec <= keys[0].t) return keys[0][field];
        for(let i = 0; i < keys.length - 1; i++){
            const a = keys[i], b = keys[i + 1];
            if(sec >= a.t && sec <= b.t){
                const u = smootherstep(a.t, b.t, sec);
                return THREE.MathUtils.lerp(a[field], b[field], u);
            }
        }
        return keys[keys.length - 1][field];
    }

    const tmpCamPos = new THREE.Vector3();
    const tmpCamLook = new THREE.Vector3();
    const tmpTop = new THREE.Color();
    const tmpBottom = new THREE.Color();

    function ease01(sec, start, end){
        return smootherstep(start, end, sec);
    }

    // rise-then-settle "activation" pulse used when energy reaches a node —
    // reads as a clear beat rather than a slow fade
    function activationPulse(sec, arriveAt){
        if(sec < arriveAt) return 0;
        const since = sec - arriveAt;
        const attack = smootherstep(0, 0.18, since);
        const settle = 1 - smootherstep(0.18, 0.7, since) * 0.45;
        return attack * settle;
    }

    let fanSpinning = false;
    const soundFired = { shimmer: false, inverter: false, battery: false, stabilizer: false, reveal: false, logo: false };
    let fanSpeed = 0;
    const swayNoise = { x: Math.random() * 100, y: Math.random() * 100 };

    function updateScene(sec, delta){
        // camera — keyframed path plus a very subtle handheld sway so the
        // shot never feels perfectly locked-off
        sampleKeys(camKeys, sec, "pos", tmpCamPos, false);
        sampleKeys(camKeys, sec, "look", tmpCamLook, false);
        const swayAmt = 0.35;
        const sway = pseudoNoise2(sec * 0.25 + swayNoise.x) * swayAmt;
        const swayV = pseudoNoise2(sec * 0.19 + swayNoise.y) * swayAmt * 0.6;
        camera.position.copy(tmpCamPos);
        camera.position.x += sway;
        camera.position.y += swayV;
        camera.lookAt(tmpCamLook);
        const baseFov = sampleScalar(camKeys, sec, "fov");
        // The keyframed FOVs were framed for a landscape/desktop aspect
        // (~16:9). A phone in portrait has a much narrower aspect, and since
        // THREE's fov is vertical, the same value crops the sides hard on
        // narrow screens — most noticeably right where the house needs to
        // sit behind the logo card. Widen the effective FOV as the aspect
        // ratio gets taller than that reference so the horizontal field of
        // view — and the house — stays roughly consistent on any screen.
        const REFERENCE_ASPECT = 16 / 9;
        const aspect = camera.aspect || REFERENCE_ASPECT;
        if(aspect < REFERENCE_ASPECT){
            const halfBase = THREE.MathUtils.degToRad(baseFov) / 2;
            const targetHalfHFov = Math.atan(Math.tan(halfBase) * REFERENCE_ASPECT);
            const compensatedHalfVFov = Math.atan(Math.tan(targetHalfHFov) / aspect);
            camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(compensatedHalfVFov) * 2, baseFov, 82);
        } else {
            camera.fov = baseFov;
        }
        camera.updateProjectionMatrix();

        // sky + sun
        sampleKeys(skyKeys, sec, "top", tmpTop, true);
        sampleKeys(skyKeys, sec, "bottom", tmpBottom, true);
        skyUniforms.topColor.value.copy(tmpTop);
        skyUniforms.bottomColor.value.copy(tmpBottom);
        scene.fog.color.copy(tmpBottom).lerp(tmpTop, 0.5);

        const sunRise = ease01(sec, 0.4, 3.0);
        sunSprite.position.y = -80 + sunRise * 330;
        sunHalo.position.copy(sunSprite.position);
        const sunOpacity = ease01(sec, 0.6, 2.2);
        sunSprite.material.opacity = sunOpacity;
        sunHalo.material.opacity = sunOpacity * 0.55;

        sunLight.position.y = sunSprite.position.y;
        sunLight.target.position.set(0, 12, 0);
        sunLight.target.updateMatrixWorld();
        const sunIntensity = ease01(sec, 0.8, 3.2);
        sunLight.intensity = sunIntensity * 2.6;
        // warm the light colour as the sun climbs: deep amber at the horizon,
        // soft golden-white once it's up
        sunLight.color.setHSL(0.09 - sunIntensity * 0.015, 0.75, 0.55 + sunIntensity * 0.15);
        hemi.intensity = 0.22 + ease01(sec, 1.0, 4.0) * 0.5;
        rimLight.intensity = ease01(sec, 1.2, 3.6) * 140;

        // atmosphere motes fade in with the golden hour, fade back for clarity
        // once the camera is close to the house
        motes.material.opacity = ease01(sec, 1.4, 3.2) * (1 - ease01(sec, 5.2, 7.2)) * 0.5;
        motes.rotation.y += delta * 0.01;

        // clouds drift in gently with daylight and stay soft through the reveal
        const cloudOpacity = ease01(sec, 2.0, 4.0) * 0.4;
        cloudGroup.children.forEach(cloud => {
            cloud.material.opacity = cloudOpacity;
            cloud.position.x = cloud.userData.baseX + sec * cloud.userData.speed * 2;
        });

        // sunbeam: the first visible link — sunlight physically falling onto
        // the panels. Brighter and held a beat longer so it's unmistakable.
        const beamIn = ease01(sec, 3.4, 4.1);
        const beamOut = ease01(sec, 4.7, 5.3);
        const beamStrength = beamIn * (1 - beamOut);
        sunbeam.material.opacity = beamStrength * 0.6;
        sunbeamCore.material.opacity = beamStrength * 0.85;
        sunbeamPool.material.opacity = beamStrength * 0.7;
        if(!soundFired.shimmer && sec >= 3.4 && window.GEWAudio){
            soundFired.shimmer = true;
            window.GEWAudio.shimmer(1.6);
        }

        // panels glow as sunlight reaches the roof
        const panelsOn = ease01(sec, 4.0, 4.8);
        panelMat.emissiveIntensity = panelsOn * 0.55;

        // energy travel along the colour-coded cable + the traveling spark
        const flow = ease01(sec, 4.6, 6.8);
        tubeMat.uniforms.uProgress.value = flow;
        particle.material.opacity = flow > 0 && flow < 1 ? 0.95 : 0;
        if(flow > 0 && flow < 1){
            const p = curve.getPointAt(Math.min(flow, 0.999));
            particle.position.copy(p);
        }

        // each node "activates" with a quick pulse timed to when the spark
        // actually arrives, so the sequence reads clearly rather than
        // fading up independently
        const arriveInverter = 4.6 + (NODE_U.inverter) * (6.8 - 4.6);
        const arriveBattery = 4.6 + (NODE_U.battery) * (6.8 - 4.6);
        const arriveStabilizer = 4.6 + (NODE_U.stabilizer) * (6.8 - 4.6);
        inverterNode.mat.emissiveIntensity = 0.16 + activationPulse(sec, arriveInverter) * 2.1;
        inverterScreenMat.emissiveIntensity = activationPulse(sec, arriveInverter) * 1.6;
        batteryNode.mat.emissiveIntensity = 0.16 + activationPulse(sec, arriveBattery) * 2.1;
        stabilizerNode.mat.emissiveIntensity = 0.16 + activationPulse(sec, arriveStabilizer) * 2.1;
        stabilizerDial.material.emissiveIntensity = activationPulse(sec, arriveStabilizer) * 1.6;

        if(window.GEWAudio){
            if(!soundFired.inverter && sec >= arriveInverter){ soundFired.inverter = true; window.GEWAudio.spark(1.0); }
            if(!soundFired.battery && sec >= arriveBattery){ soundFired.battery = true; window.GEWAudio.spark(0.85); }
            if(!soundFired.stabilizer && sec >= arriveStabilizer){ soundFired.stabilizer = true; window.GEWAudio.spark(1.15); }
        }

        // windows + interior light + fan — power finally reaches the house
        let windowAvg = 0;
        windows.forEach((w, i) => {
            const start = 6.8 + i * 0.14;
            const on = ease01(sec, start, start + 0.45);
            w.material.emissiveIntensity = on * 2.3;
            windowAvg += on;
        });
        windowAvg /= windows.length;
        interiorLight.intensity = windowAvg * 55;
        if(!soundFired.reveal && sec >= 6.8 && window.GEWAudio){
            soundFired.reveal = true;
            window.GEWAudio.whoosh(0.09, 1.2);
            window.GEWAudio.swellPad(0.07, 1.6);
        }

        if(sec > 7.0) fanSpinning = true;
        const fanTarget = fanSpinning ? 3.6 : 0;
        fanSpeed += (fanTarget - fanSpeed) * Math.min(delta * 2.2, 1);
        fanGroup.rotation.y += delta * fanSpeed;

        // depth of field: wide + soft during the establishing shot, a touch
        // shallower once we're close among the equipment, gently settling
        // for the final hero reveal (desktop only — skipped on mobile)
        if(bokehPass){
            const dist = camera.position.distanceTo(tmpCamLook);
            bokehPass.uniforms["focus"].value = dist;
            const closeUp = ease01(sec, 4.2, 5.6) * (1 - ease01(sec, 7.6, 9.0));
            bokehPass.uniforms["aperture"].value = THREE.MathUtils.lerp(0.000025, 0.00007, closeUp);
        }

        // logo card-in — held a beat before the fade to the site
        if(sec >= 7.7 && logoOverlay && !logoOverlay.classList.contains("show")){
            logoOverlay.classList.add("show");
            if(!soundFired.logo && window.GEWAudio){
                soundFired.logo = true;
                window.GEWAudio.chime(0.08);
            }
        }
    }

    // cheap smooth pseudo-noise (no external deps) for the handheld sway
    function pseudoNoise2(x){
        return Math.sin(x * 1.7) * 0.6 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 0.53 + 4.1) * 0.4;
    }

    /* ---------------------------------------------------------------- */
    /* Render loop                                                       */
    /* ---------------------------------------------------------------- */
    const clock = new THREE.Clock();
    let rafId = null;

    if(window.GEWAudio){
        window.GEWAudio.armAutoResume();
        window.GEWAudio.resume();
        window.GEWAudio.startPad(2.8);
        window.GEWAudio.whoosh(0.09, 1.1);
    }

    function tick(){
        const delta = Math.min(clock.getDelta(), 0.05);
        const sec = clock.getElapsedTime();

        updateScene(sec, delta);
        composer.render();

        if(sec >= TOTAL_SECONDS){
            cleanup();
            endIntro();
            return;
        }
        rafId = requestAnimationFrame(tick);
    }

    function cleanup(){
        window.removeEventListener("resize", resize);
        if(rafId) cancelAnimationFrame(rafId);
        renderer.dispose();
    }

    // stop the render loop immediately if the user skips
    if(skipBtn){
        skipBtn.addEventListener("click", cleanup, { once: true });
    }

    clock.start();
    rafId = requestAnimationFrame(tick);
}

function makeRadialTexture(THREE, inner, mid, outer){
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(0.7, outer);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(c);
    texture.needsUpdate = true;
    return texture;
}

