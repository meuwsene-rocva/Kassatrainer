// =====================================================================
//  KASSA TRAINER PRO – Spelmotor, Interactieve Kassa & Confetti FX
// =====================================================================

const $ = id => document.getElementById(id);

const G = {
    mode: 'classic',      // 'classic' | 'practice' | 'race' | 'duo'
    practiceMod: 'change',
    running: false,
    paused: false,
    level: 1,
    lives: 3,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hints: 2,
    correct: 0,
    wrong: 0,
    stats: {},
    mistakes: [],
    current: null,
    hintActive: false,
    timeLeft: 0,
    elapsed: 0,
    lastTick: -1,
    boss: { active: false, done: 0, total: 10 },
    duoSeq: [],
    lanes: [],
    particles: [],
    lastFrame: 0,
    endReason: '',
    modalKind: ''
};

function resetStatsObj() {
    const st = {};
    MODULES.forEach(m => { st[m.id] = { correct: 0, wrong: 0 }; });
    return st;
}

function diffForLevel(L) {
    return L <= 2 ? 1 : L <= 6 ? 2 : 3;
}

function pickScenarioForState() {
    const diff = G.mode === 'practice' ? 2 : diffForLevel(G.level);
    if (G.mode === 'practice') {
        return makeScenarioByMod(G.practiceMod, diff);
    }
    const enabled = settings.mods.length ? settings.mods : MODULES.map(m => m.id);
    // In klassiek bouwen we rustig op als onderdelen aan staan, maar elke actieve module komt voorbij
    let pool = enabled.slice();
    if (G.mode === 'classic' && !G.boss.active) {
        if (G.level <= 2 && enabled.includes('change')) {
            pool = enabled.filter(m => m === 'change' || m === 'scan');
            if (!pool.length) pool = enabled.slice();
        } else if (G.level === 9 && enabled.includes('closing')) {
            pool = ['closing', ...enabled];
        }
    }
    const mod = pick(pool);
    return makeScenarioByMod(mod, diff);
}

function makeScenarioByMod(mod, diff) {
    if (mod === 'change')  return makeChangeScenario(diff);
    if (mod === 'scan')    return makeScanScenario(diff);
    if (mod === 'check')   return makeCheckScenario(diff);
    if (mod === 'closing') return makeClosingScenario(diff);
    return makeChangeScenario(diff);
}

// ---------------------------------------------------------------------
//  START & VOLGENDE KLANT
// ---------------------------------------------------------------------
function startGame(mode, practiceMod = null) {
    Sound.init();
    Sound.click();
    hideModal();

    G.mode = mode;
    if (practiceMod) G.practiceMod = practiceMod;
    G.running = true;
    G.paused = false;
    G.endReason = '';
    G.level = mode === 'classic' ? settings.startLevel : 1;
    G.lives = settings.lives;
    G.score = 0;
    G.combo = 0;
    G.bestCombo = 0;
    G.hints = mode === 'practice' ? 99 : 2;
    G.correct = 0;
    G.wrong = 0;
    G.stats = resetStatsObj();
    G.mistakes = [];
    G.hintActive = false;
    G.boss = { active: false, done: 0, total: 10 };
    G.elapsed = 0;
    G.lastTick = -1;
    G.timeLeft = mode === 'race' ? settings.raceTime * 1000 : mode === 'duo' ? settings.duoTime * 1000 : 0;

    if (mode === 'duo') {
        G.duoSeq = [];
        G.lanes = [
            { id: 0, name: settings.team1, color: '#2563eb', cls: '', score: 0, combo: 0, bestCombo: 0, correct: 0, wrong: 0, seq: 0, stats: resetStatsObj(), mistakes: [], feedback: null },
            { id: 1, name: settings.team2, color: '#f97316', cls: 'orange', score: 0, combo: 0, bestCombo: 0, correct: 0, wrong: 0, seq: 0, stats: resetStatsObj(), mistakes: [], feedback: null }
        ];
        renderHud();
        renderDuoStage();
    } else {
        nextCustomer();
    }
}

function nextCustomer() {
    if (!G.running) return;
    G.hintActive = false;
    G.current = pickScenarioForState();
    renderHud();
    renderStage();
}

// ---------------------------------------------------------------------
//  HUD & TOASTS
// ---------------------------------------------------------------------
function renderHud() {
    const bar = $('hud-bar');
    if (!G.running) {
        bar.style.display = 'none';
        $('boss-strip').style.display = 'none';
        return;
    }
    bar.style.display = 'flex';
    const isTimed = G.mode === 'race' || G.mode === 'duo';
    const sec = Math.max(0, Math.ceil(G.timeLeft / 1000));
    const timeStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

    if (G.mode === 'duo') {
        bar.innerHTML = `
            <div class="hud-group">
                <div class="hud-pill" style="border:2px solid #2563eb">
                    <div class="lbl" style="color:#2563eb">${esc(G.lanes[0].name)}</div>
                    <div class="val" id="duo-hud-0">${G.lanes[0].score} <span style="font-size:13px;color:#64748b">(${G.lanes[0].correct}✓)</span></div>
                </div>
            </div>
            <div class="hud-group">
                <div id="timer-pill" class="hud-pill dark ${sec <= 10 ? 'urgent' : ''}">
                    <div class="lbl">Tijd</div>
                    <div class="val" id="timer-val">${timeStr}</div>
                </div>
                <button class="icon-btn" onclick="showPause()" title="Pauze">⏸</button>
                <button class="icon-btn" onclick="toggleSound()" title="Geluid">${settings.sound ? '🔊' : '🔇'}</button>
            </div>
            <div class="hud-group">
                <div class="hud-pill" style="border:2px solid #f97316">
                    <div class="lbl" style="color:#f97316">${esc(G.lanes[1].name)}</div>
                    <div class="val" id="duo-hud-1">${G.lanes[1].score} <span style="font-size:13px;color:#64748b">(${G.lanes[1].correct}✓)</span></div>
                </div>
            </div>`;
        $('boss-strip').style.display = 'none';
        return;
    }

    const modInfo = G.current ? MODULES.find(m => m.id === G.current.mod) : null;
    bar.innerHTML = `
        <div class="hud-group">
            <div class="hud-pill"><div class="lbl">Score</div><div class="val">${G.score}</div></div>
            ${G.mode !== 'practice' ? `<div class="hud-pill blue"><div class="lbl">Level</div><div class="val">${G.boss.active ? '👹 10' : G.level}</div></div>` : `<div class="hud-pill blue"><div class="lbl">Modus</div><div class="val" style="font-size:15px">Oefenen</div></div>`}
            <div class="hud-pill orange"><div class="lbl">Combo</div><div class="val">x${G.combo}</div></div>
            ${modInfo ? `<span class="step-pill active" style="padding:6px 12px;font-size:12px">${modInfo.icon} ${modInfo.label}</span>` : ''}
        </div>
        <div class="hud-group">
            ${isTimed ? `<div id="timer-pill" class="hud-pill dark ${sec <= 10 ? 'urgent' : ''}"><div class="lbl">Tijd</div><div class="val" id="timer-val">${timeStr}</div></div>` : ''}
            ${G.mode === 'classic' ? `<div class="hud-pill"><div class="lbl">Levens</div><div class="val">${G.lives > 0 ? '❤️'.repeat(G.lives) : '💔'}</div></div>` : ''}
            <button class="hint-btn" onclick="useHint()" title="Hint (toets H)">💡 Hint <span>${G.mode === 'practice' ? '∞' : G.hints}</span></button>
            <button class="icon-btn" onclick="showCheatSheet('game')" title="Spiekbriefje">📒</button>
            <button class="icon-btn" onclick="toggleSound()" title="Geluid">${settings.sound ? '🔊' : '🔇'}</button>
            <button class="icon-btn" onclick="showPause()" title="Pauze">⏸</button>
        </div>`;

    const bs = $('boss-strip');
    if (G.boss.active) {
        bs.style.display = 'flex';
        $('boss-fill').style.width = `${Math.round((G.boss.done / G.boss.total) * 100)}%`;
        $('boss-count').textContent = `${G.boss.done} / ${G.boss.total} klanten`;
    } else {
        bs.style.display = 'none';
    }
}

function toast(msg, kind = 'info') {
    const el = $('toast');
    el.className = `toast ${kind} show`;
    el.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 1450);
}

function flashDamage() {
    const el = $('damage-flash');
    el.style.opacity = '1';
    setTimeout(() => { el.style.opacity = '0'; }, 160);
}

// ---------------------------------------------------------------------
//  GOED / FOUT AFHANDELEN (SOLO)
// ---------------------------------------------------------------------
function handleOutcome(ok, chosenLabel, expectedLabel, extraNote = '', bonusPts = 0) {
    const sc = G.current;
    if (!sc) return;

    if (ok) {
        G.correct++;
        G.stats[sc.mod].correct++;
        G.combo++;
        G.bestCombo = Math.max(G.bestCombo, G.combo);
        const pts = 15 + Math.min(15, G.combo * 3) + bonusPts;
        G.score += pts;
        Sound.kaching();
        burst(window.innerWidth * 0.55, window.innerHeight * 0.45, 22);
        toast(extraNote ? `✅ +${pts} pt · ${extraNote}` : `✅ Keurig! +${pts} pt`, 'ok');

        if (G.combo > 0 && G.combo % 5 === 0) {
            confetti(55);
            if (G.mode !== 'practice') G.hints++;
        }

        if (G.boss.active) {
            G.boss.done++;
            renderHud();
            if (G.boss.done >= G.boss.total) {
                endGame('victory');
                return;
            }
            setTimeout(nextCustomer, 420);
            return;
        }

        // Level-up check in Klassiek of Tijdrace (elke 4 goede klanten een level omhoog)
        if (G.mode === 'classic' || G.mode === 'race') {
            const maxL = G.mode === 'classic' ? 10 : 9;
            const newL = Math.min(maxL, settings.startLevel + Math.floor(G.correct / 4));
            if (newL > G.level) {
                G.level = newL;
                if (G.mode !== 'practice') G.hints++;
                if (G.mode === 'classic' && newL === 10) {
                    startBoss();
                    return;
                }
                Sound.levelUp();
                confetti(65);
                if (G.mode === 'classic') {
                    showLevelUpModal(newL);
                    return;
                }
                toast(`⬆️ LEVEL ${newL}!`, 'power');
            }
        }
        setTimeout(nextCustomer, 380);
        return;
    }

    // Fout
    G.wrong++;
    G.stats[sc.mod].wrong++;
    G.combo = 0;
    G.mistakes.push({
        mod: sc.mod,
        title: sc.title,
        chosen: chosenLabel,
        expected: expectedLabel,
        why: extraNote ? `${extraNote} ${sc.why}` : sc.why
    });
    Sound.wrong();
    flashDamage();

    if (G.mode === 'classic') {
        G.lives--;
        renderHud();
        if (G.lives <= 0) {
            endGame('lives');
            return;
        }
    } else if (G.mode === 'race') {
        G.timeLeft = Math.max(0, G.timeLeft - 4000);
        renderHud();
    }

    if (settings.explain === 'pause' || G.mode === 'practice') {
        showExplainModal(sc, chosenLabel, expectedLabel, extraNote);
    } else {
        toast(`❌ Fout! Juist: ${expectedLabel}`, 'err');
        setTimeout(nextCustomer, 950);
    }
}

function startBoss() {
    G.boss = { active: true, done: 0, total: 10 };
    Sound.boss();
    renderHud();
    showModal(`
        <div style="font-size:64px;line-height:1">👹🛒</div>
        <div style="font-size:12px;font-weight:900;color:#dc2626;text-transform:uppercase;letter-spacing:0.1em;margin-top:6px">Level 10 · Eindbaas</div>
        <h2 style="font-size:32px;font-weight:900;margin:6px 0 10px">Zaterdagmiddag-spitsuur!</h2>
        <p style="color:#475569;font-weight:600;max-width:560px;margin:0 auto 16px">
            Er staat een lange rij voor je kassa! Help <b>10 lastige klanten achter elkaar</b> (wisselgeld, kortingsacties, NIX18, biljetcontrole & kasopmaak) zonder al je levens te verliezen.
        </p>
        <div class="info-card" style="background:#fefce8;border-color:#fde047;margin-bottom:18px;text-align:center;font-weight:800;color:#854d0e">
            💡 Tip: gebruik gerust je opgespaarde hints (${G.hints}×) als een klant een lastige vraag heeft!
        </div>
        <button class="btn btn-solid-red" style="width:100%;font-size:18px" onclick="hideModal();G.paused=false;nextCustomer()">🚀 Open kassa & versla de spits!</button>
    `, 'boss');
}

// ---------------------------------------------------------------------
//  HINTS
// ---------------------------------------------------------------------
function useHint() {
    if (!G.running || G.paused || !G.current) return;
    if (G.mode !== 'practice' && G.hints <= 0) {
        toast('Geen hints meer!', 'err');
        return;
    }
    if (G.mode !== 'practice' && !G.hintActive) G.hints--;
    G.hintActive = true;
    Sound.click();
    renderHud();
    renderStage();
}

// ---------------------------------------------------------------------
//  RENDER SOLO KASSA STAGE
// ---------------------------------------------------------------------
function renderStage() {
    const stage = $('stage');
    const sc = G.current;
    if (!sc) return;

    if (sc.mod === 'change')  stage.innerHTML = buildChangeHtml(sc);
    if (sc.mod === 'scan')    stage.innerHTML = buildScanHtml(sc);
    if (sc.mod === 'check')   stage.innerHTML = buildCheckHtml(sc);
    if (sc.mod === 'closing') stage.innerHTML = buildClosingHtml(sc);
}

function buildLeftColumnHtml(sc, extraTotalsHtml = '') {
    const linesHtml = (sc.lines || []).map((l, idx) => `
        <div class="r-line ${l.cls || ''}">
            <span class="r-name">${esc(l.name)}</span>
            <span class="r-amt">${eur(l.cents)}</span>
        </div>`).join('');

    return `
        <div class="left-col">
            <div class="customer-card">
                <div class="avatar-badge">${sc.cust.avatar}</div>
                <div class="speech-bubble">
                    <div class="customer-name">${esc(sc.cust.name)}</div>
                    <div class="customer-say">${esc(sc.say)}</div>
                </div>
            </div>
            <div class="receipt-box">
                <div class="receipt-head">
                    <div class="shop">WESTPOORT MARKET</div>
                    <div class="meta">Kassa 01 · MBO Retail Praktijk</div>
                </div>
                <div class="receipt-lines">
                    ${linesHtml || '<div style="color:#94a3b8;text-align:center;padding:24px 8px;font-weight:700">Nog geen artikelen aangeslagen…</div>'}
                </div>
                <div class="receipt-totals">
                    ${extraTotalsHtml}
                </div>
            </div>
        </div>`;
}

// --- MODULE 1: WISSELGELD & DOORTELLEN ---
function buildChangeHtml(sc) {
    const givenSum = sc.givenCoins.reduce((a, b) => a + b, 0);
    const nextOptimal = G.hintActive ? optimalNextDenom(givenSum, sc.expectedChange) : null;

    const totalsHtml = `
        <div class="r-total-row big"><span>Totaal bon</span><span>${eur(sc.rawTotal)}</span></div>
        ${sc.roundConfirmed ? `<div class="r-total-row cash-round"><span>Contant (afgerond €0,05)</span><span>${eur(sc.cashRounded)}</span></div>` : ''}
        ${sc.giftCard ? `<div class="r-total-row" style="color:#059669"><span>Cadeaubon verrekend</span><span>− ${eur(sc.giftCard)}</span></div>` : ''}
        ${sc.roundConfirmed ? `<div class="r-total-row" style="font-weight:900;color:#0f172a"><span>Contant te betalen</span><span>${eur(sc.dueCash)}</span></div>` : ''}
        <div class="r-total-row" style="color:#2563eb;font-weight:900"><span>Klant geeft contant</span><span>${eur(sc.given)}</span></div>
    `;

    // Stap A: eerst afronden op €0,05 als dat nog moet gebeuren!
    if (!sc.roundConfirmed) {
        const base10 = Math.floor(sc.rawTotal / 10) * 10;
        const roundOpts = [base10, base10 + 5, base10 + 10];
        return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(sc, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">Stap 1: Rond het contante bedrag af op € 0,05</div>
                        <div class="panel-sub">Het bonbedrag is <b>${eur(sc.rawTotal)}</b>. Wat moet de klant contant betalen volgens de afrondingsregel?</div>
                    </div>
                </div>
                <div class="info-card" style="background:#eff6ff;border-color:#bfdbfe">
                    <b>Nederlandse afrondingsregel (contant):</b> eindigt het bedrag op 1 of 2 cent → omlaag naar ,00 · op 3, 4, 6 of 7 cent → naar ,05 · op 8 of 9 cent → omhoog naar ,10.
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:6px">
                    ${roundOpts.map(v => `
                        <button class="btn ${G.hintActive && v === sc.cashRounded ? 'btn-green' : 'btn-dark'}" style="font-size:22px;padding:22px" onclick="pickCashRounding(${v})">
                            ${eur(v)}
                        </button>`).join('')}
                </div>
            </div>
        </div>`;
    }

    // Doortellen opbouwen
    let runAmt = sc.dueCash;
    const chipsHtml = sc.givenCoins.map((c, idx) => {
        runAmt += c;
        return `<span class="dt-chip" onclick="removeChangeCoin(${idx})" title="Tik om weg te halen">+ ${eur(c)} → <b>${eur(runAmt)}</b> ✕</span>`;
    }).join('');

    const bills = DENOMS.filter(d => d.type === 'bill');
    const coins = DENOMS.filter(d => d.type === 'coin');

    return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(sc, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">💶 Geef wisselgeld uit de kassalade</div>
                        <div class="panel-sub">Tel door vanaf <b>${eur(sc.dueCash)}</b> naar <b>${eur(sc.given)}</b> (tik op biljetten en munten)</div>
                    </div>
                    <div style="display:flex;gap:6px">
                        <button class="btn btn-light" style="padding:8px 12px;font-size:13px" onclick="undoChangeCoin()">↩️ Laatste terug</button>
                        <button class="btn btn-light" style="padding:8px 12px;font-size:13px" onclick="clearChangeCoins()">🗑️ Leegmaken</button>
                    </div>
                </div>

                <div class="doortel-bar">
                    <div class="doortel-top">
                        <span style="font-size:13px;font-weight:900;color:#1e40af">
                            ${settings.doortelHelper
                                ? `Doortellen: start <b>${eur(sc.dueCash)}</b> → nu op <b>${eur(sc.dueCash + givenSum)}</b> (doel: <b>${eur(sc.given)}</b>)`
                                : `Klaargelegd wisselgeld: <b>${eur(givenSum)}</b>`}
                        </span>
                        <span style="font-size:16px;font-weight:900;color:#0f172a">Wisselgeld: ${eur(givenSum)}</span>
                    </div>
                    <div class="doortel-steps">
                        ${chipsHtml || '<span style="color:#64748b;font-size:13px">Tik hieronder op munten of biljetten om wisselgeld klaar te leggen…</span>'}
                    </div>
                    ${G.hintActive ? `<div style="font-size:12.5px;font-weight:800;color:#059669">💡 Hint: je moet in totaal ${eur(sc.expectedChange)} teruggeven.${nextOptimal ? ` Tip voor de volgende stap: <b>${eur(nextOptimal)}</b>.` : ' Bedrag klopt! Druk op Wisselgeld geven.'}</div>` : ''}
                </div>

                <div class="drawer-grid">
                    <div class="money-row">
                        ${bills.map(b => `
                            <button class="euro-bill ${b.cls} ${nextOptimal === b.cents ? 'hint-glow' : ''}" onclick="addChangeCoin(${b.cents})">
                                <span style="font-size:11px;opacity:0.8">BILJET</span>
                                <span style="font-size:20px">${b.short}</span>
                            </button>`).join('')}
                    </div>
                    <div class="money-row">
                        ${coins.map(c => `
                            <button class="euro-coin ${nextOptimal === c.cents ? 'hint-glow' : ''}" onclick="addChangeCoin(${c.cents})">
                                <div class="coin-disc ${c.cls}">${c.short}</div>
                            </button>`).join('')}
                    </div>
                </div>

                <button class="btn btn-green" style="width:100%;font-size:18px;padding:15px;margin-top:auto" onclick="submitChange()">
                    ✅ Wisselgeld (${eur(givenSum)}) aan klant geven
                </button>
            </div>
        </div>`;
}

function pickCashRounding(val) {
    const sc = G.current;
    if (!sc) return;
    if (val === sc.cashRounded) {
        Sound.correct(G.combo);
        sc.roundConfirmed = true;
        toast(`✅ Goed afgerond naar ${eur(val)}!`, 'ok');
        renderStage();
    } else {
        handleOutcome(false, `Afgerond op ${eur(val)}`, eur(sc.cashRounded), `Verkeerd afgerond op €0,05.`);
    }
}
function addChangeCoin(cents) {
    if (!G.current || G.current.mod !== 'change') return;
    Sound.coin();
    G.current.givenCoins.push(cents);
    renderStage();
}
function removeChangeCoin(idx) {
    if (!G.current || G.current.mod !== 'change') return;
    Sound.click();
    G.current.givenCoins.splice(idx, 1);
    renderStage();
}
function undoChangeCoin() {
    if (!G.current || !G.current.givenCoins.length) return;
    Sound.click();
    G.current.givenCoins.pop();
    renderStage();
}
function clearChangeCoins() {
    if (!G.current) return;
    Sound.click();
    G.current.givenCoins = [];
    renderStage();
}
function submitChange() {
    const sc = G.current;
    if (!sc || sc.mod !== 'change') return;
    const givenSum = sc.givenCoins.reduce((a, b) => a + b, 0);
    if (givenSum === sc.expectedChange) {
        const optCount = optimalChangeCount(sc.expectedChange);
        const usedCount = sc.givenCoins.length;
        if (usedCount <= optCount) {
            handleOutcome(true, eur(givenSum), eur(sc.expectedChange), 'Gepast met minimaal aantal munten (+4 bonus)!', 4);
        } else {
            handleOutcome(true, eur(givenSum), eur(sc.expectedChange), `Bedrag klopt! (Kon ook met ${optCount} i.p.v. ${usedCount} munten/biljetten)`, 0);
        }
    } else {
        handleOutcome(false, `${eur(givenSum)} teruggegeven`, `${eur(sc.expectedChange)} wisselgeld`);
    }
}

// --- MODULE 2: AANSLAAN & KORTINGEN ---
function buildScanHtml(sc) {
    const curTotal = sc.scannedLines.reduce((s, l) => s + l.cents, 0);
    const nextUnscanned = G.hintActive ? sc.belt.find(b => !b.scanned) : null;

    const receiptSim = {
        ...sc,
        lines: sc.scannedLines
    };
    const totalsHtml = `
        <div class="r-total-row big"><span>Subtotaal bon</span><span>${eur(curTotal)}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
            <span style="font-size:12px;color:#64748b;font-weight:700">${sc.belt.filter(b => b.scanned).length} van ${sc.belt.length} items gescand</span>
            ${sc.scannedLines.length ? `<button class="btn btn-red" style="padding:5px 10px;font-size:12px" onclick="undoLastScan()">🗑️ Laatste wissen</button>` : ''}
        </div>`;

    let hintText = '';
    if (nextUnscanned) {
        const reqPromo = nextUnscanned.promoType === 'pct' ? `-${nextUnscanned.promoPct}%`
            : nextUnscanned.promoType === 'bogo' ? '1+1 Gratis'
            : (nextUnscanned.promoType === 'retour' || nextUnscanned.promoType === 'emballage') ? '↩️ Retour / Emballage (−)'
            : 'Normaal';
        const reqDep = nextUnscanned.depositUnit ? `+${eur(nextUnscanned.depositUnit)} statiegeld` : 'Geen statiegeld';
        hintText = `<div class="info-card" style="background:#ecfdf5;border-color:#6ee7b7;font-size:13px;font-weight:800;color:#065f46">
            💡 Hint voor <b>${esc(nextUnscanned.name)}</b>: kies Aantal <b>${nextUnscanned.qty}×</b> · Actie <b>${reqPromo}</b> · Statiegeld <b>${reqDep}</b> en tik daarna op het product!
        </div>`;
    } else if (G.hintActive) {
        hintText = `<div class="info-card" style="background:#ecfdf5;border-color:#6ee7b7;font-size:13px;font-weight:800;color:#065f46">
            💡 Alle artikelen zijn gescand (verwacht subtotaal: ${eur(sc.expectedTotal)}). Druk op <b>Subtotaal & Afrekenen</b>!
        </div>`;
    }

    return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(receiptSim, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">🛒 Stap 1: Stel aantal/korting in · Stap 2: Tik op product</div>
                        <div class="panel-sub">Let goed op aantallen, kortingsstickers, statiegeld (+€0,15 / +€0,25) en retouren!</div>
                    </div>
                </div>

                ${hintText}

                <div class="pos-actions-box">
                    <div class="qty-row">
                        <span style="font-size:12px;font-weight:900;text-transform:uppercase;color:#64748b;min-width:78px">Aantal:</span>
                        ${[1, 2, 3, 4].map(q => `
                            <button class="pos-key ${sc.selQty === q ? 'active' : ''}" onclick="setScanOpt('qty', ${q})">${q}×</button>
                        `).join('')}
                    </div>
                    <div class="action-keys">
                        <span style="font-size:12px;font-weight:900;text-transform:uppercase;color:#64748b;min-width:78px">Actie:</span>
                        <button class="pos-key ${sc.selPromo === 'none' ? 'active' : ''}" onclick="setScanOpt('promo', 'none')">Normaal</button>
                        <button class="pos-key amber ${sc.selPromo === 'pct20' ? 'active' : ''}" onclick="setScanOpt('promo', 'pct20')">🏷️ -20%</button>
                        <button class="pos-key amber ${sc.selPromo === 'pct25' ? 'active' : ''}" onclick="setScanOpt('promo', 'pct25')">🏷️ -25%</button>
                        <button class="pos-key amber ${sc.selPromo === 'pct50' ? 'active' : ''}" onclick="setScanOpt('promo', 'pct50')">🏷️ -50%</button>
                        <button class="pos-key blue ${sc.selPromo === 'bogo' ? 'active' : ''}" onclick="setScanOpt('promo', 'bogo')">🎁 1+1 Gratis</button>
                        <button class="pos-key orange ${sc.selPromo === 'minus' ? 'active' : ''}" onclick="setScanOpt('promo', 'minus')">↩️ Retour / Bon (−)</button>
                    </div>
                    <div class="action-keys">
                        <span style="font-size:12px;font-weight:900;text-transform:uppercase;color:#64748b;min-width:78px">Statiegeld:</span>
                        <button class="pos-key ${sc.selDep === 0 ? 'active' : ''}" onclick="setScanOpt('dep', 0)">Geen</button>
                        <button class="pos-key green ${sc.selDep === 15 ? 'active' : ''}" onclick="setScanOpt('dep', 15)">♻️ +€ 0,15 (blik/flesje)</button>
                        <button class="pos-key green ${sc.selDep === 25 ? 'active' : ''}" onclick="setScanOpt('dep', 25)">♻️ +€ 0,25 (grote fles)</button>
                    </div>
                </div>

                <div class="belt-grid">
                    ${sc.belt.map((b, idx) => `
                        <button class="belt-item ${b.scanned ? 'scanned' : ''} ${nextUnscanned === b ? 'hint-glow' : ''}" onclick="scanBeltItem(${idx})">
                            <div class="belt-top">
                                <span class="belt-emoji">${b.emoji}</span>
                                <span class="belt-qty-badge">${b.qty}×</span>
                            </div>
                            <div class="belt-name">${esc(b.name)}</div>
                            <div class="belt-price">${eur(b.unitPrice)} p/st${b.depositUnit ? ` (excl. ${eur(b.depositUnit)} statiegeld)` : ''}</div>
                            ${b.badge ? `<span class="promo-sticker ${b.badgeCls}">${esc(b.badge)}</span>` : ''}
                            ${b.scanned ? `<span style="font-size:11px;font-weight:900;color:#059669;margin-top:2px">✓ Gescand</span>` : ''}
                        </button>
                    `).join('')}
                </div>

                <button class="btn btn-blue" style="width:100%;font-size:18px;padding:15px;margin-top:auto" onclick="submitScan()">
                    ✅ Subtotaal bevestigen (${eur(curTotal)}) & Afrekenen
                </button>
            </div>
        </div>`;
}

function setScanOpt(kind, val) {
    const sc = G.current;
    if (!sc || sc.mod !== 'scan') return;
    Sound.click();
    if (kind === 'qty') sc.selQty = val;
    if (kind === 'promo') sc.selPromo = val;
    if (kind === 'dep') sc.selDep = val;
    renderStage();
}

function scanBeltItem(idx) {
    const sc = G.current;
    if (!sc || sc.mod !== 'scan') return;
    const item = sc.belt[idx];
    if (!item || item.scanned) return;

    Sound.beep();
    const q = sc.selQty;
    let cents = item.unitPrice * q;
    let labelSuffix = '';
    let cls = 'newest';

    if (sc.selPromo === 'pct20') { cents -= Math.round(cents * 0.20); labelSuffix = ' (-20%)'; cls = 'discount'; }
    else if (sc.selPromo === 'pct25') { cents -= Math.round(cents * 0.25); labelSuffix = ' (-25%)'; cls = 'discount'; }
    else if (sc.selPromo === 'pct50') { cents -= Math.round(cents * 0.50); labelSuffix = ' (-50%)'; cls = 'discount'; }
    else if (sc.selPromo === 'bogo') { cents = item.unitPrice * Math.ceil(q / 2); labelSuffix = ' (1+1)'; cls = 'discount'; }
    else if (sc.selPromo === 'minus') { cents = -cents; labelSuffix = ' (Retour/Bon)'; cls = 'retour'; }

    const depCents = sc.selDep * q;
    const totalLine = cents + depCents;
    if (depCents > 0) labelSuffix += ` +${eur(depCents)} stat.`;

    sc.scannedLines.push({
        beltIdx: idx,
        name: `${q}× ${item.emoji} ${item.name}${labelSuffix}`,
        cents: totalLine,
        cls
    });
    item.scanned = true;
    // Reset toetsen voor het volgende artikel
    sc.selQty = 1;
    sc.selPromo = 'none';
    sc.selDep = 0;
    renderStage();
}

function undoLastScan() {
    const sc = G.current;
    if (!sc || !sc.scannedLines.length) return;
    Sound.click();
    const last = sc.scannedLines.pop();
    if (sc.belt[last.beltIdx]) sc.belt[last.beltIdx].scanned = false;
    renderStage();
}

function submitScan() {
    const sc = G.current;
    if (!sc || sc.mod !== 'scan') return;
    const unscanned = sc.belt.filter(b => !b.scanned);
    if (unscanned.length > 0) {
        toast(`Scan eerst alle ${sc.belt.length} items op de band!`, 'err');
        Sound.wrong();
        return;
    }
    const curTotal = sc.scannedLines.reduce((s, l) => s + l.cents, 0);
    // Controleer ook of elk individueel artikel het juiste bedrag kreeg
    const allLinesMatch = sc.scannedLines.every(l => sc.belt[l.beltIdx].expectedCents === l.cents);
    if (curTotal === sc.expectedTotal && allLinesMatch) {
        handleOutcome(true, eur(curTotal), eur(sc.expectedTotal), 'Kassabon 100% foutloos aangeslagen!', 3);
    } else {
        handleOutcome(false, `Aangeslagen: ${eur(curTotal)}`, `Juiste bon: ${eur(sc.expectedTotal)}`);
    }
}

// --- MODULE 3: KASSACONTROLES (NIX18 & VALS GELD) ---
function buildCheckHtml(sc) {
    const totalsHtml = `<div class="r-total-row big"><span>Totaal bon</span><span>${eur(sc.rawTotal)}</span></div>`;

    if (sc.subType === 'nix18') {
        return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(sc, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">🪪 NIX18 Leeftijdscontrole verplicht!</div>
                        <div class="panel-sub">${esc(sc.item.rule)}</div>
                    </div>
                    <span class="step-pill active" style="font-size:13px;padding:6px 12px">📅 Datum vandaag: ${sc.todayStr}</span>
                </div>

                <div class="info-card" style="background:#eff6ff;border-color:#93c5fd;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                    <div>
                        <div style="font-size:11px;font-weight:900;text-transform:uppercase;color:#1e40af">Kassasysteem NIX18-hulp</div>
                        <div style="font-size:16px;font-weight:900;color:#0f172a">Klant is 18+ als geboortedatum op of vóór <span style="color:#2563eb;text-decoration:underline">${sc.cutoffStr}</span> ligt</div>
                    </div>
                </div>

                <div class="check-card">
                    ${sc.noId ? `
                        <div style="padding:18px;background:#fef2f2;border:2px dashed #fca5a5;border-radius:14px;text-align:center">
                            <div style="font-size:40px">🤷</div>
                            <div style="font-weight:900;font-size:17px;color:#991b1b;margin-top:4px">Klant kan géén geldig legitimatiebewijs tonen</div>
                            <div style="font-size:13.5px;color:#7f1d1d;margin-top:4px">Klant wordt geschat rond de 18–21 jaar.</div>
                        </div>
                    ` : `
                        <div class="id-card-visual">
                            <div class="id-header">
                                <span>KONINKRIJK DER NEDERLANDEN · IDENTITEITSKAART</span>
                                <span>NLD</span>
                            </div>
                            <div class="id-body">
                                <div class="id-photo">${sc.cust.avatar}</div>
                                <div class="id-fields">
                                    <div><div class="k">Naam</div><div class="v">${esc(sc.cust.name)}</div></div>
                                    <div><div class="k">Geldig document</div><div class="v" style="color:#059669">Ja ✓</div></div>
                                    <div style="grid-column:span 2">
                                        <div class="k">Geboortedatum</div>
                                        <div class="v" style="font-size:21px;color:#1e3a8a">${sc.dobStr}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `}
                    ${G.hintActive ? `<div style="font-size:13px;font-weight:800;color:#059669">💡 Hint: ${esc(sc.why)}</div>` : ''}
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:auto">
                    <button class="btn btn-green ${G.hintActive && sc.expectedAllow ? 'hint-glow' : ''}" style="font-size:17px;padding:18px" onclick="submitCheck(true)">
                        ✅ Verkopen (18+ in orde)
                    </button>
                    <button class="btn btn-solid-red ${G.hintActive && !sc.expectedAllow ? 'hint-glow' : ''}" style="font-size:17px;padding:18px" onclick="submitCheck(false)">
                        🚫 Weigeren (NIX18)
                    </button>
                </div>
            </div>
        </div>`;
    }

    // Banknote check
    return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(sc, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">🔦 Echtheidscontrole: ${esc(sc.note.label)}</div>
                        <div class="panel-sub">Gebruik Kijk – Voel – Kantel én zet de UV-lamp aan om het biljet te testen</div>
                    </div>
                    <button class="btn ${sc.uvOn ? 'btn-dark' : 'btn-blue'}" onclick="toggleUvLamp()">
                        🔦 ${sc.uvOn ? 'UV-lamp UIT' : 'UV-lamp AAN'}
                    </button>
                </div>

                <div class="note-inspect-box ${sc.uvOn ? 'uv-on' : ''}">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                        <span style="font-size:12px;font-weight:900;text-transform:uppercase;opacity:0.8">Eurobiljet in scanner (${sc.uvOn ? 'UV-LICHT ACTIEF' : 'DAGLICHT'})</span>
                        <span style="font-size:28px;font-weight:900">${esc(sc.note.label)}</span>
                    </div>
                    <div class="note-features">
                        <div class="note-feat">✋ <b>Voelen:</b><br>${esc(sc.note.feel)}</div>
                        <div class="note-feat">👀 <b>Kijken (tegenlicht):</b><br>${esc(sc.note.look)}</div>
                        <div class="note-feat">🔄 <b>Kantelen:</b><br>${esc(sc.note.tilt)}</div>
                        <div class="note-feat">🔦 <b>UV-lamp:</b><br>${sc.uvOn ? esc(sc.note.uv) : '<i>Klik rechtsboven op "UV-lamp AAN" om te testen…</i>'}</div>
                    </div>
                </div>

                ${G.hintActive ? `<div class="info-card" style="background:#ecfdf5;border-color:#6ee7b7;font-size:13px;font-weight:800;color:#065f46">💡 Hint: ${esc(sc.why)}</div>` : ''}

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:auto">
                    <button class="btn btn-green" style="font-size:17px;padding:18px" onclick="submitCheck(true)">
                        ✅ Echt biljet – Accepteren
                    </button>
                    <button class="btn btn-solid-red" style="font-size:17px;padding:18px" onclick="submitCheck(false)">
                        🚫 Vals / verdacht – Weigeren
                    </button>
                </div>
            </div>
        </div>`;
}

function toggleUvLamp() {
    if (!G.current || G.current.subType !== 'banknote') return;
    Sound.click();
    G.current.uvOn = !G.current.uvOn;
    renderStage();
}

function submitCheck(allowChosen) {
    const sc = G.current;
    if (!sc || sc.mod !== 'check') return;
    const ok = allowChosen === sc.expectedAllow;
    const chosenTxt = allowChosen ? 'Geaccepteerd / Verkocht' : 'Geweigerd';
    const expTxt = sc.expectedAllow ? 'Accepteren / Verkopen' : 'Weigeren';
    handleOutcome(ok, chosenTxt, expTxt);
}

// --- MODULE 4: KASOPMAAK (EINDE DIENST) ---
function buildClosingHtml(sc) {
    const totalsHtml = `
        <div class="r-total-row"><span>Kasbegin (startgeld)</span><span>${eur(sc.startFloat)}</span></div>
        <div class="r-total-row"><span>Z-rapport contant</span><span>+ ${eur(sc.zReportSales)}</span></div>
        ${G.hintActive ? `<div class="r-total-row cash-round"><span>Verwacht in lade</span><span>${eur(sc.expectedDrawer)}</span></div>` : ''}
    `;

    return `
        <div class="pos-layout">
            ${buildLeftColumnHtml(sc, totalsHtml)}
            <div class="work-panel">
                <div class="panel-header">
                    <div>
                        <div class="panel-title">🧮 Kasopmaak aan het eind van je dienst</div>
                        <div class="panel-sub">Tel de kassalade op, vergelijk met <b>Kasbegin (${eur(sc.startFloat)}) + Z-rapport (${eur(sc.zReportSales)})</b> en kies de juiste conclusie</div>
                    </div>
                </div>

                <div class="closing-grid">
                    <div class="info-card" style="padding:10px 14px">
                        <div style="font-weight:900;font-size:13px;margin-bottom:6px;color:#1e293b">Getelde biljetten & munten in kassalade</div>
                        <table class="count-table">
                            <tr><th>Coupure</th><th>Aantal</th><th>Subtotaal</th></tr>
                            ${sc.counts.filter(r => r.n > 0).map(r => `
                                <tr>
                                    <td><b>${r.label}</b></td>
                                    <td>${r.n}×</td>
                                    <td>${sc.showRowSubtotals || G.hintActive ? `<b>${eur(r.cents * r.n)}</b>` : '<span style="color:#94a3b8">zelf rekenen</span>'}</td>
                                </tr>
                            `).join('')}
                            ${G.hintActive ? `<tr style="background:#ecfdf5"><td colspan="2"><b>💡 Totaal geteld in lade</b></td><td><b>${eur(sc.countedTotal)}</b></td></tr>` : ''}
                        </table>
                    </div>

                    <div style="display:flex;flex-direction:column;gap:10px">
                        <div class="info-card" style="background:#eff6ff;border-color:#bfdbfe;font-size:13px">
                            <b>Formule kasverschil:</b><br>
                            1. Verwacht in lade = Kasbegin + Z-rapport contant<br>
                            2. Vergelijk <b>Geteld in lade</b> met <b>Verwacht in lade</b>:<br>
                            • Minder in lade = <b>Kastekort</b><br>
                            • Meer in lade = <b>Kasoverschot</b>
                        </div>
                        <div style="font-weight:900;font-size:14px;margin-top:4px">Kies jouw kasopmaak-conclusie:</div>
                        ${sc.choices.map((ch, i) => `
                            <button class="btn ${G.hintActive && ch.ok ? 'btn-green' : 'btn-light'}" style="justify-content:flex-start;text-align:left;padding:13px 15px" onclick="submitClosing(${i})">
                                ${esc(ch.label)}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>`;
}

function submitClosing(idx) {
    const sc = G.current;
    if (!sc || sc.mod !== 'closing') return;
    const picked = sc.choices[idx];
    const right = sc.choices.find(c => c.ok);
    handleOutcome(picked.ok, picked.label, right.label, '', 5);
}

// ---------------------------------------------------------------------
//  DUO-BATTLE OP HET SMARTBOARD (Gedeelde vragenreeks, multi-touch)
// ---------------------------------------------------------------------
function duoQuestionAt(i) {
    const diff = Math.min(3, 1 + Math.floor(i / 5));
    const mods = settings.mods.length ? settings.mods : MODULES.map(m => m.id);
    while (G.duoSeq.length <= i) {
        G.duoSeq.push(makeDuoQuestion(diff, mods));
    }
    return G.duoSeq[i];
}

function renderDuoStage() {
    const stage = $('stage');
    stage.innerHTML = `<div class="duo-grid">${G.lanes.map(lane => buildDuoLaneHtml(lane)).join('')}</div>`;
}

function buildDuoLaneHtml(lane) {
    const q = duoQuestionAt(lane.seq);
    return `
        <div class="duo-lane ${lane.cls}">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-weight:900;font-size:16px;color:${lane.color}">${esc(lane.name)} · Klant #${lane.seq + 1}</span>
                <span class="step-pill active">${q.badge} · Combo x${lane.combo}</span>
            </div>
            <div class="info-card" style="background:#f8fafc">
                <div style="font-size:15px;line-height:1.45;color:#0f172a">${q.prompt}</div>
                <div style="font-size:16px;font-weight:900;color:${lane.color};margin-top:8px">${esc(q.question)}</div>
            </div>
            ${lane.feedback ? `<div class="info-card" style="background:${lane.feedback.ok ? '#ecfdf5' : '#fef2f2'};border-color:${lane.feedback.ok ? '#6ee7b7' : '#fca5a5'};font-size:12.5px;font-weight:800;color:${lane.feedback.ok ? '#065f46' : '#991b1b'}">${esc(lane.feedback.text)}</div>` : ''}
            <div style="display:grid;grid-template-columns:1fr;gap:9px;margin-top:auto">
                ${q.options.map((opt, oi) => `
                    <button class="btn btn-light" style="font-size:17px;padding:15px;border-width:2px" onpointerdown="answerDuo(${lane.id}, ${oi}, event)">
                        ${esc(opt.label)}
                    </button>
                `).join('')}
            </div>
        </div>`;
}

function answerDuo(laneId, optIdx, ev) {
    if (ev) ev.preventDefault();
    if (!G.running || G.paused || G.mode !== 'duo') return;
    const lane = G.lanes[laneId];
    const q = duoQuestionAt(lane.seq);
    const chosen = q.options[optIdx];
    const right = q.options.find(o => o.ok);

    if (chosen.ok) {
        lane.correct++;
        lane.stats[q.mod].correct++;
        lane.combo++;
        lane.bestCombo = Math.max(lane.bestCombo, lane.combo);
        const pts = 10 + Math.min(10, lane.combo * 2);
        lane.score += pts;
        lane.feedback = { ok: true, text: `✅ Goed! +${pts} punten` };
        Sound.correct(lane.combo);
    } else {
        lane.wrong++;
        lane.stats[q.mod].wrong++;
        lane.combo = 0;
        lane.score = Math.max(0, lane.score - 5);
        lane.mistakes.push({ mod: q.mod, title: q.title, chosen: chosen.label, expected: right.label, why: q.why });
        lane.feedback = { ok: false, text: `❌ Fout (-5 pt) · Juist: ${right.label}` };
        Sound.wrong();
    }
    lane.seq++;
    renderHud();
    renderDuoStage();
}

// ---------------------------------------------------------------------
//  KLOK & CONFETTI CANVAS LOOP
// ---------------------------------------------------------------------
const fxCanvas = $('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

function resizeFx() {
    const app = $('app');
    fxCanvas.width = app.clientWidth;
    fxCanvas.height = app.clientHeight;
}
window.addEventListener('resize', resizeFx);

function burst(x, y, n = 20) {
    const colors = ['#10b981', '#2563eb', '#f59e0b', '#fbbf24', '#ec4899'];
    for (let i = 0; i < n; i++) {
        G.particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 9,
            vy: -Math.random() * 7 - 2,
            g: 0.26,
            s: 5 + Math.random() * 5,
            c: colors[i % colors.length],
            life: 55 + Math.random() * 25,
            rot: Math.random() * 6,
            vr: (Math.random() - 0.5) * 0.3
        });
    }
}

function confetti(n = 80) {
    const colors = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#fbbf24'];
    for (let i = 0; i < n; i++) {
        G.particles.push({
            x: Math.random() * fxCanvas.width,
            y: -15 - Math.random() * 60,
            vx: (Math.random() - 0.5) * 3,
            vy: 2 + Math.random() * 3.5,
            g: 0.05,
            s: 6 + Math.random() * 6,
            c: colors[i % colors.length],
            life: 150 + Math.random() * 60,
            rot: Math.random() * 6,
            vr: (Math.random() - 0.5) * 0.25
        });
    }
}

function mainLoop(now) {
    if (!G.lastFrame) G.lastFrame = now;
    const dtMs = Math.min(50, now - G.lastFrame);
    G.lastFrame = now;
    const f = dtMs / 16.667;

    if (G.running && !G.paused && (G.mode === 'race' || G.mode === 'duo')) {
        G.timeLeft -= dtMs;
        G.elapsed += dtMs;
        const sec = Math.max(0, Math.ceil(G.timeLeft / 1000));
        const tv = $('timer-val');
        if (tv) tv.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        const tp = $('timer-pill');
        if (tp) tp.classList.toggle('urgent', sec <= 10);
        if (sec <= 10 && sec > 0 && sec !== G.lastTick) {
            G.lastTick = sec;
            Sound.tick();
        }
        if (G.timeLeft <= 0) {
            G.timeLeft = 0;
            endGame('time');
        }
    }

    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    for (let i = G.particles.length - 1; i >= 0; i--) {
        const p = G.particles[i];
        p.vy += p.g * f;
        p.x += p.vx * f;
        p.y += p.vy * f;
        p.rot += p.vr * f;
        p.life -= f;
        if (p.life <= 0 || p.y > fxCanvas.height + 20) {
            G.particles.splice(i, 1);
            continue;
        }
        fxCtx.save();
        fxCtx.globalAlpha = Math.min(1, p.life / 30);
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.fillStyle = p.c;
        fxCtx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
        fxCtx.restore();
    }

    requestAnimationFrame(mainLoop);
}

window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (!G.running) return;
    if (e.key === 'p' || e.key === 'Escape') {
        if (G.paused && G.modalKind === 'pause') resumeGame();
        else if (!G.paused) showPause();
    } else if (!G.paused && (e.key === 'h' || e.key === 'H')) {
        useHint();
    }
});
