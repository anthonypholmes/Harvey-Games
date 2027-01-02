/* Clubhouse meadow PROTOTYPE (not part of the game yet).
 *
 * The Clubhouse page drawn as one illustrated meadow that fits one screen (design iteration 2, Direction B):
 * the clubhouse with the child's name, Bonnie on her patch of meadow, the Walk arch, the shop stall, and a gate for each game.
 *
 * It runs on the real Clubhouse: prototype-clubhouse.html loads index.html unchanged and adds this file at the end,
 * so every function is index.html's own. This file only draws a different screen and calls index.html's functions
 * (goTo, say, giggle, hearts, tone, render, LINES, S, soundOn, CONFIG) and its buttons (sound, change name, switch
 * player, grown-ups). The name card and "Who's playing?" card are index.html's, unchanged.
 *
 * Refinement 1 (22 November 2026): bolder game gates; Bonnie's words in a bubble beside her (a box at the top only
 * when they don't fit); a calmer lower half; each game's stars on a wooden tag hanging from its gate; the top
 * buttons say what they do; every place shows a gold ring and dips when pressed.
 *
 * The explorer's journal (22 November 2026): tapping the clubhouse opens the child's journal (js/proto-journal.js):
 * Bonnie trots to the door, it swings open and the journal opens. A "Journal" sign hangs by the door.
 *
 * Easter eggs for curious tappers (6 December 2026, 1.2): the trees round the meadow rustle and drop leaves or petals,
 * and now and then a bird, a butterfly or a squirrel pops out; the bush in the fork puffs out flowers and a bee; the
 * clubhouse flag waves (tap it lots and it throws stars); the maths brook's stepping stones play notes, and 10, 20, 30
 * in order makes a fish leap. Sounds and animation only (no new voice lines), never on a question screen, and hidden
 * from VoiceOver so they don't clutter the real places. With Reduce Motion they fade instead of moving.
 *
 * Page options (prototype-clubhouse.html?…):
 *   view=old     the current Clubhouse, unchanged
 *   words=…      where the Meadow Words gate goes (default prototype-words-map.html, the Words map prototype)
 *   maths=…      where the Meadow Maths gate goes (default prototype-maths-map.html, the map prototype)
 *   walk=…       where the Walk arch goes (default prototype-walk.html, the Walk prototype)
 *   selftest=1   run the checks and print the results on the page
 */
(function () {
  const Q = new URLSearchParams(location.search);
  if (window.MeadowLook && !window.MeadowLook.on) return; // the old look (js/meadow-look.js)
  const PAGES = (window.MeadowLook ? window.MeadowLook.pages : { club: 'prototype-clubhouse.html', maths: 'prototype-maths-map.html', words: 'prototype-words-map.html', walk: 'prototype-walk.html' });
  const A = window.ProtoArt, ART = window.ProtoHubArt, M = window.Meadow, C = A.C, AT = ART.AT;
  const $ = id => document.getElementById(id);
  const esc = M.ui.esc;
  const reduce = () => M.ui.reduceMotion();

  /* Tap areas (drawing units [x, y, w, h]: the drawing is 640 × 1000) and where Bonnie stands before the page opens. */
  // the pretend save and theme carry on into the map prototypes, so the same child is on both
  const carry = ['demo', 'theme'].filter(k => Q.get(k)).map(k => `${k}=${encodeURIComponent(Q.get(k))}`).join('&');
  const withCarry = href => carry && /^prototype-/.test(href) ? href + (href.includes('?') ? '&' : '?') + carry : href;
  const PLACES = {
    maths: { hit: [96, 636, 190, 210], stand: [AT.maths[0], AT.maths[1] + 14], href: withCarry(Q.get('maths') || PAGES.maths), game: 0 },
    words: { hit: [354, 636, 190, 210], stand: [AT.words[0], AT.words[1] + 14], href: withCarry(Q.get('words') || PAGES.words), game: 1 },
    walk: { hit: [94, 352, 116, 136], stand: [212, 490], href: withCarry(Q.get('walk') || PAGES.walk) },
    shop: { hit: [428, 340, 118, 164], stand: [418, 494], href: withCarry(Q.get('shop') || PAGES.words) + '#shop' },
  };
  const HOUSE = [226, 214, 188, 232]; // the clubhouse and the Journal sign at its step
  // what must always be on screen: from the clubhouse flag to the foot of the gates
  const NEED = [92, 160, 456, 690];
  const BONNIE_K = .62, MOUTH = [AT.bonnie[0] + 18, AT.bonnie[1] - 34];

  let view = null, at = AT.bonnie, busy = false, talk = 'near';

  /* ---------- what to show, from the save ---------- */
  // Each game's stars, as on the current Clubhouse card: new stars this week, or all mastered. A child who hasn't
  // started a game yet is told where to start; one who has, but not this week, is welcomed back.
  function progress(g) {
    if (!g.progress) return null;
    const { earned, possible } = M.starSummary(g.progress);
    if (!possible) return null;
    if (earned >= possible) return { icon: 'trophy', lines: ['All stars!'], say: 'Every star won!' };
    const n = M.starsThisWeek(g.progress);
    if (n) return { icon: 'star', lines: [`${n} new ${n === 1 ? 'star' : 'stars'}`, 'this week'], say: `${n} new ${n === 1 ? 'star' : 'stars'} this week.` };
    if (!earned) return { icon: 'sparkle', lines: ['New!', 'Start here'], say: 'New! Start here.' };
    return { icon: 'starOff', lines: ['Ready when', 'you are!'], say: 'Ready when you are.' };
  }
  const icons = {
    star: `<svg viewBox="-10 -10 20 20" aria-hidden="true">${A.star(0, 0, 9, true)}</svg>`,
    starOff: `<svg viewBox="-10 -10 20 20" aria-hidden="true">${A.star(0, 0, 9, false)}</svg>`,
    sparkle: `<svg viewBox="-11 -11 22 22" aria-hidden="true"><path d="M0 -10 Q2 -2 10 0 Q2 2 0 10 Q-2 2 -10 0 Q-2 -2 0 -10Z" fill="${C.gold}" stroke="${C.goldDk}" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    trophy: `<svg viewBox="-11 -11 22 22" aria-hidden="true"><path d="M-7 -9 h14 v5 a7 7 0 0 1 -14 0 z" fill="${C.gold}" stroke="${C.goldDk}" stroke-width="1.5"/><path d="M-7 -7 h-3 a3 4 0 0 0 4 6 M7 -7 h3 a3 4 0 0 1 -4 6" fill="none" stroke="${C.goldDk}" stroke-width="1.5"/><rect x="-2" y="2" width="4" height="4" fill="${C.goldDk}"/><rect x="-6" y="6" width="12" height="4" rx="1.5" fill="${C.woodDk}"/></svg>`,
    book: `<svg viewBox="-13 -11 26 22" aria-hidden="true"><path d="M0 -6 Q-6 -10 -12 -8 V8 Q-6 6 0 10 Z" fill="#3F6B47"/><path d="M0 -6 Q6 -10 12 -8 V8 Q6 6 0 10 Z" fill="#4E8257"/><path d="M0 -6 V10" stroke="#2C4E33" stroke-width="1.4"/><circle cx="6" cy="1" r="3" fill="none" stroke="${C.gold}" stroke-width="1.4"/></svg>`,
    paw: `<svg viewBox="-12 -13 24 24" aria-hidden="true">${A.paw(0, 0, 1, C.woodInk)}</svg>`,
    bone: `<svg viewBox="-22 -14 44 28" aria-hidden="true">${A.bone(0, 0, 1)}</svg>`,
    soundOn: `<svg viewBox="-14 -12 28 24" aria-hidden="true"><path d="M-11 -4 h5 l7 -6 v20 l-7 -6 h-5 z" fill="${C.woodInk}"/><path d="M5 -5 q4 5 0 10 M8 -9 q8 9 0 18" fill="none" stroke="${C.woodInk}" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    soundOff: `<svg viewBox="-14 -12 28 24" aria-hidden="true"><path d="M-11 -4 h5 l7 -6 v20 l-7 -6 h-5 z" fill="${C.woodInk}"/><path d="M5 -5 l8 10 M13 -5 l-8 10" stroke="${C.berry}" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    pencil: `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-8 8 l2 -7 l11 -11 l5 5 l-11 11 z" fill="${C.gold}" stroke="${C.woodInk}" stroke-width="2" stroke-linejoin="round"/><path d="M-8 8 l2 -7 l5 5 z" fill="${C.woodInk}"/></svg>`,
    person: `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle cx="0" cy="-4" r="5.5" fill="${C.woodInk}"/><path d="M-10 11 a10 10 0 0 1 20 0 z" fill="${C.woodInk}"/></svg>`,
    cup: `<svg viewBox="-14 -12 28 24" aria-hidden="true"><path d="M-7 -10 H7 V-3 Q7 4 0 4 Q-7 4 -7 -3 Z" fill="${C.gold}" stroke="${C.woodInk}" stroke-width="2"/><path d="M-7 -7 H-11 Q-11 0 -6 0 M7 -7 H11 Q11 0 6 0 M0 4 V8 M-5 10 H5" stroke="${C.woodInk}" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`,
    players: `<svg viewBox="-14 -12 28 24" aria-hidden="true"><circle cx="-5" cy="-4" r="4.5" fill="${C.woodInk}"/><path d="M-13 10 a8 8 0 0 1 16 0 z" fill="${C.woodInk}"/><circle cx="6" cy="-5" r="4" fill="${C.berry}"/><path d="M0 9 a7 7 0 0 1 13 0 z" fill="${C.berry}"/></svg>`,
    lock: `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-6 -1 v-4 a6 6 0 0 1 12 0 v4" fill="none" stroke="${C.woodInk}" stroke-width="2.6"/><rect x="-9" y="-1" width="18" height="13" rx="3" fill="${C.woodInk}"/><circle cx="0" cy="5" r="2" fill="${C.woodLt}"/></svg>`,
    caret: `<svg viewBox="-6 -4 12 8" aria-hidden="true" class="caret"><path d="M-5 -3 L0 3 L5 -3" fill="none" stroke="${C.woodInk}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  };

  /* ---------- the screen ---------- */
  const CSS = `
  body.ph-on .wrap>:not(.ph):not(#nameCard):not(#playerCard):not(#a2hs),body.ph-on .meadow{display:none!important}
  body.ph-on .wrap{max-width:none;padding:0;position:static}
  body.ph-on{overflow:hidden}
  body.ph-on #a2hs{position:fixed;z-index:8;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));margin:0 auto}
  /* "What's your name?" and "Who's playing?": the card stands in the meadow, under the clubhouse; while a name is being typed it moves up, clear of the keyboard */
  body.ph-asking .wrap{padding:16px}
  body.ph-asking{overflow:auto}
  body.ph-asking #nameCard,body.ph-asking #playerCard{position:relative;z-index:3;margin-top:min(47vh,470px);margin-top:min(47dvh,470px);background:${C.paper};border:3px solid ${C.woodDk};box-shadow:0 6px 0 rgba(94,59,32,.35);transition:margin-top .3s ease}
  body.ph-asking #playerCard{margin-top:min(34vh,340px)}
  body.ph-asking #nameCard:focus-within{margin-top:max(12vh,env(safe-area-inset-top))}
  @media (prefers-reduced-motion:reduce){body.ph-asking #nameCard{transition:none}}
  .ph{position:fixed;inset:0;z-index:2;overflow:hidden;background:${C.meadow}} /* above the old page and its theme layer */
  .ph-stage{position:absolute;left:50%;top:0;transform:translateX(-50%)}
  .ph-stage>svg{position:absolute;left:0;top:0;width:100%;height:100%;display:block;overflow:visible}

  /* the top buttons: wooden tags that say what they do */
  .ph-bar{position:absolute;z-index:7;left:0;right:0;top:0;display:flex;justify-content:space-between;gap:6px;padding:calc(8px + env(safe-area-inset-top)) 8px 0;pointer-events:none}
  .ph-bar>div{display:flex;gap:6px;pointer-events:auto;position:relative}
  .ph-tag{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:46px;padding:0 10px 0 18px;border:0;font:700 16px Fredoka,system-ui,sans-serif;color:${C.woodInk};cursor:pointer;white-space:nowrap;
    background:${C.woodLt};clip-path:polygon(12px 0,100% 0,100% 100%,12px 100%,0 50%);box-shadow:inset 0 -4px 0 rgba(154,106,58,.55);filter:drop-shadow(0 2px 0 ${C.woodDk})}
  .ph-bar>div:last-child .ph-tag{padding:0 18px 0 10px;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,0 100%)}
  .ph-tag svg{width:22px;height:22px;flex:none}
  .ph-tag svg.caret{width:11px;height:8px}
  .ph-tag .nm{max-width:clamp(44px,calc(100vw - 316px),170px);overflow:hidden;text-overflow:ellipsis}
  .ph-tag:active{transform:translateY(2px);box-shadow:inset 0 -2px 0 rgba(154,106,58,.55)}
  .ph-tag:focus-visible{outline:3px solid ${C.goldDk};outline-offset:2px}
  @media (min-width:700px){.ph-bar{padding:calc(12px + env(safe-area-inset-top)) 14px 0}.ph-bar>div{gap:8px}.ph-tag{min-height:54px;font-size:20px;gap:7px}.ph-tag svg{width:28px;height:28px}.ph-tag svg.caret{width:13px;height:9px}}
  /* Ranks (1.2): the badge and rank, hanging under the name */
  .ph-rank{position:absolute;top:calc(100% + 6px);left:4px;z-index:6;display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:2px 12px 2px 4px;border:2px solid ${C.woodDk};border-radius:999px;
    background:${C.paper};box-shadow:0 2px 0 rgba(94,59,32,.3);font:700 16px Fredoka,system-ui,sans-serif;color:${C.woodInk};white-space:nowrap;cursor:pointer}
  .ph-rank svg{width:36px;height:36px;flex:none}
  .ph-rank:active{transform:translateY(2px)}
  .ph-rank:focus-visible{outline:3px solid ${C.goldDk};outline-offset:2px}
  @media (min-width:700px){.ph-rank{font-size:19px;top:calc(100% + 8px)}.ph-rank svg{width:44px;height:44px}}
  .ph-menu{position:absolute;top:calc(100% + 8px);right:0;z-index:8;display:grid;gap:6px;padding:8px;border-radius:12px;background:${C.paper};border:2px solid ${C.woodDk};box-shadow:0 4px 0 rgba(94,59,32,.3);min-width:200px}
  .ph-menu[hidden]{display:none}
  .ph-menu button{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 14px;border:0;border-radius:9px;background:${C.woodLt};box-shadow:inset 0 -3px 0 rgba(154,106,58,.45);font:700 17px Fredoka,system-ui,sans-serif;color:${C.woodInk};cursor:pointer;text-align:left}
  .ph-menu button svg{width:22px;height:22px;flex:none}
  .ph-menu button:focus-visible{outline:3px solid ${C.goldDk};outline-offset:1px}

  /* the places: invisible buttons over the drawing; the drawing itself dips and shows a gold ring */
  .ph-hit{position:absolute;z-index:3;border:0;margin:0;padding:0;background:transparent;border-radius:28px;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  .ph-hit:focus-visible{outline:4px solid ${C.goldDk};outline-offset:-4px}
  .ph-hit.house{z-index:2}
  .ph-hit.bonnie-hit{border-radius:50%;z-index:5}
  .ph-hit.tip-ring{outline-offset:-2px}
  .place{transition:transform .12s ease-out;transform-box:fill-box;transform-origin:50% 100%}
  .place .halo{transition:opacity .15s}
  .place.on .halo{opacity:.32}.place.on .halo[fill="none"]{opacity:.95}
  .place.pressed{transform:translateY(3px) scale(.985)}
  .place.tip .halo[fill="none"]{animation:phHalo 1.4s ease-in-out infinite}
  @keyframes phHalo{50%{opacity:.35}}
  .gate .sign{transform-box:fill-box;transform-origin:50% 0;animation:phSway 6s ease-in-out infinite}
  #art-words .sign{animation-delay:-3s}
  @keyframes phSway{0%,80%,100%{transform:none}86%{transform:rotate(-1.6deg)}92%{transform:rotate(1.2deg)}}
  .gate.chosen .sign{animation:phBounce .5s ease-out}
  @keyframes phBounce{40%{transform:translateY(-8px)}70%{transform:translateY(2px)}}

  /* things a child reads: bones, the walk streak, each game's stars */
  .ph-label{position:absolute;z-index:4;transform:translateX(-50%);pointer-events:none;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;
    padding:4px 10px 5px;border-radius:9px;background:${C.paper};box-shadow:0 2px 0 #C9B48E;font:700 max(16px,calc(14px * var(--k,1)))/1.15 Fredoka,system-ui,sans-serif;color:${C.ink}}
  .ph-label.up{transform:translate(-50%,-100%)}
  .ph-label svg{width:20px;height:20px;flex:none}
  .ph-prog{position:absolute;z-index:4;transform:translateX(-50%);pointer-events:none;display:flex;align-items:center;gap:7px;padding:6px 12px 7px 9px;border-radius:10px;
    background:${C.woodLt};border:2px solid ${C.woodDk};box-shadow:0 3px 0 rgba(94,59,32,.35);color:${C.woodInk};font:700 max(16px,calc(14.5px * var(--k,1)))/1.15 Fredoka,system-ui,sans-serif;white-space:nowrap}
  .ph-prog::before,.ph-prog::after{content:"";position:absolute;bottom:100%;width:2px;height:calc(10px * var(--k,1));background:${C.woodDk}}
  .ph-prog::before{left:22%}.ph-prog::after{right:22%}
  .ph-prog svg{width:calc(24px * var(--k,1));height:calc(24px * var(--k,1));min-width:22px;min-height:22px;flex:none}
  .ph-prog span{display:block}

  /* Bonnie's words: a bubble beside her, its tail pointing at her; a box with her face at the top when they don't fit */
  .ph-say{position:absolute;z-index:4;pointer-events:none;padding:9px 14px 10px;border-radius:16px;background:${C.paper};border:2px solid #D9C7A6;
    font:400 max(17px,calc(15px * var(--k,1)))/1.3 Andika,system-ui,sans-serif;color:${C.ink};box-shadow:0 3px 0 rgba(154,106,58,.25);transition:opacity .25s}
  .ph-say.small{font-size:16px}
  .ph-say .face{display:none}
  .ph-say.near::before{content:"";position:absolute;left:-14px;top:var(--tail,24px);width:0;height:0;border:11px solid transparent;border-right:14px solid #D9C7A6;border-left:0;transform:translateY(-50%)}
  .ph-say.near::after{content:"";position:absolute;left:-10px;top:var(--tail,24px);width:0;height:0;border:9px solid transparent;border-right:11px solid ${C.paper};border-left:0;transform:translateY(-50%)}
  .ph-say.away::before,.ph-say.away::after{display:none}
  .ph-say.top{display:flex;align-items:center;gap:10px;padding:8px 16px 9px 8px;border-radius:18px}
  .ph-say.top .face{display:block;width:46px;height:46px;flex:none;border-radius:50%;background:#E6F3D8;overflow:hidden}
  .ph-say.top .face svg{width:100%;height:auto;transform:translateY(4px) scale(1.5);transform-origin:50% 30%}
  #phBonnie{transition:transform .7s cubic-bezier(.45,.05,.3,1)}
  #phBonnie .eyes{transform-box:fill-box;transform-origin:50% 50%;animation:blink 5s infinite}
  #phBonnie .tail{transform-box:fill-box;transform-origin:0% 100%;animation:wag 1.4s ease-in-out infinite}
  .door{opacity:0;transition:opacity .2s}.door.open{opacity:1}
  #phBonnie.hop>g{animation:phHop .35s ease-in-out 2}
  #phBonnie.giggle>g{animation:phWig .9s ease-in-out}
  #phBonnie.bonnie-spin>g{animation:phSpin 1.2s cubic-bezier(.3,1.2,.5,1);transform-box:fill-box;transform-origin:50% 100%}
  @keyframes phHop{50%{transform:translateY(-14px)}}
  @keyframes phWig{20%,60%{transform:rotate(-6deg)}40%,80%{transform:rotate(6deg)}}
  @keyframes phSpin{35%{transform:translateY(-40px) rotate(180deg)}70%{transform:translateY(-10px) rotate(360deg)}100%{transform:none}}
  @media (prefers-reduced-motion:reduce){#phBonnie,.ph-say,.place,.place .halo,.door{transition:none}#phBonnie>g,#phBonnie .eyes,#phBonnie .tail,.gate .sign,.place .halo{animation:none!important}.place.pressed{transform:none}}
  /* Easter eggs: invisible buttons under the real places (a place always wins a tap), and the things they set off */
  .ph-egg{position:absolute;z-index:1;border:0;margin:0;padding:0;background:transparent;border-radius:50%;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  .ph-fx{position:absolute;z-index:4;pointer-events:none;font-size:calc(22px * var(--k,1));line-height:1;margin:-.5em 0 0 -.5em;animation:phPop 1.1s ease-out forwards}
  .ph-fx.fall{animation:phFall 1.6s ease-in forwards}
  .ph-fx.fly{font-size:calc(26px * var(--k,1));animation:phFly 1.8s ease-in forwards}
  .ph-fx.peek{font-size:calc(28px * var(--k,1));animation:phPeek 1.6s ease-in-out forwards}
  .ph-fx.buzz{font-size:calc(24px * var(--k,1));animation:phBuzz 2s ease-in-out forwards}
  .ph-fx.leap{font-size:calc(30px * var(--k,1));animation:phLeap 1.1s ease-in-out forwards}
  @keyframes phPop{0%{transform:scale(.3);opacity:0}25%{transform:translate(var(--dx,0),-18px) scale(1.1);opacity:1}100%{transform:translate(var(--dx,0),-46px) scale(.9);opacity:0}}
  @keyframes phFall{0%{transform:translate(0,0) rotate(0);opacity:0}15%{opacity:1}50%{transform:translate(calc(var(--dx,0px) * -.6),40px) rotate(-40deg)}100%{transform:translate(var(--dx,0),90px) rotate(30deg);opacity:0}}
  @keyframes phFly{0%{transform:translate(0,0) scaleX(var(--face,1));opacity:0}10%{opacity:1}100%{transform:translate(calc(var(--dir,1) * 190px),-170px) scaleX(var(--face,1));opacity:0}}
  @keyframes phPeek{0%{transform:translateY(14px) scale(.4);opacity:0}25%,70%{transform:translateY(-10px) scale(1);opacity:1}45%{transform:translateY(-10px) rotate(-10deg)}100%{transform:translateY(14px) scale(.4);opacity:0}}
  @keyframes phBuzz{0%{transform:translate(0,0);opacity:0}10%{opacity:1}25%{transform:translate(30px,-26px)}45%{transform:translate(-26px,-40px)}65%{transform:translate(24px,-60px)}90%{opacity:1}100%{transform:translate(-10px,-110px);opacity:0}}
  @keyframes phLeap{0%{transform:translate(0,10px) rotate(-50deg);opacity:0}15%{opacity:1}50%{transform:translate(24px,-56px) rotate(0)}85%{opacity:1}100%{transform:translate(48px,10px) rotate(50deg);opacity:0}}
  .egg-flag{transform-box:fill-box;transform-origin:0 50%}
  .egg-flag.wave{animation:phWave .9s ease-in-out}
  @keyframes phWave{20%{transform:skewY(-12deg) scaleX(.85)}45%{transform:skewY(10deg) scaleX(1.08)}70%{transform:skewY(-6deg) scaleX(.95)}}
  @media (prefers-reduced-motion:reduce){.ph-fx,.ph-fx.fall,.ph-fx.fly,.ph-fx.peek,.ph-fx.buzz,.ph-fx.leap{animation:phFade 1.2s ease-out forwards!important}.egg-flag.wave{animation:none}}
  @keyframes phFade{0%{opacity:0}20%,60%{opacity:1}100%{opacity:0}}
  .ph .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}`;

  /* Fit the drawing to the screen: everything in NEED shows, as big as it can be, and the rest of the screen
     is filled with more of the meadow. An iPad shows nearly all of it; a phone shows the middle. */
  function layout() {
    const W = document.documentElement.clientWidth || innerWidth, H = innerHeight, bar = 62;
    const k = Math.min(W / NEED[2], (H - bar) / NEED[3], 1.35);
    // a wide screen sees the meadow either side of the drawing (ART.SIDE), so the whole screen is scenery
    const vw = Math.min(W / k, ART.W + 2 * ART.SIDE), vh = Math.min(H / k, ART.H);
    let x0 = NEED[0] + NEED[2] / 2 - vw / 2, y0 = NEED[1] - bar / k - (vh - NEED[3] - bar / k) / 2;
    x0 = Math.max(-ART.SIDE, Math.min(x0, ART.W + ART.SIDE - vw)); y0 = Math.max(0, Math.min(y0, ART.H - vh));
    view = { x0, y0, vw, vh, k, W: vw * k, H: vh * k, top: Math.max(0, (H - vh * k) / 2) };
  }
  const px = (x, y) => [(x - view.x0) * view.k, (y - view.y0) * view.k];

  const bonnieAt = ([x, y]) => `translate(${x}px,${y}px)`;
  function clubName() {
    const name = S.hasName ? `${S.childName}'s Clubhouse` : 'Meadow Clubhouse';
    const fs = ART.SIGN, est = name.length * fs * .56, fit = est > 156 ? ` textLength="156" lengthAdjust="spacingAndGlyphs"` : '';
    return `<text id="phName" x="${AT.house[0]}" y="${AT.house[1] - 101}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${fs}" fill="${C.woodInk}"${fit}>${esc(name)}</text>`;
  }
  function hitBtn(id, cls, [x, y, w, h], label, place) {
    const [l, t] = px(x, y);
    return `<button class="ph-hit ${cls}" id="${id}"${place ? ` data-place="${place}"` : ''} style="left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;width:${Math.max(44, w * view.k).toFixed(1)}px;height:${Math.max(44, h * view.k).toFixed(1)}px" aria-label="${esc(label)}"></button>`;
  }
  function label(x, y, icon, text, up) {
    const [l, t] = px(x, y);
    return `<div class="ph-label${up ? ' up' : ''}" style="left:${l.toFixed(1)}px;top:${t.toFixed(1)}px" aria-hidden="true">${icons[icon] || ''}<span>${esc(text)}</span></div>`;
  }
  function progTag(id, p) {
    const [l, t] = px(AT[id][0], AT[id][1] - 100);
    return `<div class="ph-prog" id="phProg-${id}" style="left:${l.toFixed(1)}px;top:${t.toFixed(1)}px" aria-hidden="true">${icons[p.icon]}<div>${p.lines.map(s => `<span>${esc(s)}</span>`).join('')}</div></div>`;
  }

  /* The daily visitor (1.3, js/meadow-visitors.js): someone hiding in the bush at the fork, only their shadow showing.
     Once today's has been met there are footprints there instead, and a tap shows tomorrow's shadow and a clue. */
  const V = M.visitors, HIDE = [ART.BUSH[0] - 42, ART.BUSH[1] - 54, 84, 84];
  let visDay = '';
  const visKey = () => `${M.today()} ${V.here()} ${M.save.key}`;
  const visArt = () => { V.css(); const [x, y, w, h] = HIDE; return `<g id="art-visitor" class="place"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 120 120" overflow="visible" class="vz">${V.hideout()}</svg></g>`; };
  function visitBush() {
    if (busy) return;
    EGGS.bush(); // the bush still puffs out its flowers
    V.ask({ walk: () => $('phWalk').click() });
  }
  // someone met as the last level or walk ended, whose card the child hasn't seen yet
  function visitorHello() {
    if (!V.due() || V.isOpen()) return;
    setTimeout(() => { if (V.due() && !V.isOpen() && !busy && !document.body.classList.contains('ph-asking') && !document.body.classList.contains('pj-open')) { M.ui.hush(); V.reveal({ onClose: () => { greet(); draw(); } }); } }, 700);
  }
  // the app is often left open overnight: a new day brings a new visitor without opening it again
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !busy && document.querySelector('.ph-stage') && !V.isOpen() && !document.body.classList.contains('pj-open') && (M.save.load(), visKey() !== visDay)) render(); });

  /* ---------- Easter eggs ---------- */
  // invisible, under the real places, and left out of VoiceOver and the tab order (they're a bonus, not a place)
  function eggBtn(id, [x, y, w, h], data) {
    const [l, t] = px(x, y);
    return `<button class="ph-egg" id="${id}" data-egg="${data}" tabindex="-1" aria-hidden="true" style="left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;width:${Math.max(44, w * view.k).toFixed(1)}px;height:${Math.max(44, h * view.k).toFixed(1)}px"></button>`;
  }
  const STONE_HIT = [ART.STONES[0][0] - 18, ART.STONES[0][1] - 16, ART.STONES[2][0] - ART.STONES[0][0] + 36, 46];
  function eggBtns() {
    return ART.TREES.map(([x, y], i) => eggBtn('phTree' + i, [x - 30, y - 82, 60, 84], 'tree:' + i)).join('')
      + eggBtn('phBush', [ART.BUSH[0] - 28, ART.BUSH[1] - 30, 56, 44], 'bush')
      + eggBtn('phFlag', [AT.house[0] - 4, AT.house[1] - 240, 50, 38], 'flag')
      + eggBtn('phStones', STONE_HIT, 'stones');
  }
  // something that pops, falls, flies or leaps from a spot in the drawing, then tidies itself away
  function fx(x, y, pic, kind = '', style = '', ms = 2100) {
    const stage = document.querySelector('.ph-stage'); if (!stage) return;
    const [l, t] = px(x, y), d = document.createElement('div');
    d.className = 'ph-fx ' + kind; d.innerHTML = MeadowArt.pic(pic); d.setAttribute('aria-hidden', 'true');
    d.style.cssText = `left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;${style}`;
    stage.appendChild(d); setTimeout(() => d.remove(), ms);
  }
  const jitter = n => (Math.random() * 2 - 1) * n;
  const notes = (fs, step = .09, type = 'triangle', vol = .1, len = .16) => fs.forEach((f, i) => tone(f, len, type, vol, i * step));
  const eggTaps = {};
  function eggTap(key) { const now = Date.now(), e = eggTaps[key] || (eggTaps[key] = { n: 0, at: 0 }); e.n = now - e.at < 1500 ? e.n + 1 : 1; e.at = now; return e.n; }
  const EGGS = {
    // a tree rustles and drops leaves (petals from a blossom tree); every third tap something lives in it
    tree(i) {
      const [x, y] = ART.TREES[i], kind = ART.treeKind(i), top = y - (kind === 'pine' ? 50 : 56);
      notes([340, 300, 360], .05, 'triangle', .05, .07);
      for (let k = 0; k < 3; k++) setTimeout(() => fx(x + jitter(18), top + jitter(10), kind === 'blossom' ? 'blossom' : kind === 'pine' ? 'leaves' : 'leaf', 'fall', `--dx:${jitter(30).toFixed(0)}px`), k * 140);
      if (eggTap('tree' + i) % 3) return;
      const dir = x > ART.W / 2 ? 1 : -1;
      if (kind === 'pine') { fx(x + 4, top - 10, 'squirrel', 'peek'); notes([900, 1200, 900, 1200], .07, 'square', .03, .05); }
      else if (kind === 'blossom') { fx(x, top - 16, 'butterfly', 'fly', `--dir:${dir}`); notes([1047, 1319, 1568], .08, 'sine', .07); }
      // the bird faces left, so it's turned round when it flies off to the right
      else { fx(x, top - 16, 'bird', 'fly', `--dir:${dir};--face:${-dir}`); notes([2000, 2600, 2200, 2800], .06, 'sine', .06, .06); }
    },
    // the bush in the fork puffs out flowers, and a bee buzzes off
    bush() {
      const [x, y] = ART.BUSH;
      ['daisy', 'blossom', 'daisy'].forEach((e, k) => setTimeout(() => fx(x + (k - 1) * 18, y - 22, e, '', `--dx:${((k - 1) * 14)}px`), k * 90));
      if (eggTap('bush') % 2) return;
      fx(x, y - 30, 'bee', 'buzz');
      [0, .12, .24, .36, .48].forEach((d, k) => tone(170 + (k % 2) * 30, .1, 'sawtooth', .035, d));
    },
    // the flag waves and toots; lots of quick taps and it throws stars
    flag() {
      const f = $('art-flag'); if (f && !reduce()) { f.classList.remove('wave'); void f.getBoundingClientRect(); f.classList.add('wave'); }
      notes([587, 784], .12, 'square', .045, .12);
      if (eggTap('flag') < 5) return;
      eggTaps.flag.n = 0;
      const [x, y] = AT.house;
      ['star', 'sparkle', 'star', 'sparkle', 'star'].forEach((e, k) => setTimeout(() => fx(x + 20 + (k - 2) * 16, y - 222, e, '', `--dx:${(k - 2) * 12}px`), k * 80));
      notes([523, 659, 784, 1047], .1, 'triangle', .12, .2);
    },
    // the stepping stones are a little xylophone: 10, 20, 30 in order and a fish leaps out of the brook
    stones(e) {
      const btn = $('phStones'), b = btn.getBoundingClientRect(), u = (e && e.clientX ? (e.clientX - b.left) / b.width : .5);
      const i = u < 1 / 3 ? 0 : u < 2 / 3 ? 1 : 2, [x, y] = ART.STONES[i];
      tone([523, 659, 784][i], .3, 'triangle', .14);
      fx(x, y - 8, 'note', '', `--dx:${jitter(10).toFixed(0)}px`, 1200);
      const seq = (EGGS.seq || []).concat(i).slice(-3), quick = Date.now() - (EGGS.seqAt || 0) < 2500;
      EGGS.seq = quick ? seq : [i]; EGGS.seqAt = Date.now();
      if (EGGS.seq.join() !== '0,1,2') return;
      EGGS.seq = [];
      setTimeout(() => { fx(ART.STONES[2][0] + 16, ART.STONES[2][1] + 6, 'fish', 'leap', '', 1300); notes([784, 1047, 1319, 1568], .07, 'sine', .1); }, 250);
    },
  };
  function draw() {
    const asking = !$('nameCard').hidden || !$('playerCard').hidden;
    document.body.classList.add('ph-on');
    document.body.classList.toggle('ph-asking', asking);
    let root = document.querySelector('.ph');
    if (!root) { root = document.createElement('div'); root.className = 'ph'; document.querySelector('.wrap').appendChild(root); }
    if (asking) { // the meadow behind the card: the same drawing, with no places to go yet
      layout(); const p = ART.places(), v = `${view.x0.toFixed(1)} ${view.y0.toFixed(1)} ${view.vw.toFixed(1)} ${view.vh.toFixed(1)}`;
      root.innerHTML = `<div class="ph-stage" aria-hidden="true" style="--k:${view.k.toFixed(3)};width:${view.W.toFixed(1)}px;height:${view.H.toFixed(1)}px;top:${view.top.toFixed(0)}px"><svg viewBox="${v}">${ART.scene(document.body.dataset.theme || 'day')}${p.flag}${p.door}${p.walk}${p.shop}${p.maths}${p.words}${clubName()}${A.bonnie(AT.bonnie[0], AT.bonnie[1], BONNIE_K)}</svg></div>`;
      return;
    }
    layout(); busy = false; at = AT.bonnie;
    const games = CONFIG.GAMES, walk = M.walkInfo(), art = ART.places();
    const pg = { maths: progress(games[0]), words: progress(games[1]) };
    const vb = `${view.x0.toFixed(1)} ${view.y0.toFixed(1)} ${view.vw.toFixed(1)} ${view.vh.toFixed(1)}`;
    const theme = document.body.dataset.theme || 'day';
    const gameLabel = id => { const g = games[PLACES[id].game]; return `Play ${g.name}: ${g.sub}.${pg[id] ? ' ' + pg[id].say : ''}`; };
    const walkLabel = `Bonnie's Walk: ${walk.walkedToday ? 'another walk?' : '5 quick questions.'}${walk.streak >= 2 ? ` ${walk.streak} days in a row!` : ''}`;
    const players = !$('switchPlayer').hidden;
    const rank = S.hasName && M.ranks ? M.ranks.of(M.save.load()) : null; // Ranks (1.2): shown under the name
    root.innerHTML = `
      <div class="ph-bar">
        <div><button class="ph-tag" id="phSound" aria-label="${soundOn ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on'}">${icons[soundOn ? 'soundOn' : 'soundOff']}<span aria-hidden="true">${soundOn ? 'Sound on' : 'Sound off'}</span></button></div>
        <div>
          <button class="ph-tag" id="phMe" aria-haspopup="true" aria-expanded="false" aria-controls="phMenu" aria-label="${esc(S.childName)}: change name${players ? ' or switch player' : ''}">${icons[players ? 'players' : 'person']}<span class="nm" aria-hidden="true">${esc(S.childName)}</span>${icons.caret}</button>
          ${rank ? `<button class="ph-rank" id="phRank" aria-label="${esc(M.ranks.label())}. Open your ranks in the journal">${M.ranks.badge(rank.i)}<span aria-hidden="true">${esc(rank.label)}</span></button>` : ''}
          <button class="ph-tag" id="phGrown" aria-label="Grown-ups: settings, prizes and progress">${A.gear()}<span aria-hidden="true">Grown-ups</span></button>
          <div class="ph-menu" id="phMenu" hidden>
            <button id="phRename">${icons.pencil}Change name</button>
            ${players ? `<button id="phPlayers">${icons.players}Switch player</button>` : ''}
            ${M.players.board().length > 1 ? `<button id="phBoard">${icons.cup}Family leaderboard</button>` : ''}
          </div>
        </div>
      </div>
      <div class="ph-stage" style="--k:${view.k.toFixed(3)};width:${view.W.toFixed(1)}px;height:${view.H.toFixed(1)}px;top:${view.top.toFixed(0)}px">
        <svg viewBox="${vb}" aria-hidden="true">${ART.scene(theme)}</svg>
        <svg viewBox="${vb}" aria-hidden="true" id="phPlaces">${art.flag}${art.door}${art.walk}${art.shop}${art.maths}${art.words}${visArt()}${clubName()}
          <g id="phBonnie" style="transform:${bonnieAt(at)}"><g>${A.bonnie(0, 0, BONNIE_K)}</g></g></svg>
        <h1 class="sr">${esc($('title').textContent)}</h1>
        <div class="ph-say near" id="phSay"><span class="face" aria-hidden="true">${M.ui.bonnieSVG()}</span><span id="phSays" aria-live="polite"></span></div>
        ${eggBtns()}
        ${hitBtn('phBonnieBtn', 'bonnie-hit', [at[0] - 40, at[1] - 80, 80, 84], 'Bonnie the dog. Tap to tickle her!')}
        ${hitBtn('phMaths', 'place', PLACES.maths.hit, gameLabel('maths'), 'maths')}
        ${hitBtn('phWords', 'place', PLACES.words.hit, gameLabel('words'), 'words')}
        ${hitBtn('phWalk', 'place', PLACES.walk.hit, walkLabel, 'walk')}
        ${hitBtn('phShop', 'place', PLACES.shop.hit, `Bonnie's Bone Shop. You have ${S.bones} ${S.bones === 1 ? 'bone' : 'bones'}.`, 'shop')}
        ${hitBtn('phVisitor', 'house', HIDE, V.here() ? 'Someone is hiding in the bush. Who could it be?' : 'Footprints. Who is coming tomorrow?')}
        ${hitBtn('phHouse', 'house', HOUSE, `The clubhouse: open ${S.hasName ? 'your' : 'the'} explorer's journal`)}
        ${pg.maths ? progTag('maths', pg.maths) : ''}
        ${pg.words ? progTag('words', pg.words) : ''}
        ${label(AT.shop[0], AT.shop[1] + 6, 'bone', String(S.bones))}
        ${label(AT.house[0], AT.house[1] + 12, 'book', 'Journal')}
        ${label(ART.BUSH[0], ART.BUSH[1] + 34, '', V.here() ? 'Who’s this?' : 'Tomorrow…')}
        ${walk.streak >= 2 ? label(AT.walk[0], AT.walk[1] - 104, 'paw', `${walk.streak} days in a row!`, true) : ''}
      </div>`;
    keepOnScreen(root);
    bubble($('say').textContent);
    wire();
    visDay = visKey(); visitorHello();
  }
  function keepOnScreen(root) {
    root.querySelectorAll('.ph-label, .ph-prog').forEach(l => {
      const r = l.getBoundingClientRect(), lo = 8, hi = innerWidth - 8;
      if (r.right > hi) l.style.left = (parseFloat(l.style.left) - (r.right - hi)) + 'px';
      else if (r.left < lo) l.style.left = (parseFloat(l.style.left) + lo - r.left) + 'px';
    });
  }

  /* Bonnie's words. First choice: a bubble in the space beside her (ART.AT.talk), its tail pointing at her mouth.
     If the words don't fit there (a long line on a small phone), a slightly smaller size; then a box under the top
     buttons with her face, so the words are always readable and never cover a place. */
  function bubble(text) {
    const b = $('phSay'), t = $('phSays'); if (!b) return;
    t.textContent = text;
    const [l, top] = px(AT.talk[0], AT.talk[1]), [r, bottom] = px(AT.talk[2], AT.talk[3]);
    const room = { w: Math.min(r, view.W - 8) - l, h: bottom - top };
    const away = b.classList.contains('away') ? ' away' : '';
    const place = mode => {
      b.className = 'ph-say ' + mode + away; b.style.cssText = '';
      if (mode === 'top') { b.style.left = '50%'; b.style.transform = 'translateX(-50%)'; b.style.width = 'max-content'; b.style.maxWidth = `min(440px, ${view.W - 24}px)`; b.style.top = Math.max(8, 64 - view.top) + 'px'; return true; }
      b.style.left = l + 'px'; b.style.top = top + 'px'; b.style.maxWidth = room.w + 'px';
      return b.offsetHeight <= room.h && b.offsetWidth <= room.w + 1;
    };
    talk = place('near') ? 'near' : place('near small') ? 'near' : (place('top'), 'top');
    if (talk === 'near') {
      // centre the bubble on Bonnie's mouth, inside the space; the tail points at her mouth
      const [, my] = px(...MOUTH), h = b.offsetHeight;
      const y = Math.max(top, Math.min(my - h / 2, bottom - h));
      b.style.top = y + 'px';
      b.style.setProperty('--tail', Math.max(16, Math.min(my - y, h - 16)) + 'px');
    }
  }

  /* ---------- taps ---------- */
  let outsideTap = null;
  function wire() {
    $('phSound').onclick = () => $('soundBtn').click();      // index.html turns the sound on or off, then render() redraws this
    $('phGrown').onclick = () => { location.href = $('grownUps').getAttribute('href'); };
    const menu = $('phMenu'), me = $('phMe');
    const closeMenu = () => { menu.hidden = true; me.setAttribute('aria-expanded', 'false'); };
    me.onclick = e => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; me.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('button').focus(); };
    menu.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); me.focus(); } });
    me.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) closeMenu(); });
    /* Tab out of the menu closes it, as a menu should: but only when focus really moves to something else. On the
       iPhone and iPad a tap on a button doesn't focus it, it just takes focus off whatever had it (here the first menu
       button, focused as the menu opened), with nowhere for it to go (relatedTarget is empty). The menu used to read that
       as "left the menu" and close itself before the tap arrived, so Change name and Switch player did nothing there
       (found 24 November 2026; Chrome focuses tapped buttons, so the checks there never saw it). A tap outside the menu
       closes it through the pointerdown below instead. */
    menu.addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('#phMenu, #phMe')) closeMenu(); });
    if (!outsideTap) { // (once: the Clubhouse is redrawn often, and each redraw used to add another of these)
      outsideTap = e => { const m = $('phMenu'); if (m && !m.hidden && !e.target.closest('#phMenu, #phMe')) { m.hidden = true; const b = $('phMe'); if (b) b.setAttribute('aria-expanded', 'false'); } };
      document.addEventListener('pointerdown', outsideTap, { capture: true });
    }
    $('phRename').onclick = () => { closeMenu(); $('changeName').click(); };
    if ($('phPlayers')) $('phPlayers').onclick = () => { closeMenu(); $('switchPlayer').click(); };
    if ($('phBoard')) $('phBoard').onclick = () => { closeMenu(); familyBoard(); };
    $('phBonnieBtn').onclick = tickle;
    $('phVisitor').onclick = visitBush;
    $('phHouse').onclick = () => visitHouse();
    document.querySelectorAll('.ph-egg').forEach(b => b.onclick = e => {
      if (busy) return;
      const [what, n] = b.dataset.egg.split(':');
      EGGS[what](what === 'tree' ? +n : e);
    });
    if ($('phRank')) $('phRank').onclick = () => visitHouse('ranks'); // the rank under the name opens the journal's Ranks page
    const lines = { maths: `Let's play ${CONFIG.GAMES[0].name}!`, words: `Let's play ${CONFIG.GAMES[1].name}!`, walk: LINES.walk, shop: LINES.shop };
    document.querySelectorAll('.ph-hit.place').forEach(btn => {
      const id = btn.dataset.place, art = () => $('art-' + id);
      const on = v => art().classList.toggle('on', !!v || btn.classList.contains('tip-ring') || art().classList.contains('chosen'));
      btn.addEventListener('pointerdown', () => { if (busy) return; art().classList.add('pressed'); on(true); tone(620, .06, 'sine', .07); });
      const up = () => { art().classList.remove('pressed'); on(btn.matches(':focus-visible')); };
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, up));
      btn.addEventListener('focus', () => on(btn.matches(':focus-visible'))); btn.addEventListener('blur', () => on(false));
      btn.onclick = () => go(id, [].concat(lines[id])[Math.floor(Math.random() * [].concat(lines[id]).length)]); // (some are lists: a line picked each time)
    });
    // Bonnie's first-time help: index.html put the glowing ring on its own Walk or Shop button; show it on the drawing
    [['walkBtn', 'walk'], ['shopBig', 'shop']].forEach(([from, id]) => {
      if (!$(from).classList.contains('tip-ring')) return;
      const btn = $(id === 'walk' ? 'phWalk' : 'phShop'), art = $('art-' + id);
      btn.classList.add('tip-ring'); art.classList.add('tip', 'on');
      btn.addEventListener('click', () => { btn.classList.remove('tip-ring'); art.classList.remove('tip'); $(from).classList.remove('tip-ring'); }, { once: true });
    });
  }
  /* The family leaderboard (1.3): the players on this device, by bones earned since Monday (Meadow.players.board) */
  const BOARD_CSS = `.fb-bg{position:fixed;inset:0;background:rgba(58,45,30,.5);z-index:120;display:grid;place-items:center;padding:16px;overflow-y:auto}
  .fb{width:100%;max-width:460px;background:var(--card,#FFFDF6);border:3px solid var(--card-edge,#E5D3B0);border-radius:26px;padding:22px 18px;text-align:center;color:#3E2F27;font-family:Fredoka,system-ui,sans-serif}
  .fb:focus{outline:none}.fb h2{font-size:1.7rem;margin:0 0 4px}.fb p{font-family:var(--font-read,inherit);font-size:1.1rem;margin:0 0 14px;color:#5B473A}
  .fb ol{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:10px}
  .fb li{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:12px;padding:10px 14px;border-radius:16px;background:#fff;border:3px solid var(--card-edge,#E5D3B0);font-size:1.3rem;font-weight:600;text-align:left}
  .fb li.me{border-color:#5FA35A;background:#F1F9EC}.fb li>b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#EDE3CF;font-size:1.25rem}
  .fb li.p1>b{background:#F4C25B}.fb li.p2>b{background:#CFD6DC}.fb li.p3>b{background:#E0A878}.fb li>span{overflow-wrap:anywhere}
  .fb li small{white-space:nowrap;font-size:1.15rem;font-weight:700}.fb li .bone-i{width:1.5em;height:.9em;vertical-align:-.08em;overflow:visible}
  .fb button{min-height:52px;padding:8px 30px;border:0;border-radius:16px;background:#4E8B49;color:#fff;font:700 1.25rem Fredoka,system-ui,sans-serif;box-shadow:0 4px 0 #35632F}`;
  function familyBoard() {
    if (!$('fb-css')) document.head.insertAdjacentHTML('beforeend', `<style id="fb-css">${BOARD_CSS}</style>`);
    const rows = M.players.board(), any = rows.some(r => r.week), bg = document.createElement('div'); bg.className = 'fb-bg';
    bg.innerHTML = `<div class="fb" role="dialog" aria-modal="true" aria-labelledby="fbT" tabindex="-1"><h2 id="fbT">Family leaderboard</h2>
      <p>${any ? 'Bones earned this week. It starts again every Monday!' : 'No bones yet this week. Who will find the first one?'}</p>
      <ol>${rows.map(r => `<li class="${any && r.week ? 'p' + r.place : ''}${r.current ? ' me' : ''}"><b><span class="sr">Place </span>${any && r.week ? r.place : '–'}</b><span>${esc(r.name)}</span><small>${M.ui.boneSVG()} ${r.week}<span class="sr"> ${r.week === 1 ? 'bone' : 'bones'}</span></small></li>`).join('')}</ol>
      <button id="fbClose">Close</button></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); document.removeEventListener('keydown', esck); if ($('phMe')) $('phMe').focus({ preventScroll: true }); }, esck = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esck); bg.onclick = e => { if (e.target === bg || e.target.id === 'fbClose') close(); };
    bg.firstElementChild.focus({ preventScroll: true });
  }
  /* The clubhouse holds the explorer's journal: tap it and Bonnie trots to the door, it swings open, and the journal
     opens (js/proto-journal.js). Closing the journal brings her back to her patch, with her words as they were. */
  let houseTimer = 0;
  function visitHouse(page) {
    if (busy) return; busy = true;
    const bon = $('phBonnie'), d = $('art-door'), t = $('say').textContent, step = [AT.house[0] - 30, AT.house[1] + 22];
    d.classList.add('open'); tone(520, .08, 'triangle', .08); tone(660, .1, 'triangle', .08, .08);
    $('phSay').classList.add('away');
    if (!reduce()) { bon.classList.remove('giggle', 'hop'); void bon.getBoundingClientRect(); bon.classList.add('hop'); bon.style.transform = bonnieAt(step); }
    clearTimeout(houseTimer);
    const back = () => { d.classList.remove('open'); bon.classList.remove('hop'); bon.style.transform = bonnieAt(AT.bonnie); $('phSay').classList.remove('away'); bubble(t); busy = false; };
    if (!window.ProtoJournal) { say(t); bubble(t); houseTimer = setTimeout(back, 2200); return; } // (the journal not loaded: as before)
    houseTimer = setTimeout(() => window.ProtoJournal.open({ onClose: back, page }), reduce() ? 0 : 800);
  }
  function wiggle(cls) {
    const g = $('phBonnie'); if (!g || reduce()) return;
    g.classList.remove('giggle', 'bonnie-spin', 'hop'); void g.getBoundingClientRect(); g.classList.add(cls);
  }
  // index.html's tickle, with the wiggle on the drawn Bonnie
  function tickle(e) {
    if (busy) return;
    const btn = e.currentTarget, egg = M.ui.tickleEgg();
    wiggle(egg ? 'bonnie-spin' : 'giggle');
    if (egg) { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .16, i * .12)); ['bone', 'paw', 'star', 'heart'].forEach((h, i) => setTimeout(() => hearts(btn, h), i * 150)); }
    else { giggle(); hearts(btn); }
    const t = rand(egg ? M.LINES.tickleEgg : M.LINES.tickles).replace('{N}', S.childName);
    $('say').textContent = t; say(t, 1.4);
  }
  // the place lights up, Bonnie trots over and says where you're going, then index.html's goTo opens the page once she has finished
  function go(id, line) {
    if (busy) return; busy = true;
    const p = PLACES[id], bon = $('phBonnie'), art = $('art-' + id);
    art.classList.remove('pressed'); art.classList.add('chosen', 'on');
    $('say').textContent = line;
    $('phSay').classList.add('away'); bubble(line);
    if (reduce()) { bon.style.transform = bonnieAt(p.stand); at = p.stand; goTo(p.href, line); return; }
    bon.classList.add('hop'); bon.style.transform = bonnieAt(p.stand);
    goTo(p.href, line); // speaks now; opens the page when she's quiet (never before .65s, never after 3s)
  }

  /* ---------- fitting into index.html without changing it ---------- */
  function install() {
    document.head.insertAdjacentHTML('beforeend', `<style id="ph-css">${CSS}</style>`);
    const oldRender = window.render;
    window.render = function () { const r = oldRender.apply(this, arguments); draw(); return r; };
    // Bonnie's words change (greet, a tickle, a new name): keep the bubble in step
    new MutationObserver(() => { if (!busy) bubble($('say').textContent); }).observe($('say'), { childList: true, characterData: true, subtree: true });
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); });
    // coming back with the Back button: the page is restored mid-trot, so draw it fresh
    addEventListener('pageshow', e => { if (e.persisted) draw(); });
    draw();
  }

  /* ---------- checks (selftest=1) ---------- */
  async function selftest() {
    const out = [], ok = (name, pass, detail = '') => out.push({ name, pass: !!pass, detail: String(detail) });
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(300);
    const r = el => el.getBoundingClientRect();
    const cross = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    ok('the meadow is showing', !!document.querySelector('.ph-stage'));
    const main = ['phMaths', 'phWords', 'phWalk', 'phShop'].map($);
    ok('the two games, the Walk, the shop and Bonnie are all tappable', main.every(Boolean) && !!$('phBonnieBtn'));
    const targets = [...document.querySelectorAll('.ph-hit, .ph-tag')];
    const small = targets.filter(b => r(b).width < 44 || r(b).height < 44);
    ok('every tap target is at least 44 × 44', !small.length, small.map(b => b.id).join(', '));
    ok('the games, Walk and shop are generous: at least 88 × 88', main.every(b => r(b).width >= 88 && r(b).height >= 88), main.map(b => `${b.id} ${r(b).width.toFixed(0)}×${r(b).height.toFixed(0)}`).join(', '));
    ok('every tap target has a VoiceOver name', targets.every(b => (b.getAttribute('aria-label') || '').length > 4));
    const vis = el => { const b = r(el); return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; };
    const off = main.concat([...document.querySelectorAll('.ph-label, .ph-prog, .ph-tag, #phSay')]).filter(el => !vis(el));
    ok('it all fits on one screen, with no scrolling', !off.length && document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1, off.map(el => el.id || el.textContent).join(', '));
    ok('places do not overlap each other', !main.some((a, i) => main.some((b, j) => j > i && cross(r(a), r(b)))));
    const bar = [...document.querySelectorAll('.ph-tag')].map(r);
    ok('the top buttons cover no place', !main.some(el => bar.some(b => cross(r(el), b))));
    const tiny = [...document.querySelectorAll('.ph-label, .ph-prog span, #phSays, .ph-tag span')].filter(el => parseFloat(getComputedStyle(el).fontSize) < 16);
    ok('words a child reads are 16px or more', !tiny.length, tiny.map(el => el.textContent).join(', '));
    ok('the signs (games, Walk, Shop, the name) are 16px or more', view.k * ART.SIGN >= 15.9, `signs ${(view.k * ART.SIGN).toFixed(1)}px, game signs ${(view.k * ART.GATE_SIGN).toFixed(1)}px`);
    ok("the clubhouse shows the player's name", !S.hasName || $('phName').textContent.includes(S.childName));
    ok('the bones show at the shop', [...document.querySelectorAll('.ph-label')].some(l => l.textContent.trim() === String(S.bones)));
    const progEl = i => $('phProg-' + (i ? 'words' : 'maths'));
    const pgOK = CONFIG.GAMES.every((g, i) => { const p = progress(g); return !p || ([...progEl(i).querySelectorAll('span')].map(s => s.textContent).join(' ') === p.lines.join(' ') && $(i ? 'phWords' : 'phMaths').getAttribute('aria-label').includes(p.say)); });
    ok("each game's stars hang from its gate, and its VoiceOver name says them", pgOK, CONFIG.GAMES.map((g, i) => progEl(i) && progEl(i).textContent.trim()).join(' | '));
    ok("each game's stars sit inside its gate's tap area", ['maths', 'words'].every(id => { const a = r($('phProg-' + id)), b = r($(id === 'maths' ? 'phMaths' : 'phWords')); return a.left >= b.left - 30 && a.right <= b.right + 30 && a.top >= b.top && a.bottom <= b.bottom; }));
    // Bonnie's first-time help: index.html rings its own (hidden) Walk or Bone Shop button; the meadow shows it on the drawing
    { const pairs = [['walkBtn', 'phWalk'], ['shopBig', 'phShop']], shown = pairs.filter(([o]) => $(o).classList.contains('tip-ring'));
      ok('Bonnie\'s first-time help rings the Walk arch or the shop stall, as the game asks', pairs.every(([o, n]) => $(o).classList.contains('tip-ring') === $(n).classList.contains('tip-ring')) && shown.every(([, n]) => getComputedStyle($(n)).outlineStyle === 'solid'),
        shown.length ? shown.map(([, n]) => n).join(', ') + ': ' + $('say').textContent : 'no tip due for this child'); }
    ok("Bonnie's bubble says her words", $('phSays').textContent === $('say').textContent && $('say').textContent.length > 3);
    ok("Bonnie's words sit beside her, pointing at her", talk === 'near', `${talk}: "${$('say').textContent}"`);
    const keep = main.map(el => [el.id, r(el)]).concat([['the name', r($('phName'))], ['Bonnie', r($('phBonnieBtn'))]], [...document.querySelectorAll('.ph-label, .ph-prog, .ph-tag')].map(el => [el.id || el.textContent.trim(), r(el)]));
    const covered = () => keep.filter(([, a]) => cross(a, r($('phSay')))).map(c => c[0]);
    ok("Bonnie's words cover no place, name, tag or Bonnie", !covered().length, covered().join(', '));
    // the longest thing she says here: still readable, and still covering nothing?
    const longest = [...Object.values(LINES).flat(), M.LINES.tipWalk, M.LINES.tipShop].map(fmtN).sort((a, b) => b.length - a.length)[0];
    bubble(longest);
    const longMode = talk, longCovered = covered();
    ok('her longest line is readable and covers nothing', !longCovered.length && vis($('phSay')), `${longMode}, ${longest.length} letters${longCovered.length ? ': covers ' + longCovered.join(', ') : ''}`);
    bubble($('say').textContent);
    ok('the top buttons say what they do', ['phSound', 'phMe', 'phGrown'].every(id => $(id).textContent.trim().length >= 2), ['phSound', 'phMe', 'phGrown'].map(id => $(id).textContent.trim()).join(' · '));
    $('phMe').click(); await wait(50);
    ok("tapping the name offers 'Change name'", !$('phMenu').hidden && $('phMe').getAttribute('aria-expanded') === 'true' && /Change name/.test($('phMenu').textContent) && vis($('phMenu')));
    $('phMe').click(); await wait(50);
    const before = soundOn; $('phSound').click(); await wait(100);
    ok('the sound button works, and says whether it is on', soundOn !== before && $('phSound').textContent.includes(soundOn ? 'Sound on' : 'Sound off'));
    $('phSound').click(); await wait(100);
    $('phMaths').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(30);
    ok('pressing a game gate lights it up and dips it', $('art-maths').classList.contains('on') && $('art-maths').classList.contains('pressed'));
    $('phMaths').dispatchEvent(new PointerEvent('pointerleave', { bubbles: true })); await wait(30);
    ok('…and lets go again', !$('art-maths').classList.contains('pressed'));
    // (measured at rest: the signs sway now and then, and the gate just pressed may still be springing back)
    const still = document.createElement('style'); still.textContent = '#art-maths,#art-maths *,#art-words,#art-words *{animation:none!important;transition:none!important}';
    document.head.appendChild(still); void document.body.offsetHeight;
    ok('the whole gateway is tappable: sign, medallion, posts and the sunlight', ['maths', 'words'].every(id => { const a = r($('art-' + id)), b = r($(id === 'maths' ? 'phMaths' : 'phWords')); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }));
    still.remove();
    ok('the Walk arch and shop stall are inside their tap areas', ['walk', 'shop'].every(id => { const a = r($('art-' + id)), b = r($(id === 'walk' ? 'phWalk' : 'phShop')); return a.left >= b.left - 6 && a.right <= b.right + 6 && a.top >= b.top - 6 && a.bottom <= b.bottom + 6; }));
    // the clubhouse: Bonnie trots to the door and the journal opens; closing it brings her back
    const said = $('say').textContent; $('phHouse').click(); await wait(100);
    ok('tapping the clubhouse opens its door, and Bonnie trots over', $('art-door').classList.contains('open'));
    await wait(1200);
    const pj = document.getElementById('pj');
    ok("…then the explorer's journal opens", !window.ProtoJournal || (pj && !pj.hidden));
    if (window.ProtoJournal) window.ProtoJournal.close(); await wait(100);
    ok('…and closing it shuts the door, with Bonnie back by her words', !$('art-door').classList.contains('open') && !busy && $('phSay').classList.contains('near') && $('phSays').textContent === said);
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, anim = sel => getComputedStyle(document.querySelector(sel)).animationName;
    ok(rm ? 'Reduce Motion: nothing sways, blinks or wags' : 'Bonnie blinks and wags; the game signs sway now and then',
      rm ? ['#art-maths .sign', '#phBonnie .eyes', '#phBonnie .tail'].every(s => anim(s) === 'none' || parseFloat(getComputedStyle(document.querySelector(s)).animationDuration) < .01)
         : anim('#phBonnie .eyes') === 'blink' && anim('#phBonnie .tail') === 'wag' && anim('#art-maths .sign') === 'phSway', rm ? 'reduce' : 'motion');
    const t0 = performance.now(); draw(); const ms = performance.now() - t0;
    ok('drawing is quick and modest (for the 2018 iPad)', ms < 300 && document.querySelectorAll('.ph-stage svg *').length < 4000, `${document.querySelectorAll('.ph-stage svg *').length} SVG elements, drawn in ${ms.toFixed(0)} ms`);
    const pre = document.createElement('pre'); pre.id = 'selftest';
    pre.style.cssText = 'position:fixed;z-index:99;left:0;right:0;bottom:0;max-height:60vh;overflow:auto;margin:0;background:#fff;font:12px monospace';
    pre.textContent = JSON.stringify({ size: [innerWidth, innerHeight], k: +view.k.toFixed(2), passed: out.filter(x => x.pass).length, of: out.length, results: out }, null, 1);
    document.body.appendChild(pre);
  }

  window.ProtoHub = { draw, PLACES, selftest, bubble };
  install();
  if (Q.get('selftest')) selftest();
})();
