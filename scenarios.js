// =====================================================================
//  KASSA TRAINER PRO – Scenario Generator (4 Modules + Duo-vragen)
// =====================================================================

function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}
function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ---------------------------------------------------------------------
//  1. WISSELGELD & DOORTELLEN
// ---------------------------------------------------------------------
function makeChangeScenario(diff = 1) {
    const cust = pick(CUSTOMERS);
    const numItems = diff === 1 ? 2 : diff === 2 ? 3 : 4;
    const chosen = shuffle(PRODUCTS.filter(p => !p.deposit)).slice(0, numItems);
    const lines = chosen.map(p => {
        const qty = diff >= 2 && Math.random() < 0.35 ? 2 : 1;
        return { name: `${qty > 1 ? qty + '× ' : ''}${p.emoji} ${p.name}`, cents: p.price * qty };
    });

    let rawTotal = lines.reduce((s, l) => s + l.cents, 0);
    // Zorg in diff 1 voor een al afgerond bedrag op 5ct of 10ct, in diff >= 2 bewust afronden op 5ct oefenen
    if (diff === 1 && rawTotal % 5 !== 0) {
        const fix = roundCash(rawTotal) - rawTotal;
        lines[0].cents += fix;
        rawTotal += fix;
    } else if (diff >= 2 && rawTotal % 5 === 0) {
        const tweak = pick([-2, -1, 1, 2]);
        lines[0].cents += tweak;
        rawTotal += tweak;
    }

    const cashRounded = roundCash(rawTotal);
    let giftCard = 0;
    if (diff >= 3 && cashRounded >= 1200 && Math.random() < 0.35) {
        giftCard = pick([500, 1000]);
    }
    const dueCash = cashRounded - giftCard;

    // Bepaal wat de klant contant geeft (inclusief realistisch bijpassen!)
    let given = 0;
    let bijgepast = false;
    const remPart = dueCash % 500;
    if (diff >= 2 && remPart > 0 && remPart <= 245 && Math.random() < 0.5) {
        // Klant past klein geld bij! Bijv. €14,65 -> geeft €20,65 of €15,65
        const baseBill = dueCash < 1000 ? 1000 : dueCash < 2000 ? 2000 : dueCash < 5000 ? 5000 : Math.ceil(dueCash / 1000) * 1000;
        const smallExtra = dueCash % 100;
        if (smallExtra > 0 && baseBill + smallExtra > dueCash) {
            given = baseBill + smallExtra;
            bijgepast = true;
        }
    }
    if (!given) {
        const options = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 10000].filter(v => v > dueCash);
        given = diff === 1 ? options[0] : pick(options.slice(0, Math.min(3, options.length)));
    }

    const expectedChange = given - dueCash;
    const roundStepNeeded = diff >= 2 && rawTotal !== cashRounded;

    const roundInfo = rawTotal === cashRounded
        ? `Het bonbedrag (${eur(rawTotal)}) eindigt al op 0 of 5 cent.`
        : `Contant afronden op €0,05: ${eur(rawTotal)} wordt ${eur(cashRounded)}.`;
    const giftInfo = giftCard ? ` Na aftrek van de cadeaubon (${eur(giftCard)}) blijft ${eur(dueCash)} over.` : '';
    const why = `${roundInfo}${giftInfo} De klant geeft ${eur(given)}. Doortellen vanaf ${eur(dueCash)} naar ${eur(given)} geeft precies ${eur(expectedChange)} wisselgeld.`;

    let say = `“Ik betaal graag contant met ${eur(given)}.”`;
    if (bijgepast) say = `“Kijk eens, ik geef ${eur(given)}, dat rekent lekker makkelijk terug!”`;
    if (giftCard) say = `“Ik heb een cadeaubon van ${eur(giftCard)} en de rest geef ik contant: ${eur(given)}.”`;

    return {
        mod: 'change',
        diff,
        cust,
        title: `${cust.name} – Contant afrekenen`,
        say,
        lines,
        rawTotal,
        cashRounded,
        giftCard,
        dueCash,
        given,
        expectedChange,
        roundStepNeeded,
        roundConfirmed: !roundStepNeeded,
        givenCoins: [],
        why
    };
}

// ---------------------------------------------------------------------
//  2. PRODUCTEN AANSLAAN, KORTINGEN, STATIEGELD & RETOUR
// ---------------------------------------------------------------------
function makeScanScenario(diff = 1) {
    const cust = pick(CUSTOMERS);
    const pool = shuffle(PRODUCTS);
    const belt = [];

    // Artikel 1: normaal of aantal > 1
    const p1 = pool[0];
    const q1 = diff === 1 ? pick([1, 2]) : pick([1, 2, 3]);
    belt.push(buildBeltItem(p1, q1, 'none', 0));

    // Artikel 2: korting of actie
    const p2 = pool.find(p => !p.deposit && p !== p1);
    if (diff === 1) {
        belt.push(buildBeltItem(p2, 1, 'none', 0));
    } else if (diff === 2) {
        if (Math.random() < 0.6) {
            const pct = pick([20, 25, 50]);
            belt.push(buildBeltItem(p2, 1, 'pct', pct));
        } else {
            belt.push(buildBeltItem(p2, 2, 'bogo', 0)); // 1+1 gratis
        }
    } else {
        const pct = pick([20, 25, 50]);
        belt.push(buildBeltItem(p2, pick([1, 2]), 'pct', pct));
    }

    // Artikel 3: drankje met statiegeld of extra actie
    const drink = pool.find(p => p.deposit);
    if (drink && (diff >= 1)) {
        const dq = diff >= 2 ? pick([1, 2, 4]) : 1;
        belt.push(buildBeltItem(drink, dq, 'none', 0));
    }

    // Artikel 4 (diff >= 2/3): emballagebon of retourartikel
    if (diff >= 2 && Math.random() < 0.55) {
        const retAmt = pick([75, 115, 150]);
        belt.push({
            uid: 'emb_' + randInt(100, 999),
            emoji: '🧾',
            name: 'Statiegeldbon automaat',
            unitPrice: retAmt,
            qty: 1,
            promoType: 'emballage',
            promoPct: 0,
            depositUnit: 0,
            expectedCents: -retAmt,
            badge: `Emballage −${eur(retAmt)}`,
            badgeCls: 'dep',
            scanned: false,
            explain: `Statiegeldbon haalt ${eur(retAmt)} van het totaalbedrag af (korting/retour).`
        });
    } else if (diff >= 3) {
        const pr = pool.find(p => !p.deposit && p !== p1 && p !== p2 && p.price >= 500) || pool[3];
        belt.push({
            uid: 'ret_' + pr.id,
            emoji: pr.emoji,
            name: `${pr.name} (Klant retourneert)`,
            unitPrice: pr.price,
            qty: 1,
            promoType: 'retour',
            promoPct: 0,
            depositUnit: 0,
            expectedCents: -pr.price,
            badge: '↩️ Retour met bon',
            badgeCls: 'ret',
            scanned: false,
            explain: `Retourartikel (${pr.name}): sla aan met knop '↩️ Retour' zodat ${eur(pr.price)} in mindering wordt gebracht.`
        });
    }

    const expectedTotal = belt.reduce((s, b) => s + b.expectedCents, 0);
    const whyParts = belt.map(b => {
        const note = b.promoType === 'pct' ? ` (-${b.promoPct}%)`
            : b.promoType === 'bogo' ? ' (1+1 gratis)'
            : (b.promoType === 'emballage' || b.promoType === 'retour') ? ' (knop Retour/Bon −)'
            : b.depositUnit ? ` (incl. ${b.qty}× ${eur(b.depositUnit)} statiegeld)`
            : '';
        return `${b.qty}× ${b.name}${note} = ${eur(b.expectedCents)}`;
    });

    return {
        mod: 'scan',
        diff,
        cust,
        title: `${cust.name} – Boodschappen aanslaan`,
        say: diff === 1
            ? '“Goedendag! Let je even op het aantal en het statiegeld?”'
            : '“Hoi! Er zitten actie-artikelen tussen, klopt alles op de bon?”',
        belt,
        scannedLines: [],
        expectedTotal,
        selQty: 1,
        selPromo: 'none',
        selDep: 0,
        why: `Juiste opbouw van de bon (${eur(expectedTotal)}): ` + whyParts.join(' · ') + '.'
    };
}

function buildBeltItem(prod, qty, promoType, promoPct) {
    const depUnit = prod.deposit || 0;
    let goodsCents = prod.price * qty;
    let badge = '';
    let badgeCls = '';

    if (promoType === 'pct') {
        const discount = Math.round(goodsCents * (promoPct / 100));
        goodsCents -= discount;
        badge = `-${promoPct}% Korting`;
        badgeCls = 'pct';
    } else if (promoType === 'bogo') {
        // 1+1 gratis: per 2 stuks betaal je er 1
        const paidQty = Math.ceil(qty / 2);
        goodsCents = prod.price * paidQty;
        badge = '1+1 Gratis';
        badgeCls = 'deal';
    }

    const depTotal = depUnit * qty;
    const expectedCents = goodsCents + depTotal;

    return {
        uid: prod.id + '_' + randInt(100, 999),
        emoji: prod.emoji,
        name: prod.name,
        unitPrice: prod.price,
        qty,
        promoType,
        promoPct,
        depositUnit: depUnit,
        expectedCents,
        badge,
        badgeCls,
        scanned: false
    };
}

// ---------------------------------------------------------------------
//  3. KASSACONTROLES (NIX18 LEEFTIJDSCONTROLE & VALS GELD)
// ---------------------------------------------------------------------
function formatDateNL(d) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${d.getFullYear()}`;
}

function makeCheckScenario(diff = 1) {
    const isNix = Math.random() < 0.52;
    if (isNix) {
        const item = pick(NIX18_ITEMS);
        const cust = pick([
            { name: 'Sem', avatar: '🧑🏻' },
            { name: 'Luna', avatar: '👩🏼' },
            { name: 'Jayden', avatar: '🧑🏽' },
            { name: 'Noa', avatar: '👱🏻‍♀️' },
            { name: 'Milan', avatar: '👦🏼' }
        ]);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const cutoff18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());

        // Mogelijkheden: geen ID bij zich (diff>=2), net 17 (bijna 18!), of net 18/19
        const noId = diff >= 2 && Math.random() < 0.22;
        let allowed = false;
        let dob = null;
        let why = '';

        if (noId) {
            allowed = false;
            why = `Bij jongeren onder de 25 jaar is een geldig legitimatiebewijs verplicht (NIX18). Geen ID tonen = verkoop altijd weigeren!`;
        } else {
            allowed = Math.random() < 0.5;
            dob = new Date(cutoff18);
            if (allowed) {
                // Klant is 18+: geboren vóór of precies op de grensdatum
                const daysBefore = diff === 1 ? randInt(120, 600) : diff === 2 ? randInt(5, 90) : randInt(0, 14);
                dob.setDate(dob.getDate() - daysBefore);
                why = `De NIX18-grensdatum vandaag is ${formatDateNL(cutoff18)}. Geboren op ${formatDateNL(dob)} ligt op of vóór deze datum → klant is 18 jaar of ouder, dus je mag verkopen.`;
            } else {
                // Klant is nog 17: geboren ná de grensdatum!
                const daysAfter = diff === 1 ? randInt(90, 500) : diff === 2 ? randInt(10, 60) : randInt(1, 12);
                dob.setDate(dob.getDate() + daysAfter);
                why = `Let goed op! De NIX18-grensdatum is ${formatDateNL(cutoff18)}. Geboren op ${formatDateNL(dob)} is ná de grensdatum → de klant is nog 17 jaar! Volgens de wet moet je weigeren.`;
            }
        }

        return {
            mod: 'check',
            subType: 'nix18',
            diff,
            cust,
            title: `${cust.name} – NIX18 Leeftijdscontrole`,
            say: noId
                ? '“Oeps, mijn rijbewijs en ID zitten nog in mijn andere jas… Mag ik het zo meenemen?”'
                : '“Alsjeblieft, hier is mijn ID-kaart!”',
            item,
            lines: [{ name: `1× ${item.emoji} ${item.name}`, cents: item.price }],
            rawTotal: item.price,
            cashRounded: roundCash(item.price),
            todayStr: formatDateNL(today),
            cutoffStr: formatDateNL(cutoff18),
            noId,
            dobStr: dob ? formatDateNL(dob) : null,
            expectedAllow: allowed,
            why
        };
    }

    // Vals-geldcontrole (Kijk-Voel-Kantel + UV)
    const cust = pick(CUSTOMERS);
    const noteCase = pick(NOTE_CASES);
    const prod = pick(PRODUCTS.filter(p => p.price >= 450));
    const qty = noteCase.denom >= 5000 ? 2 : 1;
    const total = prod.price * qty;

    return {
        mod: 'check',
        subType: 'banknote',
        diff,
        cust,
        title: `${cust.name} – Biljetcontrole (${noteCase.label})`,
        say: `“Ik reken graag af met dit ${noteCase.label}.”`,
        lines: [{ name: `${qty}× ${prod.emoji} ${prod.name}`, cents: total }],
        rawTotal: total,
        cashRounded: roundCash(total),
        note: noteCase,
        uvOn: false,
        expectedAllow: noteCase.genuine,
        why: noteCase.why
    };
}

// ---------------------------------------------------------------------
//  4. KASOPMAAK (EINDE DIENST)
// ---------------------------------------------------------------------
function makeClosingScenario(diff = 1) {
    const cust = { name: 'Teamleider Winkel', avatar: '🧑‍💼' };
    const startFloat = pick([15000, 20000]); // €150,00 of €200,00 kasbegin

    const counts = [
        { cents: 5000, label: 'Briefjes € 50', n: randInt(1, 4) },
        { cents: 2000, label: 'Briefjes € 20', n: randInt(2, 7) },
        { cents: 1000, label: 'Briefjes € 10', n: randInt(2, 6) },
        { cents: 500,  label: 'Briefjes € 5',  n: randInt(2, 6) },
        { cents: 200,  label: 'Munten € 2',    n: randInt(3, 10) },
        { cents: 100,  label: 'Munten € 1',    n: randInt(3, 10) },
        { cents: 50,   label: 'Munten € 0,50', n: diff === 1 ? 4 : randInt(2, 8) },
        { cents: 20,   label: 'Munten € 0,20', n: diff === 1 ? 5 : randInt(0, 7) },
        { cents: 10,   label: 'Munten € 0,10', n: diff === 1 ? 0 : randInt(0, 6) },
        { cents: 5,    label: 'Munten € 0,05', n: diff === 1 ? 0 : randInt(0, 6) }
    ];

    const countedTotal = counts.reduce((s, r) => s + r.cents * r.n, 0);
    const actualCashSales = countedTotal - startFloat;

    // Verschiltype: klopt (0), kastekort (negatief), kasoverschot (positief)
    const outcome = pick(['exact', 'short', 'over']);
    let diffAmt = 0;
    if (outcome === 'short') diffAmt = -pick([50, 100, 200, 500]); // tekort in kas
    if (outcome === 'over')  diffAmt = pick([50, 100, 250, 500]);  // overschot in kas

    // actualCashSales = zReportSales + diffAmt  =>  zReportSales = actualCashSales - diffAmt
    const zReportSales = actualCashSales - diffAmt;
    const expectedDrawer = startFloat + zReportSales;

    // Maak 4 gegarandeerd unieke antwoordkeuzes voor de conclusie op smartboard/laptop
    const absD = Math.abs(diffAmt || 200);
    const altD = absD === 500 ? 350 : 500;
    const choices = shuffle([
        { id: 'exact', label: '✅ Kas klopt precies (€ 0,00 verschil)', ok: outcome === 'exact' },
        { id: 'short_c', label: `📉 Kastekort van ${eur(absD)}`, ok: outcome === 'short' },
        { id: 'over_c', label: `📈 Kasoverschot van ${eur(absD)}`, ok: outcome === 'over' },
        { id: 'wrong_alt', label: `${diffAmt <= 0 ? '📈 Kasoverschot' : '📉 Kastekort'} van ${eur(altD)}`, ok: false }
    ]);

    const statusTxt = outcome === 'exact'
        ? 'De kas klopt op de cent nauwkeurig!'
        : outcome === 'short'
            ? `Er zit ${eur(Math.abs(diffAmt))} MINDER in de lade dan verwacht → kastekort van ${eur(Math.abs(diffAmt))}.`
            : `Er zit ${eur(diffAmt)} MEER in de lade dan verwacht → kasoverschot van ${eur(diffAmt)}.`;

    return {
        mod: 'closing',
        diff,
        cust,
        title: 'Einde dienst – Kasopmaak',
        say: '“Tel de kassalade na, haal het kasbegin eraf en vergelijk met het Z-rapport!”',
        lines: [
            { name: '🏦 Beginwisselgeld (kasbegin)', cents: startFloat },
            { name: '🧾 Z-rapport contante omzet', cents: zReportSales },
            { name: '📌 Verwacht in kassalade', cents: diff === 1 ? expectedDrawer : null }
        ].filter(x => x.cents !== null),
        rawTotal: expectedDrawer,
        cashRounded: expectedDrawer,
        startFloat,
        zReportSales,
        expectedDrawer,
        countedTotal,
        diffAmt,
        counts,
        showRowSubtotals: diff <= 2,
        choices,
        why: `Geteld in kassalade: ${eur(countedTotal)}. Verwacht in lade = Kasbegin (${eur(startFloat)}) + Z-rapport contant (${eur(zReportSales)}) = ${eur(expectedDrawer)}. ${statusTxt}`
    };
}

function buildUniqueCentsOpts(right, candidates) {
    const wrongs = [];
    const seen = new Set([right]);
    for (const v of candidates) {
        const val = Math.max(5, Math.round(v));
        if (!seen.has(val)) {
            seen.add(val);
            wrongs.push(val);
            if (wrongs.length === 3) break;
        }
    }
    let step = 25;
    while (wrongs.length < 3) {
        const cand = right + step;
        if (!seen.has(cand)) { seen.add(cand); wrongs.push(cand); }
        step += 35;
    }
    return shuffle([
        { label: eur(right), ok: true },
        ...wrongs.map(w => ({ label: eur(w), ok: false }))
    ]);
}

// ---------------------------------------------------------------------
//  SNELLE DUO-BATTLE VRAGEN (Gedeelde reeks voor twee teams op smartboard)
// ---------------------------------------------------------------------
function makeDuoQuestion(diff = 1, activeMods = ['change', 'scan', 'check', 'closing']) {
    const mod = pick(activeMods);

    if (mod === 'change') {
        const sc = makeChangeScenario(diff);
        const right = sc.expectedChange;
        const opts = buildUniqueCentsOpts(right, [
            roundCash(right + 100),
            roundCash(Math.max(5, right - 100)),
            roundCash(right + 50),
            roundCash(Math.max(5, right - 50)),
            roundCash(Math.abs(sc.given - sc.rawTotal)),
            roundCash(right + 20)
        ]);
        return {
            mod: 'change',
            badge: '💶 Wisselgeld',
            prompt: `Bon: <b>${eur(sc.rawTotal)}</b> ${sc.giftCard ? `(Cadeaubon ${eur(sc.giftCard)}) ` : ''}· Klant geeft contant <b>${eur(sc.given)}</b>`,
            question: 'Hoeveel wisselgeld geef je terug?',
            options: opts,
            title: `Wisselgeld op ${eur(sc.rawTotal)}`,
            why: sc.why
        };
    }

    if (mod === 'scan') {
        const p = pick(PRODUCTS.filter(x => !x.deposit && x.price >= 200));
        const kind = pick(['pct', 'bogo', 'dep']);
        if (kind === 'pct') {
            const pct = pick([20, 25, 50]);
            const disc = Math.round(p.price * pct / 100);
            const right = p.price - disc;
            const opts = buildUniqueCentsOpts(right, [
                disc,
                Math.max(50, p.price - pct),
                p.price,
                right + 100,
                Math.max(50, right - 75)
            ]);
            return {
                mod: 'scan',
                badge: '🛒 Korting berekenen',
                prompt: `${p.emoji} <b>${p.name}</b> van <b>${eur(p.price)}</b> met sticker <b>-${pct}% korting</b>`,
                question: 'Wat betaalt de klant voor dit artikel?',
                options: opts,
                title: `${p.name} met -${pct}% korting`,
                why: `${pct}% korting op ${eur(p.price)} is ${eur(disc)} eraf → klant betaalt ${eur(right)}.`
            };
        }
        if (kind === 'bogo') {
            const right = p.price * 2;
            const opts = buildUniqueCentsOpts(right, [
                p.price,
                p.price * 3,
                Math.round(p.price * 1.5),
                right + 100
            ]);
            return {
                mod: 'scan',
                badge: '🎁 Actie 1+1 Gratis',
                prompt: `Klant pakt <b>3 stuks</b> ${p.emoji} ${p.name} (${eur(p.price)} per stuk) bij actie <b>1+1 Gratis</b>`,
                question: 'Welk bedrag komt er op de bon?',
                options: opts,
                title: `3 stuks bij 1+1 gratis (${p.name})`,
                why: `Bij 3 stuks met 1+1 gratis vormen 2 stuks een set (1 gratis) en betaalt de klant het 3e stuk gewoon → 2× ${eur(p.price)} = ${eur(right)}.`
            };
        }
        const dr = pick(PRODUCTS.filter(x => x.deposit));
        const qty = pick([2, 4, 6]);
        const right = (dr.price + dr.deposit) * qty;
        const opts = buildUniqueCentsOpts(right, [
            dr.price * qty,
            dr.price * qty + dr.deposit,
            (dr.price - dr.deposit) * qty,
            right + 50
        ]);
        return {
            mod: 'scan',
            badge: '♻️ Statiegeld',
            prompt: `<b>${qty}× ${dr.emoji} ${dr.name}</b> (${eur(dr.price)} excl. + ${eur(dr.deposit)} statiegeld p/st)`,
            question: 'Wat is het totaalbedrag inclusief statiegeld?',
            options: opts,
            title: `${qty}× ${dr.name} incl. statiegeld`,
            why: `Per stuk ${eur(dr.price)} + ${eur(dr.deposit)} statiegeld = ${eur(dr.price + dr.deposit)}. Voor ${qty} stuks is dat ${eur(right)}.`
        };
    }

    if (mod === 'check') {
        const sc = makeCheckScenario(diff);
        if (sc.subType === 'nix18') {
            return {
                mod: 'check',
                badge: '🪪 NIX18 Check',
                prompt: `Klant koopt <b>${sc.item.emoji} ${sc.item.name}</b><br>${sc.noId ? '❌ Heeft géén ID bij zich' : `Geboortedatum ID: <b>${sc.dobStr}</b> (18j-grens: ${sc.cutoffStr})`}`,
                question: 'Wat doe je aan de kassa?',
                options: [
                    { label: '✅ Verkopen (18+ in orde)', ok: sc.expectedAllow },
                    { label: '🚫 Weigeren (NIX18)', ok: !sc.expectedAllow }
                ],
                title: `NIX18 – ${sc.item.name}`,
                why: sc.why
            };
        }
        return {
            mod: 'check',
            badge: '🔦 Biljetcontrole',
            prompt: `<b>${sc.note.label}</b>: ${sc.note.look}.<br>UV-lamp: <i>${sc.note.uv}</i>`,
            question: 'Accepteer je dit biljet?',
            options: [
                { label: '✅ Echt biljet – Accepteren', ok: sc.expectedAllow },
                { label: '🚫 Vals/verdacht – Weigeren', ok: !sc.expectedAllow }
            ],
            title: `Biljetcontrole ${sc.note.label}`,
            why: sc.why
        };
    }

    // closing
    const start = pick([15000, 20000]);
    const zSales = randInt(18, 42) * 1000 + pick([0, 250, 500, 750]);
    const diffAmt = pick([0, -200, -500, 200, 500]);
    const counted = start + zSales + diffAmt;
    const rightLbl = diffAmt === 0
        ? '✅ Kas klopt precies'
        : diffAmt < 0
            ? `📉 Kastekort ${eur(Math.abs(diffAmt))}`
            : `📈 Kasoverschot ${eur(diffAmt)}`;
    const altShort = Math.abs(diffAmt) === 350 ? 750 : 350;
    const opts = shuffle([
        { label: rightLbl, ok: true },
        { label: diffAmt === 0 ? '📉 Kastekort € 5,00' : '✅ Kas klopt precies', ok: false },
        { label: diffAmt < 0 ? `📈 Kasoverschot ${eur(Math.abs(diffAmt))}` : `📈 Kasoverschot ${eur(altShort)}`, ok: false },
        { label: `📉 Kastekort ${eur(altShort)}`, ok: false }
    ]);
    return {
        mod: 'closing',
        badge: '🧮 Kasopmaak',
        prompt: `Kasbegin: <b>${eur(start)}</b> · Z-rapport contant: <b>${eur(zSales)}</b><br>Geteld in kassalade: <b>${eur(counted)}</b>`,
        question: 'Wat is het kasverschil?',
        options: opts,
        title: 'Kasopmaak verschil berekenen',
        why: `Verwacht in lade = ${eur(start)} + ${eur(zSales)} = ${eur(start + zSales)}. Geteld = ${eur(counted)} → ${rightLbl}.`
    };
}
