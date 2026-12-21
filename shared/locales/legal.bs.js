/* ============================================================
   CHROMIUM GAMES · BOSNIAN LOCALE — LEGAL PAGES
   (shared/locales/legal.bs.js)
   Covers privacy-policy.html, terms-of-service.html, disclaimer.html.
   ============================================================ */
(function (window) {
    'use strict';

    var dict = {
        // ---- Shared Legal Navigation & Footer ----
        'legal.back': 'Nazad na Chromium Games',
        'legal.lastUpdated': 'Posljednje ažuriranje: 22. august 2026.',
        'legal.link.privacy': 'Politika privatnosti',
        'legal.link.terms': 'Uslovi korištenja',
        'legal.link.disclaimer': 'Odricanje odgovornosti',

        // ---- Privacy Policy (privacy-policy.html) ----
        'legal.privacy.metaTitle': 'Politika privatnosti | Chromium Games',
        'legal.privacy.metaDesc': 'Politika privatnosti za Chromium Games — kako rukujemo vašim podacima, lokalnom pohranom, uslugama trećih strana i vašim GDPR pravima.',
        'legal.privacy.h1': 'Politika privatnosti',
        'legal.privacy.s1.h': '1. Ko smo mi (Voditelj obrade podataka)',
        'legal.privacy.s1.p': 'Chromium Games ("mi", "nas", "Stranica") je besplatni portal za web igre kojim upravlja <strong>Ajdin</strong>. Za sva pitanja ili zahtjeve vezane za privatnost možete nas kontaktirati na: <a href="mailto:ajdin.hasic56@gmail.com">ajdin.hasic56@gmail.com</a>.',
        'legal.privacy.s2.h': '2. Podaci koje pohranjujemo (isključivo lokalna pohrana)',
        'legal.privacy.s2.p1': 'Chromium Games <strong>ne</strong> zahtijeva korisnički račun i <strong>ne</strong> pohranjuje lične podatke na našim serverima. Svi vaši podaci čuvaju se lokalno u vašem pregledniku pomoću <code>localStorage</code> memorije i nikada ne napuštaju vaš uređaj preko nas. To uključuje:',
        'legal.privacy.s2.li1': '<strong>Omiljene igre</strong> — koje ste igre označili zvjezdicom (<code>favorite_games</code>)',
        'legal.privacy.s2.li2': '<strong>Nedavno igrane igre</strong> i vremenske oznake (<code>recently_played</code>, <code>last_played_times</code>)',
        'legal.privacy.s2.li3': '<strong>Broj igranja</strong> po igri (<code>play_counts</code>)',
        'legal.privacy.s2.li4': '<strong>Tema, personalizacija i zvuk</strong> (<code>cg_personal</code>, <code>cg_volume</code>, <code>sfx_muted</code>)',
        'legal.privacy.s2.li5': '<strong>Odabrani jezik</strong> — engleski ili bosanski (<code>cg_lang</code>)',
        'legal.privacy.s2.li6': '<strong>Najbolji rezultati</strong> i napredak u igrama (npr. <code>wordle_streak</code>, <code>snake_highscore</code>)',
        'legal.privacy.s2.li7': '<strong>Zatvaranje obavijesti i izbor saglasnosti</strong> (<code>dev_banner_dismissed</code>, <code>cookie_consent</code>)',
        'legal.privacy.s2.p2': 'Ova pohrana služi isključivo za osnovne funkcionalnosti koje koristite (čuvanje omiljenih igara, rezultata i postavki). Neobaveznu pohranu možete odbiti putem trake za saglasnost; stranica će i dalje raditi, ali se postavke i rezultati neće čuvati između posjeta.',
        'legal.privacy.s3.h': '3. Usluge trećih strana',
        'legal.privacy.s3.p1': 'Prilikom učitavanja ove stranice vaš preglednik se povezuje sa sljedećim trećim stranama. Ti pružaoci usluga primaju tehničke podatke poput vaše IP adrese kao dio svakog web zahtjeva:',
        'legal.privacy.s3.li1': '<strong>Google Fonts</strong> (fonts.googleapis.com) — koristi se za učitavanje fontova "Inknut Antiqua", "Inter", "JetBrains Mono" i "Outfit".',
        'legal.privacy.s3.li2': '<strong>cdnjs / Cloudflare</strong> (cdnjs.cloudflare.com) — koristi se za učitavanje Font Awesome ikona.',
        'legal.privacy.s3.li3': '<strong>iTunes Search API</strong> (putem Applea) — koristi ga igra Songless za preuzimanje kratkih muzičkih isječaka.',
        'legal.privacy.s3.li4': '<strong>Netlify</strong> — hostuje web stranicu i njene serverless funkcije.',
        'legal.privacy.s3.p2': 'Ne koristimo oglasne mreže, alate za analitičko praćenje niti piksele društvenih mreža.',
        'legal.privacy.s4.h': '4. E-poruke s povratnim informacijama',
        'legal.privacy.s4.p': 'Opcije "Prijavi grešku" i "Predloži igru" otvaraju vašu vlastitu aplikaciju za e-poštu s unaprijed popunjenom porukom adresiranom na nas. Unaprijed popunjeni tekst sadrži vašu poruku, kao i <strong>user-agent niz vašeg preglednika</strong> te trenutni datum i vrijeme, kako bismo lakše reproducirali greške. Nikakvi podaci se ne šalju dok sami ne odlučite poslati e-poruku. Ako nas kontaktirate e-poštom, vašu adresu i poruku koristimo isključivo za odgovor na vašu povratnu informaciju.',
        'legal.privacy.s5.h': '5. Vaša prava (GDPR)',
        'legal.privacy.s5.p1': 'Ako se nalazite u Evropskom ekonomskom prostoru (EEA), imate sljedeća prava:',
        'legal.privacy.s5.li1': '<strong>Pravo na pristup</strong> — sve što čuvamo o vama možete direktno vidjeti u alatima za programere vašeg preglednika (Application → Local Storage), jer su svi podaci pohranjeni lokalno na vašem uređaju.',
        'legal.privacy.s5.li2': '<strong>Pravo na brisanje</strong> — sve pohranjene podatke možete obrisati u bilo kojem trenutku pomoću dugmeta ispod ili brisanjem podataka stranice u svom pregledniku.',
        'legal.privacy.s5.li3': '<strong>Pravo na ispravku i prigovor</strong> — budući da su podaci lokalni, njihovo uređivanje ili brisanje u pregledniku odmah ostvaruje ta prava.',
        'legal.privacy.s5.li4': '<strong>Pravo na povlačenje saglasnosti</strong> — izbor saglasnosti za pohranu možete promijeniti ili povući u bilo kojem trenutku brisanjem stavke <code>cookie_consent</code> ili kontaktiranjem nas.',
        'legal.privacy.s5.li5': '<strong>Pravo na podnošenje pritužbe</strong> — vašem lokalnom organu za zaštitu podataka.',
        'legal.privacy.clearBtn': 'Obriši moje podatke',
        'legal.privacy.clearDesc': 'Ovo trajno uklanja sve lokalno pohranjene omiljene igre, historiju igranja, najbolje rezultate, postavke teme i izbore saglasnosti za ovu stranicu.',
        'legal.privacy.confirmClear': 'Ovo će trajno obrisati sve lokalno pohranjene podatke za Chromium Games (omiljene igre, historiju, rezultate, temu, saglasnost). Nastaviti?',
        'legal.privacy.alertCleared': 'Svi lokalno pohranjeni podaci su obrisani.',
        'legal.privacy.alertError': 'Brisanje podataka nije uspjelo: {message}',
        'legal.privacy.s6.h': '6. Privatnost djece',
        'legal.privacy.s6.p': 'Stranica je namijenjena široj publici i svjesno ne prikuplja nikakve lične podatke ni od koga, uključujući djecu mlađu od 16 godina. Budući da ne postoje korisnički računi i nikakvi podaci se ne prenose nama, obrada podataka djece se ne vrši.',
        'legal.privacy.s7.h': '7. Izmjene ove politike',
        'legal.privacy.s7.p': 'Ovu Politiku privatnosti možemo povremeno ažurirati. Izmjene će biti objavljene na ovoj stranici s ažuriranim datumom "Posljednje ažuriranje". Dalje korištenje Stranice nakon izmjena predstavlja prihvatanje izmijenjene politike.',

        // ---- Terms of Service (terms-of-service.html) ----
        'legal.terms.metaTitle': 'Uslovi korištenja | Chromium Games',
        'legal.terms.metaDesc': 'Uslovi korištenja za Chromium Games — pravila i uslovi za korištenje ovog besplatnog portala za web igre.',
        'legal.terms.h1': 'Uslovi korištenja',
        'legal.terms.s1.h': '1. Prihvatanje uslova',
        'legal.terms.s1.p': 'Pristupanjem ili korištenjem stranice Chromium Games ("Stranica"), pristajete na ove Uslove korištenja ("Uslovi") i našu <a href="privacy-policy.html">Politiku privatnosti</a>. Ako se ne slažete s bilo kojim dijelom ovih Uslova, molimo vas da prestanete koristiti Stranicu.',
        'legal.terms.s2.h': '2. Opis usluge',
        'legal.terms.s2.p': 'Chromium Games je besplatna kolekcija web igara bez reklama, namijenjena ličnoj, nekomercijalnoj zabavi. Nije potreban korisnički račun niti registracija. Stranica je hostovana na Netlifyu i izvršava se u potpunosti u vašem web pregledniku.',
        'legal.terms.s3.h': '3. Prihvatljivo korištenje',
        'legal.terms.s3.p': 'Slažete se da NEĆETE:',
        'legal.terms.s3.li1': 'Koristiti Stranicu u bilo koju nezakonitu svrhu ili kršeći važeće zakone;',
        'legal.terms.s3.li2': 'Pokušavati ostvariti neovlašteni pristup hosting infrastrukturi Stranice, serverless funkcijama ili izvornim repozitorijima;',
        'legal.terms.s3.li3': 'Preuzimati podatke automatizovanim alatima (scraping), preopterećivati ili na drugi način zloupotrebljavati Stranicu ili njene serverske funkcije (npr. masovni automatizovani zahtjevi prema funkciji za pretragu muzike);',
        'legal.terms.s3.li4': 'Distribuirati zlonamjerni softver ili pokušavati ubaciti zlonamjerni kod putem bilo kojeg polja za unos na Stranici;',
        'legal.terms.s3.li5': 'Predstavljati Stranicu kao vlastito djelo ili uklanjati zasluge autora pri daljoj distribuciji sadržaja tamo gdje je to dozvoljeno.',
        'legal.terms.s4.h': '4. Virtuelne stavke i zabrana kockanja',
        'legal.terms.s4.p': 'Igre poput Texas Hold\'em pokera koriste <strong>isključivo virtuelne žetone</strong>. Ne postoji klađenje za pravi novac, kupovina, nagrade niti mogućnost osvajanja bilo čega novčane vrijednosti. Stranica ne predstavlja kockanje ni po jednom važećem zakonu.',
        'legal.terms.s5.h': '5. Dostupnost i izmjene',
        'legal.terms.s5.p': 'Stranica je u aktivnom razvoju i može biti izmijenjena, privremeno prekinuta ili ugašena u bilo kojem trenutku bez najave. Zadržavamo pravo izmjene, dodavanja ili uklanjanja igara i funkcija, kao i ažuriranja ovih Uslova u bilo kojem trenutku. Ažurirani Uslovi biće objavljeni na ovoj stranici s novim datumom "Posljednje ažuriranje"; dalje korištenje nakon izmjena znači prihvatanje.',
        'legal.terms.s6.h': '6. Intelektualno vlasništvo',
        'legal.terms.s6.p': 'Izvorni kod, dizajn i tekst Stranice javno su dostupni putem njenog GitHub repozitorija. Nazivi igara, likovi, ilustracije, zvuk i zaštitni znakovi na koje se pozivaju igre napravljene od strane fanova pripadaju njihovim vlasnicima — pogledajte naše <a href="disclaimer.html">Odricanje odgovornosti</a> za detalje.',
        'legal.terms.s7.h': '7. Odricanje od garancija',
        'legal.terms.s7.p': 'STRANICA I SVE IGRE PRUŽAJU SE "TAKVE KAKVE JESU" I "PREMA DOSTUPNOSTI", BEZ IKAKVIH IZRIČITIH ILI PODRAZUMIJEVANIH GARANCIJA, UKLJUČUJUĆI ALI NE OGRANIČAVAJUĆI SE NA GARANCIJE PRODAJNOSTI, PRIKLADNOSTI ZA ODREĐENU SVRHU I NEKRŠENJA PRAVA. NE GARANTUJEMO DA ĆE STRANICA RADITI BEZ PREKIDA, BEZ GREŠAKA ILI BEZ ŠTETNIH KOMPONENTI.',
        'legal.terms.s8.h': '8. Ograničenje odgovornosti',
        'legal.terms.s8.p': 'U najvećoj mjeri dozvoljenoj zakonom, operator stranice Chromium Games neće biti odgovoran za bilo kakvu posrednu, slučajnu, posebnu, posljedičnu ili kaznenu štetu, niti za gubitak podataka, profita ili ugleda nastao korištenjem (ili nemogućnošću korištenja) Stranice. Ništa u ovim Uslovima ne isključuje odgovornost koja se ne može isključiti prema važećem zakonu, uključujući zakonska prava potrošača u EU/EEA.',
        'legal.terms.s9.h': '9. Mjerodavno pravo',
        'legal.terms.s9.p': 'Ovi Uslovi uređuju se zakonima primjenjivim u mjestu prebivališta operatora. Obavezne odredbe o zaštiti potrošača vaše zemlje prebivališta unutar EU/EEA ostaju nepromijenjene.',
        'legal.terms.s10.h': '10. Kontakt',
        'legal.terms.s10.p': 'Pitanja u vezi s ovim Uslovima možete poslati na <a href="mailto:ajdin.hasic56@gmail.com">ajdin.hasic56@gmail.com</a>.',

        // ---- Disclaimer (disclaimer.html) ----
        'legal.disclaimer.metaTitle': 'Odricanje odgovornosti | Chromium Games',
        'legal.disclaimer.metaDesc': 'Odricanje odgovornosti za Chromium Games — obavještenja o zaštitnim znakovima, fan sadržaju, zabrani kockanja i odsustvu garancija.',
        'legal.disclaimer.h1': 'Odricanje odgovornosti',
        'legal.disclaimer.s1.h': '1. Zaštitni znakovi i fan sadržaj',
        'legal.disclaimer.s1.p1': 'Chromium Games je neslužbeni fan projekat. Nekoliko igara na ovoj Stranici inspirisano je ili se poziva na poznate igre, likove i franšize. Svi povezani zaštitni znakovi, autorska prava, nazivi, likovi, ilustracije i zvuk vlasništvo su njihovih odgovarajućih vlasnika. Chromium Games <strong>nije povezan sa, odobren od, sponzorisan od niti udružen sa</strong> bilo kojom od sljedećih kompanija (između ostalih):',
        'legal.disclaimer.s1.li1': '<strong>Riot Games, Inc.</strong> — League of Legends (referencirano u "Daily Loldle")',
        'legal.disclaimer.s1.li2': '<strong>COGNOSPHERE PTE. LTD. / HoYoverse (miHoYo)</strong> — Honkai: Star Rail ("Daily Starraildle"), Zenless Zone Zero ("Daily Zenlessdle")',
        'legal.disclaimer.s1.li3': '<strong>KURO GAMES / Kuro Technology (HK)</strong> — Wuthering Waves ("Daily Wutherdle")',
        'legal.disclaimer.s1.li4': '<strong>Google LLC</strong> — Chrome Dino ("Chrome Dino" trkač)',
        'legal.disclaimer.s1.li5': '<strong>Bandai Namco Entertainment Inc.</strong> — Pac-Man ("Pac-Man" lavirint igra)',
        'legal.disclaimer.s1.li6': '<strong>Taito Corporation</strong> — Space Invaders ("Space Invaders")',
        'legal.disclaimer.s1.li7': '<strong>Atari, Inc.</strong> — Asteroids ("Asteroids")',
        'legal.disclaimer.s1.li8': '<strong>.GEARS / Dong Nguyen</strong> — Flappy Bird ("Flappy Bird Clone")',
        'legal.disclaimer.s1.li9': '<strong>The Tetris Company, LLC</strong> — mehanike u stilu Tetrisa ("Block Puzzler")',
        'legal.disclaimer.s1.li10': '<strong>Hasbro, Inc.</strong> — mreža slova u stilu Bogglea ("Grid Word Finder"), zaštitni znakovi vezani za Monopoly',
        'legal.disclaimer.s1.li11': '<strong>Zynga Inc.</strong> — igre riječima u stilu Words With Friends',
        'legal.disclaimer.s1.li12': '<strong>The New York Times Company</strong> — format dnevnog pogađanja riječi u stilu Wordlea',
        'legal.disclaimer.s1.li13': '<strong>Internet Movie Database (IMDb)</strong>, u vlasništvu Amazona — ocjene filmova referencirane u "IMDB Showdown"',
        'legal.disclaimer.s1.p2': 'Sve fan igre pogađanja kreirane su isključivo u zabavne i edukativne svrhe. Nosioci prava koji imaju primjedbu na bilo koju referencu mogu nas kontaktirati na <a href="mailto:ajdin.hasic56@gmail.com">ajdin.hasic56@gmail.com</a> i odmah ćemo riješiti zahtjev.',
        'legal.disclaimer.s2.h': '2. Zabrana kockanja',
        'legal.disclaimer.s2.p': 'Igra Texas Hold\'em pokera na ovoj Stranici koristi <strong>virtuelne žetone bez novčane vrijednosti</strong>. Nema klađenja za pravi novac, uplata, kupovina, isplata niti nagrada bilo koje vrste. Ništa na ovoj Stranici ne predstavlja kockanje, klađenje ili lutrijske usluge prema EU ili nacionalnom pravu, niti bilo koji dio Stranice nudi mogućnost novčanog dobitka.',
        'legal.disclaimer.s3.h': '3. Sadržaj i zvuk trećih strana',
        'legal.disclaimer.s3.p': 'Kratki muzički isječci koje koristi Songless preuzimaju se putem Appleovog iTunes Search API-ja i ostaju vlasništvo njihovih nosilaca prava. Podaci o filmovima u igri IMDB Showdown potiču iz javno dostupnih informacija. Zastave i podaci o državama su javno dostupne geografske činjenice.',
        'legal.disclaimer.s4.h': '4. Bez garancije — "Takvo kakvo jeste"',
        'legal.disclaimer.s4.p': 'Sve igre i funkcije pružaju se "takve kakve jesu" i "prema dostupnosti", bez ikakve garancije. Ne garantujemo tačnost podataka u kvizovima (npr. brojke prodaje, ocjene), dostupnost igara niti prikladnost za određenu svrhu. Stranicu koristite na vlastitu odgovornost.',
        'legal.disclaimer.s5.h': '5. Vanjski linkovi',
        'legal.disclaimer.s5.p': 'Stranica sadrži linkove prema vanjskim web stranicama (npr. GitHub). Nismo odgovorni za sadržaj, politike niti prakse stranica trećih strana.',
        'legal.disclaimer.s6.h': '6. Kontakt',
        'legal.disclaimer.s6.p': 'Za pitanja o ovom Odricanju odgovornosti: <a href="mailto:ajdin.hasic56@gmail.com">ajdin.hasic56@gmail.com</a>.'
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
