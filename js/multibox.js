/**
 * multibox.js
 * Behaviour of the multibox menu: open/close, Esc, focus, loader, OSM maps and background tilt.
 * Works on markup rendered by the server (Zope) or by js/template.js; load it after the markup.
 *
 * Markup it reads:
 *   <body class="loading" data-preload="img.jpg">   loader waits for this image (4 s fallback)
 *   <div class="box__map" data-map='{...}'>          center, zoom, scrollZoom, markers, tiles, attribution
 *                                                    (nothing is fetched from other servers before consent, see "Map consent")
 *   <a href="#privacy-settings">                     optional: deletes the consent cookie (or any element with data-map-consent-reset)
 *   <div class="hero" data-tilt="4">                 optional: background tilt with 4 layers (1–8)
 *   <script src="multibox.js" data-leaflet="…/">     optional: self-hosted leaflet.js/.css (default: unpkg with SRI)
 *           data-consent-years="1" data-privacy-url="…"   optional: lifetime of the consent cookie, privacy policy link
 */
{
    const LEAFLET_CDN = 'https://unpkg.com/leaflet@1.9.4/dist/';
    // SRI hashes of Leaflet 1.9.4, only checked for the CDN copy.
    const LEAFLET_SRI = {
        'leaflet.css': 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
        'leaflet.js': 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    };
    const SCRIPT_DATA = document.currentScript?.dataset || {};
    const LEAFLET_URL = SCRIPT_DATA.leaflet || LEAFLET_CDN;
    const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

    // ---------------------------------------------------------------- Maps

    const maps = [];

    const pin = (el, file) => {
        if ( LEAFLET_URL !== LEAFLET_CDN ) return;
        el.integrity = LEAFLET_SRI[file];
        el.crossOrigin = '';
    };

    const load = (el) => new Promise((resolve, reject) => {
        el.onload = resolve;
        el.onerror = reject;
        document.head.append(el);
    });

    // Wait for the CSS as well as the JS: the map layout needs it, and without it
    // Leaflet guesses the marker image path wrongly (".../leafletmarker-icon.png").
    const loadLeaflet = () => window.L ? Promise.resolve(window.L) : (() => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `${LEAFLET_URL}leaflet.css`;
        pin(link, 'leaflet.css');
        const script = document.createElement('script');
        script.src = `${LEAFLET_URL}leaflet.js`;
        pin(script, 'leaflet.js');
        return Promise.all([load(link), load(script)]).then(() => {
            // Explicit, so the marker icons never depend on the path detection.
            window.L.Icon.Default.imagePath = `${LEAFLET_URL}images/`;
            return window.L;
        });
    })();

    const mapFailed = (el) => {
        const status = el.querySelector('.box__map-status');
        if ( status ) status.textContent = 'The map could not be loaded.';
    };

    const buildMaps = (all) => {
        // Each map only once (a box's "Load map" and the banner's "Allow maps" may both ask).
        const els = all.filter(el => !el.dataset.mapStarted);
        els.forEach(el => { el.dataset.mapStarted = ''; });
        return els.length ? createMaps(els) : Promise.resolve();
    };

    const createMaps = (els) => loadLeaflet().then(L => {
        els.forEach(el => {
            let box;
            try { box = JSON.parse(el.dataset.map); }
            catch { mapFailed(el); return; }
            el.textContent = '';
            const map = L.map(el, {
                center: box.center,
                zoom: box.zoom ?? 13,
                scrollWheelZoom: !!box.scrollZoom
            });
            L.tileLayer(box.tiles || OSM_TILES, {
                maxZoom: 19,
                attribution: box.attribution || OSM_ATTRIBUTION
            }).addTo(map);
            (box.markers || []).forEach(m => {
                const marker = L.marker(m.position).addTo(map);
                // Popup content as an element so the text is never parsed as HTML.
                if ( m.popup ) {
                    const popup = document.createElement('span');
                    popup.textContent = m.popup;
                    marker.bindPopup(popup);
                }
            });
            maps.push(map);
        });
    }).catch(() => els.forEach(mapFailed));

    // ---------------------------------------------------------------- Map consent (DSGVO / TDDDG)
    // Map tiles (and Leaflet from the CDN) come from other servers, which then get the
    // visitor's IP address. So on the first visit a banner asks once; the answer (yes or no)
    // is kept in the cookie "multibox_consent" for `consentYears` years (default 1):
    //   yes:<host> <host>   these servers are allowed; a new one asks again
    //   no                  never ask again; each map box offers "Load map" instead
    // Settings: data-consent-years / data-privacy-url on the script tag (Zope), or
    // window.SITE_CONFIG.privacy = {consentYears, url} (template.html).
    // A link to #privacy-settings (e.g. in the footer) or [data-map-consent-reset] deletes the cookie.
    // Servers on the page's own origin need no consent.

    const CONSENT_COOKIE = 'multibox_consent';
    const privacy = {
        years: Number(SCRIPT_DATA.consentYears ?? window.SITE_CONFIG?.privacy?.consentYears) || 1,
        url: SCRIPT_DATA.privacyUrl ?? window.SITE_CONFIG?.privacy?.url
    };

    const TEXTS = {
        en: {
            banner: (hosts) => ['This site shows maps from ', ...hosts,
                '. Loading them sends your IP address to ', hosts.length > 1 ? 'these servers.' : 'this server.'],
            privacy: 'Privacy policy',
            allow: 'Allow maps',
            deny: 'No maps',
            label: 'Privacy',
            box: (hosts) => ['This map is loaded from ', ...hosts,
                '. Your browser then sends your IP address to ', hosts.length > 1 ? 'these servers.' : 'this server.'],
            load: 'Load map',
            always: 'Always load maps on this site',
            and: ' and ',
            loading: 'Loading map…'
        },
        de: {
            banner: (hosts) => ['Diese Seite zeigt Karten von ', ...hosts,
                '. Beim Laden wird Ihre IP-Adresse an ', hosts.length > 1 ? 'diese Server' : 'diesen Server',
                ' übertragen.'],
            privacy: 'Datenschutzerklärung',
            allow: 'Karten erlauben',
            deny: 'Keine Karten',
            label: 'Datenschutz',
            box: (hosts) => ['Diese Karte wird von ', ...hosts,
                ' geladen. Dabei wird Ihre IP-Adresse an ', hosts.length > 1 ? 'diese Server' : 'diesen Server',
                ' übertragen.'],
            load: 'Karte laden',
            always: 'Karten auf dieser Seite immer laden',
            and: ' und ',
            loading: 'Karte wird geladen…'
        }
    };
    const T = TEXTS[(document.documentElement.lang || 'en').slice(0, 2).toLowerCase()] || TEXTS.en;

    const make = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };

    // ['a', 'b', 'c'] → <strong>a</strong>, <strong>b</strong> and <strong>c</strong>
    const hostList = (hosts) => hosts.map(host => make('strong', {}, host))
        .flatMap((name, i, all) => i ? [i === all.length - 1 ? T.and : ', ', name] : [name]);

    const thirdParty = (url) => {
        try {
            const u = new URL(url.replace(/\{[a-z]\}/g, 'a'), location.href);
            return u.origin === location.origin ? null : u.host;
        }
        catch { return null; }
    };

    // The other servers a map needs, e.g. ['tile.openstreetmap.org', 'unpkg.com'].
    const mapHosts = (el) => {
        let box = {};
        try { box = JSON.parse(el.dataset.map); } catch {}
        const hosts = [thirdParty(box.tiles || OSM_TILES)];
        if ( !window.L ) hosts.push(thirdParty(LEAFLET_URL));
        return hosts.filter(Boolean);
    };

    // {decided: false} | {decided: true, hosts: [...]} (no: hosts empty)
    const readConsent = () => {
        const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
        if ( !match ) return {decided: false, hosts: []};
        const value = decodeURIComponent(match[1]);
        return {decided: true, hosts: value.startsWith('yes:') ? value.slice(4).split(' ').filter(Boolean) : []};
    };

    const writeConsent = (value, maxAge = Math.round(privacy.years * 365.25 * 86400)) => {
        const secure = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
    };

    const allowHosts = (hosts) =>
        writeConsent(`yes:${[...new Set([...readConsent().hosts, ...hosts])].join(' ')}`);

    const showLoading = (el) => el.replaceChildren(make('p', {className: 'box__map-status'}, T.loading));

    // A map box after "No maps": load this one map, or allow maps from now on.
    const boxPrompt = (el, hosts) => {
        const remember = make('input', {type: 'checkbox', className: 'box__map-remember'});
        const button = make('button', {type: 'button', className: 'box__map-load'}, T.load);
        button.addEventListener('click', () => {
            if ( remember.checked ) allowHosts(hosts);
            showLoading(el);
            buildMaps([el]);
        });
        el.replaceChildren(make('div', {className: 'box__map-consent'},
            make('p', {}, ...T.box(hostList(hosts))),
            button,
            make('label', {}, remember, ' ', T.always)));
    };

    // First visit: one banner for all maps of the page. Not modal; first in the tab order.
    const banner = (hosts, onAnswer) => {
        const allow = make('button', {type: 'button', className: 'consent__button'}, T.allow);
        const deny = make('button', {type: 'button', className: 'consent__button'}, T.deny);
        const text = make('p', {className: 'consent__text', id: 'consent-text'}, ...T.banner(hostList(hosts)));
        if ( privacy.url ) text.append(' ', make('a', {href: privacy.url}, T.privacy));
        const el = make('section', {className: 'consent'}, text, make('div', {className: 'consent__actions'}, deny, allow));
        el.setAttribute('aria-label', T.label);
        const answer = (yes) => {
            if ( yes ) allowHosts(hosts);
            else writeConsent('no');
            el.remove();
            onAnswer(yes);
        };
        allow.addEventListener('click', () => answer(true));
        deny.addEventListener('click', () => answer(false));
        document.body.prepend(el);
    };

    const initMaps = () => {
        const els = [...document.querySelectorAll('.box__map[data-map]')];
        if ( !els.length ) return;
        const consent = readConsent();
        const missing = (el) => mapHosts(el).filter(host => !consent.hosts.includes(host));
        const free = els.filter(el => !missing(el).length);
        const asking = els.filter(el => missing(el).length);
        if ( free.length ) buildMaps(free);
        if ( !asking.length ) return;
        // Each box can still be loaded on its own (also while the banner is open).
        asking.forEach(el => boxPrompt(el, missing(el)));
        if ( consent.decided && !consent.hosts.length ) return;   // said "no maps": don't ask again
        banner([...new Set(asking.flatMap(missing))], (yes) => {
            if ( yes ) { asking.forEach(showLoading); buildMaps(asking); }
        });
    };

    // Delegated, so a reset link added after this script (e.g. in a footer) works too.
    document.addEventListener('click', (ev) => {
        if ( !ev.target.closest?.('[data-map-consent-reset], a[href="#privacy-settings"]') ) return;
        ev.preventDefault();
        writeConsent('', 0);
        location.reload();
    });

    // ---------------------------------------------------------------- Open / close

    const menu = document.querySelector('.menu');
    if ( menu ) {
        const openCtrl = menu.querySelector('.action--menu');
        const closeCtrl = menu.querySelector('.action--close');

        // .menu--closed is only set after the first close, so the close button's
        // exit animation doesn't play on page load.
        const toggle = (open) => {
            menu.classList.toggle('menu--open', open);
            menu.classList.toggle('menu--closed', !open);
            openCtrl.setAttribute('aria-expanded', open);
            (open ? closeCtrl : openCtrl).focus();
            if ( open ) maps.forEach(map => map.invalidateSize());
        };

        openCtrl.addEventListener('click', () => toggle(true));
        closeCtrl.addEventListener('click', () => toggle(false));
        document.addEventListener('keydown', (ev) => {
            if ( ev.key === 'Escape' && menu.classList.contains('menu--open') ) toggle(false);
        });
    }
    initMaps();

    // ---------------------------------------------------------------- Background tilt
    // Copies of the background image follow the mouse (motion in template.css).
    // Only with a fine pointer that can hover, and not with reduced motion.

    const tiltHero = document.querySelector('.hero[data-tilt]');
    const tiltBg = tiltHero && tiltHero.querySelector('.hero__bg');
    if ( tiltBg && matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches ) {
        const layers = Math.min(Math.max(parseInt(tiltHero.dataset.tilt, 10) || 4, 1), 8);
        const {backgroundImage, backgroundPosition} = getComputedStyle(tiltBg);
        for (let l = 1; l <= layers; ++l) {
            const layer = document.createElement('div');
            layer.className = 'hero__bg-layer';
            layer.style.backgroundImage = backgroundImage;
            layer.style.backgroundPosition = backgroundPosition;
            layer.style.setProperty('--l', l);
            tiltBg.append(layer);
        }
        tiltBg.classList.add('hero__bg--tilt');

        // One update per frame, with the latest mouse position (-1 … 1 across the viewport).
        let lastEv, frame;
        document.addEventListener('mousemove', (ev) => {
            lastEv = ev;
            if ( frame || menu?.classList.contains('menu--open') ) return;
            frame = requestAnimationFrame(() => {
                frame = null;
                tiltBg.style.setProperty('--mx', (lastEv.clientX / innerWidth * 2 - 1).toFixed(3));
                tiltBg.style.setProperty('--my', (lastEv.clientY / innerHeight * 2 - 1).toFixed(3));
            });
        });

        const openCtrl = menu?.querySelector('.action--menu');
        openCtrl?.addEventListener('mouseenter', () => tiltBg.classList.add('hero__bg--rest'));
        openCtrl?.addEventListener('mouseleave', () => tiltBg.classList.remove('hero__bg--rest'));
    }

    // ---------------------------------------------------------------- Loader

    const done = () => document.body.classList.remove('loading');
    const preload = document.body.dataset.preload;
    if ( preload ) {
        const img = new Image();
        img.onload = img.onerror = done;
        img.src = preload;
        setTimeout(done, 4000);
    }
    else done();
}
