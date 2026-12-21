/* ============================================================
   CHROMIUM GAMES · FANDOM -DLE I18N HELPER (wordGames/dle-i18n.js)
   Render-time attribute localization, Bosnian 3-form plurals,
   diacritic-safe name folding, and localized share-card helpers.
   Canonical English data & localStorage saves are never mutated.
   ============================================================ */
(function (window) {
    'use strict';

    function getI18n() {
        return window.CGI18n || (window.CG && window.CG.i18n) || null;
    }

    function isBs() {
        var i18n = getI18n();
        return Boolean(i18n && typeof i18n.getLang === 'function' && i18n.getLang() === 'bs');
    }

    function interpolate(str, params) {
        var out = str == null ? '' : String(str);
        if (!params || typeof params !== 'object') return out;
        return out.replace(/\{([a-zA-Z0-9_.-]+)\}/g, function (m, k) {
            return params[k] !== undefined && params[k] !== null ? String(params[k]) : m;
        });
    }

    function t(key, fallback, params) {
        var i18n = getI18n();
        if (i18n && typeof i18n.t === 'function') {
            return i18n.t(key, fallback, params);
        }
        return interpolate(fallback !== undefined ? fallback : key, params);
    }

    function fold(str) {
        var i18n = getI18n();
        if (i18n && typeof i18n.fold === 'function') {
            return i18n.fold(str);
        }
        var s = String(str == null ? '' : str).replace(/[\u0111\u0110]/g, 'd');
        if (typeof s.normalize === 'function') {
            s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        }
        return s.toLowerCase();
    }

    function normalizeName(name) {
        if (!name) return '';
        return fold(name).replace(/[^a-z0-9]/g, '');
    }

    function guessesLeft(n) {
        var i18n = getI18n();
        var forms = {
            one: 'Preostao {n} poku\u0161aj',
            few: 'Preostala {n} poku\u0161aja',
            other: 'Preostalo {n} poku\u0161aja',
            enOne: '{n} guess left',
            enOther: '{n} guesses left'
        };
        if (i18n && typeof i18n.plural === 'function') {
            return i18n.plural(n, forms);
        }
        return n === 1 ? '1 guess left' : n + ' guesses left';
    }

    function clueLeft(n) {
        return t('fandom.clue.left', '{n} left', { n: n });
    }

    function charsCount(n) {
        var i18n = getI18n();
        var forms = {
            one: '{n} slovo',
            few: '{n} slova',
            other: '{n} slova',
            enOne: '{n} char',
            enOther: '{n} chars'
        };
        if (i18n && typeof i18n.plural === 'function') {
            return i18n.plural(n, forms);
        }
        return n === 1 ? '1 char' : n + ' chars';
    }

    function lookupSingleAttr(i18n, gameId, attrName, rawToken) {
        var trimmed = String(rawToken == null ? '' : rawToken).trim();
        if (!trimmed) return '';
        var lower = trimmed.toLowerCase();
        var candidates = [];
        if (gameId && attrName) {
            candidates.push('fandom.attr.' + gameId + '.' + attrName + '.' + trimmed);
            candidates.push('fandom.attr.' + gameId + '.' + attrName + '.' + lower);
        }
        if (attrName) {
            candidates.push('fandom.attr.' + attrName + '.' + trimmed);
            candidates.push('fandom.attr.' + attrName + '.' + lower);
        }
        candidates.push('fandom.attr.' + trimmed);
        candidates.push('fandom.attr.' + lower);

        for (var i = 0; i < candidates.length; i++) {
            if (typeof i18n.has === 'function' && i18n.has(candidates[i], 'bs')) {
                return i18n.t(candidates[i], trimmed);
            }
        }
        return null;
    }

    function tAttr(gameId, attrName, canonicalVal) {
        if (canonicalVal === null || canonicalVal === undefined) return '';
        var raw = String(canonicalVal);
        if (!raw || !isBs()) return raw;
        var i18n = getI18n();
        if (!i18n) return raw;

        // 1. Direct full-value lookup first (e.g. "Resonance Striker", "Main-DPS", "Rank S")
        var direct = lookupSingleAttr(i18n, gameId, attrName, raw);
        if (direct !== null) return direct;

        // 2. Comma-separated multi-value (e.g. "Spirit, Undead, Vastaya", "Tank, Brawler")
        if (raw.indexOf(',') !== -1) {
            var parts = raw.split(/\s*,\s*/);
            var mapped = [];
            for (var i = 0; i < parts.length; i++) {
                var hit = lookupSingleAttr(i18n, gameId, attrName, parts[i]);
                mapped.push(hit !== null ? hit : parts[i]);
            }
            return mapped.join(', ');
        }

        // 3. Slash-separated multi-value (e.g. "Male/Female")
        if (raw.indexOf('/') !== -1) {
            var sParts = raw.split(/\s*\/\s*/);
            var sMapped = [];
            for (var j = 0; j < sParts.length; j++) {
                var sHit = lookupSingleAttr(i18n, gameId, attrName, sParts[j]);
                sMapped.push(sHit !== null ? sHit : sParts[j]);
            }
            return sMapped.join('/');
        }

        return raw;
    }

    function tRoleWord(word) {
        if (!word || !isBs()) return String(word == null ? '' : word);
        var i18n = getI18n();
        if (!i18n) return String(word);
        var key = 'fandom.attr.roleword.' + String(word).trim().toLowerCase();
        if (typeof i18n.has === 'function' && i18n.has(key, 'bs')) {
            return i18n.t(key, word);
        }
        return tAttr('silverpalacedle', 'role', word);
    }

    function tTitle(gameId, canonicalName, fallbackTitle) {
        if (!fallbackTitle || fallbackTitle === '-') return fallbackTitle || '';
        if (!isBs() || !canonicalName) return fallbackTitle;
        return t('fandom.title.' + gameId + '.' + canonicalName, fallbackTitle);
    }

    var LABEL_KEY_MAP = {
        gender: 'fandom.col.gender',
        position: 'fandom.col.position',
        species: 'fandom.col.species',
        resource: 'fandom.col.resource',
        range: 'fandom.col.range',
        region: 'fandom.col.region',
        element: 'fandom.col.element',
        weapon: 'fandom.col.weapon',
        rarity: 'fandom.col.rarity',
        releaseVersion: 'fandom.col.version',
        version: 'fandom.col.version',
        faction: 'fandom.col.faction',
        path: 'fandom.col.path',
        specialty: 'fandom.col.specialty',
        heroType: 'fandom.col.heroType',
        gunTag: 'fandom.col.gunStyle',
        complexity: 'fandom.col.difficulty',
        tags: 'fandom.col.tags',
        class: 'fandom.col.class',
        attribute: 'fandom.col.reactor',
        role: 'fandom.col.role',
        archetype: 'fandom.col.archetype',
        banner: 'fandom.col.source'
    };

    var SHORT_LABEL_KEY_MAP = {
        Pos: 'fandom.short.pos',
        Res: 'fandom.short.res',
        Elem: 'fandom.short.elem',
        Spec: 'fandom.short.spec',
        Rank: 'fandom.short.rank',
        Ver: 'fandom.short.ver',
        Arch: 'fandom.short.arch',
        Type: 'fandom.short.type',
        Gun: 'fandom.short.gun'
    };

    function tLabel(attrKey, fallbackLabel) {
        if (fallbackLabel && SHORT_LABEL_KEY_MAP[fallbackLabel]) {
            return t(SHORT_LABEL_KEY_MAP[fallbackLabel], fallbackLabel);
        }
        var mappedKey = LABEL_KEY_MAP[attrKey];
        if (mappedKey) {
            return t(mappedKey, fallbackLabel || attrKey);
        }
        return fallbackLabel || attrKey || '';
    }

    function formatShareHeader(opts) {
        var game = opts.gameName || '';
        var score = opts.won ? String(opts.guesses) : 'X';
        var max = String(opts.maxGuesses);
        if (opts.mode === 'endless') {
            if (!isBs()) {
                return game + ' Endless Rd #' + opts.round + ' ' + score + '/' + max;
            }
            return t('fandom.share.endless', '{game} · Beskonačni · Runda #{round} · {score}/{max}', {
                game: game,
                round: opts.round,
                score: score,
                max: max
            });
        }
        if (!isBs()) {
            return game + ' ' + opts.dateStr + ' ' + score + '/' + max;
        }
        if (opts.difficulty === 'hardcore') {
            return t('fandom.share.dailyDiff', '{game} · Dnevni ({diff}) ({date}) · {score}/{max}', {
                game: game,
                diff: t('fandom.diff.hard', 'Hard'),
                date: opts.dateStr,
                score: score,
                max: max
            });
        }
        return t('fandom.share.daily', '{game} · Dnevni ({date}) · {score}/{max}', {
            game: game,
            date: opts.dateStr,
            score: score,
            max: max
        });
    }

    function shareBtnHtml(copied) {
        if (copied) {
            return '<i class="fa-solid fa-check"></i> ' + t('fandom.btn.copied', 'Copied!');
        }
        return '<i class="fa-solid fa-share-nodes"></i> ' + t('fandom.btn.share', 'Share');
    }

    function onLangChange(fn) {
        var i18n = getI18n();
        if (i18n && typeof i18n.onLangChange === 'function') {
            return i18n.onLangChange(fn);
        }
        return function () {};
    }

    window.DleI18n = {
        isBs: isBs,
        t: t,
        fold: fold,
        normalizeName: normalizeName,
        guessesLeft: guessesLeft,
        clueLeft: clueLeft,
        charsCount: charsCount,
        tAttr: tAttr,
        tRoleWord: tRoleWord,
        tTitle: tTitle,
        tLabel: tLabel,
        formatShareHeader: formatShareHeader,
        shareBtnHtml: shareBtnHtml,
        onLangChange: onLangChange
    };
})(window);
