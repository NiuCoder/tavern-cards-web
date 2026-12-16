/**
 * 炉石酒馆：新手引导
 * 仅使用 localStorage 键 hs_tavern_guide_v1 记录是否完成/跳过。
 * 不读写 hs_tavern_wins / hs_tavern_decks_v2，不修改 Game 状态。
 */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'hs_tavern_guide_v1';

  var STEPS = [
    {
      id: 'goal',
      title: '胜利目标',
      spotlight: null,
      body: '把对方英雄的生命降到 0，你就赢了；如果双方同时倒下，则是平局。\n标准对局中，双方初始均为 30 点生命。'
    },
    {
      id: 'setup',
      title: '选职业、默认套牌和难度',
      spotlight: 'btn-new-game',
      body: '首次进入默认使用奥术法师（大法师艾琳）、标准酒馆难度、先手，并自带 22 张推荐套牌，不必先去「组牌工坊」。\n点顶栏「换职/新局」可随时切换三位英雄与模式：\n• 大法师艾琳（奥术法师）：2 费「火焰冲击」，对任意目标造成 1 点伤害。\n• 圣光统帅洛萨（圣殿骑士）：2 费「白银援军」，召唤 1/1 白银之手新兵。\n• 荒野游侠雷恩（丛林猎手）：2 费「稳固射击」，对敌方英雄造成 2 点伤害。\n难度支持「标准酒馆」「英雄黑龙」与「地下城闯关」（具体规则见模式选择页）。先手抽 3 张，后手抽 4 张并在确认后获得 0 费「幸运币」；无论先后手，换完牌后都由你先行动。'
    },
    {
      id: 'mulligan',
      title: '起手换牌',
      spotlight: null,
      body: '对局开始时会进入「起手换牌阶段」。点击不想留的牌会盖上「待替换」印章，再点一次即可保留。\n选好后点击底部「替换已选 N 张并开局」（或直接点「保留全部并开局」），被标记的牌会洗回牌库并补抽等量新牌。确认后再抽 1 张牌，第 1 回合拥有 1 点法力。'
    },
    {
      id: 'mana',
      title: '法力、可打出的手牌和目标',
      spotlight: 'player-hand-row',
      body: '你的回合开始时，法力上限加 1（最多 10 点）并回满。费用足够、当前可打出的手牌会带绿色光晕。\n点击发光手牌：若需要目标，战场中央会出现提示，再点高亮的随从或英雄；可点「取消」或按 Esc 取消。无需目标的牌，再点一次卡牌或点击战场中央提示即可打出。场上最多 7 个随从。'
    },
    {
      id: 'minions',
      title: '随从攻击、召唤等待和嘲讽',
      spotlight: 'player-board-row',
      body: '普通随从登场当回合不能攻击，需等下回合。带「冲锋」可直接攻击随从或英雄；带「突袭」当回合只能攻击敌方随从。\n敌方有「嘲讽」随从时必须优先攻击它。攻击时先点己方发光随从，再点高亮目标。'
    },
    {
      id: 'hero',
      title: '英雄技能和武器',
      spotlight: 'btn-hero-power',
      body: '英雄技能默认每回合可用 1 次（通常 2 费），按钮在己方英雄旁。艾琳的「火焰冲击」需先点技能再选目标；洛萨与雷恩的技能点击即生效。\n装备武器后，点击己方英雄再点目标即可攻击；每次攻击消耗 1 点耐久，带「风怒」的武器每回合可攻击两次。'
    },
    {
      id: 'endturn',
      title: '结束回合',
      spotlight: 'btn-end-turn',
      body: '本回合出牌与攻击完成后，点棋盘右侧「结束回合」交给对手。若已无可执行操作，按钮会亮起绿光提醒。\n对手行动结束后回到你的回合，法力再加 1 点。随时可在顶栏点「引导」重看本教程。'
    }
  ];

  var STEPS_EN = [
    {
      id: 'goal',
      title: 'How to Win',
      spotlight: null,
      body: 'Reduce the enemy hero to 0 Health to win. If both heroes fall at once, the match ends in a draw.\nIn a standard match, both heroes start with 30 Health.'
    },
    {
      id: 'setup',
      title: 'Heroes, Starter Decks & Modes',
      spotlight: 'btn-new-game',
      body: 'Your first match starts right away as Arcane Mage (Archmage Eileen) on Standard Tavern difficulty going first, using a ready-made 22-card deck — no Deck Builder needed first.\nOpen "New Game" in the top bar anytime to switch hero or mode:\n• Archmage Eileen (Mage): 2-Mana Fireblast deals 1 damage to any target.\n• Marshal Lothar (Paladin): 2-Mana Reinforce summons a 1/1 Recruit.\n• Ranger Wren (Hunter): 2-Mana Steady Shot deals 2 damage to the enemy hero.\nChoose Standard Tavern, Heroic Dragon, or Dungeon Run (details in New Game). Going first draws 3 cards; going second draws 4 plus a 0-Mana Lucky Coin. You always act first after mulligan.'
    },
    {
      id: 'mulligan',
      title: 'Opening Mulligan',
      spotlight: null,
      body: 'Each match begins with the Mulligan phase. Tap any card you want to redraw to stamp it "WILL REPLACE"; tap again to keep it.\nClick the bottom confirm button ("Replace N & Start" or "Keep All & Start") to shuffle marked cards back and draw replacements. You then draw 1 card and start Turn 1 with 1 Mana.'
    },
    {
      id: 'mana',
      title: 'Mana, Playable Cards & Targets',
      spotlight: 'player-hand-row',
      body: 'Each turn, your max Mana grows by 1 (up to 10) and refills. Cards you can play right now glow green.\nTap a glowing card: if it needs a target, follow the center prompt and click a highlighted character (or click Cancel / press Esc). Otherwise tap the card again or the board prompt to play it. Max 7 minions on board.'
    },
    {
      id: 'minions',
      title: 'Minion Combat & Taunt',
      spotlight: 'player-board-row',
      body: 'Regular minions wait one turn before attacking. Charge minions can attack anything immediately; Rush minions can only attack enemy minions on their first turn.\nIf the enemy has a Taunt minion, you must attack it first. Click your glowing minion, then click a highlighted target.'
    },
    {
      id: 'hero',
      title: 'Hero Power & Weapons',
      spotlight: 'btn-hero-power',
      body: 'Your Hero Power can be used once per turn (usually 2 Mana) next to your hero portrait. Eileen chooses a target; Lothar and Wren trigger right away.\nWith a weapon equipped, click your hero and then a target to strike. Each swing uses 1 Durability; Windfury weapons can attack twice per turn.'
    },
    {
      id: 'endturn',
      title: 'End Turn',
      spotlight: 'btn-end-turn',
      body: 'When you finish your plays and attacks, click "End Turn" on the right side of the board. When no actions remain, the button glows green.\nAfter the opponent finishes, your next turn begins with +1 Mana. Click "Guide" in the top bar anytime to reopen this walkthrough.'
    }
  ];

  var UI_TEXT = {
    zh: {
      step: function (i, n) { return '第 ' + i + ' / ' + n + ' 步'; },
      collapsed: function (i, n) { return '引导 ' + i + '/' + n + ' · 展开'; },
      collapse: '收起',
      skip: '跳过',
      prev: '上一步',
      next: '下一步',
      done: '完成'
    },
    en: {
      step: function (i, n) { return 'Step ' + i + ' / ' + n; },
      collapsed: function (i, n) { return 'Guide ' + i + '/' + n + ' · Show'; },
      collapse: 'Hide',
      skip: 'Skip',
      prev: 'Back',
      next: 'Next',
      done: 'Done'
    }
  };

  var state = {
    index: 0,
    open: false,
    collapsed: false,
    lang: 'zh',
    dismissedThisSession: false,
    bound: false,
    initialized: false
  };

  function getSteps() {
    return state.lang === 'en' ? STEPS_EN : STEPS;
  }

  function getUi() {
    return UI_TEXT[state.lang] || UI_TEXT.zh;
  }

  function storageAvailable() {
    try {
      var probe = '__tcw_guide_probe__';
      root.localStorage.setItem(probe, '1');
      root.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  function readDone() {
    try {
      return root.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function writeDone() {
    state.dismissedThisSession = true;
    try {
      root.localStorage.setItem(STORAGE_KEY, '1');
      return true;
    } catch (err) {
      return false;
    }
  }

  function el(id) {
    var doc = root.document;
    return doc && doc.getElementById ? doc.getElementById(id) : null;
  }

  function setHidden(node, hidden) {
    if (!node) return;
    if (hidden) {
      node.classList.add('hidden');
      node.setAttribute('hidden', '');
    } else {
      node.classList.remove('hidden');
      node.removeAttribute('hidden');
    }
  }

  function syncBodyClasses() {
    var doc = root.document;
    if (!doc || !doc.body || !doc.body.classList) return;
    doc.body.classList.toggle('tutorial-open', Boolean(state.open));
    doc.body.classList.toggle('tutorial-collapsed', Boolean(state.open && state.collapsed));
  }

  function isPanelOpen() {
    var panel = el('tutorial-panel');
    if (!panel) return state.open;
    return !panel.classList.contains('hidden') && !panel.hasAttribute('hidden') && state.open;
  }

  function render() {
    var panel = el('tutorial-panel');
    if (!panel) return;

    var steps = getSteps();
    var ui = getUi();
    var step = steps[state.index] || steps[0];
    var title = el('tutorial-title');
    var body = el('tutorial-body');
    var indicator = el('tutorial-step-indicator');
    var prev = el('btn-tutorial-prev');
    var next = el('btn-tutorial-next');
    var skipBtn = el('btn-tutorial-skip');
    var collapseBtn = el('btn-tutorial-collapse');
    var collapsedLabel = el('tutorial-collapsed-label');

    if (title) title.textContent = step.title;
    if (body) {
      body.textContent = '';
      var lines = step.body.split('\n').filter(function (l) { return l.trim().length > 0; });
      lines.forEach(function (line) {
        var p = root.document.createElement('p');
        p.appendChild(root.document.createTextNode(line));
        body.appendChild(p);
      });
      body.scrollTop = 0;
    }
    if (indicator) indicator.textContent = ui.step(state.index + 1, steps.length);
    if (collapsedLabel) collapsedLabel.textContent = ui.collapsed(state.index + 1, steps.length);
    if (skipBtn) skipBtn.textContent = ui.skip;
    if (collapseBtn) collapseBtn.textContent = ui.collapse;

    if (prev) {
      prev.textContent = ui.prev;
      prev.disabled = state.index <= 0;
      prev.setAttribute('aria-disabled', prev.disabled ? 'true' : 'false');
    }
    if (next) {
      var last = state.index >= steps.length - 1;
      next.textContent = last ? ui.done : ui.next;
      next.setAttribute('data-action', last ? 'complete' : 'next');
    }

    panel.classList.toggle('is-collapsed', Boolean(state.collapsed));
    setHidden(panel, !state.open);
    panel.setAttribute('aria-hidden', state.open ? 'false' : 'true');
    syncBodyClasses();
    updateSpotlight(state.open && !state.collapsed ? step.spotlight : null);
  }

  function ensureSpotlight() {
    var doc = root.document;
    if (!doc || !doc.body) return null;
    var spot = el('tutorial-spotlight');
    if (spot) return spot;
    spot = doc.createElement('div');
    spot.id = 'tutorial-spotlight';
    spot.className = 'tutorial-spotlight hidden';
    spot.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(spot);
    return spot;
  }

  function updateSpotlight(targetId) {
    var spot = ensureSpotlight();
    var panel = el('tutorial-panel');
    if (panel) panel.classList.remove('anchor-bottom');
    if (!spot) return;
    if (!targetId) {
      setHidden(spot, true);
      return;
    }
    var target = el(targetId);
    if (!target) {
      setHidden(spot, true);
      return;
    }
    var rect;
    try {
      rect = target.getBoundingClientRect();
    } catch (err) {
      setHidden(spot, true);
      return;
    }
    if (!rect || rect.width < 4 || rect.height < 4) {
      setHidden(spot, true);
      return;
    }
    var pad = 6;
    spot.style.top = Math.max(0, rect.top - pad) + 'px';
    spot.style.left = Math.max(0, rect.left - pad) + 'px';
    spot.style.width = (rect.width + pad * 2) + 'px';
    spot.style.height = (rect.height + pad * 2) + 'px';
    setHidden(spot, false);

    // 若高亮目标在屏幕上半区且非换牌并排模式，把引导卡移到底部以免遮挡目标
    var vh = root.innerHeight || 0;
    var doc = root.document;
    var mulliganOpen = doc && doc.body && doc.body.classList && doc.body.classList.contains('mulligan-open');
    if (panel && vh > 0 && !mulliganOpen && rect.top < vh * 0.4) {
      panel.classList.add('anchor-bottom');
    }
  }

  function open(opts) {
    opts = opts || {};
    var steps = getSteps();
    state.index = typeof opts.index === 'number' ? Math.max(0, Math.min(steps.length - 1, opts.index)) : 0;
    state.open = true;
    state.collapsed = false;
    render();
    var nextBtn = el('btn-tutorial-next');
    if (nextBtn && typeof nextBtn.focus === 'function' && !opts.skipFocus) {
      try { nextBtn.focus(); } catch (err) {}
    }
  }

  function close() {
    state.open = false;
    state.collapsed = false;
    render();
  }

  function setCollapsed(flag) {
    if (!state.open) return;
    state.collapsed = Boolean(flag);
    render();
  }

  function setLanguage(lang) {
    state.lang = lang === 'en' ? 'en' : 'zh';
    render();
  }

  function next() {
    if (!state.open) return;
    if (state.index >= getSteps().length - 1) {
      complete();
      return;
    }
    state.index += 1;
    render();
  }

  function prev() {
    if (!state.open) return;
    if (state.index <= 0) return;
    state.index -= 1;
    render();
  }

  function skip() {
    writeDone();
    close();
  }

  function complete() {
    writeDone();
    close();
  }

  function shouldAutoOpen() {
    if (state.dismissedThisSession) return false;
    return !readDone();
  }

  function onResize() {
    if (state.open && !state.collapsed) {
      var step = getSteps()[state.index];
      updateSpotlight(step && step.spotlight);
    }
  }

  function bind() {
    if (state.bound) return;
    state.bound = true;

    var openBtn = el('btn-tutorial');
    var skipBtn = el('btn-tutorial-skip');
    var prevBtn = el('btn-tutorial-prev');
    var nextBtn = el('btn-tutorial-next');
    var collapseBtn = el('btn-tutorial-collapse');
    var expandBtn = el('btn-tutorial-expand');
    var panel = el('tutorial-panel');

    if (openBtn) {
      openBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        open({ fromUser: true });
      });
    }
    if (skipBtn) {
      skipBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        skip();
      });
    }
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        setCollapsed(true);
      });
    }
    if (expandBtn) {
      expandBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        setCollapsed(false);
      });
    }
    if (prevBtn) {
      prevBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        prev();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        next();
      });
    }
    if (panel) {
      panel.addEventListener('keydown', function (ev) {
        if (!ev || !state.open || state.collapsed) return;
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          next();
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          prev();
        }
      });
    }

    if (root.addEventListener) {
      root.addEventListener('resize', onResize);
    }
  }

  function init(opts) {
    opts = opts || {};
    bind();
    if (!state.initialized) {
      state.initialized = true;
      if (opts.forceOpen || shouldAutoOpen()) {
        open({ skipFocus: !!opts.skipFocus, index: 0 });
      } else {
        state.open = false;
        render();
      }
    } else if (opts.forceOpen) {
      open({ skipFocus: !!opts.skipFocus, index: 0 });
    }
    return TutorialGuide;
  }

  function resetForTests() {
    state.index = 0;
    state.open = false;
    state.collapsed = false;
    state.lang = 'zh';
    state.dismissedThisSession = false;
    state.initialized = false;
    syncBodyClasses();
  }

  var TutorialGuide = {
    STORAGE_KEY: STORAGE_KEY,
    STEPS: STEPS,
    STEPS_EN: STEPS_EN,
    init: init,
    open: open,
    close: close,
    setCollapsed: setCollapsed,
    setLanguage: setLanguage,
    next: next,
    prev: prev,
    skip: skip,
    complete: complete,
    isOpen: isPanelOpen,
    isCollapsed: function () { return state.open && state.collapsed; },
    isComplete: function () {
      return state.dismissedThisSession || readDone();
    },
    storageAvailable: storageAvailable,
    readDone: readDone,
    getIndex: function () { return state.index; },
    resetForTests: resetForTests,
    _state: state
  };

  root.TutorialGuide = TutorialGuide;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TutorialGuide;
  }

  if (root.document && root.document.addEventListener) {
    root.document.addEventListener('DOMContentLoaded', function () {
      bind();
    });
    if (root.addEventListener) {
      root.addEventListener('load', function () {
        init({ skipFocus: true });
      });
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
