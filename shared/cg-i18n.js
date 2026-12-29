/* ============================================================
   CHROMIUM GAMES · ZERO-BUILD I18N RUNTIME (shared/cg-i18n.js)
   Include in <head> alongside cg-shell.js for zero-FOUC locale
   boot, EN <-> BS DOM round-tripping, Bosnian pluralization,
   diacritic folding, canvas latin-ext font preloading, and
   accessible language switcher & EN-content badge primitives.
   ============================================================ */
(function (window, document) {
    'use strict';

    var STORAGE_KEY = 'cg_lang';
    var DEFAULT_LANG = 'en';
    var SUPPORTED_LANGS = ['en', 'bs'];
    var LATIN_EXT_FAMILIES = [
        'Inknut Antiqua',
        'Inter',
        'JetBrains Mono',
        'Outfit',
        'DM Mono'
    ];
    var LATIN_EXT_SAMPLE = '\u010C\u0107\u0111\u0161\u017E\u010D\u0106\u0110\u0160\u017D'; // ČćđšžčĆĐŠŽ

    var dicts = { en: {}, bs: {} };
    var listeners = [];
    var fontsPreloaded = {};
    var bsPluralRules = null;
    var hasOwn = Object.prototype.hasOwnProperty;

    if (typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function') {
        try {
            bsPluralRules = new Intl.PluralRules('bs');
        } catch (e) {
            bsPluralRules = null;
        }
    }

    function normalizeLang(val) {
        if (typeof val !== 'string') return '';
        var code = val.trim().toLowerCase();
        return SUPPORTED_LANGS.indexOf(code) !== -1 ? code : '';
    }

    function readQueryLang() {
        try {
            var search = window.location && window.location.search;
            if (!search) return '';
            if (typeof URLSearchParams === 'function') {
                return normalizeLang(new URLSearchParams(search).get('lang') || '');
            }
            var m = /[?&]lang=([^&#]+)/i.exec(search);
            return m ? normalizeLang(decodeURIComponent(m[1])) : '';
        } catch (e) {
            return '';
        }
    }

    function readStorageLang() {
        try {
            return normalizeLang(window.localStorage.getItem(STORAGE_KEY) || '');
        } catch (e) {
            return '';
        }
    }

    function resolveInitialLang() {
        return readQueryLang() || readStorageLang() || DEFAULT_LANG;
    }

    var currentLang = resolveInitialLang();

    function applyHtmlLang(lang) {
        if (document.documentElement) {
            document.documentElement.lang = lang;
            document.documentElement.setAttribute('data-lang', lang);
        }
        if (document.body) {
            document.body.setAttribute('data-lang', lang);
        }
    }

    // Immediate zero-FOUC attribute sync on <html>
    applyHtmlLang(currentLang);

    /* ---------- Locale Dictionary Registry ---------- */
    function isUnsafeKey(k) {
        return k === '__proto__' || k === 'constructor' || k === 'prototype';
    }

    function mergeDict(lang, obj) {
        var code = normalizeLang(lang) || (typeof lang === 'string' ? lang.trim().toLowerCase() : '');
        if (!code || isUnsafeKey(code) || !obj || typeof obj !== 'object') return;
        if (!dicts[code]) dicts[code] = Object.create(null);
        var target = dicts[code];
        for (var key in obj) {
            if (hasOwn.call(obj, key) && !isUnsafeKey(key) && obj[key] !== undefined) {
                target[key] = obj[key];
            }
        }
    }

    function ingestGlobalQueue() {
        var queue = window.__CG_I18N__;
        if (!queue || typeof queue !== 'object') return;
        for (var lang in queue) {
            if (!hasOwn.call(queue, lang)) continue;
            var entry = queue[lang];
            if (Array.isArray(entry)) {
                for (var i = 0; i < entry.length; i++) {
                    mergeDict(lang, entry[i]);
                }
                queue[lang] = [];
            } else if (entry && typeof entry === 'object') {
                mergeDict(lang, entry);
            }
        }
    }

    window.__CG_I18N__ = window.__CG_I18N__ || {};
    ingestGlobalQueue();

    function register(lang, dict, opts) {
        if (!lang || !dict || typeof dict !== 'object') return;
        if (Array.isArray(dict)) {
            for (var i = 0; i < dict.length; i++) {
                mergeDict(lang, dict[i]);
            }
        } else {
            mergeDict(lang, dict);
        }
        var code = String(lang).trim().toLowerCase();
        var shouldApply = !opts || opts.apply !== false;
        if (shouldApply && code === currentLang && document.readyState !== 'loading') {
            applyDOM(document);
            syncSwitchers();
            syncEnContentBadges();
        }
    }

    /* ---------- Interpolation & Translation Helpers ---------- */
    function interpolate(template, params) {
        var str = template == null ? '' : String(template);
        if (!params || typeof params !== 'object') return str;
        return str.replace(/\{([a-zA-Z0-9_.-]+)\}/g, function (match, key) {
            if (hasOwn.call(params, key) && params[key] !== undefined && params[key] !== null) {
                return String(params[key]);
            }
            return match;
        });
    }

    function has(key, lang) {
        var code = normalizeLang(lang) || currentLang;
        return Boolean(dicts[code] && hasOwn.call(dicts[code], key) && dicts[code][key] !== undefined);
    }

    function t(key, fallbackOrParams, maybeParams) {
        var fallback;
        var params;
        if (typeof fallbackOrParams === 'string') {
            fallback = fallbackOrParams;
            params = maybeParams;
        } else if (fallbackOrParams && typeof fallbackOrParams === 'object') {
            fallback = undefined;
            params = fallbackOrParams;
        } else {
            fallback = undefined;
            params = maybeParams;
        }

        var value;
        if (currentLang !== 'en' && dicts[currentLang] && hasOwn.call(dicts[currentLang], key) && dicts[currentLang][key] !== undefined) {
            value = dicts[currentLang][key];
        } else if (fallback !== undefined) {
            value = fallback;
        } else if (dicts.en && hasOwn.call(dicts.en, key) && dicts.en[key] !== undefined) {
            value = dicts.en[key];
        } else {
            value = key;
        }

        return interpolate(value, params);
    }

    function bosnianPluralCategory(n) {
        var num = Number(n);
        if (!isFinite(num)) return 'other';
        if (bsPluralRules) {
            try {
                var rule = bsPluralRules.select(num);
                if (rule === 'one' || rule === 'few' || rule === 'other') return rule;
            } catch (e) { /* fall through to pure-JS fallback */ }
        }
        var abs = Math.abs(num);
        if (Math.floor(abs) !== abs) return 'other';
        var mod10 = abs % 10;
        var mod100 = abs % 100;
        if (mod10 === 1 && mod100 !== 11) return 'one';
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'few';
        return 'other';
    }

    function plural(n, forms, params) {
        if (!forms || typeof forms !== 'object') return String(n == null ? '' : n);
        var num = Number(n);
        var template;
        if (currentLang === 'en') {
            if (num === 1) {
                template = forms.enOne !== undefined ? forms.enOne : (forms.one !== undefined ? forms.one : forms.other);
            } else {
                template = forms.enOther !== undefined ? forms.enOther : (forms.other !== undefined ? forms.other : forms.one);
            }
        } else {
            var cat = bosnianPluralCategory(num);
            if (forms[cat] !== undefined) {
                template = forms[cat];
            } else if (forms.other !== undefined) {
                template = forms.other;
            } else if (forms.few !== undefined) {
                template = forms.few;
            } else {
                template = forms.one;
            }
        }

        var merged = { n: n };
        if (params && typeof params === 'object') {
            for (var k in params) {
                if (hasOwn.call(params, k) && !isUnsafeKey(k)) merged[k] = params[k];
            }
        }
        return interpolate(template == null ? '' : template, merged);
    }

    function fold(str) {
        var s = String(str == null ? '' : str).replace(/[\u0111\u0110]/g, 'd');
        if (typeof s.normalize === 'function') {
            s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return s.toLowerCase();
    }

    function compare(a, b) {
        return String(a == null ? '' : a).localeCompare(String(b == null ? '' : b), currentLang);
    }

    function formatNumber(n, options) {
        var num = Number(n);
        if (!isFinite(num)) return String(n == null ? '' : n);
        var locale = currentLang === 'bs' ? 'bs-BA' : 'en-US';
        try {
            return options ? num.toLocaleString(locale, options) : num.toLocaleString(locale);
        } catch (e) {
            return String(num);
        }
    }

    /* ---------- DOM Translation (Seamless EN -> BS -> EN) ---------- */
    function parseElementParams(el) {
        var raw = el.getAttribute('data-i18n-params');
        if (!raw) return null;
        try {
            var parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch (e) {
            return null;
        }
    }

    function selectMatching(root, selector) {
        var results = [];
        if (!root) return results;
        if (root.nodeType === 1 && typeof root.matches === 'function' && root.matches(selector)) {
            results.push(root);
        }
        if (typeof root.querySelectorAll === 'function') {
            var list = root.querySelectorAll(selector);
            for (var i = 0; i < list.length; i++) {
                results.push(list[i]);
            }
        }
        return results;
    }

    function applyAttribute(el, attrName, key, params) {
        if (!attrName || !key) return;
        if (!el._cgI18nAttrs) el._cgI18nAttrs = {};
        if (!hasOwn.call(el._cgI18nAttrs, attrName)) {
            var existing = el.getAttribute(attrName);
            el._cgI18nAttrs[attrName] = existing == null ? '' : existing;
        }
        var orig = el._cgI18nAttrs[attrName];
        if (currentLang === 'en') {
            el.setAttribute(attrName, params ? interpolate(orig, params) : orig);
        } else {
            el.setAttribute(attrName, t(key, orig, params));
        }
    }

    function applyDOM(root) {
        var target = root || document;
        if (!target) return;

        // 1. Text nodes (including <title data-i18n="...">)
        var textEls = selectMatching(target, '[data-i18n]');
        for (var i = 0; i < textEls.length; i++) {
            var el = textEls[i];
            var key = el.getAttribute('data-i18n');
            if (!key) continue;
            if (el._cgI18nEn === undefined) {
                el._cgI18nEn = el.textContent;
            }
            var params = parseElementParams(el);
            if (currentLang === 'en') {
                el.textContent = params ? interpolate(el._cgI18nEn, params) : el._cgI18nEn;
            } else {
                el.textContent = t(key, el._cgI18nEn, params);
            }
        }

        // 2. HTML nodes (inline <strong>, <a>, <kbd>, etc.)
        var htmlEls = selectMatching(target, '[data-i18n-html]');
        for (var j = 0; j < htmlEls.length; j++) {
            var hel = htmlEls[j];
            var hkey = hel.getAttribute('data-i18n-html');
            if (!hkey) continue;
            if (hel._cgI18nHtmlEn === undefined) {
                hel._cgI18nHtmlEn = hel.innerHTML;
            }
            var hparams = parseElementParams(hel);
            if (currentLang === 'en') {
                hel.innerHTML = hparams ? interpolate(hel._cgI18nHtmlEn, hparams) : hel._cgI18nHtmlEn;
            } else {
                hel.innerHTML = t(hkey, hel._cgI18nHtmlEn, hparams);
            }
        }

        // 3. Shorthand attributes
        var shorthands = [
            { selector: '[data-i18n-title]', dataAttr: 'data-i18n-title', targetAttr: 'title' },
            { selector: '[data-i18n-placeholder]', dataAttr: 'data-i18n-placeholder', targetAttr: 'placeholder' },
            { selector: '[data-i18n-aria]', dataAttr: 'data-i18n-aria', targetAttr: 'aria-label' }
        ];
        for (var s = 0; s < shorthands.length; s++) {
            var spec = shorthands[s];
            var nodes = selectMatching(target, spec.selector);
            for (var n = 0; n < nodes.length; n++) {
                var node = nodes[n];
                var akey = node.getAttribute(spec.dataAttr);
                if (!akey) continue;
                applyAttribute(node, spec.targetAttr, akey, parseElementParams(node));
            }
        }

        // 4. General attribute map: data-i18n-attr="title:k1,placeholder:k2,aria-label:k3"
        var attrEls = selectMatching(target, '[data-i18n-attr]');
        for (var a = 0; a < attrEls.length; a++) {
            var ael = attrEls[a];
            var rawMap = ael.getAttribute('data-i18n-attr');
            if (!rawMap) continue;
            var aparams = parseElementParams(ael);
            var pairs = rawMap.split(/[,;]/);
            for (var p = 0; p < pairs.length; p++) {
                var pair = pairs[p].trim();
                if (!pair) continue;
                var sep = pair.indexOf(':');
                if (sep <= 0) continue;
                var attrName = pair.slice(0, sep).trim();
                var attrKey = pair.slice(sep + 1).trim();
                if (attrName && attrKey) {
                    applyAttribute(ael, attrName, attrKey, aparams);
                }
            }
        }
    }

    /* ---------- Canvas latin-ext Font Preloading ---------- */
    function preloadLocaleFonts(lang) {
        var targetLang = normalizeLang(lang) || currentLang;
        if (targetLang !== 'bs') {
            return typeof Promise !== 'undefined' ? Promise.resolve() : null;
        }
        if (fontsPreloaded[targetLang]) return fontsPreloaded[targetLang];
        if (!document.fonts || typeof document.fonts.load !== 'function') {
            return typeof Promise !== 'undefined' ? Promise.resolve() : null;
        }

        var loads = [];
        var weights = ['400', '700'];
        for (var i = 0; i < LATIN_EXT_FAMILIES.length; i++) {
            var family = LATIN_EXT_FAMILIES[i];
            for (var w = 0; w < weights.length; w++) {
                try {
                    loads.push(
                        document.fonts.load(weights[w] + ' 16px "' + family + '"', LATIN_EXT_SAMPLE)
                            .catch(function () { return null; })
                    );
                } catch (e) { /* ignore */ }
            }
        }
        fontsPreloaded[targetLang] = typeof Promise !== 'undefined'
            ? Promise.all(loads).then(function () { return true; })
            : null;
        return fontsPreloaded[targetLang];
    }

    /* ---------- Fallback Base Styles for Standalone Pages ---------- */
    function ensureBaseStyles() {
        if (document.getElementById('cg-i18n-base-styles')) return;
        var head = document.head || document.documentElement;
        if (!head) return;
        var style = document.createElement('style');
        style.id = 'cg-i18n-base-styles';
        style.textContent = [
            '.cg-lang-switcher{display:inline-flex;align-items:center;padding:2px;gap:2px;height:36px;background:var(--bg-1,#101827);border:var(--b-w,2px) solid var(--line,#2d405b);border-radius:var(--r-sm,4px);box-shadow:2px 2px 0 rgba(0,0,0,0.22);font-family:var(--font-mono,"JetBrains Mono",monospace);box-sizing:border-box;flex-shrink:0;}',
            '.cg-lang-switcher .cg-lang-btn{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:100%;padding:0 6px;border:none;border-radius:max(2px,calc(var(--r-sm,4px) - 2px));background:transparent;color:var(--ink-muted,#a2afc0);font-family:inherit;font-size:0.7rem;font-weight:800;letter-spacing:0.5px;cursor:pointer;line-height:1;transition:background 0.14s ease,color 0.14s ease;}',
            '.cg-lang-switcher .cg-lang-btn:hover{color:var(--ink,#eef3f8);}',
            '.cg-lang-switcher .cg-lang-btn.active{background:var(--accent,#e4572e);color:var(--accent-fg,#ffffff);}',
            '.cg-lang-switcher .cg-lang-btn:focus-visible{outline:2px solid var(--accent,#e4572e);outline-offset:1px;}',
            '.cg-lang-switcher--floating{position:fixed;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));z-index:140;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}',
            '.cg-lang-switcher--bottom-right{top:auto;bottom:max(12px,env(safe-area-inset-bottom));}',
            '.cg-en-badge{display:inline-flex;align-items:center;gap:0.42rem;padding:0.26rem 0.58rem;border-radius:var(--r-sm,4px);border:1px solid var(--line-soft,rgba(190,215,242,0.24));background:var(--bg-1,rgba(16,24,39,0.9));color:var(--ink-muted,#a2afc0);font-family:var(--font-body,Inter,sans-serif);font-size:0.72rem;font-weight:600;line-height:1.25;max-width:100%;}',
            '.cg-en-badge[hidden]{display:none !important;}',
            '.cg-en-badge-code{display:inline-flex;align-items:center;justify-content:center;padding:0.1rem 0.34rem;border-radius:3px;background:var(--accent-soft,rgba(228,87,46,0.16));border:1px solid var(--accent,#e4572e);color:var(--accent,#e4572e);font-family:var(--font-mono,"JetBrains Mono",monospace);font-size:0.65rem;font-weight:800;letter-spacing:0.5px;flex-shrink:0;}',
            '.cg-en-badge--floating{position:fixed;bottom:max(12px,env(safe-area-inset-bottom));left:max(12px,env(safe-area-inset-left));z-index:115;box-shadow:2px 2px 0 rgba(0,0,0,0.2);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);max-width:calc(100vw - 24px);}'
        ].join('');
        head.appendChild(style);
    }

    /* ---------- UI Component: Switcher ---------- */
    function syncSwitchers() {
        if (!document.querySelectorAll) return;
        var switchers = document.querySelectorAll('.cg-lang-switcher');
        var groupLabel = t('shell.langSwitchAria', 'Switch language');
        for (var i = 0; i < switchers.length; i++) {
            var sw = switchers[i];
            sw.setAttribute('aria-label', groupLabel);
            var btns = sw.querySelectorAll('[data-cg-lang]');
            for (var j = 0; j < btns.length; j++) {
                var btn = btns[j];
                var code = btn.getAttribute('data-cg-lang');
                var active = code === currentLang;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-pressed', String(active));
                btn.title = code === 'bs'
                    ? t('shell.langBs', 'Bosnian')
                    : t('shell.langEn', 'English');
            }
        }
    }

    function createSwitcher(opts) {
        ensureBaseStyles();
        var cfg = opts && typeof opts === 'object' ? opts : {};
        var wrap = document.createElement('div');
        var variant = cfg.variant || (cfg.compact ? 'topbar' : 'inline');
        wrap.className = 'cg-lang-switcher cg-lang-switcher--' + variant + (cfg.className ? ' ' + cfg.className : '');
        wrap.setAttribute('role', 'group');
        wrap.setAttribute('aria-label', t('shell.langSwitchAria', 'Switch language'));

        var items = [
            { code: 'en', label: 'EN', titleKey: 'shell.langEn', fallbackTitle: 'English' },
            { code: 'bs', label: 'BS', titleKey: 'shell.langBs', fallbackTitle: 'Bosnian' }
        ];

        for (var i = 0; i < items.length; i++) {
            (function (item) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cg-lang-btn' + (item.code === currentLang ? ' active' : '');
                btn.setAttribute('data-cg-lang', item.code);
                btn.setAttribute('aria-pressed', String(item.code === currentLang));
                btn.title = t(item.titleKey, item.fallbackTitle);
                btn.textContent = item.label;
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (currentLang !== item.code) {
                        setLang(item.code);
                    }
                    if (window.CG && typeof window.CG.sfx === 'function') {
                        window.CG.sfx('click');
                    }
                });
                wrap.appendChild(btn);
            })(items[i]);
        }

        return wrap;
    }

    function mountFloatingSwitcher(opts) {
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', function () { mountFloatingSwitcher(opts); }, { once: true });
            return null;
        }
        var existing = document.getElementById('cg-floating-lang-switcher');
        if (existing) {
            syncSwitchers();
            return existing;
        }
        var cfg = opts && typeof opts === 'object' ? opts : {};
        var posClass = cfg.position === 'bottom-right' ? 'cg-lang-switcher--bottom-right' : '';
        var sw = createSwitcher({
            variant: 'floating',
            className: [posClass, cfg.className || ''].filter(Boolean).join(' ')
        });
        sw.id = 'cg-floating-lang-switcher';
        var container = null;
        if (cfg.container) {
            container = typeof cfg.container === 'string' ? document.querySelector(cfg.container) : cfg.container;
        }
        (container || document.body).appendChild(sw);
        syncSwitchers();
        return sw;
    }

    /* ---------- UI Component: EN-Content Badge ---------- */
    function syncEnContentBadges() {
        if (!document.querySelectorAll) return;
        var badges = document.querySelectorAll('[data-cg-en-badge]');
        var show = currentLang !== 'en';
        for (var i = 0; i < badges.length; i++) {
            var badge = badges[i];
            badge.hidden = !show;
            badge.classList.toggle('is-visible', show);
            var textEl = badge.querySelector('.cg-en-badge-text');
            if (textEl) {
                var key = badge.getAttribute('data-cg-en-badge-key') || 'shell.enContentBadge';
                var fallback = badge.getAttribute('data-cg-en-badge-fallback') || 'Igra na engleskom \u00B7 UI na bosanskom';
                textEl.textContent = t(key, fallback);
            }
        }
    }

    function renderEnContentBadge(targetOrOptions) {
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', function () {
                renderEnContentBadge(targetOrOptions);
            }, { once: true });
            return null;
        }
        ensureBaseStyles();

        var opts = {};
        if (typeof targetOrOptions === 'string' || (targetOrOptions && targetOrOptions.nodeType === 1)) {
            opts.target = targetOrOptions;
        } else if (targetOrOptions && typeof targetOrOptions === 'object') {
            opts = targetOrOptions;
        }

        var targetEl = null;
        var rawTarget = opts.target || opts.container;
        if (typeof rawTarget === 'string') {
            targetEl = document.querySelector(rawTarget);
        } else if (rawTarget && rawTarget.nodeType === 1) {
            targetEl = rawTarget;
        }

        var badge = opts.id ? document.getElementById(opts.id) : null;
        if (!badge && targetEl) {
            badge = targetEl.querySelector('[data-cg-en-badge="1"]');
        }
        if (!badge && !targetEl) {
            badge = document.querySelector('.cg-en-badge--floating[data-cg-en-badge="1"]');
        }

        var isFloating = !targetEl || opts.position === 'fixed';
        if (!badge) {
            badge = document.createElement('div');
            badge.className = 'cg-en-badge' +
                (isFloating ? ' cg-en-badge--floating' : '') +
                (opts.className ? ' ' + opts.className : '');
            if (opts.id) badge.id = opts.id;
            badge.setAttribute('data-cg-en-badge', '1');
            badge.setAttribute('role', 'note');

            var codeSpan = document.createElement('span');
            codeSpan.className = 'cg-en-badge-code';
            codeSpan.textContent = opts.shortLabel || 'EN';

            var textSpan = document.createElement('span');
            textSpan.className = 'cg-en-badge-text';

            badge.appendChild(codeSpan);
            badge.appendChild(textSpan);

            var mountParent = targetEl || document.body;
            if (opts.position === 'prepend' && mountParent.firstChild) {
                mountParent.insertBefore(badge, mountParent.firstChild);
            } else {
                mountParent.appendChild(badge);
            }
        }

        var key = opts.key || 'shell.enContentBadge';
        var fallback = opts.text || 'Igra na engleskom \u00B7 UI na bosanskom';
        badge.setAttribute('data-cg-en-badge-key', key);
        badge.setAttribute('data-cg-en-badge-fallback', fallback);
        if (opts.title) badge.title = opts.title;

        syncEnContentBadges();
        return badge;
    }

    /* ---------- State Mutators & Lifecycle ---------- */
    function getLang() {
        return currentLang;
    }

    function notifyListeners(nextLang, prevLang) {
        for (var i = 0; i < listeners.length; i++) {
            try {
                listeners[i](nextLang, prevLang);
            } catch (e) { /* isolate listener errors */ }
        }
    }

    function syncUrlParamIfPresent(lang) {
        try {
            if (!window.location || !window.location.search || !window.history || typeof window.history.replaceState !== 'function') {
                return;
            }
            if (typeof URLSearchParams !== 'function') return;
            var params = new URLSearchParams(window.location.search);
            if (!params.has('lang')) return;
            params.set('lang', lang);
            var qs = params.toString();
            var nextUrl = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
            window.history.replaceState(null, '', nextUrl);
        } catch (e) { /* ignore restricted origins / file:// */ }
    }

    function applyLangChange(nextLang, persist) {
        var prevLang = currentLang;
        currentLang = nextLang;
        if (persist) {
            try {
                window.localStorage.setItem(STORAGE_KEY, currentLang);
            } catch (e) { /* private mode */ }
            syncUrlParamIfPresent(currentLang);
        }
        applyHtmlLang(currentLang);
        if (currentLang === 'bs') {
            preloadLocaleFonts('bs');
        }
        ingestGlobalQueue();
        if (document.readyState !== 'loading' || document.body) {
            applyDOM(document);
            syncSwitchers();
            syncEnContentBadges();
        }
        notifyListeners(currentLang, prevLang);
        return currentLang;
    }

    function setLang(lang) {
        var valid = normalizeLang(lang);
        if (!valid) return currentLang;
        return applyLangChange(valid, true);
    }

    function onLangChange(fn) {
        if (typeof fn !== 'function') return function () {};
        listeners.push(fn);
        return function () {
            var idx = listeners.indexOf(fn);
            if (idx !== -1) listeners.splice(idx, 1);
        };
    }

    function isAutoSwitcherSuppressed() {
        return Boolean(
            (document.documentElement && document.documentElement.hasAttribute('data-i18n-no-auto-switcher')) ||
            (document.body && document.body.hasAttribute('data-i18n-no-auto-switcher'))
        );
    }

    function onReady() {
        ingestGlobalQueue();
        applyHtmlLang(currentLang);
        if (currentLang === 'bs') {
            preloadLocaleFonts('bs');
        }
        applyDOM(document);
        syncSwitchers();
        syncEnContentBadges();

        // Auto-mount floating switcher on standalone pages that have neither cg-shell topbar nor a custom switcher
        if (!isAutoSwitcherSuppressed()) {
            setTimeout(function () {
                if (isAutoSwitcherSuppressed()) return;
                if (document.querySelector('.cg-lang-switcher') || document.querySelector('.cg-topbar-actions')) return;
                mountFloatingSwitcher();
            }, 0);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady);
    } else {
        onReady();
    }

    window.addEventListener('storage', function (e) {
        if (!e || e.key !== STORAGE_KEY) return;
        var next = normalizeLang(e.newValue || '') || DEFAULT_LANG;
        if (next !== currentLang) {
            applyLangChange(next, false);
        }
    });

    var api = {
        STORAGE_KEY: STORAGE_KEY,
        DEFAULT_LANG: DEFAULT_LANG,
        SUPPORTED_LANGS: SUPPORTED_LANGS.slice(),
        register: register,
        getLang: getLang,
        setLang: setLang,
        onLangChange: onLangChange,
        t: t,
        has: has,
        plural: plural,
        fold: fold,
        compare: compare,
        formatNumber: formatNumber,
        applyDOM: applyDOM,
        preloadLocaleFonts: preloadLocaleFonts,
        createSwitcher: createSwitcher,
        mountFloatingSwitcher: mountFloatingSwitcher,
        renderEnContentBadge: renderEnContentBadge
    };

    window.CGI18n = api;
    if (window.CG && typeof window.CG === 'object') {
        window.CG.i18n = api;
    }
})(window, document);
