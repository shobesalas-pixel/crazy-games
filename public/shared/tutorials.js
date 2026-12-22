/**
 * Crazy Games — Per-Game "? How to Play" Tutorials (Taglish + English),
 * Offline Animated Mini-Demos (0 KB media bloat!), and Video Tutorial Link Slots.
 *
 * Add your recorded YouTube/MP4 URL into `videoUrl` for any game whenever ready —
 * keeping videos hosted online keeps the Android APK super small and fast to download!
 */

export const GAME_TUTORIALS = {
  snake_ladder: {
    goalTag: 'Unang maka-abot sa exact square #100!',
    goalEn: 'Be the first player to reach exact square #100!',
    stepsTag: [
      'I-tap ang "Roll Dice" sa turn mo para umusad.',
      'Pag tumama sa base ng Hagdanan (Ladder), aakyat ka agad!',
      'Pag tumama sa ulo ng Ahas (Snake), madudulas ka pababa.',
      'Roll ng 6 = Bonus turn! Pag lumagpas sa 100, magbo-bounce pabalik.',
    ],
    stepsEn: [
      'Tap "Roll Dice" on your turn to move forward.',
      'Land on the bottom of a Ladder to climb higher instantly!',
      'Land on a Snake head and you slide back down.',
      'Rolling a 6 gives a bonus turn! Overshooting 100 bounces back.',
    ],
    tipTag: 'Sa malapit sa 98, mag-ingat sa malaking roll — baka mag-bounce papunta sa ahas!',
    tipEn: 'Near 98, watch out — bouncing back can land you on the snake head!',
    demoKind: 'snake_ladder',
    videoUrl: '', // Paste YouTube or MP4 link here anytime
  },
  ludo: {
    goalTag: 'Ipasok lahat ng 4 mong tokens sa gitnang Trophy (Home)!',
    goalEn: 'Bring all 4 of your tokens into the center Trophy (Home)!',
    stepsTag: [
      'Kailangan ng roll na 6 para makalabas ang token mula sa yard.',
      'Roll ng 6, capture, o pag-abot sa Home = Bonus roll!',
      'Mga square na may ★ ay Safe (hindi pwedeng ma-capture).',
      'Pag natapakan mo ang kalaban sa hindi safe square, babalik siya sa simula!',
    ],
    stepsEn: [
      'Roll a 6 to launch a token out of your starting yard.',
      'Rolling 6, capturing, or reaching Home grants a bonus roll!',
      'Squares marked with ★ are Safe (cannot be captured).',
      'Landing on an opponent on a regular square sends them back to yard!',
    ],
    tipTag: 'Ilabas ang 2–3 tokens kaysa isa lang para may backup ka kapag na-capture.',
    tipEn: 'Spread out 2–3 tokens so you always have options to capture or escape.',
    demoKind: 'ludo',
    videoUrl: '',
  },
  chess: {
    goalTag: 'I-Checkmate ang King ng kalaban!',
    goalEn: 'Checkmate the opponent\'s King!',
    stepsTag: [
      'I-tap ang piece para makita ang lahat ng legal moves (dots/rings).',
      'Puting piyesa ang unang tumitira. Protektahan ang King mo!',
      'Supported ang Castling (O-O / O-O-O), En Passant, at Pawn Promotion.',
      'Pag Check, kailangan mong alisin sa panganib ang King sa next move.',
    ],
    stepsEn: [
      'Tap any piece to highlight all legal moves (dots/rings).',
      'White moves first. Always protect your King from checks!',
      'Full support for Castling, En Passant, and Pawn Promotion.',
      'When in Check, you must escape, block, or capture the attacker.',
    ],
    tipTag: 'Kontrolin ang gitna (e4/d4) sa opening at i-castle ang King nang maaga.',
    tipEn: 'Control the center early and castle your King for safety.',
    demoKind: 'chess',
    videoUrl: '',
  },
  dama: {
    goalTag: 'Ubusin o i-block ang lahat ng piyesa ng kalaban!',
    goalEn: 'Capture or block all of the opponent\'s pieces!',
    stepsTag: [
      'Dumudulas nang diagonal ang regular chips (paabante lang kung move).',
      'Mandatory Capture! Kung may pwedeng kainin, kailangan mong kainin.',
      'Pwede kumain paabante AT paatras (multi-jump chain kung may kasunod!).',
      'Pag umabot sa dulo, magiging ♛ DAMA (flying diagonal king!).',
    ],
    stepsEn: [
      'Regular pieces move diagonally forward on dark squares.',
      'Mandatory Capture! If a jump is available, you must take it.',
      'Pieces capture forward AND backward (chaining multi-jumps!).',
      'Reach the far rank to promote to a ♛ DAMA flying king!',
    ],
    tipTag: 'Laging tingnan kung may nakatagong double-jump bago magbigay ng chip.',
    tipEn: 'Watch out for forced captures that open up double-jump traps.',
    demoKind: 'dama',
    videoUrl: '',
  },
  sungka: {
    goalTag: 'Makalikom ng pinakamaraming shells (sigay) sa iyong Ulo!',
    goalEn: 'Collect the most shells inside your own Ulo (store)!',
    stepsTag: [
      'Pumili ng bahay (pit) na may shells sa side mo para mag-distribute counter-clockwise.',
      'Pag ang huling shell ay pumasok sa sarili mong Ulo → Extra Turn!',
      'Pag bumagsak sa bakanteng bahay sa side mo at may laman sa tapat → SUNOG (capture)!',
      'Nilalampasan ang Ulo ng kalaban habang umiikot.',
    ],
    stepsEn: [
      'Pick any pit on your side to sow shells counter-clockwise.',
      'Last shell lands in your own Ulo (head) → Extra Turn!',
      'Last shell lands in your empty pit opposite a full enemy pit → SUNOG (capture both)!',
      'Always skip your opponent\'s Ulo while sowing.',
    ],
    tipTag: 'Sa unang tira, pit #1 (may 7 shells) ay direktang papasok sa Ulo = instant extra turn!',
    tipEn: 'On the opening turn, pit #1 (7 shells) lands right in your Ulo for an extra turn!',
    demoKind: 'sungka',
    videoUrl: '',
  },
  connect4: {
    goalTag: 'Makabuo ng 4 na sunod-sunod na discs (pahalang, patayo, o diagonal)!',
    goalEn: 'Line up 4 discs horizontally, vertically, or diagonally!',
    stepsTag: [
      'I-tap ang kahit anong column (arrow ▼) para ihulog ang disc.',
      'Bumabagsak ito sa pinakamababang bakanteng puwesto (gravity).',
      'Sabay na bumuo ng sariling 4 at i-block ang 3-in-a-row ng kalaban!',
    ],
    stepsEn: [
      'Tap any column arrow ▼ to drop your disc.',
      'Discs fall to the lowest empty slot via gravity.',
      'Build your own line of 4 while blocking your opponent\'s threats!',
    ],
    tipTag: 'Pinakamalakas ang center column — mas maraming winning lines ang dumadaan dito!',
    tipEn: 'The center column gives you the most diagonal and horizontal threats.',
    demoKind: 'connect4',
    videoUrl: '',
  },
  pusoy_dos: {
    goalTag: 'Unang maubos ang lahat ng 13 baraha sa kamay!',
    goalEn: 'Be the first player to empty all cards from your hand!',
    stepsTag: [
      'Order (maliit → malaki): 3, 4, 5 … J, Q, K, A, 2. Suit: ♣ < ♦ < ♥ < ♠.',
      'Unang tira: kailangan kasama ang pinakamaliit na baraha (3♣ sa 4P).',
      'Valid combos: Single, Pair, Triple, at 5-card Poker Hands (Straight, Flush, Full House, Quads, Straight Flush).',
      'Kung hindi mo kaya o ayaw tumira, pindutin ang Pass! Pag nag-Pass lahat, free lead na ulit.',
    ],
    stepsEn: [
      'Rank (low → high): 3 … A, 2. Suit (low → high): ♣ < ♦ < ♥ < ♠.',
      'Opening play must include the lowest dealt card (3♣ in 4-player).',
      'Combos: Single, Pair, Triple, or 5-card Poker Hands (Straight → Straight Flush).',
      'Pass if you cannot beat the table; if all pass, lead player starts fresh!',
    ],
    tipTag: 'Itago ang 2♠/2♥ at Aces para makakuha ng control at makapag-free lead!',
    tipEn: 'Save your 2s and Aces to win back table control late in the round.',
    demoKind: 'pusoy_dos',
    videoUrl: '',
  },
  crazy8s: {
    goalTag: 'Unang maubos ang lahat ng baraha sa kamay!',
    goalEn: 'Be the first player to shed all your cards!',
    stepsTag: [
      'Mag-play ng barahang pareho ng kulay o number sa top discard.',
      'Action cards: ⊘ Skip, ⇄ Reverse, +2 (kumukuha ng 2 at skipped!).',
      'Wild 8★ pwede kahit anong oras — ikaw ang pipili ng susunod na kulay!',
      'Kung walang match, mag-tap sa DECK para bumunot ng 1 card.',
    ],
    stepsEn: [
      'Play a card matching the top discard\'s color or value.',
      'Actions: ⊘ Skip, ⇄ Reverse, +2 (next player draws 2 & skips!).',
      'Wild 8★ can be played anytime — pick the next active color!',
      'If stuck, tap the DECK to draw 1 card.',
    ],
    tipTag: 'I-save ang Wild 8★ para sa dulo o kapag kulang ka na ng match!',
    tipEn: 'Hold onto Wild 8★ cards for color changes when you are low on matches.',
    demoKind: 'crazy8s',
    videoUrl: '',
  },
  tictactoe: {
    goalTag: 'Makabuo ng 3 sunod-sunod na X o O!',
    goalEn: 'Get 3 of your marks (X or O) in a row!',
    stepsTag: [
      'Salitan ang X at O sa 3×3 grid.',
      'Pahalang, patayo, o diagonal — panalo ang unang maka-3!',
      'Sa rematch, nagpapalit ang unang titira para patas!',
    ],
    stepsEn: [
      'Alternate placing X and O on the 3×3 grid.',
      'Line up 3 horizontally, vertically, or diagonally to win!',
      'Starters swap automatically on rematch for fair play.',
    ],
    tipTag: 'Subukan talunin ang Hard Bot — unbeatable Minimax AI siya!',
    tipEn: 'Try drawing against the Hard Bot — it uses unbeatable Minimax AI!',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  bingo: {
    goalTag: 'Unang makabuo ng 5 sunod-sunod na squares (B-I-N-G-O)!',
    goalEn: 'First player to mark 5 in a row (horizontal, vertical, or diagonal)!',
    stepsTag: [
      'Salitan ang pagpindot sa "Call Next Ball" para bumunot ng number (1–75).',
      'Auto-mark ang matching numbers sa lahat ng cards (FREE ang gitna!).',
      'Unang makabuo ng 5 sa row, column, o diagonal = BINGO panalo!',
    ],
    stepsEn: [
      'Take turns pressing "Call Next Ball" to draw numbers 1–75.',
      'Matching squares auto-daub on every card (center is FREE!).',
      'First to complete any row, column, or diagonal shouts BINGO!',
    ],
    tipTag: 'Mas masaya pag 4–6 players sa family fiesta o reunion!',
    tipEn: 'Most fun with 4–6 players on the same Wi-Fi/Hotspot!',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  battleship: {
    goalTag: 'Palubugin lahat ng 4 barko ng kalaban!',
    goalEn: 'Sink all 4 hidden enemy ships!',
    stepsTag: [
      'Magtap ng kahit anong square sa Enemy Radar grid para bumaril.',
      '🔥 HIT = tumama sa barko (may bonus turn ka agad!).',
      '💦 MISS = tubig lang, lipat ang turn sa kalaban.',
    ],
    stepsEn: [
      'Tap any coordinate on the Enemy Radar grid to fire.',
      '🔥 HIT = struck a ship (you get another shot!).',
      '💦 MISS = water; turn passes to your opponent.',
    ],
    tipTag: 'Pag nakahanap ka ng HIT, tirahin ang katabing squares (taas/baba/kaliwa/kanan)!',
    tipEn: 'Once you hit a ship, probe its adjacent squares to sink it fast!',
    demoKind: 'connect4',
    videoUrl: '',
  },
  hangman: {
    goalTag: 'Hulaan ang Pinoy word bago maubos ang 6 lives!',
    goalEn: 'Guess the hidden Pinoy word before running out of 6 lives!',
    stepsTag: [
      'Tingnan ang Category at Hint sa itaas ng word blanks.',
      'Pumili ng letra A–Z. Tama = may dagdag turn, Mali = bawas 1 life!',
      'Hulaan ang buong salita bago mabuo ang stick figure.',
    ],
    stepsEn: [
      'Read the Category and Hint above the blanks.',
      'Tap letters A–Z. Hit keeps your turn; miss costs 1 life!',
      'Complete the word before the 6 lives run out.',
    ],
    tipTag: 'Simulan palagi sa vowels (A, E, I, O, U) — maraming Pinoy words ang puno ng "A"!',
    tipEn: 'Start with vowels (A, E, I, O, U) to reveal Filipino word patterns quickly!',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  memory: {
    goalTag: 'Makakuha ng pinakamaraming emoji pairs!',
    goalEn: 'Find the most matching emoji pairs!',
    stepsTag: [
      'Mag-flip ng 2 cards bawat turn.',
      'Pag match = +1 point at may bonus turn ka agad!',
      'Tandaan kung saan nakalagay ang mga emoji na na-flip ng kalaban.',
    ],
    stepsEn: [
      'Flip 2 cards on your turn.',
      'Match = +1 point and you immediately go again!',
      'Memorize cards revealed by your opponents to steal pairs.',
    ],
    tipTag: 'Mag-focus sa mga sulok at gilid para mas madaling tandaan.',
    tipEn: 'Anchor positions by rows/corners to keep track of seen emojis.',
    demoKind: 'crazy8s',
    videoUrl: '',
  },
  lucky9: {
    title: 'Lucky 9',
    stepsTag: [
      'Bawat player makakatanggap ng 2 baraha (A=1, 2–9 face value, 10/J/Q/K=0).',
      'Ang total mo ay huling digit lang (hal. 7+8 = 15 → score 5).',
      'Puwedeng mag-Hit (1 dagdag baraha lang) o Stand. Pinakamalapit sa 9 ang panalo!',
      'Natural 9 (2-card 9) ang pinakamalakas sa showdown!',
    ],
    stepsEn: [
      'Each player receives 2 cards (A=1, 2–9 face value, 10/J/Q/K=0).',
      'Hand score is the last digit (sum % 10).',
      'Hit once for a 3rd card or Stand. Closest to 9 wins showdown!',
      'Natural 9 (on the initial 2 cards) beats any 3-card 9.',
    ],
    tipTag: 'Kapag 6 pataas na ang score mo, usually mag-Stand na!',
    tipEn: 'Usually Stand on 6 or higher to avoid dropping lower.',
    demoKind: 'pusoy_dos',
    videoUrl: '',
  },
  trivia: {
    title: 'Pinoy Trivia',
    stepsTag: [
      'Sagutin ang 8 multiple-choice na tanong tungkol sa PH History, Pagkain, Lugar, Sports, at Pop Culture.',
      'Tama = +10 pts. Sunod-sunod na tama (streak) = +5 bonus pts!',
    ],
    stepsEn: [
      'Answer 8 multiple-choice questions on PH History, Food, Places, Sports, and Pop Culture.',
      'Correct = +10 pts, with +5 streak bonus for back-to-back answers!',
    ],
    tipTag: 'Ingatan ang streak mo — malaki ang dagdag puntos!',
    tipEn: 'Keep your streak alive for bonus points every round.',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  emoji_quiz: {
    title: 'Pinoy Emoji Quiz',
    stepsTag: [
      'Tingnan ang 3 emoji clue at piliin ang tamang Pinoy word.',
      'Pinakamataas ang score pagkatapos ng 8 rounds ang panalo!',
    ],
    stepsEn: [
      'Decode the 3-emoji clue and pick the matching Filipino answer.',
      'Highest score after 8 rounds wins!',
    ],
    tipTag: 'Basahin nang mabilis ang kombinasyon ng bagay at lugar.',
    tipEn: 'Read the literal clue pairing together fast.',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  dots_boxes: {
    title: 'Dots & Boxes',
    stepsTag: [
      'I-tap ang gitna ng dalawang tuldok para mag-drawing ng linya.',
      'Kapag ikaw ang nagsara ng kahon, +1 point at may extra turn ka!',
    ],
    stepsEn: [
      'Tap between two dots to draw a line.',
      'Closing the 4th side of a box scores +1 and grants an extra turn!',
    ],
    tipTag: 'Iwasan mong magbigay ng 3rd side sa kalaban para hindi siya maka-chain!',
    tipEn: 'Avoid drawing the 3rd side of a box unless forcing a trap.',
    demoKind: 'connect4',
    videoUrl: '',
  },
  sos: {
    title: 'SOS',
    stepsTag: [
      'Pumili muna ng S o O, tapos i-tap ang bakanteng kahon.',
      'Mabuo ang S-O-S (pahalang, patayo, o diagonal) = +1 pt at go again!',
    ],
    stepsEn: [
      'Choose S or O, then tap any empty square.',
      'Forming S-O-S in any straight line scores +1 and keeps your turn!',
    ],
    tipTag: 'Masarap ilagay ang O kapag may dalawang S sa magkabilang gilid!',
    tipEn: 'Always scan for S _ S gaps before dropping an O.',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  reversi: {
    title: 'Reversi / Othello',
    stepsTag: [
      'Ilagay ang piraso para maipit (flank) ang mga piraso ng kalaban.',
      'Lahat ng maipit ay mag-fflip at magiging kulay mo! Pinakamaraming disc ang panalo.',
    ],
    stepsEn: [
      'Place a disc so you flank one or more opponent discs.',
      'All flanked discs flip to your color! Most discs at the end wins.',
    ],
    tipTag: 'Sobrang lakas ng 4 corners — hindi na sila mafflip ulit!',
    tipEn: 'Grab the 4 corners whenever possible — they can never be flipped!',
    demoKind: 'dama',
    videoUrl: '',
  },
  pinoy_henyo: {
    title: 'Pinoy Henyo',
    stepsTag: [
      'Magtanong ng yes/no questions bago maubos ang 90 seconds.',
      'Pindutin ng teammate ang OO / HINDI / PWEDE. I-tap ang Got It! pag nahulaan!',
    ],
    stepsEn: [
      'Ask yes/no questions before the 90-second timer runs out.',
      'Teammates tap OO / HINDI / PWEDE. Tap Got It! once guessed!',
    ],
    tipTag: 'Simulan agad sa malawak na tanong: Tao? Lugar? Pagkain? Bagay?',
    tipEn: 'Narrow broad categories first: Person? Place? Food? Object?',
    demoKind: 'tictactoe',
    videoUrl: '',
  },
  color_game: {
    title: 'Perya Color Game',
    stepsTag: [
      'Pumili ng maswerteng kulay (Red, Blue, Green, Yellow, Pink, White) gamit ang free chips.',
      'I-roll ang 3 dice! Bawat match ng kulay mo = dagdag panalo!',
    ],
    stepsEn: [
      'Pick your lucky color using 100% free virtual chips.',
      'Roll 3 dice — every matching die pays out!',
    ],
    tipTag: 'Highest chip stack after 6 rounds wins the fiesta crown!',
    tipEn: 'Highest chip stack after 6 rounds wins the fiesta crown!',
    demoKind: 'snake_ladder',
    videoUrl: '',
  },
  reaction_duel: {
    title: 'Reaction Duel',
    stepsTag: [
      'Hintayin mag-GREEN ang giant button — tap pinakamabilis!',
      'Kapag pumindot ka nang maaga (WAIT), puntos ito ng kalaban!',
    ],
    stepsEn: [
      'Wait for the big pad to turn GREEN — tap fastest!',
      'Tapping early awards a false-start point to your opponent!',
    ],
    tipTag: 'Unang maka-3 points ang panalo!',
    tipEn: 'First player to 3 points wins the duel!',
    demoKind: 'connect4',
    videoUrl: '',
  },
  tongits: {
    title: 'Tong-its',
    stepsTag: [
      'Bunot sa deck o discard pile, bumuo ng 3+ cards (Set o Run) at magtapon ng 1 card.',
      'Unang maubusan ng baraha (Tong-its!) o pinakamababa ang deadwood sa Draw ang panalo!',
    ],
    stepsEn: [
      'Draw from deck or discard, drop valid 3+ card sets/runs, and discard 1 card per turn.',
      'Empty your hand (Tong-its!) or hold the lowest deadwood on Draw showdown to win!',
    ],
    tipTag: 'Itapon muna ang matataas na card (J/Q/K = 10 pts) kung wala pang ka-meld.',
    tipEn: 'Discard high unmatched face cards (10 pts) early to protect deadwood.',
    demoKind: 'pusoy_dos',
    videoUrl: '',
  },
};

export function renderMiniDemoHtml(kind) {
  switch (kind) {
    case 'snake_ladder':
      return `
        <div class="mini-demo snl-demo">
          <div class="demo-cell">18</div><div class="demo-cell ladder-cell">19 🪜</div><div class="demo-cell snake-cell">20 🐍</div>
          <div class="demo-cell">1</div><div class="demo-cell">2</div><div class="demo-cell finish-cell">100 🏆</div>
          <div class="demo-piece snl-mover">1</div>
        </div>
      `;
    case 'ludo':
      return `
        <div class="mini-demo ludo-demo">
          <span class="demo-yard">6!</span>
          <span class="demo-arrow">→</span>
          <span class="demo-track">★ Safe</span>
          <span class="demo-arrow">→</span>
          <span class="demo-home">🏆</span>
          <div class="demo-piece ludo-mover">●</div>
        </div>
      `;
    case 'dama':
      return `
        <div class="mini-demo dama-demo">
          <div class="d-sq"></div><div class="d-sq dark"></div><div class="d-sq"></div>
          <div class="d-sq dark"><span class="d-enemy"></span></div><div class="d-sq"></div><div class="d-sq dark"></div>
          <div class="d-piece-jump"></div>
        </div>
      `;
    case 'sungka':
      return `
        <div class="mini-demo sungka-demo">
          <div class="s-pit">7</div><div class="s-pit">7</div><div class="s-pit">7</div>
          <div class="s-ulo">ULO +1</div>
          <div class="demo-shell">●</div>
        </div>
      `;
    case 'connect4':
      return `
        <div class="mini-demo c4-demo">
          <div class="c4-d r d1"></div><div class="c4-d r d2"></div><div class="c4-d r d3"></div><div class="c4-d r d4"></div>
        </div>
      `;
    case 'pusoy_dos':
      return `
        <div class="mini-demo cards-demo">
          <span class="dc low">3♣</span>
          <span class="demo-arrow">＜</span>
          <span class="dc mid">A♥</span>
          <span class="demo-arrow">＜</span>
          <span class="dc high">2♠</span>
        </div>
      `;
    case 'crazy8s':
      return `
        <div class="mini-demo cards-demo">
          <span class="dc c8r">5</span>
          <span class="demo-arrow">→</span>
          <span class="dc c8w">8★</span>
          <span class="demo-arrow">→</span>
          <span class="dc c8b">2</span>
        </div>
      `;
    case 'chess':
      return `
        <div class="mini-demo chess-demo">
          <span class="demo-king-atk">♘</span>
          <span class="demo-arrow">→</span>
          <span class="demo-king">♚</span>
          <span class="badge badge-danger" style="font-size:10px;">CHECK!</span>
        </div>
      `;
    default:
      return `
        <div class="mini-demo ttt-demo">
          <span class="t-x">X</span><span class="t-x">X</span><span class="t-x win-pulse">X</span>
        </div>
      `;
  }
}

export function getEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  const yt = rawUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
  if (yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` };
  if (/\.mp4($|\?)/i.test(rawUrl)) return { kind: 'video', src: rawUrl };
  return { kind: 'link', src: rawUrl };
}
