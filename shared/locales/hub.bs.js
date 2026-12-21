/* ============================================================
   CHROMIUM GAMES · BOSNIAN LOCALE — HUB (index.html)
   (shared/locales/hub.bs.js)
   Can be loaded before OR after shared/cg-i18n.js.
   Proper-noun game titles remain in English.
   ============================================================ */
(function (window) {
    'use strict';

    var dict = {
        // ---- Meta & Header Top Bar ----
        'hub.meta.title': 'Chromium Games',
        'hub.header.openProfile': 'Otvori profil igrača',
        'hub.header.themeGroupAria': 'Tema',
        'hub.header.themeDefault': 'Zadana',
        'hub.header.themeDefaultTitle': 'Urednička zadana',
        'hub.header.themeStars': 'Zvijezde',
        'hub.header.themeStarsTitle': 'Zvjezdana noć',
        'hub.header.themeCharcoal': 'Ugljen',
        'hub.header.themeCharcoalTitle': 'Ugljeno sivi',
        'hub.header.themeEditorial': 'Svijetla',
        'hub.header.themeEditorialTitle': 'Urednički svijetli',
        'hub.header.continue': 'Nastavi',
        'hub.header.continueTitle': 'Nastavi posljednju igru',
        'hub.header.sfxToggleTitle': 'Uključi ili utišaj zvučne efekte',
        'hub.header.personalizeTitle': 'Personaliziraj stranicu',
        'hub.header.leaderboard': 'Tabela',
        'hub.header.lvl': 'NIVO {level}',

        // ---- Dev Banner ----
        'hub.dev.title': 'U razvoju',
        'hub.dev.prefix': 'Nove igre, funkcije i ispravke dodaju se kad god imam vremena. Otvori ',
        'hub.dev.studioBtn': 'Studio za personalizaciju',
        'hub.dev.suffix': ' i prilagodi ovu stranicu sebi...',
        'hub.dev.dismiss': 'Zatvori',

        // ---- Hero Masthead ----
        'hub.hero.overline': 'Web arkada · Izdanje br. 05',
        'hub.hero.tagline': 'Web arkada nastala iz <em>dosade</em>.',

        // ---- Controls Bar ----
        'hub.controls.searchPlaceholder': 'Pretraži igre...',
        'hub.controls.searchAria': 'Pretraži igre',
        'hub.controls.catAll': 'Sve',
        'hub.controls.catRecent': 'Nedavno igrano',
        'hub.controls.catFavorites': '★ Omiljene',
        'hub.controls.catWord': 'Igre riječima',
        'hub.controls.catArcade': 'Arkada',
        'hub.controls.catAction': 'Akcija',
        'hub.controls.catRetro': 'Retro',
        'hub.controls.catPuzzle': 'Slagalice',
        'hub.controls.catStrategy': 'Strategija',
        'hub.controls.layoutAria': 'Prikaz igara',
        'hub.controls.shelves': 'Police',
        'hub.controls.shelvesTitle': 'Horizontalne police',
        'hub.controls.grid': 'Mreža',
        'hub.controls.gridTitle': 'Mreža svih igara',
        'hub.controls.sortTitle': 'Sortiraj igre',
        'hub.controls.sortDefault': 'Zadano',
        'hub.controls.sortAZ': 'A–Ž',
        'hub.controls.sortPlays': 'Najigranije',
        'hub.controls.sortRecent': 'Nedavno igrano',
        'hub.controls.random': 'Nasumično',
        'hub.controls.randomTitle': 'Iznenadi me! (R)',

        // ---- Category Tag Badges (per-card) ----
        'hub.cat.word': 'Riječi',
        'hub.cat.arcade': 'Arkada',
        'hub.cat.action': 'Akcija',
        'hub.cat.retro': 'Retro',
        'hub.cat.puzzle': 'Slagalica',
        'hub.cat.strategy': 'Strategija',

        // ---- Hero Bento Strip ----
        'hub.bento.trending': 'Popularno sada',
        'hub.bento.loading': 'Učitavanje…',
        'hub.bento.playNow': 'Igraj sada',
        'hub.bento.jumpBack': 'Nastavi gdje si stao',
        'hub.bento.resumeSub': 'Nastavi od posljednje partije.',
        'hub.bento.dailyPick': 'Izbor dana',

        // ---- Shelves & Grid View & Tiles ----
        'hub.shelf.word': 'Igre riječima i dnevne igre',
        'hub.shelf.strategy': 'Strategija i slagalice',
        'hub.shelf.arcade': 'Arkadna dvorana',
        'hub.shelf.action': 'Akcijska aleja',
        'hub.shelf.retro': 'Retro klasici',
        'hub.shelf.scrollBack': 'Pomjeri nazad',
        'hub.shelf.scrollForward': 'Pomjeri naprijed',
        'hub.grid.allGames': 'Sve igre',
        'hub.grid.aria': 'Mreža svih igara',
        'hub.grid.games': 'Igre',
        'hub.tile.livePreview': 'Pregled uživo',
        'hub.tile.preview': 'Pregled',
        'hub.tile.favorite': 'Omiljeno',
        'hub.tile.favoriteAria': 'Dodaj {name} u omiljene',
        'hub.tile.previewAlt': 'Pregled igre {name}',
        'hub.tile.playedRecently': 'Nedavno igrano',
        'hub.tile.played': 'Igrano',

        // ---- Empty State ----
        'hub.empty.title': 'Nema pronađenih igara',
        'hub.empty.desc': 'Pokušaj s drugim pojmom pretrage ili očisti filtere.',
        'hub.empty.clear': 'Očisti filtere',

        // ---- 43 Game Descriptions (proper-noun titles kept in English) ----
        'hub.game.wordle.desc': 'Dnevna slagalica pogađanja riječi',
        'hub.game.riddler.desc': 'Dnevne zagonetke i mozgalice',
        'hub.game.boggle.desc': 'Pronađi što više riječi u mreži slova',
        'hub.game.flagguessr.desc': 'Pogodi državu na osnovu njene zastave',
        'hub.game.earthdle.desc': 'Prepoznaj državu na osnovu tragova',
        'hub.game.earthtrivia.desc': 'Označi državu iza svjetskih činjenica i kviza uživo',
        'hub.game.panoguessr.desc': 'Istraži panorame od 360° i označi gdje se nalaziš',
        'hub.game.loldle.desc': 'Dnevno pogađanje League of Legends šampiona',
        'hub.game.deadlockdle.desc': 'Pogodi Deadlock heroja',
        'hub.game.wuthering.desc': 'Pogodi Wuthering Waves rezonatora',
        'hub.game.zenlessdle.desc': 'Pogodi Zenless Zone Zero agenta',
        'hub.game.genshindle.desc': 'Pogodi Genshin lika',
        'hub.game.starraildle.desc': 'Pogodi Honkai lika',
        'hub.game.endfieldle.desc': 'Pogodi Arknights: Endfield operatera',
        'hub.game.silverpalacedle.desc': 'Pogodi Silver Palace lika',
        'hub.game.orbitallaunch.desc': 'Lansiraj se sa Zemlje — rjeđi odgovori vode kroz faze do planeta',
        'hub.game.songless.desc': 'Prepoznaj pjesmu na osnovu kratkih isječaka',
        'hub.game.typingrush.desc': 'Kucaj brzo i podigni svoj rezultat',
        'hub.game.videogames.desc': 'Pogodi videoigre na osnovu vizualnih tragova',
        'hub.game.boxoffice.desc': 'Poredaj filmove po zaradi ili ocjeni',
        'hub.game.gauntlet.desc': 'Preživi niz raznovrsnih izazova',
        'hub.game.pong.desc': 'Brzi pong protiv računara',
        'hub.game.pacman.desc': 'Pojedi sve tačkice i izbjegavaj duhove',
        'hub.game.asteroids.desc': 'Uništi asteroide i preživi u svemiru',
        'hub.game.spaceinvaders.desc': 'Odbrani Zemlju od svemirskih osvajača',
        'hub.game.darts.desc': 'Završi 501 partiju pikada sa stilom',
        'hub.game.highway.desc': 'Izbjegavaj saobraćaj pri punoj brzini',
        'hub.game.parking.desc': 'Precizno parkiraj kroz zahtjevna parkirališta',
        'hub.game.jetfighter.desc': 'Bori se kroz sve teže valove neprijatelja',
        'hub.game.dino.desc': 'Trči, skači i obori vlastiti rekord',
        'hub.game.flappybird.desc': 'Proleti između cijevi i ostani u zraku',
        'hub.game.snake.desc': 'Rasti sve duže bez sudara sa sobom',
        'hub.game.minesweeper.desc': 'Očisti tablu bez ijedne pogreške',
        'hub.game.elementalsandbox.desc': 'Crtaj elemente, posmatraj reakcije i otključaj nove materijale',
        'hub.game.blockpuzzler.desc': 'Složi padajuće blokove i čisti redove',
        'hub.game.blockudoku.desc': 'Čisti redove, kolone i 3×3 kvadrate',
        'hub.game.chess.desc': 'Klasična strategija za dva igrača',
        'hub.game.checkers.desc': 'Hvataj, preskači i osvoji kraljicu',
        'hub.game.tictactoe.desc': 'Klasični duel na ploči tri puta tri',
        'hub.game.solitaire.desc': 'Mirna klasična igra kartama',
        'hub.game.poker.desc': 'Sastavi najbolju ruku i osvoji žetone',
        'hub.game.blackjack.desc': 'Pobijedi djelitelja u klasičnoj kartaškoj igri',
        'hub.game.pool.desc': 'Nanišani savršen udarac na stolu',

        // ---- Creator Hub ----
        'hub.creator.title': 'Kutak kreatora',
        'hub.creator.sub': 'Otkrij web igre i arkadne stranice nezavisnih programera i kreatora igara koje lično preporučujem.',
        'hub.creator.externalSites': 'Vanjske stranice',
        'hub.creator.by': 'autor: {creator}',
        'hub.creator.placeholder': 'Uskoro',
        'hub.creator.previewAlt': 'Pregled stranice {name}',
        'hub.creator.tag.daily': 'Dnevna igra',
        'hub.creator.tag.musicDaily': 'Muzika i dnevna',
        'hub.creator.tag.directory': 'Katalog igara',
        'hub.creator.tag.default': 'Kreator',
        'hub.creator.krillion.desc': 'Odgovaraj na pitanja iz kviza, istražuj dubine i skupljaj bodove.',
        'hub.creator.dailyorbs.desc': 'Daily Orbs je kviz igra sa četiri svježe zagonetke svaki dan, kroz različite teme i formate.',
        'hub.creator.songspot.desc': 'SongSpot je besplatna web igra koja pušta kratki isječak pjesme i traži da pogodiš naziv.',
        'hub.creator.listdle.desc': 'Listdle je ručno odabrani katalog najboljih dnevnih ("dle") igara. Sve igre su besplatne i dostupne jednom dnevno bez prijave ili računa.',

        // ---- Modals Shared ----
        'hub.modal.close': 'Zatvori',

        // ---- Leaderboard Modal ----
        'hub.lb.title': 'Kuća slavnih',
        'hub.lb.rank': 'Rang',
        'hub.lb.game': 'Igra',
        'hub.lb.icon': 'Ikona',
        'hub.lb.highScore': 'Najbolji rezultat',
        'hub.lb.plays': 'Igranja',

        // ---- Feedback Modal ----
        'hub.fb.reportBug': 'Prijavi grešku',
        'hub.fb.suggestGame': 'Predloži igru',
        'hub.fb.bug': 'Greška',
        'hub.fb.suggestion': 'Prijedlog',
        'hub.fb.yourMessage': 'Tvoja poruka:',
        'hub.fb.bugPlaceholder': 'Opiši grešku koju si pronašao... Šta se desilo? Šta si očekivao?',
        'hub.fb.suggestionPlaceholder': 'Koju igru bi volio vidjeti? Opiši ideju...',
        'hub.fb.skeleton': '<strong>Tvoja e-poruka će imati ovaj obrazac:</strong><br><code>Naslov: [Prijava greške]</code> ili <code>[Prijedlog igre]</code> – sa Chromium Games<br><code>Tekst: Zdravo Ajdine, ... (tvoja poruka)</code>',
        'hub.fb.openEmail': 'Otvori aplikaciju za e-poštu',
        'hub.fb.typeBug': 'Prijava greške',
        'hub.fb.typeSuggestion': 'Prijedlog igre',
        'hub.fb.emailSubject': '[{type}] - sa Chromium Games',
        'hub.fb.emailBody': 'Zdravo Ajdine,\n\nPišem ti sa stranice Chromium Games.\n\nVrsta: {type}\nPoruka:\n{message}\n\n---\nPoslano sa stranice Chromium Games\nPreglednik: {ua}\nDatum: {date}',
        'hub.fb.noMessage': '(poruka nije unesena)',

        // ---- Player Profile Modal ----
        'hub.player.title': 'Kartica igrača',
        'hub.player.defaultName': 'Igrač',
        'hub.player.levelProgress': 'NIVO {level} · {pct}% do sljedećeg nivoa',
        'hub.player.nameLabel': 'Ime igrača',
        'hub.player.namePlaceholder': 'Unesi ime',
        'hub.player.save': 'Sačuvaj',
        'hub.player.iconLabel': 'Ikona profila',
        'hub.player.note': 'Tvoje ime i ikona čuvaju se na ovom uređaju. Nivo se računa na osnovu tvojih najboljih rezultata u svim igrama.',

        // ---- Personalization Studio Modal ----
        'hub.studio.title': 'Studio za personalizaciju',
        'hub.studio.background': 'Pozadina',
        'hub.studio.accentColor': 'Boja akcenta',
        'hub.studio.accentPickerAria': 'Odaberi prilagođenu boju akcenta',
        'hub.studio.accentHexAria': 'Hex kod boje akcenta',
        'hub.studio.borderGeometry': 'Oblik ivica',
        'hub.studio.sharp': 'Oštre',
        'hub.studio.soft': 'Meke',
        'hub.studio.round': 'Oble',
        'hub.studio.density': 'Gustoća',
        'hub.studio.compact': 'Kompaktno',
        'hub.studio.cozy': 'Ugodno',
        'hub.studio.spacious': 'Prostrano',
        'hub.studio.typographyScale': 'Veličina teksta',
        'hub.studio.small': 'A− Malo',
        'hub.studio.regular': 'A Srednje',
        'hub.studio.large': 'A+ Veliko',
        'hub.studio.motion': 'Animacije',
        'hub.studio.animated': 'Animirano',
        'hub.studio.still': 'Mirno',
        'hub.studio.language': 'Jezik',
        'hub.studio.langEn': 'English (EN)',
        'hub.studio.langBs': 'Bosanski (BS)',
        'hub.studio.reset': 'Vrati zadano',
        'hub.studio.save': 'Sačuvaj postavke',
        'hub.studio.notSaved': 'Lokalno · nije sačuvano',
        'hub.studio.savedLocally': 'Sačuvano lokalno',

        // ---- Version Prompt Modal ----
        'hub.version.title': 'Dobrodošli u novi Hub',
        'hub.version.body': 'Chromium Games je osvježen lakšim, bržim i potpuno prilagodljivim dizajnom. Stranicu možeš personalizirati omiljenom pozadinom, bojom akcenta i još mnogo toga.',
        'hub.version.cta': 'Istraži novu verziju',

        // ---- About Section ----
        'hub.about.title': 'O stranici Chromium Games',
        'hub.about.text': 'Chromium Games je rastuća kolekcija besplatnih web arkadnih igara — bez preuzimanja, bez instalacija, samo čista zabava. Od dnevnih igara riječima do klasičnih arkadnih hitova, ima ponešto za svakoga. Stalno dodajemo nove igre i unapređujemo postojeće!',
        'hub.about.instantPlay': 'Trenutno igranje',
        'hub.about.dailyGames': 'Dnevne igre',
        'hub.about.free': '100% Besplatno',
        'hub.about.favorites': 'Omiljene',
        'hub.about.leaderboards': 'Tabele rezultata',
        'hub.about.madeWith': 'Napravljeno da otjera dosadu',

        // ---- FAQ Section ----
        'hub.faq.aria': 'Često postavljana pitanja',
        'hub.faq.title': 'Česta pitanja (FAQ)',
        'hub.faq.q1': 'Da li je Chromium Games besplatan za igranje?',
        'hub.faq.a1': 'Da! Svaka igra na stranici je 100% besplatna, bez računa, preuzimanja ili reklama. Samo otvori igru i igraj.',
        'hub.faq.q2': 'Gdje se čuvaju moji rezultati i omiljene igre?',
        'hub.faq.a2': 'Sve (najbolji rezultati, omiljene igre, historija igranja, personalizacija i tema) čuva se lokalno u localStorage memoriji tvog preglednika — ništa se ne šalje na server. Brisanjem podataka preglednika ili klikom na <strong>Obriši moje podatke</strong> u podnožju sve će biti izbrisano.',
        'hub.faq.q3': 'Kako funkcionišu dnevne igre?',
        'hub.faq.a3': 'Dnevne igre poput Wordle, Loldle i Riddler svima daju istu zagonetku svakog dana i resetuju se u ponoć. Vrati se sutra za novi izazov i održi svoj niz.',
        'hub.faq.q4': 'Postoje li prečice na tastaturi na ovoj stranici?',
        'hub.faq.a4': 'Da — pritisni <strong>/</strong> da skočiš na pretragu, <strong>R</strong> za pokretanje nasumične igre i <strong>Esc</strong> za zatvaranje otvorenog prozora. Police takođe podržavaju prevlačenje mišem, a svaka polica ima strelice za pomjeranje karticu po karticu.',
        'hub.faq.q5': 'Kako funkcioniše tabela rezultata?',
        'hub.faq.a5': 'Tabela prikazuje tvoje lične rekorde za igre koje bilježe rezultat, poredane na jednom mjestu. Otvori je bilo kada putem dugmeta s trofejem u gornjoj traci. Podaci su lokalni na tvom uređaju — još nema online rangiranja.',
        'hub.faq.q6': 'Mogu li prilagoditi izgled ove stranice?',
        'hub.faq.a6': 'Naravno — otvori dugme <strong>palete</strong> u zaglavlju. Studio za personalizaciju omogućava promjenu pozadina, odabir ponuđene ili vlastite boje akcenta te podešavanje oblika ivica, gustoće i veličine teksta. Sve se čuva lokalno u tvom pregledniku.',
        'hub.faq.q7': 'Radi li stranica na mobitelu?',
        'hub.faq.a7': 'Apsolutno. Stranica je potpuno responzivna i većina igara podržava kontrole dodirom. Na manjim ekranima police se prebacuju u mrežu sa 2 kolone umjesto horizontalnog skrolovanja.',
        'hub.faq.q8': 'Pronašao si grešku ili imaš ideju za igru?',
        'hub.faq.a8': 'Koristi linkove <strong>Prijavi grešku</strong> ili <strong>Predloži igru</strong> u podnožju — oni otvaraju unaprijed popunjenu e-poruku. Takođe možeš otvoriti prijavu na <a href="https://github.com/Ajdin2004/chromeGamesProject" target="_blank" rel="noopener">GitHub repozitoriju</a>.',

        // ---- Changelog Section ----
        'hub.changelog.title': 'Šta je novo',
        'hub.changelog.tagUpdate': 'Ažuriranje',
        'hub.changelog.tagNew': 'Novo',
        'hub.changelog.item1': '<strong>Izmjene interfejsa</strong> — Korisnički interfejs je ažuriran za modernije i intuitivnije iskustvo. Opcije personalizacije su proširene na većinu igara.',
        'hub.changelog.item2': '<strong>Poboljšanja mobilnog prikaza</strong> — Unaprijeđene kontrole dodirom i raspored za bolje igranje na mobitelu, uz novi responzivni dizajn za manje ekrane.',
        'hub.changelog.item3': '<strong>Orbital Launch</strong> — Kviz igra inspirisana Krillionom u kojoj lansiraš raketu u svemir i istražuješ kosmos.',
        'hub.changelog.item4': '<strong>Elemental Sandbox</strong> — Eksperimentiši s osnovnim silama prirode u ovom kreativnom pješčaniku.',
        'hub.changelog.item5': '<strong>Blackjack</strong> — Klasična igra kartama u kojoj je cilj pobijediti djelitelja bez prelaska 21.',
        'hub.changelog.item6': '<strong>Endfieldle</strong> — Slično ostalim "dle" igrama, ali pogađaš likove iz Arknights: Endfield.',
        'hub.changelog.item7': '<strong>Silver Palacedle</strong> — Isto kao iznad, ali s likovima iz Silver Palace.',
        'hub.changelog.item8': '<strong>Jet Fighter</strong> — Igranje je dorađeno za još uzbudljivije iskustvo zračne borbe.',
        'hub.changelog.item9': '<strong>Parking Mania</strong> — Ažurirano s novom grafikom, nivoima i novim elementima igranja.',
        'hub.changelog.item10': '<strong>Highway</strong> — Ažuriranje s poboljšanom grafikom i novim mehanikama igranja.',

        // ---- Footer ----
        'hub.footer.games': 'Igara',
        'hub.footer.totalPlays': 'Ukupno igranja',
        'hub.footer.favorites': 'Omiljenih',
        'hub.footer.reportBug': 'Prijavi grešku',
        'hub.footer.suggestGame': 'Predloži igru',
        'hub.footer.githubTitle': 'GitHub repozitorij',
        'hub.footer.privacy': 'Politika privatnosti',
        'hub.footer.terms': 'Uslovi korištenja',
        'hub.footer.disclaimer': 'Odricanje odgovornosti',
        'hub.footer.clearData': 'Obriši moje podatke',
        'hub.footer.clearDataTitle': 'Obriši sve lokalno sačuvane podatke (GDPR pravo na brisanje)',
        'hub.footer.creditPrefix': 'Chromium Games · Web arkada nastala iz dosade · Napravio Ajdin · ',

        // ---- Consent Banner & Kbd Hint ----
        'hub.consent.aria': 'Saglasnost za privatnost i pohranu',
        'hub.consent.text': 'Koristimo lokalnu memoriju tvog preglednika za čuvanje omiljenih igara, najboljih rezultata, historije igranja, XP napretka, personalizacije, jezika i postavki teme na tvom uređaju. Nikakvi lični podaci ne šalju se na naše servere. Pogledaj našu <a href="privacy-policy.html">Politiku privatnosti</a>.',
        'hub.consent.accept': 'Prihvati sve',
        'hub.consent.decline': 'Samo neophodno',
        'hub.kbd.search': 'Pretraga',
        'hub.kbd.random': 'Nasumično',
        'hub.kbd.close': 'Zatvori',

        // ---- Toasts & Dialogs ----
        'hub.toast.personalSaved': 'Personalizacija sačuvana',
        'hub.toast.personalReset': 'Vraćeno na zadane postavke',
        'hub.toast.nameUpdated': 'Ime igrača ažurirano',
        'hub.toast.iconUpdated': 'Ikona profila ažurirana',
        'hub.toast.levelUp': '🎉 Novi nivo! Dostigli ste NIVO {level}',
        'hub.toast.favAdded': 'Dodano u omiljene',
        'hub.toast.favRemoved': 'Uklonjeno iz omiljenih',
        'hub.toast.noMatches': 'Nijedna igra ne odgovara filterima',
        'hub.toast.openingEmail': 'Otvaranje aplikacije za e-poštu...',
        'hub.toast.dataCleared': 'Svi lokalni podaci su obrisani.',
        'hub.toast.dataClearError': 'Brisanje podataka nije uspjelo.',
        'hub.confirm.clearData': 'Ovo će trajno obrisati sve lokalno sačuvane podatke za Chromium Games (omiljene igre, historiju, rezultate, XP, temu, saglasnost). Nastaviti?'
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
