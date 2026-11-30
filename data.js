// =====================================================================
//  KASSA TRAINER PRO – Data, Valuta-logica, Geluid & Opslag
// =====================================================================

const MODULES = [
    {
        id: 'change',
        label: 'Wisselgeld & Doortellen',
        icon: '💶',
        color: '#059669',
        info: 'Rond contante bedragen af op €0,05, reken bijgepaste bedragen om en geef gepast wisselgeld terug vanuit de kassalade door vooruit te tellen (doortellen).'
    },
    {
        id: 'scan',
        label: 'Aanslaan & Kortingen',
        icon: '🛒',
        color: '#2563eb',
        info: 'Scan alle producten in het mandje met het juiste aantal, pas kortingsstickers (%, 1+1 gratis), statiegeld en retouren/emballagebonnen correct toe.'
    },
    {
        id: 'check',
        label: 'Kassacontroles (NIX18 & Biljet)',
        icon: '🪪',
        color: '#7c3aed',
        info: 'Controleer de geboortedatum op het ID bij NIX18-artikelen (alcohol, tabak/vape) en controleer €20/€50/€100-biljetten op echtheidskenmerken (Kijk-Voel-Kantel & UV).'
    },
    {
        id: 'closing',
        label: 'Kasopmaak (Einde dienst)',
        icon: '🧮',
        color: '#ea580c',
        info: 'Tel de kassalade aan het eind van de dienst, trek het beginwisselgeld (kasbegin) eraf en bepaal of de kas klopt of dat er een kastekort/kasoverschot is.'
    }
];

const DENOMS = [
    { cents: 5000, label: '€ 50',  short: '€50',   type: 'bill', cls: 'bill-50' },
    { cents: 2000, label: '€ 20',  short: '€20',   type: 'bill', cls: 'bill-20' },
    { cents: 1000, label: '€ 10',  short: '€10',   type: 'bill', cls: 'bill-10' },
    { cents: 500,  label: '€ 5',   short: '€5',    type: 'bill', cls: 'bill-5'  },
    { cents: 200,  label: '€ 2',   short: '€2',    type: 'coin', cls: 'coin-200' },
    { cents: 100,  label: '€ 1',   short: '€1',    type: 'coin', cls: 'coin-100' },
    { cents: 50,   label: '€ 0,50',short: '50 ct', type: 'coin', cls: 'coin-gold' },
    { cents: 20,   label: '€ 0,20',short: '20 ct', type: 'coin', cls: 'coin-gold' },
    { cents: 10,   label: '€ 0,10',short: '10 ct', type: 'coin', cls: 'coin-gold' },
    { cents: 5,    label: '€ 0,05',short: '5 ct',  type: 'coin', cls: 'coin-copper' }
];

// Alle bedragen in gehele eurocenten om afrondingsfouten te voorkomen
function eur(cents, sign = false) {
    const neg = cents < 0;
    const abs = Math.abs(Math.round(cents));
    const whole = Math.floor(abs / 100);
    const rem = String(abs % 100).padStart(2, '0');
    const prefix = neg ? '− € ' : (sign && cents > 0 ? '+ € ' : '€ ');
    return `${prefix}${whole},${rem}`;
}

// Nederlandse afrondingsregel bij contant betalen (op 5 eurocent)
function roundCash(cents) {
    return Math.round(cents / 5) * 5;
}

// Optimaal aantal munten/biljetten voor een bedrag in centen (veelvoud van 5)
function optimalChangeCount(cents) {
    let rem = Math.max(0, Math.round(cents));
    let count = 0;
    for (const d of DENOMS) {
        if (rem >= d.cents) {
            const n = Math.floor(rem / d.cents);
            count += n;
            rem -= n * d.cents;
        }
    }
    return count;
}

function optimalNextDenom(currentChangeCents, targetChangeCents) {
    const missing = targetChangeCents - currentChangeCents;
    if (missing <= 0) return null;
    // Bij doortellen geef je vaak eerst klein geld (5ct, 10ct, 20ct, 50ct) en dan groot,
    // maar elke geldige munt/biljet die niet overschrijdt en in de optimale set zit is top!
    const set = [];
    let rem = missing;
    for (const d of DENOMS) {
        while (rem >= d.cents) {
            set.push(d.cents);
            rem -= d.cents;
        }
    }
    // Geef kleinste eenheid terug om echt door te tellen!
    return set.length ? set[set.length - 1] : null;
}

const CUSTOMERS = [
    { name: 'Mevr. De Vries', avatar: '👩🏽‍🦱' },
    { name: 'Dhr. Bakker',    avatar: '👨🏼‍🦳' },
    { name: 'Sanne',          avatar: '👱🏻‍♀️' },
    { name: 'Youssef',        avatar: '🧑🏽‍💻' },
    { name: 'Oma Hendriks',   avatar: '👵🏼' },
    { name: 'Kevin',          avatar: '🧑🏻‍🎤' },
    { name: 'Fatima',         avatar: '🧕🏽' },
    { name: 'Dhr. Jansen',    avatar: '👨🏾‍💼' },
    { name: 'Mila',           avatar: '👧🏽' },
    { name: 'Bram',           avatar: '🧔🏼' }
];

// Winkelproducten (prijzen in centen, inclusief realistische niet-ronde prijzen zoals .99, .48, .79)
const PRODUCTS = [
    { id: 'brood',     name: 'Volkorenbrood',       emoji: '🍞', price: 239 },
    { id: 'croissant', name: 'Roombotercroissant',  emoji: '🥐', price: 89  },
    { id: 'melk',      name: 'Halfvolle melk 1L',   emoji: '🥛', price: 149 },
    { id: 'kaas',      name: 'Jong belegen kaas',   emoji: '🧀', price: 489 },
    { id: 'appel',     name: 'Zak Elstar appels',   emoji: '🍎', price: 299 },
    { id: 'pasta',     name: 'Spaghetti 500g',      emoji: '🍝', price: 138 },
    { id: 'koffie',    name: 'Snelfilterkoffie',    emoji: '☕', price: 549 },
    { id: 'choco',     name: 'Pure chocoladereep',  emoji: '🍫', price: 229 },
    { id: 'chips',     name: 'Paprika chips',       emoji: '🥔', price: 199 },
    { id: 'wasmiddel', name: 'Vloeibaar wasmiddel', emoji: '🧴', price: 899 },
    { id: 'bloemen',   name: 'Bos tulpen',          emoji: '💐', price: 649 },
    { id: 'sokken',    name: 'Sportsokken 3-pack',  emoji: '🧦', price: 799 },
    { id: 'tshirt',    name: 'Basic T-shirt',       emoji: '👕', price: 1200 },
    { id: 'oplader',   name: 'USB-C snellader',     emoji: '🔌', price: 1495 },
    // Dranken met statiegeld
    { id: 'cola_groot',name: 'Cola fles 1,5L',      emoji: '🥤', price: 249, deposit: 25 },
    { id: 'water_kl',  name: 'Bronwater flesje',    emoji: '💧', price: 115, deposit: 15 },
    { id: 'sap_blik',  name: 'Sinaasappelblikje',   emoji: '🥫', price: 129, deposit: 15 }
];

// Leeftijdsgebonden producten (NIX18)
const NIX18_ITEMS = [
    { name: 'Sixpack speciaalbier (6×33cl)', emoji: '🍺', price: 879, rule: 'Alcohol – NIX18 (minimaal 18 jaar)' },
    { name: 'Fles witte wijn Pinot Grigio',  emoji: '🍷', price: 699, rule: 'Alcohol – NIX18 (minimaal 18 jaar)' },
    { name: 'Krat pilsener',                 emoji: '🍻', price: 1749, rule: 'Alcohol – NIX18 (minimaal 18 jaar)' },
    { name: 'Pakje sigaretten / tabak',      emoji: '🚬', price: 1150, rule: 'Tabak – NIX18 (minimaal 18 jaar)' },
    { name: 'Krasloten Cadeaupakket',        emoji: '🎟️', price: 1000, rule: 'Kansspelen – minimaal 18 jaar' }
];

// Echtheidskenmerken van eurobiljetten
const NOTE_CASES = [
    {
        denom: 5000, label: '€ 50 biljet', genuine: true,
        feel: 'Duidelijk voelbare ribbels aan de linker- en rechterrand',
        look: 'Portret van Europa zichtbaar in het watermerk én veiligheidsdraad',
        tilt: 'Smaragdgroen cijfer 50 verandert bij kantelen naar diepblauw',
        uv: 'Papier blijft donker; alleen gekleurde vezeltjes lichten op',
        why: 'Alle echtheidskenmerken kloppen (voelbare inkt, Europa-watermerk, verkleurend cijfer en donker UV-papier). Dit biljet is echt!'
    },
    {
        denom: 2000, label: '€ 20 biljet', genuine: true,
        feel: 'Knisperend katoenpapier met voelbaar reliëf op de opdruk',
        look: 'Doorkijkvenster in het hologram toont portret van Europa tegen het licht',
        tilt: 'Cijfer 20 linksonder heeft een verschuivende lichtbaan (smaragdgroen/blauw)',
        uv: 'Het biljetpapier gloeit NIET fel op onder de UV-lamp; vezels lichten wel op',
        why: 'Het katoenpapier, het portretvenster en de UV-test kloppen allemaal. Dit €20-biljet is echt.'
    },
    {
        denom: 5000, label: '€ 50 biljet', genuine: false,
        feel: 'Glad, slap papier zonder voelbare ribbels aan de randen',
        look: 'Geen watermerk zichtbaar als je het biljet tegen het licht houdt',
        tilt: 'Het cijfer 50 linksonder blijft dof groen en verandert niet van kleur',
        uv: 'Het hele biljet licht fel wit/blauw op onder de UV-lamp!',
        why: 'Vals biljet! Echt eurobiljetpapier is van katoen en licht NIET helemaal fel op onder UV. Ook ontbreken het watermerk en het reliëf.'
    },
    {
        denom: 10000, label: '€ 100 biljet', genuine: false,
        feel: 'Voelt aan als dik printpapier, inkt heeft geen reliëf',
        look: 'Watermerk lijkt er vaag op gedrukt (ook zichtbaar zonder tegenlicht)',
        tilt: 'Hologramstrip is een simpele zilveren folie zonder bewegend symbool',
        uv: 'Geen gekleurde vezeltjes zichtbaar en het hele papier gloeit op',
        why: 'Vals biljet! Een opgedrukt watermerk en een zilverfolie zonder hologram-effect wijzen op vervalsing. Nooit accepteren!'
    },
    {
        denom: 2000, label: '€ 20 biljet', genuine: false,
        feel: 'Randen zijn helemaal glad; lijkt gewassen kopieerpapier',
        look: 'Veiligheidsdraad is een onderbroken zwarte stippellijn zonder tekst',
        tilt: 'Cijfer 20 heeft geen lichtbaan als je het biljet kantelt',
        uv: 'Biljet gloeit helder paarswit op onder de UV-lamp',
        why: 'Vals biljet! Bij echte biljetten is de veiligheidsdraad een doorlopende donkere lijn tegen het licht en licht het papier niet fel op onder UV.'
    },
    {
        denom: 10000, label: '€ 100 biljet', genuine: true,
        feel: 'Stevig katoenpapier met voelbare ribbels langs de korte zijden',
        look: 'Scherp watermerk met Europa + waardegetal 100 bij tegenlicht',
        tilt: 'Smaragdgroen getal 100 met €-symbooltjes en bewegende lichtbaan',
        uv: 'Papier blijft dof onder UV; kleine rode, blauwe en groene vezels lichten op',
        why: 'Ook grote coupures (€100) controleer je rustig met Kijk-Voel-Kantel en UV. Alle kenmerken zijn hier aanwezig: echt biljet!'
    }
];

// =====================================================================
//  INSTELLINGEN & HIGHSCORES (localStorage)
// =====================================================================
const DEFAULT_SETTINGS = {
    mods: MODULES.map(m => m.id),
    startLevel: 1,
    lives: 3,
    explain: 'pause',
    doortelHelper: true,
    raceTime: 120,
    duoTime: 120,
    sound: true,
    team1: 'Team Blauw',
    team2: 'Team Oranje'
};

function loadSettings() {
    let s;
    try { s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('kassa-settings') || '{}') }; }
    catch (e) { s = { ...DEFAULT_SETTINGS }; }
    s.mods = (s.mods || []).filter(id => MODULES.some(m => m.id === id));
    if (!s.mods.length) s.mods = DEFAULT_SETTINGS.mods.slice();
    return s;
}
let settings = loadSettings();

function saveSettings() {
    try { localStorage.setItem('kassa-settings', JSON.stringify(settings)); } catch (e) {}
}

function loadScores() {
    try {
        const s = JSON.parse(localStorage.getItem('kassa-highscores') || '{}');
        return { classic: s.classic || [], race: s.race || [] };
    } catch (e) {
        return { classic: [], race: [] };
    }
}
function saveScores(s) {
    try { localStorage.setItem('kassa-highscores', JSON.stringify(s)); } catch (e) {}
}
function qualifiesScore(mode, score) {
    if (score <= 0 || !(mode in { classic: 1, race: 1 })) return false;
    const list = loadScores()[mode];
    return list.length < 10 || score > list[list.length - 1].score;
}
function addHighscore(mode, entry) {
    const s = loadScores();
    s[mode].push(entry);
    s[mode].sort((a, b) => b.score - a.score);
    s[mode] = s[mode].slice(0, 10);
    saveScores(s);
    return s[mode].indexOf(entry);
}

const esc = str => String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

// =====================================================================
//  WEB AUDIO GELUIDSEFFECTEN (Kassascanner, Kassalade, Muntjes, Feedback)
// =====================================================================
const Sound = {
    ctx: null,
    init() {
        if (!this.ctx) {
            try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(freq, dur = 0.12, type = 'sine', vol = 0.14, delay = 0, slideTo = null) {
        if (!settings.sound || !this.ctx) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + dur + 0.04);
    },
    beep() {
        // Echte supermarkt-scanner bliep!
        this.tone(1850, 0.075, 'square', 0.07);
    },
    coin() {
        this.tone(1320, 0.06, 'sine', 0.1);
        this.tone(1980, 0.09, 'sine', 0.08, 0.03);
    },
    kaching() {
        this.tone(988, 0.08, 'triangle', 0.15);
        this.tone(1319, 0.22, 'triangle', 0.16, 0.07);
        this.tone(1976, 0.18, 'sine', 0.10, 0.11);
    },
    click() { this.tone(760, 0.045, 'square', 0.045); },
    correct(combo = 1) {
        const base = 520 + Math.min(combo, 10) * 26;
        this.tone(base, 0.09, 'triangle', 0.15);
        this.tone(base * 1.5, 0.15, 'triangle', 0.14, 0.07);
    },
    wrong() {
        this.tone(220, 0.24, 'sawtooth', 0.11, 0, 115);
        this.tone(160, 0.28, 'square', 0.06, 0.05, 95);
    },
    levelUp() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, 'triangle', 0.14, i * 0.09)); },
    boss() { [196, 185, 175, 165].forEach((f, i) => this.tone(f, 0.28, 'sawtooth', 0.09, i * 0.2)); },
    victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.15, i * 0.12)); },
    tick() { this.tone(1000, 0.04, 'square', 0.04); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.13, i * 0.17)); }
};
