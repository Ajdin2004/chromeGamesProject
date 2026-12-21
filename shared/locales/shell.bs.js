/* ============================================================
   CHROMIUM GAMES · BOSNIAN LOCALE — SHARED SHELL & MOBILE UI
   (shared/locales/shell.bs.js)
   Can be loaded before OR after shared/cg-i18n.js.
   ============================================================ */
(function (window) {
    'use strict';

    var dict = {
        // ---- cg-shell.js: 7 Background Themes ----
        'shell.bg.stars': 'Zvjezdana noć',
        'shell.bg.editorial': 'Urednički svijetli',
        'shell.bg.charcoal': 'Ugljeno sivi',
        'shell.bg.sepia': 'Sepija papir',
        'shell.bg.oled': 'Čisti OLED',
        'shell.bg.grain': 'Zrnasti papir',
        'shell.bg.slate': 'Tamni škriljac',

        // ---- cg-shell.js: 12 Accent Presets ----
        'shell.accent.ember': 'Žar',
        'shell.accent.burnt_orange': 'Pečena narandžasta',
        'shell.accent.jade': 'Žad',
        'shell.accent.ultramarine': 'Ultramarin',
        'shell.accent.amethyst': 'Ametist',
        'shell.accent.crimson': 'Grimiz',
        'shell.accent.teal_ink': 'Petrolej tinta',
        'shell.accent.brass': 'Mesing',
        'shell.accent.graphite': 'Grafit',
        'shell.accent.magenta': 'Magenta',
        'shell.accent.chartreuse': 'Maslinasto zelena',
        'shell.accent.espresso': 'Espreso',
        'shell.accentAria': 'Akcent: {name}',

        // ---- cg-shell.js: Theme Studio & Topbar ----
        'shell.themeStudio': 'Studio tema',
        'shell.themePicker': 'Brzi izbor teme',
        'shell.closeThemePicker': 'Zatvori izbor teme',
        'shell.background': 'Pozadina',
        'shell.accent': 'Akcent',
        'shell.corners': 'Uglovi',
        'shell.radius.sharp': 'Oštri',
        'shell.radius.soft': 'Meki',
        'shell.radius.round': 'Obli',
        'shell.motion': 'Animacije',
        'shell.on': 'Uklj.',
        'shell.off': 'Isklj.',
        'shell.language': 'Jezik',
        'shell.langSwitchAria': 'Promijeni jezik',
        'shell.langEn': 'Engleski',
        'shell.langBs': 'Bosanski',
        'shell.volume': 'Jačina zvuka',
        'shell.masterVolume': 'Glavna jačina zvuka',
        'shell.muted': 'Utišano',
        'shell.muteSfx': 'Utišaj zvučne efekte',
        'shell.unmuteSfx': 'Uključi zvučne efekte',
        'shell.hub': 'Početna',
        'shell.backToHub': 'Nazad na početnu',
        'shell.backToHubTitle': 'Nazad na Chromium Games početnu',
        'shell.action': 'Akcija',
        'shell.enContentBadge': 'Igra na engleskom · UI na bosanskom',

        // ---- wordGames/atelier-shell.js & atelier-media.js ----
        'atelier.wallpaperShow': 'Prikaži pozadinu',
        'atelier.wallpaperHide': 'Sakrij pozadinu',
        'atelier.wallpaper': 'Pozadina',
        'atelier.music': 'Muzika',
        'atelier.musicVolume': 'Jačina muzike',
        'atelier.bgMusicVolume': 'Jačina pozadinske muzike',
        'atelier.musicPlay': 'Pusti muziku',
        'atelier.musicPause': 'Pauziraj muziku',
        'atelier.sound': 'Zvuk',
        'atelier.muted': 'Utišano',
        'atelier.stats': 'Statistika',
        'atelier.help': 'Pomoć',
        'atelier.share': 'Podijeli',
        'atelier.settings': 'Postavke',
        'atelier.rotate': 'Rotiraj',
        'atelier.theme': 'Tema',
        'atelier.option': 'Opcija',
        'atelier.menu': 'Meni',
        'atelier.gameMenu': 'Meni igre',
        'atelier.openMenu': 'Otvori meni igre',
        'atelier.closeMenu': 'Zatvori meni igre',
        'atelier.closeMenuShort': 'Zatvori meni',
        'atelier.modeAndOptions': 'Način i opcije',
        'atelier.controls': 'Kontrole',

        // ---- games/arcade-mobile.js ----
        'mobile.soundOn': 'Zvuk: Uklj.',
        'mobile.soundOff': 'Zvuk: Isklj.',
        'mobile.theme': 'Tema',
        'mobile.hub': 'Početna',
        'mobile.action': 'Akcija',
        'mobile.controls': 'Kontrole',
        'mobile.briefing': 'Uputstvo',
        'mobile.rules': 'Pravila',
        'mobile.howToPlay': 'Kako igrati',
        'mobile.stats': 'Statistika',
        'mobile.history': 'Historija',
        'mobile.dinoStudio': 'Dino Studio',
        'mobile.openMenu': 'Otvori meni',
        'mobile.closeMenu': 'Zatvori meni',
        'mobile.gameMenu': 'Meni igre',
        'mobile.menuAndActions': 'Meni i akcije',
        'mobile.section.gameSettings': 'Postavke igre',
        'mobile.section.matchSettings': 'Postavke meča',
        'mobile.section.difficulty': 'Težina',
        'mobile.section.boardSettings': 'Postavke ploče',
        'mobile.section.tableFormat': 'Format stola',
        'mobile.section.dealRules': 'Pravila dijeljenja',
        'mobile.section.weaponControls': 'Kontrole oružja'
    };

    if (window.CGI18n && typeof window.CGI18n.register === 'function') {
        window.CGI18n.register('bs', dict);
    } else {
        window.__CG_I18N__ = window.__CG_I18N__ || {};
        if (!Array.isArray(window.__CG_I18N__.bs)) {
            window.__CG_I18N__.bs = window.__CG_I18N__.bs ? [window.__CG_I18N__.bs] : [];
        }
        window.__CG_I18N__.bs.push(dict);
    }
})(window);
