// ─── Color Family Definitions (HSL ranges) ──────────────────────────────────
const colorFamilies = {
    all:     null,
    red:     [{ h: [340, 380], s: [55, 100], l: [20, 80] }],
    orange:  [{ h: [18,  45],  s: [70, 100], l: [25, 75] }],
    yellow:  [{ h: [45,  70],  s: [65, 100], l: [35, 85] }],
    green:   [{ h: [70,  160], s: [40, 100], l: [15, 75] }],
    teal:    [{ h: [160, 210], s: [40, 100], l: [20, 75] }],
    blue:    [{ h: [200, 265], s: [40, 100], l: [15, 75] }],
    purple:  [{ h: [260, 320], s: [30, 100], l: [15, 75] }],
    pink:    [{ h: [310, 352], s: [40, 100], l: [45, 90] }],
    neutral: [{ h: [0,   360], s: [0,  12],  l: [5,  95] }],
};

class ColorPalette {
    constructor() {
        this.colorDisplay       = document.getElementById('colorDisplay');
        this.rValue             = document.getElementById('rValue');
        this.gValue             = document.getElementById('gValue');
        this.bValue             = document.getElementById('bValue');
        this.rItem              = document.getElementById('rItem');
        this.gItem              = document.getElementById('gItem');
        this.bItem              = document.getElementById('bItem');
        this.hexValue           = document.getElementById('hexValue');
        this.colorNameDisp      = document.getElementById('colorNameDisplay');
        this.resetBtn           = document.getElementById('resetBtn');
        this.hexCopyBtn         = document.getElementById('hexCopyBtn');
        this.rgbCopyBtn         = document.getElementById('rgbCopyBtn');
        this.colorInput         = document.getElementById('colorInput');
        this.searchResults      = document.getElementById('searchResults');
        this.similarColors      = document.getElementById('similarColors');
        this.inspirationReel    = document.getElementById('inspirationReel');
        this.inspirationPalette = document.getElementById('inspirationPalette');
        this.spaceHint          = document.getElementById('spaceHint');
        this.colorLibrary       = document.getElementById('colorLibrary');
        this.toast              = document.getElementById('toast');
        this.mobileAdjLabel     = document.getElementById('mobileAdjLabel');

        this.r = 0; this.g = 0; this.b = 0;
        this.selectedChannel  = null;
        this.selectedFamily   = 'all';
        this.isRouletting     = false;

        this.reelRunning      = false;
        this.reelDecelerating = false;
        this.reelOffset       = 0;
        this.reelRAF          = null;
        this.reelCurrentSpeed = 0;
        this.reelItemHeight   = 100;
        this.totalDesigns     = typeof designInspiration !== 'undefined' ? designInspiration.length : 0;
        this.currentDesignIdx = 0;
        this.inspirationStopped = false;

        this.todayIndex = 0;
        this.volume = 0.5;
        this.history = [];
        this.favorites = [];
        this.activeFilter = 'all';
        this.mySearchQuery = '';
        this.adminClicks = 0;
        this.audioCtx = null;
        this.fontLoaded = new Set();

        // 다국어 초기화
        this.lang = localStorage.getItem('designpick_lang') || 'kr';

        // URL 라우팅 감지
        window.addEventListener('hashchange', () => this.handleRouting());

        this.initSupabase();
        this.init();
    }

    initSupabase() {
        if (typeof supabase !== 'undefined' && !this.supabase) {
            this.supabase = supabase.createClient('https://zluewlatcfawndimssmo.supabase.co', 'sb_publishable_9Kam_Ta3YaYropYmUhU8OA__2TESf0S');
        }
    }

    init() {
        if (typeof designGuides !== 'undefined') this.buildGuide();
        if (typeof designStories !== 'undefined') this.buildStory();
        this.buildInspirationReel();
        this.buildColorLibrary('all');
        this.updateColor();
        this.displaySimilarColors();

        this.resetBtn?.addEventListener('click',   () => this.reset());
        this.hexCopyBtn?.addEventListener('click', () => this.copyToClipboard('hex'));
        this.rgbCopyBtn?.addEventListener('click', () => this.copyToClipboard('rgb'));
        this.colorInput?.addEventListener('input', () => this.searchColor());
        const syncLibFields = (r, g, b, source) => {
            const hex = this.rgbToHex(r, g, b);
            const cmyk = this.rgbToCmyk(r, g, b);
            const sw = document.getElementById('libSyncSwatch');
            if (sw) sw.style.background = hex;
            if (source !== 'rgb') { const el = document.getElementById('libRgbSync'); if (el) el.value = `${r}, ${g}, ${b}`; }
            if (source !== 'cmyk') { const el = document.getElementById('libCmykSync'); if (el) el.value = `${cmyk.c}, ${cmyk.m}, ${cmyk.y}, ${cmyk.k}`; }
            if (source !== 'hex') { const el = document.getElementById('libHexSync'); if (el) el.value = hex; }
        };
        document.getElementById('libRgbSync')?.addEventListener('input', (e) => {
            const nums = e.target.value.match(/\d+/g);
            if (nums && nums.length >= 3) syncLibFields(Math.min(255, +nums[0]), Math.min(255, +nums[1]), Math.min(255, +nums[2]), 'rgb');
        });
        document.getElementById('libCmykSync')?.addEventListener('input', (e) => {
            const nums = e.target.value.match(/\d+/g);
            if (nums && nums.length >= 4) { const rgb = this.cmykToRgb(+nums[0], +nums[1], +nums[2], +nums[3]); syncLibFields(rgb.r, rgb.g, rgb.b, 'cmyk'); }
        });
        document.getElementById('libHexSync')?.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            const rgb = this.hexToRgb(val.startsWith('#') ? val : '#' + val);
            if (rgb) syncLibFields(rgb.r, rgb.g, rgb.b, 'hex');
        });
        document.getElementById('libSyncSwatch')?.addEventListener('click', () => {
            const hex = document.getElementById('libHexSync')?.value;
            if (hex) { this.setColorFromHex(hex); this.switchTab('picker'); }
        });
        document.getElementById('colorSearchSort')?.addEventListener('change', () => this.searchColor());
        document.getElementById('libSearchInput')?.addEventListener('input', (e) => {
            const activeChip = document.querySelector('#libFilterChips .lib-filter-chip.active');
            const cat = activeChip ? activeChip.getAttribute('onclick')?.match(/'([^']+)'/)?.[1] || 'all' : 'all';
            this.buildColorLibrary(cat, e.target.value);
        });
        document.addEventListener('keydown',      (e) => this.handleKeyPress(e));

        [['r', this.rItem], ['g', this.gItem], ['b', this.bItem]].forEach(([ch, el]) => {
            el?.addEventListener('click', () => { if (!this.isRouletting) this.setSelectedChannel(ch); });
        });

        document.querySelectorAll('.family-chip').forEach(chip => {
            chip.addEventListener('click', () => this.setSelectedFamily(chip.dataset.family));
        });

        document.getElementById('inspoPrev')?.addEventListener('click', () => this.inspoPrev());
        document.getElementById('inspoNext')?.addEventListener('click', () => this.inspoNext());
        document.getElementById('reelWrapper')?.addEventListener('click', () => {
            if (this.reelRunning || this.reelDecelerating) {
                this.stopInspirationReel();
            } else {
                this.startInspirationReel();
            }
        });
        document.getElementById('langKrBtn')?.addEventListener('click', () => { this.setLanguage('kr'); this.renderFonts(); });
        document.getElementById('langEnBtn')?.addEventListener('click', () => { this.setLanguage('en'); this.renderFonts(); });

        this.showInspoCard(0);
        setTimeout(() => this.startRoulette(), 400);
        this.loadStorage();
        this.handleRouting(); 
        this.applyLanguage();

        document.body.addEventListener('pointerdown', () => {
            if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
            else if (!this.audioCtx && this.volume > 0) this.initAudio();
        }, { once: true });

        document.getElementById('volumeSlider')?.addEventListener('input', (e) => {
            this.volume = parseFloat(e.target.value);
            this.updateVolumeIcon();
        });

        document.getElementById('favBtn')?.addEventListener('click', () => this.toggleFavorite());
        document.getElementById('navMyBtn')?.addEventListener('click', () => this.switchTab('mypalettes'));

        document.getElementById('closeExportBtn')?.addEventListener('click', () => {
            document.getElementById('exportModal')?.classList.remove('show');
        });

        // MY 탭 전용 이벤트 리스너
        document.getElementById('myPalSearch')?.addEventListener('input', (e) => {
            this.mySearchQuery = e.target.value.toLowerCase();
            this.renderFavorites();
        });
        document.querySelectorAll('#myFilterChips .filter-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                this.activeFilter = chip.dataset.filter;
                document.querySelectorAll('#myFilterChips .filter-chip').forEach(c => c.classList.toggle('active', c === chip));
                this.renderFavorites();
            });
        });

        // 비밀 관리자 모드 트리거
        document.getElementById('myPalTitle')?.addEventListener('click', () => {
            this.adminClicks++;
            clearTimeout(this.adminTimer);
            if (this.adminClicks >= 5) {
                this.openAdminDashboard();
                this.adminClicks = 0;
            } else {
                this.adminTimer = setTimeout(() => { this.adminClicks = 0; }, 5000);
            }
        });
        document.getElementById('closeAdminBtn')?.addEventListener('click', () => {
            document.getElementById('adminModal')?.classList.remove('show');
            if (this.supabase && this.feedbackChannel) {
                this.supabase.removeChannel(this.feedbackChannel);
                this.feedbackChannel = null;
            }
        });

        document.getElementById('closeDetailBtn')?.addEventListener('click', () => this.closeColorDetail());
        
        this.initFeedbackUI();
        this.initFonts();
        this.renderFonts();
    }

    setLanguage(lang) {
        this.lang = lang;
        localStorage.setItem('designpick_lang', lang);
        this.applyLanguage();
        const activeTab = document.querySelector('.tab-content.active')?.id;
        if (activeTab === 'colors') this.buildColorLibrary();
        else if (activeTab === 'guide') this.buildGuide();
        else if (activeTab === 'story') this.buildStory();
        else if (activeTab === 'mypalettes') this.renderFavorites();
        else if (activeTab === 'fonts') this.renderFonts();
        if (this.colorInput?.value) this.searchColor();
        this.updateColor();
    }

    applyLanguage() {
        if (typeof uiTranslations === 'undefined') return;
        const trans = uiTranslations[this.lang];
        if (!trans) return;

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (trans[key]) el.textContent = trans[key];
        });

        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (trans[key]) el.setAttribute('placeholder', trans[key]);
        });

        document.getElementById('langKrBtn')?.classList.toggle('active', this.lang === 'kr');
        document.getElementById('langEnBtn')?.classList.toggle('active', this.lang === 'en');
        if (this.todayIndex !== undefined) { this.showInspoCard(this.todayIndex); }
    }

    setSelectedFamily(family) {
        this.selectedFamily = family;
        document.querySelectorAll('.family-chip').forEach(c => c.classList.toggle('active', c.dataset.family === family));
        if (!this.isRouletting) setTimeout(() => this.startRoulette(), 80);
    }

    randomInFamily(family) {
        const ranges = colorFamilies[family];
        if (!ranges) return { r: Math.floor(Math.random() * 256), g: Math.floor(Math.random() * 256), b: Math.floor(Math.random() * 256) };
        const range = ranges[Math.floor(Math.random() * ranges.length)];
        const h = (range.h[0] + Math.random() * (range.h[1] - range.h[0])) % 360;
        const s = range.s[0] + Math.random() * (range.s[1] - range.s[0]);
        const l = range.l[0] + Math.random() * (range.l[1] - range.l[0]);
        return this.hslToRgb(h, s, l);
    }

    hslToRgb(h, s, l) {
        h /= 360; s /= 100; l /= 100;
        let r, g, b;
        if (s === 0) r = g = b = l;
        else {
            const hue2rgb = (p, q, t) => {
                if (t < 0) t += 1; if (t > 1) t -= 1;
                if (t < 1/6) return p + (q - p) * 6 * t;
                if (t < 1/2) return q;
                if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
                return p;
            };
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1/3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1/3);
        }
        return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
    }

    startRoulette() {
        if (this.isRouletting) return;
        this.isRouletting = true;
        this.setColorNameText('');
        const target = this.randomInFamily(this.selectedFamily);
        this.spinChannelToTarget('r', target.r, 1800, () => {
            this.spinChannelToTarget('g', target.g, 1800, () => {
                this.spinChannelToTarget('b', target.b, 1800, () => {
                    this.isRouletting = false;
                    this.r = target.r; this.g = target.g; this.b = target.b;
                    this.updateColor();
                });
            });
        });
    }

    spinChannelToTarget(channel, target, duration, onDone) {
        const el = { r: this.rValue, g: this.gValue, b: this.bValue }[channel];
        const item = { r: this.rItem, g: this.gItem, b: this.bItem }[channel];
        if (!el || !item) return;

        item.classList.add('spinning');
        let current = this[channel];
        let distance = target - current;
        while (distance < 0) distance += 256;
        distance += 256 * (3 + Math.floor(Math.random() * 3)); 
        
        let position = current;
        const friction = 0.95;
        let speed = distance * (1 - friction);
        let lastTickVal = current;

        const tick = () => {
            position += speed; speed *= friction;
            let val = Math.floor(position) % 256;
            if (val < 0) val += 256;
            if (val !== lastTickVal) {
                lastTickVal = val;
                if (val % 7 === 0) try { this.playTickSound(); } catch(e) {}
                el.textContent = val;
                this[channel] = val;
                const curRgb = `rgb(${this.r}, ${this.g}, ${this.b})`;
                const curHex = this.rgbToHex(this.r, this.g, this.b);
                if (this.colorDisplay) this.colorDisplay.style.backgroundColor = curRgb;
                if (this.hexValue) this.hexValue.textContent = curHex;
                // Real-time dynamic logo & CSS variable update during spin
                document.querySelectorAll('.dynamic-logo').forEach(l => {
                    l.style.backgroundColor = curRgb;
                });
                document.documentElement.style.setProperty('--primary-color', curHex);
            }
            if (speed > 0.5) requestAnimationFrame(tick);
            else {
                this[channel] = target; el.textContent = target;
                this.updateColor();
                item.classList.remove('spinning');
                item.classList.add('landed');
                setTimeout(() => item.classList.remove('landed'), 700);
                if (onDone) onDone();
            }
        };
        requestAnimationFrame(tick);
    }

    updateColor() {
        const hex = this.rgbToHex(this.r, this.g, this.b);
        document.documentElement.style.setProperty('--primary-color', hex);
        // Real-time logo color sync
        document.querySelectorAll('.dynamic-logo').forEach(el => {
            el.style.backgroundColor = `rgb(${this.r}, ${this.g}, ${this.b})`;
        });
        if (this.colorDisplay) this.colorDisplay.style.backgroundColor = `rgb(${this.r}, ${this.g}, ${this.b})`;
        if (this.hexValue) this.hexValue.textContent = hex;
        const hexSync = document.getElementById('hexInputSync');
        if (hexSync && document.activeElement !== hexSync) hexSync.value = hex;
        const cmykSync = document.getElementById('cmykInputSync');
        if (cmykSync && document.activeElement !== cmykSync) {
            const cmyk = this.rgbToCmyk(this.r, this.g, this.b);
            cmykSync.value = `${cmyk.c}, ${cmyk.m}, ${cmyk.y}, ${cmyk.k}`;
        }
        if (this.rValue) this.rValue.textContent = this.r;
        if (this.gValue) this.gValue.textContent = this.g;
        if (this.bValue) this.bValue.textContent = this.b;

        if (!this.isRouletting) {
            const name = this.findColorName(this.r, this.g, this.b);
            this.setColorNameText(name || '');
        }
        this.displaySimilarColors();
        this.addToHistory(hex);
        this.updateFavBtnState(hex);
    }

    setColorNameText(text) {
        if (!this.colorNameDisp) return;
        this.colorNameDisp.textContent = text;
        this.colorNameDisp.classList.toggle('visible', !!text);
    }

    findColorName(r, g, b) {
        if (typeof colorNameReferences === 'undefined') return null;
        let closest = null; let minDist = Infinity;
        for (const [name, color] of Object.entries(colorNameReferences)) {
            const rgb = this.hexToRgb(color.hex);
            if (!rgb) continue;
            const dist = Math.sqrt((rgb.r - r) ** 2 + (rgb.g - g) ** 2 + (rgb.b - b) ** 2);
            if (dist < minDist) { 
                minDist = dist; 
                closest = (this.lang === 'en' && color.name_en) ? color.name_en : name; 
            }
        }
        return closest;
    }

    buildGuide() {
        const grid = document.getElementById('guideGrid'); if (!grid || typeof designGuides === 'undefined') return;
        grid.innerHTML = designGuides.map(g => {
            const title = (this.lang === 'en' && g.title_en) ? g.title_en : g.title;
            const desc = (this.lang === 'en' && g.desc_en) ? g.desc_en : g.desc;
            const visualHTML = g.colors.map(c => `<div class="gc-box" style="background-color:${c}"></div>`).join('');
            return `
                <div class="guide-card">
                    <div class="guide-card-title">${title}</div>
                    <div class="guide-card-desc">${desc}</div>
                    <div class="guide-card-visual">${visualHTML}</div>
                </div>`;
        }).join('');
    }

    buildInspirationReel() {
        if (!this.inspirationReel || typeof designInspiration === 'undefined') return;
        this.inspirationReel.innerHTML = [...designInspiration, ...designInspiration].map(d => `<div class="reel-item">${this.lang === 'kr' ? d.name : (d.name_en || d.name)}</div>`).join('');
    }

    startInspirationReel() {
        if (this.reelRunning || this.reelDecelerating) return;
        this.reelRunning = true; this.reelDecelerating = false; this.inspirationStopped = false;
        this.reelCurrentSpeed = 120; this.inspirationPalette.innerHTML = '';
        if (this.spaceHint) this.spaceHint.textContent = '▶ SPACE / 탭으로 멈추기';
        const maxOffset = this.reelItemHeight * this.totalDesigns;
        const spin = () => {
            if (!this.reelRunning) return;
            this.reelOffset = (this.reelOffset + this.reelCurrentSpeed) % maxOffset;
            this.inspirationReel.style.transform = `translateY(-${this.reelOffset}px)`;
            this.reelRAF = requestAnimationFrame(spin);
        };
        this.reelRAF = requestAnimationFrame(spin);
    }

    stopInspirationReel() {
        if (!this.reelRunning && !this.reelDecelerating) return;
        if (this.reelDecelerating) {
            this.forceStopInspirationReel();
            return;
        }
        this.reelRunning = false; this.reelDecelerating = true; cancelAnimationFrame(this.reelRAF);
        if (this.spaceHint) this.spaceHint.textContent = '◼ 멈추는 중...';
        const maxOffset = this.reelItemHeight * this.totalDesigns;
        let speed = this.reelCurrentSpeed;
        const decelerate = () => {
            if (!this.reelDecelerating) return;
            speed *= 0.86; this.reelOffset = (this.reelOffset + speed) % maxOffset;
            this.inspirationReel.style.transform = `translateY(-${this.reelOffset}px)`;
            if (speed < 1.0) {
                this.forceStopInspirationReel();
            } else {
                this.reelRAF = requestAnimationFrame(decelerate);
            }
        };
        this.reelRAF = requestAnimationFrame(decelerate);
    }

    forceStopInspirationReel() {
        this.reelRunning = false;
        this.reelDecelerating = false;
        cancelAnimationFrame(this.reelRAF);
        const maxOffset = this.reelItemHeight * this.totalDesigns;
        const rawIndex = Math.round(this.reelOffset / this.reelItemHeight);
        this.currentDesignIdx = rawIndex % this.totalDesigns;
        const snapOffset = (rawIndex * this.reelItemHeight) % maxOffset;
        this.reelOffset = snapOffset;
        this.inspirationReel.style.transition = 'transform 0.25s cubic-bezier(0.4,0,0.2,1)';
        this.inspirationReel.style.transform = `translateY(-${snapOffset}px)`;
        setTimeout(() => {
            this.inspirationReel.style.transition = '';
            this.inspirationStopped = true;
            this.showInspirationPalette(this.currentDesignIdx);
            if (this.spaceHint) this.spaceHint.textContent = '▶ SPACE / 탭 / 클릭으로 다시 돌리기';
        }, 260);
    }

    showInspirationPalette(index) {
        const design = designInspiration[index]; if (!design || !this.inspirationPalette) return;
        const name = this.lang === 'kr' ? design.name : (design.name_en || design.name);
        this.inspirationPalette.innerHTML = `
            <p class="palette-name-label">${name}</p>
            <div class="palette-colors-row">
                ${design.colors.map(c => {
                    const rgb = this.hexToRgb(c); const cname = rgb ? this.findColorName(rgb.r, rgb.g, rgb.b) : c;
                    const desc = (cname && colorNameReferences[cname]?.tags?.slice(0,3).join(' · ')) || (this.lang === 'kr' ? '색상 팔레트' : 'Color Palette');
                    return `<div class="palette-color" style="background-color:${c}" onclick="app.selectInspirationColor('${c}')">
                                <div class="palette-color-tooltip"><span class="pal-name">${cname || c}</span><span class="pal-hex">${c}</span><span class="pal-desc">${desc}</span></div>
                                <span class="palette-mobile-label">${cname || c}</span>
                            </div>`;
                }).join('')}
            </div>`;
    }

    selectInspirationColor(hex) { this.setColorFromHex(hex); this.switchTab('picker'); }

    showInspoCard(index) {
        if (typeof designCards === 'undefined') return;
        const d = designCards[index]; if (!d) return;
        this.todayIndex = index;
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        const category = this.lang === 'kr' ? d.category : (d.category_en || d.category);
        const desc = this.lang === 'kr' ? d.description : (d.description_en || d.description);
        const numStr = String(d.id).padStart(2, '0');
        set('inspoNumber', numStr); set('inspoCategory', category); set('inspoTitle', d.name); set('inspoDesc', desc);
        const c0 = d.colors[0] || {}; const c1 = d.colors[1] || {};
        const b = document.getElementById('swatchBack'); const f = document.getElementById('swatchFront');
        if (b) b.style.backgroundColor = c0.hex || '#fff'; if (f) f.style.backgroundColor = c1.hex || '#000';
        set('swNameBack', c0.name); set('swHexBack', c0.hex); set('swNameFront', c1.name); set('swHexFront', c1.hex);
        [b, f].forEach((el, i) => { if (!el) return; const rgb = this.hexToRgb(d.colors[i].hex); const lum = (0.299*rgb.r + 0.587*rgb.g + 0.114*rgb.b)/255; el.style.color = lum > 0.55 ? '#111' : '#fff'; });
        const card = document.getElementById('inspoCard'); if (card) { card.classList.remove('inspo-anim'); void card.offsetWidth; card.classList.add('inspo-anim'); }
    }
    inspoNext() { if (typeof designCards === 'undefined') return; this.showInspoCard((this.todayIndex + 1) % designCards.length); }
    inspoPrev() { if (typeof designCards === 'undefined') return; this.showInspoCard((this.todayIndex - 1 + designCards.length) % designCards.length); }
    toggleTodayGrid(forceState) {
        const overlay = document.getElementById('todayGridOverlay');
        const list = document.getElementById('todayGridList');
        if (!overlay || !list || typeof designCards === 'undefined') return;
        const show = forceState !== undefined ? forceState : overlay.style.display === 'none';
        if (show) {
            list.innerHTML = designCards.map((d, idx) => {
                const c0 = d.colors[0]?.hex || '#111';
                const c1 = d.colors[1]?.hex || '#fff';
                const cat = this.lang === 'kr' ? d.category : (d.category_en || d.category);
                return `<div onclick="app.showInspoCard(${idx}); app.toggleTodayGrid(false);" style="background:var(--card-bg); border:1px solid var(--border-color); border-radius:16px; overflow:hidden; cursor:pointer; transition:transform 0.2s;">
                    <div style="height:100px; display:flex;">
                        <div style="flex:1; background:${c0};"></div>
                        <div style="flex:1; background:${c1};"></div>
                    </div>
                    <div style="padding:14px;">
                        <div style="font-size:11px; font-weight:800; color:var(--accent-color);">${String(d.id).padStart(2, '0')} · ${cat}</div>
                        <div style="font-size:16px; font-weight:800; color:var(--text-color); margin-top:4px;">${d.name}</div>
                    </div>
                </div>`;
            }).join('');
            overlay.style.display = 'block';
        } else {
            overlay.style.display = 'none';
        }
    }
    inspoPickColor(colorIdx) {
        if (typeof designCards === 'undefined') return;
        const d = designCards[this.todayIndex]; if (!d || !d.colors[colorIdx]) return;
        this.setColorFromHex(d.colors[colorIdx].hex); this.switchTab('picker');
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-content').forEach(t => {
            t.classList.remove('active');
            t.style.display = '';
        });
        document.querySelectorAll('.nav-tab').forEach(btn => btn.classList.remove('active'));
        
        const target = document.getElementById(tabName);
        if (target) {
            target.classList.add('active');
            target.style.display = '';
        }
        document.querySelector(`[data-tab="${tabName}"]`)?.classList.add('active');
        
        if (tabName === 'inspiration') { if (!this.inspirationStopped) this.startInspirationReel(); }
        else { this.reelRunning = false; this.reelDecelerating = false; cancelAnimationFrame(this.reelRAF); }
        if (tabName === 'today') this.showInspoCard(this.todayIndex);
        if (tabName === 'colors') this.buildColorLibrary();
        if (tabName === 'guide') this.buildGuide();
        if (tabName === 'story') this.buildStory();
        if (tabName === 'fonts') this.renderFonts();
        if (tabName === 'mypalettes') this.renderFavorites();
    }

    buildStory() {
        const grid = document.getElementById('storyGrid');
        if (!grid || typeof designStories === 'undefined') return;
        
        grid.innerHTML = designStories.map(s => {
            const title = (this.lang === 'en' && s.title_en) ? s.title_en : s.title;
            const desc = (this.lang === 'en' && s.description_en) ? s.description_en : s.description;
            
            const colorsHTML = s.hexColors.map(c => 
                `<div class="story-color-box" style="background-color: ${c}" onclick="app.setColorFromHex('${c}'); app.switchTab('picker');" title="${c}"></div>`
            ).join('');

            return `
                <div class="story-card">
                    <div class="story-brand">${s.brand}</div>
                    <h3 class="story-title">${title}</h3>
                    <p class="story-desc">${desc}</p>
                    
                    <div class="story-section-title">🎨 핵심 팔레트 (클릭하여 선택)</div>
                    <div class="story-colors">${colorsHTML}</div>
                    
                    <div class="story-section-title" style="margin-top: 16px;">✍️ 시그니처 폰트</div>
                    <div class="story-font-box">
                        <div class="story-font-name">${s.font}</div>
                        <div class="story-font-desc">${s.fontDesc}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    buildColorLibrary(filterCat = 'all', searchQuery = '') {
        if (!this.colorLibrary || typeof designerColors === 'undefined') return;
        const trans = uiTranslations[this.lang];
        const svgDot = (c) => `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c};flex-shrink:0;"></span>`;
        const isKr = this.lang === 'kr';
        const meta = { 
            ui_web: { icon: svgDot('#3B82F6'), label: trans.cat_ui_web, desc: isKr ? '시인성과 사용자 경험을 극대화한 표준 웹 인터페이스 팔레트' : 'Standard Web & UI interface palette for clarity' }, 
            brand_global: { icon: svgDot('#4F46E5'), label: trans.cat_brand_global, desc: isKr ? '세계 유수의 빅테크 및 글로벌 브랜드 공식 시그니처 컬러' : 'Iconic signature palettes of global top brands' }, 
            nature: { icon: svgDot('#10B981'), label: trans.cat_nature, desc: isKr ? '대자연과 식물, 하늘과 바다에서 영감을 얻은 유기적 내추럴 톤' : 'Organic natural tones inspired by earth, sky, and sea' }, 
            pastel: { icon: svgDot('#F472B6'), label: trans.cat_pastel, desc: isKr ? '부드럽고 포근한 온도를 지닌 감성적인 파스텔 에디션' : 'Soft, delicate emotional pastel color collection' }, 
            neon_modern: { icon: svgDot('#06B6D4'), label: trans.cat_neon_modern, desc: isKr ? '시선을 단번에 사로잡는 미래지향적 네온 & 사이버 펑크' : 'Futuristic vibrant neon & cyber energy accents' }, 
            earth: { icon: svgDot('#B45309'), label: trans.cat_earth, desc: isKr ? '차분하고 클래식한 분위기를 연출하는 따뜻한 흙과 직물 톤' : 'Calm, classic warm earth and textile tones' }, 
            monochrome: { icon: svgDot('#6B7280'), label: trans.cat_monochrome, desc: isKr ? '빛과 어둠, 깊이감을 설계하는 모던 미니멀 모노크롬' : 'Essential black, white & neutral monochrome scale' },
            material_flat: { icon: svgDot('#8B5CF6'), label: isKr ? '머티리얼 & 플랫' : 'Material & Flat', desc: isKr ? '모던 앱과 플랫 디자인을 위한 선명한 머티리얼 팔레트' : 'Vibrant Material and Flat UI color system' },
            nordic_minimal: { icon: svgDot('#94A3B8'), label: isKr ? '노르딕 미니멀' : 'Nordic Minimal', desc: isKr ? '북유럽 인테리어와 미니멀리즘의 차분한 뉴트럴 톤' : 'Calm Scandinavian neutral & minimal tones' },
            retro_vintage: { icon: svgDot('#D97706'), label: isKr ? '레트로 빈티지' : 'Retro Vintage', desc: isKr ? '70~80년대 아날로그 감성을 담은 따뜻한 빈티지 컬러' : 'Warm analog 70s-80s vintage palette' },
            luxury_dark: { icon: svgDot('#312E81'), label: isKr ? '럭셔리 다크' : 'Luxury Dark', desc: isKr ? '하이엔드 브랜드와 다크 모드에 어울리는 딥 다크 톤' : 'Deep sophisticated tones for luxury & dark UI' },
            botanical_floral: { icon: svgDot('#EC4899'), label: isKr ? '보태니컬 플로럴' : 'Botanical Floral', desc: isKr ? '꽃잎과 정원의 생기를 담은 화사한 플로럴 팔레트' : 'Vibrant floral tones inspired by botanical gardens' },
            ocean_sky: { icon: svgDot('#0284C7'), label: isKr ? '오션 & 스카이' : 'Ocean & Sky', desc: isKr ? '청량한 바다와 맑은 하늘의 스펙트럼' : 'Refreshing spectrum of ocean depths and clear skies' },
            cyber_tech: { icon: svgDot('#7C3AED'), label: isKr ? '사이버 테크' : 'Cyber Tech', desc: isKr ? 'AI, 메타버스, 차세대 테크 프로덕트를 위한 하이테크 톤' : 'High-tech tones for AI & next-gen products' },
            warm_bakery: { icon: svgDot('#F59E0B'), label: isKr ? '웜 베이커리' : 'Warm Bakery', desc: isKr ? '크림, 캐러멜, 구운 빵처럼 포근하고 식욕을 돋우는 색감' : 'Cozy, appetizing cream & caramel tones' },
            jewel_royal: { icon: svgDot('#BE123C'), label: isKr ? '주얼 & 로얄' : 'Jewel & Royal', desc: isKr ? '루비, 사파이어, 에메랄드처럼 깊고 고귀한 보석 톤' : 'Rich, regal gemstone-inspired colors' }
        };
        const chips = document.getElementById('libFilterChips');
        if (chips) {
            const btns = [['all', trans.cat_all], ...Object.entries(meta).map(([k, v]) => [k, v.label])];
            chips.innerHTML = btns.map(([k,v]) => `<button class="lib-filter-chip ${filterCat===k?'active':''}" onclick="app.buildColorLibrary('${k}', document.getElementById('libSearchInput')?.value || '')">${v}</button>`).join('');
        }

        const searchQ = (searchQuery || '').trim().toLowerCase();
        let html = '';
        let matchedTotal = 0;

        for (const [key, colors] of Object.entries(designerColors)) {
            if (filterCat !== 'all' && filterCat !== key) continue;
            const categoryMeta = meta[key] || { index: 'INDEX', icon: '🎨', label: key, desc: '' };
            
            // 검색 필터링 적용
            let filteredColors = colors;
            if (searchQ) {
                filteredColors = colors.filter(c => {
                    const nameKr = (c.name || '').toLowerCase();
                    const nameEn = (c.name_en || '').toLowerCase();
                    const hexCode = (c.hex || '').toLowerCase();
                    return nameKr.includes(searchQ) || nameEn.includes(searchQ) || hexCode.includes(searchQ);
                });
            }

            if (filteredColors.length === 0) continue;
            matchedTotal += filteredColors.length;

            const isAllMode = filterCat === 'all' && !searchQ;
            const displayColors = isAllMode ? filteredColors.slice(0, 8) : filteredColors.slice(0, 60);
            
            const viewAllBtn = isAllMode 
                ? `<span class="view-all-link" onclick="app.buildColorLibrary('${key}')">${this.lang === 'kr' ? '전체보기' : 'View All'} &gt;</span>` 
                : '';
                
            html += `
                <div class="color-category-section">
                    <div class="color-category-header">
                        <div class="color-category-title-wrap">
                            <h3 class="color-category-title">
                                <span>${categoryMeta.icon}</span> ${categoryMeta.label}
                                <span class="color-count-tag">${filteredColors.length} Colors</span>
                            </h3>
                            <p style="margin: 0; font-size: 13px; color: var(--secondary-text); line-height: 1.4;">${categoryMeta.desc}</p>
                        </div>
                        ${viewAllBtn}
                    </div>
                    <div class="color-category-grid">
                        ${displayColors.map(c => {
                            const displayName = (this.lang === 'en' && c.name_en) ? c.name_en : c.name;
                            const subName = (this.lang === 'en') ? c.name : (c.name_en || '');
                            const safeDisplayName = this.sanitizeInput(displayName);
                            const safeSubName = this.sanitizeInput(subName);
                            const clickName = safeDisplayName.replace(/'/g, "\\'");
                            return `
                                <div class="color-library-item" onclick="app.openColorDetail('${clickName}','${c.hex}')">
                                    <div class="color-library-box" style="background-color:${c.hex}">
                                        <div class="color-library-info-popup">
                                            <div class="color-library-hex">${c.hex}</div>
                                            <div class="color-library-popup-label">상세 도록 →</div>
                                        </div>
                                    </div>
                                    <div class="color-card-meta">
                                        <div class="color-card-title">${safeDisplayName}</div>
                                        <div class="color-card-en">${safeSubName}</div>
                                        <div class="color-card-footer">
                                            <span class="color-card-hex-badge">${c.hex}</span>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--secondary-text); opacity:0.6;"><polyline points="9 18 15 12 9 6"/></svg>
                                        </div>
                                    </div>
                                </div>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        const emptyMsg = this.lang === 'kr' ? '해당 조건에 맞는 색상이 서가에 없습니다.' : 'No matching colors found in archive.';
        this.colorLibrary.innerHTML = html || `<div style="padding:60px 20px; text-align:center; color:var(--secondary-text); font-weight:700;">${emptyMsg}</div>`;
    }

    openColorDetail(name, hex) {
        const detailView = document.getElementById('colorDetailView');
        if (!detailView) return;
        const safeName = encodeURIComponent(name);
        const safeHex = hex.replace('#', '');
        window.location.hash = `view=${safeName}_${safeHex}`;
        this.switchTab('colorDetailView');

        const swatch = document.getElementById('detailSwatch');
        const hexLabel = document.getElementById('detailHexLabel');
        const rgbLabel = document.getElementById('detailRgbLabel');
        const headline = document.getElementById('detailHeadline');
        const subHeadline = document.getElementById('detailSubHeadline');
        const moodTag = document.getElementById('detailMoodTag');
        const description = document.getElementById('detailDescription');
        const adviceList = document.getElementById('detailAdviceList');
        const usageBadges = document.getElementById('detailUsageBadges');
        const testLight = document.getElementById('testLightText');
        const testDark = document.getElementById('testDarkText');

        const rgb = this.hexToRgb(hex);
        const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;

        swatch.style.backgroundColor = hex;
        hexLabel.textContent = hex;
        rgbLabel.textContent = rgbStr;

        const { h, s, l } = this.rgbToHsl(rgb.r, rgb.g, rgb.b);
        const kValue = Math.min(1 - rgb.r/255, 1 - rgb.g/255, 1 - rgb.b/255);
        const cmyk = kValue === 1 ? [0,0,0,100] : [Math.round((1 - rgb.r/255 - kValue)/(1 - kValue)*100), Math.round((1 - rgb.g/255 - kValue)/(1 - kValue)*100), Math.round((1 - rgb.b/255 - kValue)/(1 - kValue)*100), Math.round(kValue*100)];

        const detailConvHex = document.getElementById('detailConvHex');
        const detailConvRgb = document.getElementById('detailConvRgb');
        const detailConvHsl = document.getElementById('detailConvHsl');
        const detailConvCmyk = document.getElementById('detailConvCmyk');
        if(detailConvHex) detailConvHex.textContent = hex;
        if(detailConvRgb) detailConvRgb.textContent = rgbStr;
        if(detailConvHsl) detailConvHsl.textContent = `hsl(${h}, ${s}%, ${l}%)`;
        if(detailConvCmyk) detailConvCmyk.textContent = `cmyk(${cmyk.join('%, ')}%)`;

        // Harmonies
        const toHex = (hue) => { const c = this.hslToRgb(hue, s, l); return this.rgbToHex(c.r, c.g, c.b); };
        const renderHarm = (id, hues) => {
            const el = document.getElementById(id);
            if(el) el.innerHTML = hues.map(hue => `<div style="flex:1; background:${toHex(hue)}; cursor:pointer" title="${toHex(hue)} (클릭 시 피킹)" onclick="app.setColorFromHex('${toHex(hue)}'); app.switchTab('picker'); app.showToast(app.lang === 'kr' ? '배색 피킹 완료!' : 'Color Picked!')"></div>`).join('');
        };
        renderHarm('harmonyComp', [h, (h + 180) % 360]);
        renderHarm('harmonyAna', [(h + 330) % 360, h, (h + 30) % 360]);
        renderHarm('harmonyTri', [h, (h + 120) % 360, (h + 240) % 360]);

        const wisdom = this.getColorWisdom(rgb.r, rgb.g, rgb.b);
        headline.textContent = wisdom.headline;
        subHeadline.textContent = wisdom.sub;
        moodTag.textContent = wisdom.tag;
        description.textContent = wisdom.desc;
        adviceList.innerHTML = wisdom.advice.map(a => `<li>${a}</li>`).join('');
        usageBadges.innerHTML = wisdom.usage.map(u => `<span class="usage-badge">${u}</span>`).join('');
        testLight.style.backgroundColor = hex;
        testDark.style.backgroundColor = hex;

        const similarGrid = document.getElementById('detailSimilarGrid');
        if (typeof findSimilarColors !== 'undefined') {
            const similar = findSimilarColors(rgb.r, rgb.g, rgb.b, 8);
            similarGrid.innerHTML = similar.map(c => `<div class="mini-swatch" style="background-color: ${c.hex}" title="${c.name}" onclick="app.setColorFromHex('${c.hex}'); app.switchTab('picker'); app.showToast('${c.name} 피킹 완료!')"></div>`).join('');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    
    pickDetailColor() {
        const hex = document.getElementById('detailHexLabel')?.textContent;
        if (hex) {
            this.setColorFromHex(hex);
            this.switchTab('picker');
            this.showToast(this.lang === 'kr' ? '색상이 피커에 세팅되었습니다!' : 'Color loaded in Picker!');
        }
    }

    closeColorDetail() { window.location.hash = ''; this.switchTab('colors'); }

    handleRouting() {
        const hash = window.location.hash;
        if (hash.startsWith('#view=')) {
            const params = hash.replace('#view=', '').split('_');
            if (params.length === 2) {
                const name = decodeURIComponent(params[0]);
                const hex = '#' + params[1];
                this.openColorDetail(name, hex);
            }
        } else if (hash === '' || hash === '#') {
            const detailView = document.getElementById('colorDetailView');
            if (detailView && detailView.classList.contains('active')) this.switchTab('colors');
        }
    }

    getColorWisdom(r, g, b) {
        const { h, s, l } = this.rgbToHsl(r, g, b);
        const name = this.findColorName(r, g, b) || 'Custom';
        const isKr = this.lang === 'kr';
        let res = {
            tag: 'Design Pick',
            headline: isKr ? `${name}, 특별한 감각의 시작` : `${name}, Start of Special Sense`,
            sub: isKr ? '이 색상만이 가진 고유한 온도를 경험해보세요.' : 'Experience the unique temperature of this color.',
            desc: isKr ? `이 색상은 명도 ${Math.round(l)}%, 채도 ${Math.round(s)}%의 균형을 가진 매력적인 컬러입니다.` : `This color is attractive with a balance of ${Math.round(l)}% lightness and ${Math.round(s)}% saturation.`,
            advice: isKr ? ['공간에 포인트를 주기 좋습니다.', '브랜드의 신뢰감을 높여줍니다.'] : ['Great for adding points to spaces.', 'Increases brand trust.'],
            usage: ['UI/UX', 'Branding']
        };
        if (h >= 0 && h < 30) {
            res.tag = 'Energy Booster';
            res.headline = isKr ? '우울한 하루, 당신에게 에너지를 가져다 줄 색!' : 'Depressing day? This color brings you energy!';
            res.sub = isKr ? '열정적이고 따뜻한 이 컬러는 당신의 프로젝트에 생기를 불어넣습니다.' : 'This passionate and warm color brings life to your project.';
            res.advice = isKr ? ['중요한 CTA 버튼에 사용해보세요.', '활동적인 스포츠 브랜드에 완벽합니다.'] : ['Try it for important CTA buttons.', 'Perfect for active sports brands.'];
            res.usage = isKr ? ['스포츠웨어', '식품 브랜드'] : ['Sportswear', 'Food Brands'];
        } else if (h >= 180 && h < 260) {
            res.tag = 'Trust & Calm';
            res.headline = isKr ? '지친 마음을 차분하게 달래주는 깊은 신뢰' : 'Deep trust that calmly soothes the weary mind';
            res.sub = isKr ? '안정감과 전문성을 동시에 전달하는 마법 같은 컬러입니다.' : 'A magical color that conveys both stability and professionalism.';
            res.advice = isKr ? ['핀테크나 비즈니스 앱의 주조색으로 추천합니다.', '그레이 톤과 함께 쓰면 더 세련되어 보입니다.'] : ['Recommended as a primary color for fintech apps.', 'Looks more sophisticated with gray tones.'];
            res.usage = isKr ? ['뱅킹 앱', '테크 기업'] : ['Banking Apps', 'Tech Companies'];
        }
        return res;
    }

    shareCurrentColor() { const url = window.location.href; this.fallbackCopy(url, '공유 링크가 복사되었습니다!'); }

    async loadStorage() {
        this.history = JSON.parse(localStorage.getItem('designpick_history') || '[]');
        let savedFavs = JSON.parse(localStorage.getItem('designpick_favs') || '[]');
        if ('caches' in window) {
            try {
                const cache = await caches.open('designpick-cache-v1');
                const favRes = await cache.match('/_cache/favorites.json');
                if (favRes) {
                    const cachedFavs = await favRes.json();
                    if (Array.isArray(cachedFavs) && cachedFavs.length > 0) savedFavs = cachedFavs;
                }
                const histRes = await cache.match('/_cache/history.json');
                if (histRes) {
                    const cachedHist = await histRes.json();
                    if (Array.isArray(cachedHist) && cachedHist.length > 0) this.history = cachedHist;
                }
            } catch (e) {}
        }
        this.favorites = savedFavs.map(f => ({ hex: f.hex, name: f.name, isStarred: f.isStarred || false, category: f.category || this.getCategoryFromRgb(...Object.values(this.hexToRgb(f.hex))), createdAt: f.createdAt || Date.now() }));
        this.renderHistory(); this.renderFavorites();
    }
    saveLocalHistory() {
        localStorage.setItem('designpick_history', JSON.stringify(this.history));
        if ('caches' in window) {
            caches.open('designpick-cache-v1').then(c => c.put('/_cache/history.json', new Response(JSON.stringify(this.history), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
        }
    }
    saveLocalFavorites() {
        localStorage.setItem('designpick_favs', JSON.stringify(this.favorites));
        if ('caches' in window) {
            caches.open('designpick-cache-v1').then(c => c.put('/_cache/favorites.json', new Response(JSON.stringify(this.favorites), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
        }
    }

    addToHistory(hex) {
        if (this.isRouletting || this.reelRunning || this.history[0] === hex) return;
        this.history.unshift(hex); if (this.history.length > 20) this.history.pop();
        this.saveLocalHistory(); this.renderHistory();
    }
    renderHistory() { const tr = document.getElementById('historyTray'); if (!tr) return; tr.innerHTML = this.history.length ? this.history.map(hex => `<div class="history-item" style="background:${hex}" onclick="app.setColorFromHex('${hex}')"></div>`).join('') : ''; }

    toggleFavorite() {
        const hex = this.rgbToHex(this.r, this.g, this.b); const name = this.colorNameDisp?.textContent || 'Custom Color';
        const idx = this.favorites.findIndex(f => f.hex === hex);
        if (idx !== -1) { this.favorites.splice(idx, 1); this.showToast('보관함에서 삭제되었습니다.'); }
        else { const cat = this.getCategoryFromRgb(this.r, this.g, this.b); this.favorites.unshift({ hex, name, isStarred: false, category: cat, createdAt: Date.now() }); this.showToast('보관함에 저장되었습니다. (♥)'); this.playSuccessSound(); }
        this.saveLocalFavorites(); this.updateFavBtnState(hex); this.renderFavorites();
    }
    updateFavBtnState(hex) { document.getElementById('favBtn')?.classList.toggle('active', this.favorites.some(f => f.hex === hex)); }
    renderFavorites() {
        const list = document.getElementById('myPalettesList'); const countBadge = document.getElementById('myPalCount'); if (!list) return;
        let filtered = this.favorites.filter(f => {
            const matchesSearch = f.name.toLowerCase().includes(this.mySearchQuery) || f.hex.toLowerCase().includes(this.mySearchQuery);
            const matchesFilter = this.activeFilter === 'all' || (this.activeFilter === 'starred' && f.isStarred) || (f.category === this.activeFilter);
            return matchesSearch && matchesFilter;
        });
        filtered.sort((a, b) => (b.isStarred ? 1 : 0) - (a.isStarred ? 1 : 0));
        if (countBadge) countBadge.textContent = this.favorites.length;
        const trans = uiTranslations[this.lang];
        if (filtered.length === 0) { list.innerHTML = `<div class="my-pal-empty" style="grid-column: 1/-1; padding: 60px; text-align: center; color: #999;"><p>${this.favorites.length === 0 ? trans.empty_fav : trans.search_result_empty}</p></div>`; return; }
        list.innerHTML = filtered.map(f => `<div class="my-pal-card ${f.isStarred ? 'is-starred' : ''}" onclick="app.selectMyColor('${f.hex}')"><div class="my-pal-color" style="background:${f.hex}"></div><div class="my-pal-info"><div class="my-pal-name">${f.name}</div><div class="my-pal-hex">${f.hex}</div></div><div class="card-actions" onclick="event.stopPropagation()"><button class="action-btn star-btn ${f.isStarred ? 'active' : ''}" onclick="app.toggleStar('${f.hex}')"><svg class="chip-icon"><use href="#icon-${f.isStarred ? 'star-filled' : 'star'}"/></svg></button><button class="action-btn delete-btn" onclick="app.deleteFavorite('${f.hex}')"><svg class="chip-icon"><use href="#icon-trash"/></svg></button></div></div>`).join('');
    }

    selectMyColor(hex) { this.setColorFromHex(hex); this.switchTab('picker'); }
    toggleStar(hex) { const item = this.favorites.find(f => f.hex === hex); if (item) { item.isStarred = !item.isStarred; this.saveLocalFavorites(); this.renderFavorites(); if (item.isStarred) this.playTickSound(); } }
    deleteFavorite(hex) { const idx = this.favorites.findIndex(f => f.hex === hex); if (idx !== -1) { this.favorites.splice(idx, 1); this.saveLocalFavorites(); this.updateFavBtnState(this.rgbToHex(this.r, this.g, this.b)); this.renderFavorites(); this.showToast('삭제되었습니다.'); } }
    getCategoryFromRgb(r, g, b) { const { h, s, l } = this.rgbToHsl(r, g, b); if (s < 12) return 'neutral'; if (h < 15 || h >= 345) return 'red'; if (h < 45) return 'orange'; if (h < 75) return 'yellow'; if (h < 165) return 'green'; if (h < 260) return 'blue'; if (h < 345) return 'purple'; return 'neutral'; }
    rgbToHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b); let h, s, l = (max + min) / 2; if (max === min) h = s = 0; else { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; case b: h = (r - g) / d + 4; break; } h /= 6; } return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) }; }

    initAudio() { if (!this.audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.audioCtx = new AC(); } }
    updateVolumeIcon() { const on = document.getElementById('soundIconOn'), off = document.getElementById('soundIconOff'); if (on && off) { on.style.display = this.volume > 0 ? 'block' : 'none'; off.style.display = this.volume > 0 ? 'none' : 'block'; } }
    playSound(type) { if (this.volume <= 0) return; this.initAudio(); if (!this.audioCtx || this.audioCtx.state === 'suspended') return; const osc = this.audioCtx.createOscillator(); const gain = this.audioCtx.createGain(); osc.connect(gain); gain.connect(this.audioCtx.destination); const now = this.audioCtx.currentTime; if (type === 'tick') { osc.type = 'triangle'; osc.frequency.setValueAtTime(800, now); osc.frequency.exponentialRampToValueAtTime(100, now + 0.05); gain.gain.setValueAtTime(0.3 * this.volume, now); gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05); osc.start(now); osc.stop(now + 0.05); } else if (type === 'click') { osc.type = 'sine'; osc.frequency.setValueAtTime(1200, now); gain.gain.setValueAtTime(0.2 * this.volume, now); gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1); osc.start(now); osc.stop(now + 0.1); } else if (type === 'success') { osc.type = 'sine'; osc.frequency.setValueAtTime(500, now); osc.frequency.setValueAtTime(800, now + 0.1); gain.gain.setValueAtTime(0.2 * this.volume, now); gain.gain.linearRampToValueAtTime(0, now + 0.3); osc.start(now); osc.stop(now + 0.3); } }
    playTickSound() { this.playSound('tick'); }
    playClickSound() { this.playSound('click'); }
    playSuccessSound() { this.playSound('success'); }

    openExportModal() {
        const hex = this.rgbToHex(this.r, this.g, this.b); const name = this.colorNameDisp?.textContent || 'primary';
        const kebab = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'primary';
        document.getElementById('exportCssCode').textContent = `:root {\n  --color-${kebab}: ${hex};\n  --color-${kebab}-rgb: ${this.r}, ${this.g}, ${this.b};\n}`;
        document.getElementById('exportTwCode').textContent = `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        '${kebab}': '${hex}',\n      }\n    }\n  }\n}`;
        const allHex = [...new Set([hex, ...this.favorites.map(f => f.hex)])].slice(0, 10);
        document.getElementById('exportHexCode').textContent = allHex.join(', ');
        document.getElementById('exportModal')?.classList.add('show');
    }
    copyExport(type) { if (type === 'figma') { const size = 100; const colors = this.favorites.length ? this.favorites.map(f => f.hex) : [this.rgbToHex(this.r, this.g, this.b)]; const rects = colors.map((c, i) => `<rect x="${i*(size+20)}" y="0" width="${size}" height="${size}" fill="${c}" rx="12"/>`).join(''); this.fallbackCopy(`<svg width="${colors.length*(size+20)}" height="${size}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`, 'Figma SVG가 복사되었습니다.'); } else { const el = document.getElementById(type === 'css' ? 'exportCssCode' : type === 'tw' ? 'exportTwCode' : 'exportHexCode'); if (el) this.fallbackCopy(el.textContent, '코드가 복사되었습니다!'); } }

    displaySimilarColors() {
        if (!this.similarColors || typeof findSimilarColors === 'undefined') return;
        this.similarColors.innerHTML = findSimilarColors(this.r, this.g, this.b, 8).map(({ name, hex }) => {
            const safeName = this.sanitizeInput(name);
            const safeHex = this.sanitizeInput(hex);
            const clickName = safeName.replace(/'/g, "\\'");
            return `<div class="similar-color-group"><div class="similar-color-item" style="background-color:${safeHex}" onclick="app.selectSimilarColor('${safeHex}','${clickName}')"><div class="similar-color-tooltip"><span class="tooltip-name">${safeName}</span><span class="tooltip-hex">${safeHex}</span></div></div><span class="similar-color-label">${safeName}</span></div>`;
        }).join('');
    }
    selectSimilarColor(hex, name) { this.setColorFromHex(hex); this.showToast(name); }
    rgbToHex(r, g, b) { return '#' + [r, g, b].map(x => { const h = x.toString(16); return h.length === 1 ? '0' + h : h; }).join('').toUpperCase(); }
    
    sanitizeInput(str) {
        if (!str) return '';
        return String(str).replace(/[&<>"']/g, (m) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#x27;'
        })[m]);
    }

    hexToRgb(hex) { const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex); return r ? { r: parseInt(r[1], 16), g: parseInt(r[2], 16), b: parseInt(r[3], 16) } : null; }
    rgbToCmyk(r, g, b) {
        const k = Math.min(1 - r / 255, 1 - g / 255, 1 - b / 255);
        if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
        return {
            c: Math.round((1 - r / 255 - k) / (1 - k) * 100),
            m: Math.round((1 - g / 255 - k) / (1 - k) * 100),
            y: Math.round((1 - b / 255 - k) / (1 - k) * 100),
            k: Math.round(k * 100)
        };
    }
    cmykToRgb(c, m, y, k) {
        c = Math.max(0, Math.min(100, c)) / 100;
        m = Math.max(0, Math.min(100, m)) / 100;
        y = Math.max(0, Math.min(100, y)) / 100;
        k = Math.max(0, Math.min(100, k)) / 100;
        return {
            r: Math.round(255 * (1 - c) * (1 - k)),
            g: Math.round(255 * (1 - m) * (1 - k)),
            b: Math.round(255 * (1 - y) * (1 - k))
        };
    }
    setColorFromHex(hex) { if (!hex) return; try { this.playClickSound(); } catch(e) {} const rgb = this.hexToRgb(hex); if (rgb) { this.r = rgb.r; this.g = rgb.g; this.b = rgb.b; this.selectedChannel = null; this.isRouletting = false; this.updateColor(); } }
    reset() { this.r = this.g = this.b = 0; this.updateColor(); this.showToast('리셋되었습니다'); setTimeout(() => this.startRoulette(), 300); }
    copyToClipboard(type) { this.fallbackCopy(type === 'hex' ? (this.hexValue?.textContent||'') : `rgb(${this.r}, ${this.g}, ${this.b})`, type === 'hex' ? 'HEX 복사됨' : 'RGB 복사됨'); }
    fallbackCopy(text, msg) { const run = () => { this.showToast(msg); try { this.playSuccessSound(); } catch(e) {} }; if (navigator.clipboard) navigator.clipboard.writeText(text).then(run).catch(() => this.forceExecCopy(text, msg)); else this.forceExecCopy(text, msg); }
    forceExecCopy(text, msg) { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); this.showToast(msg); try { this.playSuccessSound(); } catch(e) {} } catch (e) {} document.body.removeChild(ta); }
    searchColor() {
        const queryVal = this.sanitizeInput(this.colorInput.value).trim();
        if (!queryVal) {
            this.searchResults.innerHTML = '';
            return;
        }

        const q = queryVal.toLowerCase();
        // RGB 또는 CMYK 직접 입력 파싱
        let targetRgbQuery = null;
        const cmykMatch = q.match(/^cmyk\s*\(?\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/i) ||
                          (!q.startsWith('rgb') && q.match(/^(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})$/));
        const rgbMatch = q.match(/^rgb\s*\(?\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/i) ||
                         (!cmykMatch && q.match(/^(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})$/));
        if (cmykMatch) {
            targetRgbQuery = this.cmykToRgb(parseInt(cmykMatch[1]), parseInt(cmykMatch[2]), parseInt(cmykMatch[3]), parseInt(cmykMatch[4]));
        } else if (rgbMatch) {
            targetRgbQuery = {
                r: Math.min(255, parseInt(rgbMatch[1])),
                g: Math.min(255, parseInt(rgbMatch[2])),
                b: Math.min(255, parseInt(rgbMatch[3]))
            };
        }
        if (targetRgbQuery && typeof findSimilarColors !== 'undefined') {
            const exactHex = this.rgbToHex(targetRgbQuery.r, targetRgbQuery.g, targetRgbQuery.b);
            const similar = findSimilarColors(targetRgbQuery.r, targetRgbQuery.g, targetRgbQuery.b, 15);
            const combined = [{ name: (this.lang === 'kr' ? '입력값' : 'Input') + ` (${exactHex})`, name_en: `Input (${exactHex})`, hex: exactHex }, ...similar];
            this.searchResults.innerHTML = combined.map(item => {
                const displayName = (this.lang === 'en' && item.name_en) ? item.name_en : item.name;
                const safeName = this.sanitizeInput(displayName);
                const clickName = safeName.replace(/'/g, "\\'");
                return `<div class="search-result-item" onclick="app.setColorFromHex('${item.hex}'); app.showToast('${clickName}')" style="display:flex; align-items:center; gap:12px; padding:12px; border-radius:14px; border:1px solid var(--border-color); background:var(--card-bg); cursor:pointer; transition:all 0.2s;"><div style="width:36px; height:36px; border-radius:10px; background-color:${item.hex}; border:1px solid rgba(0,0,0,0.05); flex-shrink:0;"></div><div style="display:flex; flex-direction:column; gap:2px; overflow:hidden;"><div style="font-weight:800; font-size:14px; color:var(--text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${safeName}</div><div style="font-family:'Monaco', monospace; font-size:11px; color:var(--secondary-text);">${item.hex}</div></div></div>`;
            }).join('');
            return;
        }
        // 영타 오타 한글 보정 변환값 구하기 (예: rkdmf -> 가을)
        const korQ = convertQwertyToKorean(queryVal).toLowerCase();
        const sortSelect = document.getElementById('colorSearchSort');
        const sortMode = sortSelect ? sortSelect.value : 'relevance';

        // 1. 전체 색상 데이터 수집 (designerColors + colorNameReferences 합치기 및 중복 제거)
        const allColorsMap = new Map();

        // designerColors에서 수집
        if (typeof designerColors !== 'undefined') {
            for (const colors of Object.values(designerColors)) {
                for (const c of colors) {
                    allColorsMap.set(c.hex.toLowerCase(), {
                        name: c.name,
                        name_en: c.name_en || '',
                        hex: c.hex,
                        tags: []
                    });
                }
            }
        }

        // colorNameReferences에서 수집 (태그 보강)
        if (typeof colorNameReferences !== 'undefined') {
            for (const [name, color] of Object.entries(colorNameReferences)) {
                const hexKey = color.hex.toLowerCase();
                const existing = allColorsMap.get(hexKey) || { name: name, name_en: color.name_en || '', hex: color.hex, tags: [] };
                existing.tags = Array.from(new Set([...(existing.tags || []), ...(color.tags || [])]));
                allColorsMap.set(hexKey, existing);
            }
        }

        const list = Array.from(allColorsMap.values());
        const results = [];

        // 2. 가중치 계산 루프
        for (const item of list) {
            let score = 0;
            const nameKo = item.name.toLowerCase();
            const nameEn = item.name_en.toLowerCase();
            const hex = item.hex.toLowerCase();
            const tags = item.tags.map(t => t.toLowerCase());

            // 원래 검색어(q) 기준 가중치
            if (nameKo === q || nameEn === q) score += 100;
            else if (nameKo.startsWith(q) || nameEn.startsWith(q)) score += 80;
            else if (nameKo.includes(q) || nameEn.includes(q)) score += 50;

            if (hex.includes(q)) score += 20;
            if (tags.some(t => t === q)) score += 40;
            else if (tags.some(t => t.includes(q))) score += 20;

            // 한글 변환 검색어(korQ) 기준 가중치 (영타로 쳤을 경우 가산점)
            if (korQ && korQ !== q) {
                if (nameKo === korQ) score += 90;
                else if (nameKo.startsWith(korQ)) score += 70;
                else if (nameKo.includes(korQ)) score += 40;
                if (tags.some(t => t === korQ)) score += 30;
                else if (tags.some(t => t.includes(korQ))) score += 15;
            }

            if (score > 0) {
                results.push({ item, score });
            }
        }

        // 3. 정렬 모드 적용
        if (sortMode === 'relevance') {
            results.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
        } else if (sortMode === 'name_asc') {
            results.sort((a, b) => a.item.name.localeCompare(b.item.name));
        } else if (sortMode === 'name_desc') {
            results.sort((a, b) => b.item.name.localeCompare(a.item.name));
        } else if (sortMode === 'hex_asc') {
            results.sort((a, b) => a.item.hex.localeCompare(b.item.hex));
        }

        // 4. 최대 16개 노출 및 렌더링
        const displayLimit = 16;
        const sliced = results.slice(0, displayLimit);

        if (sliced.length === 0) {
            const emptyText = this.lang === 'kr' ? '검색 결과가 없습니다.' : 'No results found.';
            this.searchResults.innerHTML = '<div style="grid-column:1/-1; padding:20px; text-align:center; color:var(--secondary-text); font-weight:700;">' + emptyText + '</div>';
            return;
        }

        let innerHTML = '';
        for (let idx = 0; idx < sliced.length; idx++) {
            const item = sliced[idx].item;
            const displayName = (this.lang === 'en' && item.name_en) ? item.name_en : item.name;
            const safeDisplayName = this.sanitizeInput(displayName);
            const clickToastName = safeDisplayName.replace(/'/g, "\\'");
            const safeHex = this.sanitizeInput(item.hex);
            innerHTML += '<div class="search-result-item" onclick="app.setColorFromHex(\'' + safeHex + '\'); app.showToast(\'' + clickToastName + '\')" ' +
                         'style="display:flex; align-items:center; gap:12px; padding:12px; border-radius:14px; border:1px solid var(--border-color); background:var(--card-bg); cursor:pointer; transition:all 0.2s; box-shadow:0 2px 8px rgba(0,0,0,0.02);" ' +
                         'onmouseover="this.style.transform=\'translateY(-2px)\'; this.style.borderColor=\'var(--accent-color)\';" ' +
                         'onmouseout="this.style.transform=\'none\'; this.style.borderColor=\'var(--border-color)\';">' +
                         '<div class="search-result-color" style="width:36px; height:36px; border-radius:10px; background-color:' + safeHex + '; border:1px solid rgba(0,0,0,0.05); flex-shrink:0;"></div>' +
                         '<div class="search-result-info" style="display:flex; flex-direction:column; gap:2px; overflow:hidden;">' +
                         '<div class="search-result-name" style="font-weight:800; font-size:14px; color:var(--text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + safeDisplayName + '</div>' +
                         '<div class="search-result-hex" style="font-family:\'Monaco\', monospace; font-size:11px; color:var(--secondary-text);">' + safeHex + '</div>' +
                         '</div>' +
                         '</div>';
        }
        this.searchResults.innerHTML = innerHTML;
    }

    adjustColor(step) { const clamp = v => Math.max(0, Math.min(255, v)); if (this.selectedChannel) this[this.selectedChannel] = clamp(this[this.selectedChannel] + step); else { if (this.r + step >= 0 && this.r + step <= 255) this.r = clamp(this.r + step); else if (this.g + step >= 0 && this.g + step <= 255) this.g = clamp(this.g + step); else if (this.b + step >= 0 && this.b + step <= 255) this.b = clamp(this.b + step); } this.updateColor(); }
    mobileAdjust(step) { if (!this.selectedChannel || this.isRouletting) return; this[this.selectedChannel] = Math.max(0, Math.min(255, this[this.selectedChannel] + step)); this.updateColor(); }
    setSelectedChannel(channel) { this.selectedChannel = this.selectedChannel === channel ? null : channel; [['r', this.rItem], ['g', this.gItem], ['b', this.bItem]].forEach(([ch, el]) => el?.classList.toggle('channel-selected', this.selectedChannel === ch)); if (this.mobileAdjLabel) this.mobileAdjLabel.textContent = this.selectedChannel ? { r: 'R 채널', g: 'G 채널', b: 'B 채널' }[this.selectedChannel] : '채널 선택'; }

    handleKeyPress(e) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;

        const isInspoTab = document.getElementById('today')?.classList.contains('active');
        const isInspTab = document.getElementById('inspiration')?.classList.contains('active');

        if (e.code === 'Space' || e.code === 'Tab') {
            e.preventDefault();
            if (isInspTab) {
                if (this.reelRunning || this.reelDecelerating) {
                    this.stopInspirationReel();
                } else {
                    this.startInspirationReel();
                }
            } else if (isInspoTab) {
                if (e.code === 'Space') this.inspoNext();
                else this.inspoPrev();
            } else if (e.code === 'Space') {
                this.startRoulette();
            }
        } else if (e.code === 'ArrowUp') {
            e.preventDefault(); this.adjustColor(1);
        } else if (e.code === 'ArrowDown') {
            e.preventDefault(); this.adjustColor(-1);
        } else if (e.code === 'ArrowLeft') {
            if (isInspoTab) { e.preventDefault(); this.inspoPrev(); }
        } else if (e.code === 'ArrowRight') {
            if (isInspoTab) { e.preventDefault(); this.inspoNext(); }
        }
    }

    showToast(message) { if(!this.toast) return; this.toast.textContent = message; this.toast.classList.add('show'); clearTimeout(this._toastTimer); this._toastTimer = setTimeout(() => this.toast.classList.remove('show'), 2200); }

    initFeedbackUI() {
        const fab = document.getElementById('fabFeedback'); if (fab) fab.onclick = () => this.openFeedbackModal();
        const closeBtn = document.getElementById('closeFeedbackBtn'); if (closeBtn) closeBtn.onclick = () => document.getElementById('feedbackModal')?.classList.remove('show');
        const cancelBtn = document.getElementById('btnCancelFb'); if (cancelBtn) cancelBtn.onclick = () => document.getElementById('feedbackModal')?.classList.remove('show');
        const submitBtn = document.getElementById('btnSubmitFb');
        if (submitBtn) {
            submitBtn.onclick = async () => {
                const textEl = document.getElementById('fbText'); const rating = this.currentRating || 5;
                const rawText = textEl?.value ? textEl.value.trim() : '';
                if (!rawText) return this.showToast('내용을 입력해주세요.');
                if (rawText.length > 1000) return this.showToast('피드백은 1000자 이내로 입력해주세요.');
                const text = this.sanitizeInput(rawText);
                this.showToast('피드백이 전송되었습니다. 감사합니다!');
                document.getElementById('feedbackModal')?.classList.remove('show');
                if (textEl) textEl.value = '';
                if (this.supabase) await this.supabase.from('feedbacks').insert([{ rating: parseInt(rating), text, created_at: new Date() }]);
                else { const fbs = JSON.parse(localStorage.getItem('designpick_feedbacks') || '[]'); fbs.push({ rating: parseInt(rating), text, date: new Date() }); localStorage.setItem('designpick_feedbacks', JSON.stringify(fbs)); }
            };
        }
        const stars = document.querySelectorAll('.rating-star');
        stars.forEach(s => {
            s.onclick = () => {
                const val = s.dataset.rating; this.currentRating = val;
                stars.forEach(star => star.classList.toggle('active', parseInt(star.dataset.rating) <= parseInt(val)));
            };
        });
    }
    openFeedbackModal() { document.getElementById('feedbackModal')?.classList.add('show'); }
    openBrandResourceModal() { document.getElementById('brandResourceModal')?.classList.add('show'); }

    initFonts() { const playground = document.getElementById('fontPlayground'); if (playground) playground.addEventListener('input', (e) => { const text = e.target.value; document.querySelectorAll('.font-preview-text').forEach(el => el.textContent = text || el.dataset.original); }); }
    renderFonts() {
        const grid = document.getElementById('fontsGrid'); if (!grid || typeof designFonts === 'undefined') return;
        grid.innerHTML = designFonts.map(f => {
            if (!this.fontLoaded.has(f.id)) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = f.url; document.head.appendChild(link); this.fontLoaded.add(f.id); }
            const cat = this.lang === 'kr' ? f.category_kr : f.category; const note = this.lang === 'kr' ? f.note : f.note_en;
            const trans = uiTranslations[this.lang];
            return `<div class="font-card-v2" style="font-family: ${f.family}"><div class="font-card-header"><div class="font-info-meta"><span class="font-cat-badge">${cat}</span><h3 class="font-main-name">${f.name}</h3></div><button class="btn-font-copy" onclick="app.copyFontStack(\'${f.family}\')">${trans.font_copy_stack}</button></div><div class="font-preview-area"><p class="font-preview-text" data-original="${f.sample}">${f.sample}</p></div><div class="font-card-footer"><div class="designer-note-box"><span class="note-label">${trans.font_designer_note}</span><p class="note-content">${note}</p></div><div class="font-pairing-box"><span class="pair-label">${trans.font_pairing}:</span><span class="pair-value">${f.pair}</span></div></div></div>`;
        }).join('');
    }
    copyFontStack(family) { const stack = `font-family: ${family};`; navigator.clipboard.writeText(stack).then(() => this.showToast(this.lang === 'kr' ? '폰트 스택이 복사되었습니다.' : 'Font stack copied.')); }

    openAdminDashboard() { document.getElementById('adminAuthModal')?.classList.add('show'); }
    verifyAdmin() {
        const pw = document.getElementById('adminPassword')?.value;
        if (pw === 'rgb') {
            document.getElementById('adminAuthModal')?.classList.remove('show');
            const modal = document.getElementById('adminModal');
            if (modal) {
                this.renderAdminFeedbacks(); modal.classList.add('show'); this.showToast('실시간 동기화 활성화됨');
                if (this.supabase) {
                    this.feedbackChannel = this.supabase.channel('admin-feedbacks').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feedbacks' }, () => { this.renderAdminFeedbacks(); this.showToast('새로운 피드백! 🔔'); }).subscribe();
                }
            }
        } else this.showToast('비밀번호가 틀렸습니다.');
    }
    async renderAdminFeedbacks() {
        const list = document.getElementById('adminFeedbackList'); if (!list) return;
        list.innerHTML = '<div style="text-align:center; padding:40px; color:#888;">데이터를 불러오는 중...</div>';
        let feedbacks = [];
        if (this.supabase) { const { data, error } = await this.supabase.from('feedbacks').select('*').order('created_at', { ascending: false }); if (!error) feedbacks = data; }
        else feedbacks = JSON.parse(localStorage.getItem('designpick_feedbacks') || '[]').reverse();
        if (feedbacks.length === 0) { list.innerHTML = '<div style="text-align:center; padding:40px; color:#888;">수집된 피드백이 없습니다.</div>'; return; }
        list.innerHTML = feedbacks.map(f => `<div class="admin-fb-item"><div class="admin-fb-meta"><span class="admin-fb-rating">${'★'.repeat(f.rating)}</span><span class="admin-fb-date">${new Date(f.created_at || f.date).toLocaleString()}</span></div><div class="admin-fb-text">${this.sanitizeInput(f.text)}</div></div>`).join('');
    }
    exportFeedbacks() { const fbs = localStorage.getItem('designpick_feedbacks') || '[]'; const blob = new Blob([fbs], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `designpick_feedbacks_${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); this.showToast('데이터를 다운로드합니다.'); }

    /* ─── Theme Management ─── */
    initTheme() {
        this.currentTheme = localStorage.getItem('designpick_theme') || 'light';
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        this.updateThemeIcons();
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        localStorage.setItem('designpick_theme', this.currentTheme);
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        this.updateThemeIcons();
        this.playClickSound();
    }

    updateThemeIcons() {
        const sun = document.getElementById('themeIconSun');
        const moon = document.getElementById('themeIconMoon');
        if (!sun || !moon) return;
        if (this.currentTheme === 'dark') {
            sun.style.display = 'none';
            moon.style.display = 'block';
        } else {
            sun.style.display = 'block';
            moon.style.display = 'none';
        }
    }
}

let app;
window.addEventListener('DOMContentLoaded', () => {
    try {

    app = new ColorPalette();
    document.querySelectorAll('.nav-tab').forEach(btn => btn.addEventListener('click', function () { app.switchTab(this.getAttribute('data-tab')); }));
    
    // Theme Init
    app.initTheme();
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => app.toggleTheme());

    // Render Academy Guides
    function renderAcademyGuides() {
        const renderGrid = (id, data) => {
            const container = document.getElementById(id);
            if (!container || !data) return;
            container.innerHTML = data.map(item => `
                <div class="info-card-v2" style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 20px; padding: 24px;">
                    <h3 class="card-title-v3" style="font-size: 18px; font-weight: 700; margin-bottom: 12px; color: var(--text-color);">${item.title}</h3>
                    <div class="card-body-v3" style="color: var(--secondary-text); font-size: 15px; line-height: 1.6;">${item.content}</div>
                </div>
            `).join('');
        };
        
        if (typeof logoDesignGuide !== 'undefined') renderGrid('logoDesignContent', logoDesignGuide);
        if (typeof designFieldsGuide !== 'undefined') renderGrid('designFieldsContent', designFieldsGuide);
        if (typeof mockupGuide !== 'undefined') renderGrid('mockupsContent', mockupGuide);
        if (typeof brandingGuide !== 'undefined') renderGrid('brandingContent', brandingGuide);
        if (typeof typographyGuide !== 'undefined') renderGrid('typographyContent', typographyGuide);
        if (typeof uiuxGuide !== 'undefined') renderGrid('uiuxContent', uiuxGuide);
        if (typeof portfolioGuide !== 'undefined') renderGrid('portfolioContent', portfolioGuide);
    }
    renderAcademyGuides();

    } catch(err) {
        const errDiv = document.createElement('div');
        errDiv.style.cssText = 'position:fixed;top:0;left:0;width:100%;background:red;color:white;padding:20px;z-index:99999;font-weight:bold;font-size:16px;word-break:break-all;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,0.5);';
        errDiv.innerHTML = '🚨 브라우저 초기화 런타임 에러: ' + err.message + '<br>Stack: ' + err.stack;
        document.body.appendChild(errDiv);
        console.error(err);
    }
});



function convertQwertyToKorean(englishText) {
    if (!englishText) return '';
    const englishToKoreanMap = {
        'a': 'ㅁ', 'b': 'ㅠ', 'c': 'ㅊ', 'd': 'ㅇ', 'e': 'ㄷ', 'f': 'ㄹ', 'g': 'ㅎ', 'h': 'ㅗ',
        'i': 'ㅑ', 'j': 'ㅓ', 'k': 'ㅏ', 'l': 'ㅣ', 'm': 'ㅡ', 'n': 'ㅜ', 'o': 'ㅐ', 'p': 'ㅔ',
        'q': 'ㅂ', 'r': 'ㄱ', 's': 'ㄴ', 't': 'ㅅ', 'u': 'ㅕ', 'v': 'ㅍ', 'w': 'ㅈ', 'x': 'ㅌ',
        'y': 'ㅛ', 'z': 'ㅋ',
        'A': 'ㅁ', 'B': 'ㅠ', 'C': 'ㅊ', 'D': 'ㅇ', 'E': 'ㄸ', 'F': 'ㄹ', 'G': 'ㅎ', 'H': 'ㅗ',
        'I': 'ㅑ', 'J': 'ㅓ', 'K': 'ㅏ', 'L': 'ㅣ', 'M': 'ㅡ', 'N': 'ㅜ', 'O': 'ㅒ', 'P': 'ㅖ',
        'Q': 'ㅃ', 'R': 'ㄲ', 'S': 'ㄴ', 'T': 'ㅆ', 'U': 'ㅕ', 'V': 'ㅍ', 'W': 'ㅉ', 'X': 'ㅌ',
        'Y': 'ㅛ', 'Z': 'ㅋ'
    };

    let letters = '';
    for (let i = 0; i < englishText.length; i++) {
        const char = englishText[i];
        letters += englishToKoreanMap[char] || char;
    }

    const choList = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    const jungList = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', '요', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
    const jongList = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    
    const doubleJongMap = {
        'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ',
        'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ',
        'ㅂㅅ': 'ㅄ'
    };
    const doubleJungMap = {
        'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
        'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ',
        'ㅡㅣ': 'ㅢ'
    };

    const array = letters.split('');
    let result = '';
    let i = 0;

    while (i < array.length) {
        let cho = array[i];
        let choIdx = choList.indexOf(cho);

        if (choIdx === -1) {
            result += cho;
            i++;
            continue;
        }

        if (i + 1 >= array.length) {
            result += cho;
            break;
        }

        let jung = array[i + 1];
        let jungIdx = jungList.indexOf(jung);

        if (jungIdx === -1) {
            result += cho;
            i++;
            continue;
        }

        if (i + 2 < array.length) {
            const nextJung = array[i + 2];
            const combinedJung = doubleJungMap[jung + nextJung];
            if (combinedJung) {
                jung = combinedJung;
                jungIdx = jungList.indexOf(combinedJung);
                array.splice(i + 2, 1);
            }
        }

        let jong = '';
        let jongIdx = 0;

        if (i + 2 < array.length) {
            let possibleJong = array[i + 2];
            let possibleJongIdx = jongList.indexOf(possibleJong);

            let isNextVowel = false;
            if (i + 3 < array.length) {
                if (jungList.indexOf(array[i + 3]) !== -1) {
                    isNextVowel = true;
                }
            }

            if (possibleJongIdx !== -1 && !isNextVowel) {
                if (i + 3 < array.length) {
                    const nextNextJong = array[i + 3];
                    const combinedJong = doubleJongMap[possibleJong + nextNextJong];
                    let isNextNextVowel = false;
                    if (i + 4 < array.length) {
                        if (jungList.indexOf(array[i + 4]) !== -1) {
                            isNextNextVowel = true;
                        }
                    }

                    if (combinedJong && !isNextNextVowel) {
                        jong = combinedJong;
                        jongIdx = jongList.indexOf(combinedJong);
                        i += 2;
                    } else {
                        jong = possibleJong;
                        jongIdx = possibleJongIdx;
                        i += 1;
                    }
                } else {
                    jong = possibleJong;
                    jongIdx = possibleJongIdx;
                    i += 1;
                }
            }
        }

        const code = (choIdx * 21 + jungIdx) * 28 + jongIdx + 0xAC00;
        result += String.fromCharCode(code);
        i += 2;
    }
    return result;
}

function findSimilarColors(r, g, b, count = 8) {
    if (typeof designerColors === 'undefined') return [];
    const distances = [];
    const seen = new Set();
    
    for (const colors of Object.values(designerColors)) {
        for (const c of colors) {
            const hexLower = c.hex.toLowerCase();
            if (seen.has(hexLower)) continue;
            seen.add(hexLower);
            const hex = c.hex.replace('#', '');
            const cr = parseInt(hex.substring(0, 2), 16);
            const cg = parseInt(hex.substring(2, 4), 16);
            const cb = parseInt(hex.substring(4, 6), 16);
            const distance = (cr - r) ** 2 + (cg - g) ** 2 + (cb - b) ** 2;
            distances.push({ name: c.name, name_en: c.name_en, hex: c.hex, distance });
        }
    }
    
    return distances.sort((a, b) => a.distance - b.distance).slice(0, count);
}




