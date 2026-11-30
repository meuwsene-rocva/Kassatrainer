// =====================================================================
//  KASSA TRAINER PRO – Menu's, Uitleg, Spiekbriefje, Highscores & Docent
// =====================================================================

function showModal(html, kind = '') {
    $('modal').innerHTML = html;
    $('modal').scrollTop = 0;
    $('modal-backdrop').style.display = 'flex';
    G.modalKind = kind;
    if (G.running) G.paused = true;
}

function hideModal() {
    $('modal-backdrop').style.display = 'none';
    G.modalKind = '';
}

function resumeGame() {
    hideModal();
    G.paused = false;
    G.lastFrame = 0;
    Sound.click();
}

function toggleSound() {
    settings.sound = !settings.sound;
    saveSettings();
    Sound.init();
    Sound.click();
    renderHud();
}

// ---------------------------------------------------------------------
//  HOOFDMENU & VRIJ OEFENEN KEUZE
// ---------------------------------------------------------------------
function showMenu() {
    G.running = false;
    G.paused = false;
    G.boss = { active: false, done: 0, total: 10 };
    renderHud();
    $('stage').innerHTML = '';

    showModal(`
        <img src="assets/logo-westpoort.png" alt="MBO College Westpoort" style="width:92px;height:92px;border-radius:18px;box-shadow:0 10px 25px rgba(15,23,42,0.16);margin-bottom:10px">
        <div style="font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#dc2626;margin-bottom:2px">MBO College Westpoort · Retail</div>
        <h1 style="font-size:36px;font-weight:900;margin:0 0 4px;color:#0f172a">Kassa Trainer PRO</h1>
        <p style="font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.16em;color:#2563eb;margin:0 0 20px">Wisselgeld · Aanslaan & Korting · NIX18 & Biljetcheck · Kasopmaak</p>

        <div class="mode-cards">
            <div class="mode-card" style="background:linear-gradient(135deg,#2563eb,#1e40af)" onclick="startGame('classic')">
                <div style="font-size:34px;margin-bottom:6px">🎓</div>
                <div style="font-size:19px;font-weight:900">Klassiek</div>
                <div style="font-size:13px;opacity:0.92;margin-top:4px;line-height:1.35">10 oplopende levels met aan het eind de <b>eindbaas: Zaterdagdrukte</b>. Je hebt ${settings.lives} ${settings.lives === 1 ? 'leven' : 'levens'}.</div>
            </div>
            <div class="mode-card" style="background:linear-gradient(135deg,#059669,#047857)" onclick="showPracticePicker()">
                <div style="font-size:34px;margin-bottom:6px">🎯</div>
                <div style="font-size:19px;font-weight:900">Vrij Oefenen</div>
                <div style="font-size:13px;opacity:0.92;margin-top:4px;line-height:1.35">Kies zelf één kassa-onderdeel en oefen rustig zonder tijdslimiet, met onbeperkte hints.</div>
            </div>
            <div class="mode-card" style="background:linear-gradient(135deg,#f97316,#c2410c)" onclick="startGame('race')">
                <div style="font-size:34px;margin-bottom:6px">⏱️</div>
                <div style="font-size:19px;font-weight:900">Tijdrace</div>
                <div style="font-size:13px;opacity:0.92;margin-top:4px;line-height:1.35">${settings.raceTime} seconden de tijd! Help zoveel mogelijk klanten. Een fout kost <b>4 seconden</b>.</div>
            </div>
            <div class="mode-card" style="background:linear-gradient(135deg,#7c3aed,#5b21b6)" onclick="startGame('duo')">
                <div style="font-size:34px;margin-bottom:6px">⚔️</div>
                <div style="font-size:19px;font-weight:900">Duo-battle</div>
                <div style="font-size:13px;opacity:0.92;margin-top:4px;line-height:1.35">Twee kassa’s naast elkaar op het smartboard met exact dezelfde klanten (${settings.duoTime} sec).</div>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px">
            <button class="btn btn-light" onclick="showHelp()">❓ Hoe speel je?</button>
            <button class="btn btn-light" onclick="showCheatSheet('menu')">📒 Spiekbriefje</button>
            <button class="btn btn-light" onclick="showHighscores('classic')">🏆 Highscores</button>
            <button class="btn btn-light" onclick="showSettings()">⚙️ Docent</button>
        </div>
    `, 'menu');
}

function showPracticePicker() {
    Sound.init();
    Sound.click();
    showModal(`
        <h2 style="font-size:30px;font-weight:900;margin:0 0 6px">🎯 Kies een onderdeel om vrij te oefenen</h2>
        <p style="color:#64748b;font-weight:600;margin:0 0 18px">Geen tijdsdruk, geen levensverlies en onbeperkt hints met stap-voor-stap uitleg.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:18px">
            ${MODULES.map(m => `
                <div class="info-card" style="border-left:6px solid ${m.color};cursor:pointer" onclick="startGame('practice','${m.id}')">
                    <div style="font-size:28px;margin-bottom:4px">${m.icon}</div>
                    <div style="font-size:17px;font-weight:900;color:${m.color}">${m.label}</div>
                    <p style="font-size:13px;color:#475569;margin:6px 0 10px;line-height:1.4">${m.info}</p>
                    <span class="btn btn-dark" style="padding:8px 14px;font-size:13px">Start oefenen →</span>
                </div>
            `).join('')}
        </div>
        <button class="btn btn-light" style="width:100%" onclick="showMenu()">← Terug naar hoofdmenu</button>
    `, 'practice-pick');
}

// ---------------------------------------------------------------------
//  PAUZE, UITLEG BIJ FOUT & LEVEL UP
// ---------------------------------------------------------------------
function showPause() {
    if (!G.running) return;
    showModal(`
        <h2 style="font-size:32px;font-weight:900;margin:0 0 18px">⏸ Kassa gepauzeerd</h2>
        <div style="display:flex;flex-direction:column;gap:10px;max-width:420px;margin:0 auto">
            <button class="btn btn-dark" style="font-size:18px" onclick="resumeGame()">▶ Verder spelen</button>
            <button class="btn btn-light" onclick="showCheatSheet('pause')">📒 Spiekbriefje bekijken</button>
            <button class="btn btn-light" onclick="startGame(G.mode, G.practiceMod)">↻ Opnieuw beginnen</button>
            <button class="btn btn-red" onclick="G.mode==='practice' ? endGame('stop') : showMenu()">Stoppen / Hoofdmenu</button>
        </div>
    `, 'pause');
}

function showExplainModal(sc, chosenLabel, expectedLabel, extraNote = '') {
    const mod = MODULES.find(m => m.id === sc.mod);
    showModal(`
        <div style="font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:0.1em;color:#dc2626;margin-bottom:4px">Oeps, even controleren!</div>
        <div style="font-size:46px;line-height:1">${mod ? mod.icon : '🧾'}</div>
        <h2 style="font-size:26px;font-weight:900;margin:8px 0 14px">${esc(sc.title)}</h2>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">
            <div class="info-card" style="background:#fef2f2;border-color:#fecaca;text-align:center">
                <div style="font-size:11px;font-weight:900;text-transform:uppercase;color:#dc2626">Jouw invoer</div>
                <div style="font-size:18px;font-weight:900;color:#991b1b;margin-top:4px">${esc(chosenLabel)}</div>
            </div>
            <div class="info-card" style="background:#ecfdf5;border-color:#a7f3d0;text-align:center">
                <div style="font-size:11px;font-weight:900;text-transform:uppercase;color:#059669">Juiste oplossing</div>
                <div style="font-size:18px;font-weight:900;color:#065f46;margin-top:4px">${esc(expectedLabel)}</div>
            </div>
        </div>

        <div class="info-card" style="background:#eff6ff;border-color:#bfdbfe;margin-bottom:18px">
            <div style="font-size:11px;font-weight:900;text-transform:uppercase;color:#1d4ed8;margin-bottom:4px">💡 Uitleg voor de praktijk</div>
            <div style="font-size:14.5px;font-weight:600;color:#1e3a8a;line-height:1.45">${extraNote ? `<b>${esc(extraNote)}</b><br>` : ''}${esc(sc.why)}</div>
        </div>

        <button class="btn btn-dark" style="width:100%;font-size:18px" onclick="hideModal();G.paused=false;nextCustomer()">Begrepen, volgende klant! →</button>
    `, 'explain');
}

function showLevelUpModal(L) {
    const d = diffForLevel(L);
    const desc = d === 1
        ? 'Basisbedragen en overzichtelijke boodschappen.'
        : d === 2
            ? 'Let op afronden op €0,05, kortingsstickers (%), bijgepaste bedragen en NIX18!'
            : 'Volledige praktijk: retouren, grote biljetten (€100), cadeaubonnen en kasopmaak zonder tussenstappen!';
    showModal(`
        <div style="font-size:56px;line-height:1">🎉</div>
        <h2 style="font-size:38px;font-weight:900;margin:6px 0 2px">LEVEL ${L}!</h2>
        <p style="font-size:16px;font-weight:800;color:#2563eb;margin:0 0 16px">Je bent gepromoveerd achter de kassa (+1 💡 Hint verdiend)</p>
        <div class="info-card" style="margin-bottom:16px;text-align:center;font-weight:700;color:#334155">
            ${desc}
        </div>
        ${L === 9 ? `<div class="info-card" style="background:#fef2f2;border-color:#fecaca;text-align:center;font-weight:900;color:#dc2626;margin-bottom:16px">👹 Let op: na dit level wacht de EINDBAAS (Zaterdagmiddag-spitsuur)!</div>` : ''}
        <button class="btn btn-dark" style="width:100%;font-size:18px" onclick="hideModal();G.paused=false;nextCustomer()">Door naar level ${L} →</button>
    `, 'level');
}

// ---------------------------------------------------------------------
//  UITLEG & SPIEKBRIEFJE
// ---------------------------------------------------------------------
function showHelp() {
    showModal(`
        <h2 style="font-size:30px;font-weight:900;margin:0 0 14px">❓ Hoe werkt Kassa Trainer PRO?</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:16px">
            <div class="info-card">
                <div style="font-weight:900;color:#059669;margin-bottom:4px">💶 1. Wisselgeld & Doortellen</div>
                <p style="font-size:13.5px;color:#475569;margin:0">Rond contante bedragen eerst af op €0,05. Tik daarna in de kassalade op munten en biljetten om <b>door te tellen</b> vanaf het te betalen bedrag naar wat de klant gaf. Zo min mogelijk munten levert +4 bonuspunten op!</p>
            </div>
            <div class="info-card">
                <div style="font-weight:900;color:#2563eb;margin-bottom:4px">🛒 2. Aanslaan & Kortingen</div>
                <p style="font-size:13.5px;color:#475569;margin:0">Stel eerst het <b>Aantal</b>, eventuele <b>Korting/Actie/Retour</b> en <b>Statiegeld</b> in op de kassatoetsen en tik daarna op het artikel op de band om het te scannen.</p>
            </div>
            <div class="info-card">
                <div style="font-weight:900;color:#7c3aed;margin-bottom:4px">🪪 3. NIX18 & Biljetcontrole</div>
                <p style="font-size:13.5px;color:#475569;margin:0">Vergelijk de geboortedatum op het ID met de 18-jaarsgrens (geen ID onder 25 = weigeren!). Controleer biljetten met Kijk-Voel-Kantel én de <b>🔦 UV-lamp</b>.</p>
            </div>
            <div class="info-card">
                <div style="font-weight:900;color:#ea580c;margin-bottom:4px">🧮 4. Kasopmaak</div>
                <p style="font-size:13.5px;color:#475569;margin:0">Tel al het geld in de kassalade op en vergelijk dit met <b>Kasbegin + Z-rapport contante omzet</b>. Bepaal of de kas klopt of dat er een tekort/overschot is.</p>
            </div>
        </div>
        <p style="font-size:12.5px;color:#64748b;margin-bottom:16px">Sneltoetsen: <b>H</b> = Hint · <b>P</b> of <b>Esc</b> = Pauze</p>
        <button class="btn btn-dark" style="width:100%" onclick="showMenu()">Terug naar hoofdmenu</button>
    `, 'help');
}

function showCheatSheet(back = 'menu') {
    const backCall = back === 'pause' ? 'showPause()' : back === 'game' ? 'resumeGame()' : 'showMenu()';
    showModal(`
        <h2 style="font-size:30px;font-weight:900;margin:0 0 4px">📒 Spiekbriefje Kassamedewerker</h2>
        <p style="color:#64748b;font-weight:600;margin:0 0 16px">Alle reken- en kassaregels voor MBO Retail op één plek</p>

        <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px">
            <div class="info-card" style="border-left:6px solid #059669">
                <div style="font-weight:900;color:#059669;margin-bottom:4px">💶 Afronden op € 0,05 & Doortellen (Contant)</div>
                <div style="font-size:13.5px;color:#334155;line-height:1.45">
                    • Eindigt het totaal op <b>,01 of ,02</b> → afronden naar <b>,00</b> · op <b>,03 / ,04 / ,06 / ,07</b> → naar <b>,05</b> · op <b>,08 of ,09</b> → naar <b>,10</b>.<br>
                    • <b>Doortellen:</b> Moet de klant € 13,65 betalen en geeft hij € 20,00? Leg eerst klein geld neer: +€0,05 (13,70) → +€0,10 (13,80) → +€0,20 (14,00) → +€1,00 (15,00) → +€5,00 (20,00) = € 6,35 terug.<br>
                    • <b>Bijpassen:</b> Geeft de klant € 20,65 bij € 13,65? Dan trek je de € 0,65 weg en geef je in één keer € 7,00 (€5 + €2) terug!
                </div>
            </div>
            <div class="info-card" style="border-left:6px solid #2563eb">
                <div style="font-weight:900;color:#2563eb;margin-bottom:4px">🛒 Korting, Statiegeld & Retouren</div>
                <div style="font-size:13.5px;color:#334155;line-height:1.45">
                    • <b>Percentagekorting:</b> 25% korting op € 8,00 = € 2,00 korting → klant betaalt € 6,00.<br>
                    • <b>1+1 Gratis:</b> Bij 2 stuks betaalt de klant er 1; bij 3 stuks betaalt de klant er 2; bij 4 stuks betaalt de klant er 2.<br>
                    • <b>Statiegeld:</b> Blikje of klein plastic flesje = <b>+€ 0,15</b> · Grote plastic fles (1L/1,5L) = <b>+€ 0,25</b>. Emballagebon en retourartikelen gaan <b>eraf (−)</b>.
                </div>
            </div>
            <div class="info-card" style="border-left:6px solid #7c3aed">
                <div style="font-weight:900;color:#7c3aed;margin-bottom:4px">🪪 NIX18 & Vals Geld (Kijk – Voel – Kantel + UV)</div>
                <div style="font-size:13.5px;color:#334155;line-height:1.45">
                    • <b>NIX18:</b> Jonger dan 25? Altijd ID vragen bij alcohol, tabak en kansspelen. Geen ID = weigeren! De geboortedatum moet <b>op of vóór</b> de 18-jaarsgrens liggen.<br>
                    • <b>Echt eurobiljet:</b> Knisperend katoenpapier met voelbare ribbels, scherp Europa-watermerk bij tegenlicht, verkleurend smaragdgroen waardegetal bij kantelen, en onder de <b>UV-lamp blijft het papier donker</b> (alleen kleine vezels lichten op). Gloeit het hele biljet fel wit/blauw op? Dan is het vals!
                </div>
            </div>
            <div class="info-card" style="border-left:6px solid #ea580c">
                <div style="font-weight:900;color:#ea580c;margin-bottom:4px">🧮 Kasopmaak aan het eind van de dienst</div>
                <div style="font-size:13.5px;color:#334155;line-height:1.45">
                    • <b>Verwacht bedrag in lade</b> = Kasbegin (wisselgeld bij start) + Contante omzet op het Z-rapport.<br>
                    • Zit er <b>minder</b> in de lade dan verwacht? → <b>Kastekort</b>. Zit er <b>meer</b> in? → <b>Kasoverschot</b>.
                </div>
            </div>
        </div>

        <button class="btn btn-dark" style="width:100%" onclick="${backCall}">Sluiten</button>
    `, 'cheat');
}

// ---------------------------------------------------------------------
//  EINDSCHERM, FOUTENOVERZICHT & HIGHSCORES
// ---------------------------------------------------------------------
function endGame(reason) {
    if (!G.running) return;
    G.running = false;
    G.paused = false;
    G.endReason = reason;
    renderHud();

    if (reason === 'victory' || G.mode === 'duo') {
        Sound.victory();
        confetti(160);
    } else if (reason === 'time' || reason === 'stop') {
        Sound.levelUp();
        confetti(70);
    } else {
        Sound.gameOver();
    }

    if (G.mode === 'duo') showDuoEndModal();
    else showEndModal(reason);
}

function buildModuleBarsHtml(statsObj) {
    return MODULES.map(m => {
        const s = statsObj[m.id] || { correct: 0, wrong: 0 };
        const tot = s.correct + s.wrong;
        const pctOk = tot ? (s.correct / tot) * 100 : 0;
        const pctErr = tot ? (s.wrong / tot) * 100 : 0;
        return `
            <div style="display:flex;align-items:center;gap:10px;font-size:13px">
                <span style="width:195px;font-weight:800;text-align:left;color:${m.color}">${m.icon} ${m.label}</span>
                <div style="flex:1;height:14px;background:#f1f5f9;border-radius:999px;overflow:hidden;display:flex">
                    ${tot ? `<div style="width:${pctOk}%;background:#10b981"></div><div style="width:${pctErr}%;background:#ef4444"></div>` : ''}
                </div>
                <span style="width:74px;text-align:right;font-weight:800;color:#475569">${tot ? `${s.correct}✓ ${s.wrong}✗` : '–'}</span>
            </div>`;
    }).join('');
}

function buildMistakesHtml(mistakes) {
    if (!mistakes.length) {
        return `<div class="info-card" style="background:#ecfdf5;border-color:#a7f3d0;color:#065f46;font-weight:800;margin-top:12px">🌟 Foutloos gewerkt achter de kassa! Topprestatie!</div>`;
    }
    return `
        <div style="text-align:left;margin-top:14px">
            <div style="font-weight:900;color:#1e293b;margin-bottom:6px">📋 Leerpunten uit deze dienst (${Math.min(6, mistakes.length)} weergegeven)</div>
            <div style="display:flex;flex-direction:column;gap:8px">
                ${mistakes.slice(0, 6).map(m => {
                    const mod = MODULES.find(x => x.id === m.mod);
                    return `
                        <div class="info-card" style="padding:10px 14px">
                            <div style="font-weight:900;font-size:13.5px">${mod ? mod.icon : ''} ${esc(m.title)}</div>
                            <div style="font-size:12.5px;font-weight:800;margin:3px 0"><span style="color:#dc2626">✗ ${esc(m.chosen)}</span> &nbsp;→&nbsp; <span style="color:#059669">✓ ${esc(m.expected)}</span></div>
                            <div style="font-size:12.5px;color:#475569">${esc(m.why)}</div>
                        </div>`;
                }).join('')}
            </div>
        </div>`;
}

function showEndModal(reason) {
    const tot = G.correct + G.wrong;
    const acc = tot ? Math.round((G.correct / tot) * 100) : 0;
    const title = reason === 'victory' ? '🏆 Zaterdagdrukte verslagen!'
        : reason === 'time' ? '⏱️ Dienst zit erop!'
        : reason === 'stop' ? '🎯 Oefensessie afgerond'
        : '🧾 Dienst beëindigd';
    const sub = reason === 'victory' ? 'Je hebt alle 10 levels én het spitsuur overleefd. Echte kassapro!'
        : reason === 'time' ? 'Mooi gewerkt onder tijdsdruk! Bekijk hieronder je resultaat.'
        : 'Bekijk hieronder per kassa-onderdeel wat goed ging en wat je nog kunt oefenen.';
    const lastName = localStorage.getItem('kassa-lastname') || '';

    showModal(`
        <h2 style="font-size:34px;font-weight:900;margin:0 0 4px">${title}</h2>
        <p style="color:#64748b;font-weight:600;margin:0 0 16px">${sub}</p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px;margin-bottom:16px">
            <div class="info-card" style="text-align:center"><div style="font-size:11px;font-weight:900;color:#64748b">SCORE</div><div style="font-size:24px;font-weight:900;color:#2563eb">${G.score}</div></div>
            <div class="info-card" style="text-align:center"><div style="font-size:11px;font-weight:900;color:#64748b">GOED</div><div style="font-size:24px;font-weight:900;color:#059669">${G.correct}</div></div>
            <div class="info-card" style="text-align:center"><div style="font-size:11px;font-weight:900;color:#64748b">FOUT</div><div style="font-size:24px;font-weight:900;color:#dc2626">${G.wrong}</div></div>
            <div class="info-card" style="text-align:center"><div style="font-size:11px;font-weight:900;color:#64748b">SCORE %</div><div style="font-size:24px;font-weight:900">${acc}%</div></div>
            <div class="info-card" style="text-align:center"><div style="font-size:11px;font-weight:900;color:#64748b">BESTE COMBO</div><div style="font-size:24px;font-weight:900;color:#f97316">x${G.bestCombo}</div></div>
        </div>

        ${qualifiesScore(G.mode, G.score) ? `
            <div id="hs-box" class="info-card" style="background:#fefce8;border-color:#fde047;margin-bottom:16px">
                <div style="font-weight:900;color:#854d0e;margin-bottom:6px">🏆 Nieuwe Top-10 Highscore! Vul je naam in:</div>
                <div style="display:flex;gap:8px">
                    <input id="hs-name" type="text" maxlength="18" value="${esc(lastName)}" placeholder="Jouw naam" style="flex:1;padding:10px 12px;border:2px solid #eab308;border-radius:10px;font-weight:800;font-size:16px">
                    <button class="btn btn-dark" onclick="submitHighscore()">Opslaan</button>
                </div>
            </div>
        ` : ''}

        <div style="text-align:left;font-weight:900;margin-bottom:6px">Resultaat per onderdeel</div>
        <div style="display:flex;flex-direction:column;gap:7px">${buildModuleBarsHtml(G.stats)}</div>

        ${buildMistakesHtml(G.mistakes)}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:18px">
            <button class="btn btn-blue" onclick="startGame(G.mode, G.practiceMod)">↻ Opnieuw spelen</button>
            <button class="btn btn-light" onclick="showHighscores(G.mode === 'race' ? 'race' : 'classic')">🏆 Highscores</button>
            <button class="btn btn-light" onclick="showMenu()">Hoofdmenu</button>
        </div>
    `, 'end');
}

function submitHighscore() {
    const inp = $('hs-name');
    if (!inp) return;
    const name = (inp.value.trim() || 'Kassatoppertje').slice(0, 18);
    try { localStorage.setItem('kassa-lastname', name); } catch (e) {}
    const tot = G.correct + G.wrong;
    const entry = {
        name,
        score: G.score,
        level: G.endReason === 'victory' ? 10 : G.level,
        acc: tot ? Math.round((G.correct / tot) * 100) : 0,
        date: new Date().toLocaleDateString('nl-NL'),
        win: G.endReason === 'victory'
    };
    const idx = addHighscore(G.mode, entry);
    Sound.kaching();
    $('hs-box').innerHTML = `<div style="font-weight:900;color:#854d0e;margin-bottom:6px">✅ Opgeslagen op plek #${idx + 1}!</div>${buildScoreTableHtml(G.mode, idx)}`;
}

function showDuoEndModal() {
    const [a, b] = G.lanes;
    const winner = a.score === b.score ? null : (a.score > b.score ? a : b);
    const cardFor = l => {
        const tot = l.correct + l.wrong;
        const acc = tot ? Math.round((l.correct / tot) * 100) : 0;
        return `
            <div class="info-card" style="border:3px solid ${l.color}">
                <div style="font-weight:900;color:${l.color};text-transform:uppercase">${esc(l.name)} ${winner === l ? '🏆' : ''}</div>
                <div style="font-size:40px;font-weight:900;margin:4px 0">${l.score} pt</div>
                <div style="font-size:13px;font-weight:800;color:#475569;margin-bottom:10px">${l.correct} goed · ${l.wrong} fout · ${acc}% · beste combo x${l.bestCombo}</div>
                <div style="display:flex;flex-direction:column;gap:5px">${buildModuleBarsHtml(l.stats)}</div>
            </div>`;
    };

    showModal(`
        <h2 style="font-size:34px;font-weight:900;margin:0 0 4px">${winner ? `🏆 ${esc(winner.name)} wint de kassastrijd!` : '🤝 Gelijkspel aan de kassa!'}</h2>
        <p style="color:#64748b;font-weight:600;margin:0 0 16px">Beide teams kregen exact dezelfde klantenreeks.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px">
            ${cardFor(a)}${cardFor(b)}
        </div>
        ${buildMistakesHtml([...a.mistakes, ...b.mistakes])}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px">
            <button class="btn btn-blue" onclick="startGame('duo')">↻ Revanche!</button>
            <button class="btn btn-light" onclick="showMenu()">Hoofdmenu</button>
        </div>
    `, 'duo-end');
}

function buildScoreTableHtml(mode, hi = -1) {
    const list = loadScores()[mode] || [];
    if (!list.length) return `<p style="color:#94a3b8;font-weight:700;padding:18px 0">Nog geen highscores in deze modus. Speel een ronde!</p>`;
    return `
        <table class="hs">
            <tr><th>#</th><th>Naam</th><th>Score</th><th>Level</th><th>Goed %</th><th>Datum</th></tr>
            ${list.map((e, i) => `
                <tr class="${i === hi ? 'me' : ''}">
                    <td>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                    <td>${esc(e.name)}${e.win ? ' 🏆' : ''}</td>
                    <td>${e.score}</td>
                    <td>${e.level}</td>
                    <td>${e.acc}%</td>
                    <td style="font-size:12px;color:#64748b">${esc(e.date)}</td>
                </tr>`).join('')}
        </table>`;
}

function showHighscores(mode = 'classic') {
    showModal(`
        <h2 style="font-size:30px;font-weight:900;margin:0 0 14px">🏆 Highscores</h2>
        <div style="display:flex;gap:8px;margin-bottom:10px">
            <button class="btn ${mode === 'classic' ? 'btn-dark' : 'btn-light'}" style="flex:1" onclick="showHighscores('classic')">🎓 Klassiek</button>
            <button class="btn ${mode === 'race' ? 'btn-dark' : 'btn-light'}" style="flex:1" onclick="showHighscores('race')">⏱️ Tijdrace</button>
        </div>
        ${buildScoreTableHtml(mode)}
        <p style="font-size:12px;color:#94a3b8;margin-top:10px">Scores worden lokaal in deze browser bewaard.</p>
        <button class="btn btn-dark" style="width:100%;margin-top:12px" onclick="showMenu()">Terug</button>
    `, 'scores');
}

// ---------------------------------------------------------------------
//  DOCENTINSTELLINGEN (⚙️)
// ---------------------------------------------------------------------
function showSettings() {
    const opt = (v, cur, lbl) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${lbl}</option>`;
    showModal(`
        <h2 style="font-size:30px;font-weight:900;margin:0 0 4px">⚙️ Docentinstellingen</h2>
        <p style="color:#64748b;font-weight:600;margin:0 0 16px">Stel in welke kassa-onderdelen meedoen in Klassiek, Tijdrace en Duo-battle.</p>

        <div class="field" style="margin-bottom:14px">
            <label>Actieve kassa-onderdelen (minimaal 1)</label>
            <div id="set-mods" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">
                ${MODULES.map(m => `
                    <label class="chip-check" style="border-color:${m.color}">
                        <input type="checkbox" value="${m.id}" ${settings.mods.includes(m.id) ? 'checked' : ''}>
                        <span style="color:${m.color}">${m.icon} ${m.label}</span>
                    </label>
                `).join('')}
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px">
            <div class="field"><label>Startlevel (Klassiek)</label>
                <select id="set-level">${[1,2,3,4,5,6,7,8,9].map(n => opt(n, settings.startLevel, `Level ${n}`)).join('')}</select>
            </div>
            <div class="field"><label>Levens (Klassiek)</label>
                <select id="set-lives">${[1,2,3,4,5].map(n => opt(n, settings.lives, `${n} ❤️`)).join('')}</select>
            </div>
            <div class="field"><label>Uitleg na fout</label>
                <select id="set-explain">${opt('pause', settings.explain, 'Pauze + uitgebreide uitleg')}${opt('short', settings.explain, 'Korte melding (doorspelen)')}</select>
            </div>
            <div class="field"><label>Tijdrace-duur</label>
                <select id="set-race">${[60,90,120,180,240].map(n => opt(n, settings.raceTime, `${n} seconden`)).join('')}</select>
            </div>
            <div class="field"><label>Duo-battle-duur</label>
                <select id="set-duo">${[60,120,180,300].map(n => opt(n, settings.duoTime, `${n} seconden`)).join('')}</select>
            </div>
            <div class="field"><label>Hulpopties</label>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <label class="chip-check"><input type="checkbox" id="set-doortel" ${settings.doortelHelper ? 'checked' : ''}> 🔢 Doortel-teller</label>
                    <label class="chip-check"><input type="checkbox" id="set-sound" ${settings.sound ? 'checked' : ''}> 🔊 Geluid</label>
                </div>
            </div>
            <div class="field"><label>Naam Team 1</label><input type="text" id="set-t1" maxlength="16" value="${esc(settings.team1)}"></div>
            <div class="field"><label>Naam Team 2</label><input type="text" id="set-t2" maxlength="16" value="${esc(settings.team2)}"></div>
        </div>

        <div id="set-err" style="color:#dc2626;font-weight:800;font-size:13px;margin-bottom:10px"></div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
            <button class="btn btn-dark" onclick="saveSettingsForm()">💾 Opslaan</button>
            <button class="btn btn-light" onclick="showMenu()">Annuleren</button>
            <button class="btn btn-light" onclick="settings={...DEFAULT_SETTINGS,mods:DEFAULT_SETTINGS.mods.slice()};saveSettings();showSettings()">Standaardwaarden</button>
            <button class="btn btn-red" onclick="clearScoresConfirm(this)">🗑️ Highscores wissen</button>
        </div>
    `, 'settings');
}

function saveSettingsForm() {
    const mods = [...document.querySelectorAll('#set-mods input:checked')].map(i => i.value);
    if (!mods.length) {
        $('set-err').textContent = 'Kies minimaal 1 kassa-onderdeel.';
        return;
    }
    settings = {
        ...settings,
        mods,
        startLevel: parseInt($('set-level').value, 10),
        lives: parseInt($('set-lives').value, 10),
        explain: $('set-explain').value,
        raceTime: parseInt($('set-race').value, 10),
        duoTime: parseInt($('set-duo').value, 10),
        doortelHelper: $('set-doortel').checked,
        sound: $('set-sound').checked,
        team1: $('set-t1').value.trim() || 'Team Blauw',
        team2: $('set-t2').value.trim() || 'Team Oranje'
    };
    saveSettings();
    Sound.init();
    Sound.click();
    showMenu();
}

function clearScoresConfirm(btn) {
    if (btn.dataset.ok) {
        saveScores({ classic: [], race: [] });
        btn.textContent = '✅ Highscores gewist';
        delete btn.dataset.ok;
        return;
    }
    btn.dataset.ok = '1';
    btn.textContent = 'Zeker weten? Tik nogmaals';
}

// Initialisatie
resizeFx();
showMenu();
requestAnimationFrame(mainLoop);
