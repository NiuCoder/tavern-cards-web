// =========================================================================
    // 1. Web Audio API 炉石风味合成音效引擎代理（委托给 window.TavernAudio）
    // =========================================================================
    const SoundFX = (() => {
      function call(method, ...args) {
        const api = typeof window !== 'undefined' ? window.TavernAudio : null;
        if (api && typeof api[method] === 'function') {
          return api[method](...args);
        }
        return undefined;
      }

      return {
        toggleMute() {
          const res = call('toggleMute');
          return typeof res === 'boolean' ? res : false;
        },
        cardDraw() { call('cardDraw'); },
        manaGem() { call('manaGem'); },
        secretPlay() { call('secretPlay'); },
        secretTrigger() { call('secretTrigger'); },
        discoverOpen() { call('discoverOpen'); },
        summon(isLegendary = false) { call('summon', isLegendary); },
        attackHit(heavy = false) { call('attackHit', heavy); },
        spellFire() { call('spellFire'); },
        spellFrost() { call('spellFrost'); },
        heal() { call('heal'); },
        shieldBreak() { call('shieldBreak'); },
        errorWarn() { call('errorWarn'); },
        turnStart() { call('turnStart'); },
        victory() { call('victory'); },
        defeat() { call('defeat'); },
        cardHover() { call('cardHover'); },
        weaponEquip() { call('weaponEquip'); },
        minionDeath() { call('minionDeath'); },
        poisonTrigger() { call('poisonTrigger'); },
        turnBanner(isPlayer = true) { call('turnBanner', isPlayer); },
        aiReveal() { call('aiReveal'); }
      };
    })();

    // =========================================================================
    // 2. HTML5 Canvas 粒子、环境微粒、冲击波与贝塞尔瞄准线引擎
    // =========================================================================
    const FXEngine = (() => {
      const canvas = document.getElementById('fx-canvas');
      const ctx = canvas.getContext('2d');
      let particles = [];
      let projectiles = [];
      let shockwaves = [];
      let ambientEmbers = [];
      let aimLine = null;
      let rafId = null;
      let started = false;

      const EMBER_PALETTES = {
        standard: ['#fbbf24', '#f59e0b', '#fde68a'],
        heroic: ['#f87171', '#ef4444', '#fb923c'],
        'dungeon-0': ['#34d399', '#10b981', '#a3e635'],
        'dungeon-1': ['#38bdf8', '#7dd3fc', '#bae6fd'],
        'dungeon-2': ['#f97316', '#ef4444', '#facc15']
      };

      function getEmberPalette() {
        const theme = (document.body && document.body.dataset && document.body.dataset.boardTheme) || 'standard';
        return EMBER_PALETTES[theme] || EMBER_PALETTES.standard;
      }

      function initEmbers() {
        const w = canvas.width || window.innerWidth;
        const h = canvas.height || window.innerHeight;
        const palette = getEmberPalette();
        ambientEmbers = [];
        for (let i = 0; i < 18; i++) {
          ambientEmbers.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.32,
            vy: -0.25 - Math.random() * 0.45,
            radius: 1.2 + Math.random() * 2.1,
            alpha: 0.16 + Math.random() * 0.28,
            phase: Math.random() * Math.PI * 2,
            color: palette[i % palette.length]
          });
        }
      }

      function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        if (ambientEmbers.length === 0) initEmbers();
      }

      function spawnBurst(x, y, color = '#f59e0b', count = 22, speed = 5.5) {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
          const vel = (0.35 + Math.random() * 0.85) * speed;
          particles.push({
            x, y,
            vx: Math.cos(angle) * vel,
            vy: Math.sin(angle) * vel - 0.8,
            radius: 2.5 + Math.random() * 4.5,
            alpha: 1,
            decay: 0.022 + Math.random() * 0.02,
            color
          });
        }
      }

      function spawnShockwave(x, y, color = '#fbbf24', maxRadius = 64) {
        shockwaves.push({
          x, y,
          radius: 8,
          maxRadius,
          alpha: 0.9,
          color
        });
      }

      function spawnLegendaryEntrance(x, y) {
        spawnShockwave(x, y, '#fbbf24', 88);
        spawnShockwave(x, y, '#fef08a', 56);
        spawnBurst(x, y, '#fbbf24', 36, 7.2);
        spawnBurst(x, y, '#fef08a', 18, 4.6);
      }

      function spawnElementBurst(x, y, element = 'fire') {
        if (element === 'frost') {
          spawnShockwave(x, y, '#38bdf8', 52);
          spawnBurst(x, y, '#38bdf8', 22, 5.2);
          spawnBurst(x, y, '#e0f2fe', 12, 3.6);
        } else if (element === 'shield') {
          spawnShockwave(x, y, '#fde047', 48);
          spawnBurst(x, y, '#fde047', 20, 5.4);
          spawnBurst(x, y, '#ffffff', 10, 3.5);
        } else if (element === 'poison') {
          spawnShockwave(x, y, '#84cc16', 46);
          spawnBurst(x, y, '#84cc16', 20, 4.8);
          spawnBurst(x, y, '#4ade80', 10, 3.2);
        } else if (element === 'heal') {
          for (let i = 0; i < 16; i++) {
            particles.push({
              x: x + (Math.random() - 0.5) * 34,
              y: y + (Math.random() - 0.5) * 20,
              vx: (Math.random() - 0.5) * 1.4,
              vy: -1.6 - Math.random() * 2.4,
              radius: 2.2 + Math.random() * 3.4,
              alpha: 0.95,
              decay: 0.02 + Math.random() * 0.015,
              color: i % 3 === 0 ? '#fef08a' : '#4ade80'
            });
          }
        } else {
          spawnShockwave(x, y, '#f97316', 54);
          spawnBurst(x, y, '#f97316', 24, 5.8);
          spawnBurst(x, y, '#fde047', 12, 4.0);
        }
      }

      function shootProjectile(x1, y1, x2, y2, color = '#fb923c', durationMs = 280, onArrive = null) {
        projectiles.push({
          x1, y1, x2, y2,
          color,
          start: performance.now(),
          duration: durationMs,
          onArrive
        });
      }

      function setAimLine(line) {
        aimLine = line;
      }

      function drawArrowHead(x, y, angle, color) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();
      }

      function tick(now) {
        if (document.hidden) {
          rafId = null;
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const palette = getEmberPalette();
        for (let i = 0; i < ambientEmbers.length; i++) {
          const em = ambientEmbers[i];
          em.phase += 0.025;
          em.x += em.vx + Math.sin(em.phase) * 0.22;
          em.y += em.vy;
          if (em.y < -12) {
            em.y = canvas.height + 10;
            em.x = Math.random() * canvas.width;
            em.color = palette[i % palette.length];
          }
          if (em.x < -12) em.x = canvas.width + 10;
          if (em.x > canvas.width + 12) em.x = -10;

          ctx.save();
          ctx.globalAlpha = em.alpha * (0.7 + 0.3 * Math.sin(em.phase * 1.4));
          ctx.beginPath();
          ctx.arc(em.x, em.y, em.radius, 0, Math.PI * 2);
          ctx.fillStyle = em.color;
          ctx.shadowColor = em.color;
          ctx.shadowBlur = 6;
          ctx.fill();
          ctx.restore();
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.radius += (sw.maxRadius - sw.radius) * 0.18 + 1.8;
          sw.alpha -= 0.042;
          if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
            shockwaves.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, sw.alpha);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.lineWidth = Math.max(1.2, 4.5 * sw.alpha);
          ctx.strokeStyle = sw.color;
          ctx.shadowColor = sw.color;
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.restore();
        }

        if (aimLine) {
          const { x1, y1, x2, y2, color } = aimLine;
          const cx = (x1 + x2) / 2;
          const cy = Math.min(y1, y2) - Math.min(90, Math.hypot(x2 - x1, y2 - y1) * 0.25);

          ctx.save();
          ctx.beginPath();
          ctx.setLineDash([11, 7]);
          ctx.lineDashOffset = -(now * 0.065);
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(cx, cy, x2, y2);
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = color || '#ef4444';
          ctx.shadowColor = color || '#ef4444';
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.restore();

          const angle = Math.atan2(y2 - cy, x2 - cx);
          drawArrowHead(x2, y2, angle, color || '#ef4444');

          ctx.save();
          ctx.beginPath();
          ctx.arc(x2, y2, 18, 0, Math.PI * 2);
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = color || '#ef4444';
          ctx.stroke();
          ctx.restore();
        }

        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          const t = Math.min(1, (now - p.start) / p.duration);
          const ease = 1 - Math.pow(1 - t, 2);
          const curX = p.x1 + (p.x2 - p.x1) * ease;
          const curY = p.y1 + (p.y2 - p.y1) * ease - Math.sin(t * Math.PI) * 36;

          particles.push({
            x: curX + (Math.random() - 0.5) * 6,
            y: curY + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 1.2,
            vy: (Math.random() - 0.5) * 1.2,
            radius: 4 + Math.random() * 4,
            alpha: 0.85,
            decay: 0.06,
            color: p.color
          });

          ctx.save();
          ctx.beginPath();
          ctx.arc(curX, curY, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 18;
          ctx.fill();
          ctx.restore();

          if (t >= 1) {
            spawnBurst(p.x2, p.y2, p.color, 24, 6);
            if (typeof p.onArrive === 'function') p.onArrive();
            projectiles.splice(i, 1);
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.09;
          pt.alpha -= pt.decay;
          if (pt.alpha <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.alpha);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
          ctx.fillStyle = pt.color;
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.restore();
        }

        rafId = requestAnimationFrame(tick);
      }

      function start() {
        started = true;
        resize();
        if (rafId) cancelAnimationFrame(rafId);
        if (!document.hidden) rafId = requestAnimationFrame(tick);
      }

      document.addEventListener('visibilitychange', () => {
        if (!started) return;
        if (document.hidden) {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        } else if (!rafId) {
          rafId = requestAnimationFrame(tick);
        }
      });

      return {
        resize,
        start,
        spawnBurst,
        spawnShockwave,
        spawnLegendaryEntrance,
        spawnElementBurst,
        shootProjectile,
        setAimLine
      };
    })();

    // =========================================================================
    // 3. 英雄肖像、地下城首领、被动宝藏与多图层 SVG 卡牌原画系统
    // =========================================================================
    const PORTRAITS = {
      mage: "assets/art/portraits/mage.257dea512b.webp",
      paladin: "assets/art/portraits/paladin.3c43230cfb.webp",
      hunter: "assets/art/portraits/hunter.3995c2be61.webp",
      lich: "assets/art/portraits/lich.35349d0be8.webp",
      dragon: "assets/art/portraits/dragon.5d6734b9f7.webp"
    };

    const CARD_ARTS = {
      coin: "assets/art/cards/coin.3f3bc5c141.webp",
      arcane_missiles: "assets/art/cards/arcane_missiles.5461880dde.webp",
      elven_archer: "assets/art/cards/elven_archer.9c4c0ce935.webp",
      argent_squire: "assets/art/cards/argent_squire.45097e5a81.webp",
      goldshire_footman: "assets/art/cards/goldshire_footman.7c0bafdb6e.webp",
      mana_wyrm: "assets/art/cards/mana_wyrm.0e6a742a22.webp",
      primordial_glyph: "assets/art/cards/primordial_glyph.e86a527ace.webp",
      explosive_trap: "assets/art/cards/explosive_trap.6f5ec7f1be.webp",
      frostbolt: "assets/art/cards/frostbolt.cf862d0985.webp",
      loot_hoarder: "assets/art/cards/loot_hoarder.b5de8c5c7a.webp",
      kobold_geomancer: "assets/art/cards/kobold_geomancer.350c5bcc85.webp",
      explosive_sheep: "assets/art/cards/explosive_sheep.1b29fd44f7.webp",
      stonehill_defender: "assets/art/cards/stonehill_defender.2676e71315.webp",
      emperor_cobra: "assets/art/cards/emperor_cobra.2fb2a33434.webp",
      acolyte_of_pain: "assets/art/cards/acolyte_of_pain.6f7016313f.webp",
      mirror_entity: "assets/art/cards/mirror_entity.ff8d7e37d0.webp",
      ice_barrier: "assets/art/cards/ice_barrier.18923edaa1.webp",
      fiery_war_axe: "assets/art/cards/fiery_war_axe.269c938921.webp",
      arcane_intellect: "assets/art/cards/arcane_intellect.85f250910c.webp",
      harvest_golem: "assets/art/cards/harvest_golem.69124e7de7.webp",
      shattered_sun: "assets/art/cards/shattered_sun.59f80c2d68.webp",
      wolfrider: "assets/art/cards/wolfrider.299aa3f7dd.webp",
      astral_mystic: "assets/art/cards/astral_mystic.28ff4f9eea.webp",
      fireball: "assets/art/cards/fireball.f3d17ae02e.webp",
      polymorph: "assets/art/cards/polymorph.20212d6b4c.webp",
      senjin_shieldmasta: "assets/art/cards/senjin_shieldmasta.da9a8303bc.webp",
      truesilver_champion: "assets/art/cards/truesilver_champion.32a115830b.webp",
      spellbreaker: "assets/art/cards/spellbreaker.2af743db75.webp",
      holy_nova: "assets/art/cards/holy_nova.b45279ab30.webp",
      doomhammer: "assets/art/cards/doomhammer.033da8f912.webp",
      zilliax: "assets/art/cards/zilliax.225791c318.webp",
      azure_drake: "assets/art/cards/azure_drake.243c2f8044.webp",
      sludge_belcher: "assets/art/cards/sludge_belcher.7b35a743c1.webp",
      argent_commander: "assets/art/cards/argent_commander.f921346b66.webp",
      siphon_soul: "assets/art/cards/siphon_soul.e788e34cdc.webp",
      flamestrike: "assets/art/cards/flamestrike.284770d692.webp",
      dr_boom: "assets/art/cards/dr_boom.3e33db94c0.webp",
      lich_king: "assets/art/cards/lich_king.dfe4f5dc0f.webp",
      ragnaros: "assets/art/cards/ragnaros.0bd4f0b7d0.webp",
      dk_death_coil: "assets/art/cards/dk_death_coil.b9f69edbe1.webp",
      dk_army_buff: "assets/art/cards/dk_army_buff.06fdb6bf1e.webp",
      dk_frostmourne: "assets/art/cards/dk_frostmourne.d4ba948aa8.webp",
      silver_recruit: "assets/art/cards/silver_recruit.6e2b042e42.webp",
      damaged_golem: "assets/art/cards/damaged_golem.3bd3ca8997.webp",
      slime_taunt: "assets/art/cards/slime_taunt.c2838a6c55.webp",
      sheep_token: "assets/art/cards/sheep_token.3a35f87a54.webp",
      boom_bot: "assets/art/cards/boom_bot.55ecfbe10f.webp"
    };

    const HERO_CLASSES = {
      mage: {
        id: 'mage',
        name: '大法师艾琳',
        title: '奥术法师',
        portrait: PORTRAITS.mage,
        pillColor: 'bg-blue-950/90 border-blue-400 text-blue-200',
        auraStyle: '',
        skillName: '火焰冲击',
        skillIcon: '🔥',
        skillCost: 2,
        skillNeedsTarget: true,
        skillDesc: '英雄技能：对任意目标造成 1 点伤害。'
      },
      paladin: {
        id: 'paladin',
        name: '圣光统帅洛萨',
        title: '圣殿骑士',
        portrait: PORTRAITS.paladin,
        pillColor: 'bg-amber-950/90 border-amber-400 text-amber-200',
        auraStyle: 'inset 0 0 16px rgba(250, 204, 21, 0.38)',
        skillName: '白银援军',
        skillIcon: '🛡️',
        skillCost: 2,
        skillNeedsTarget: false,
        skillDesc: '英雄技能：召唤一个 1/1 的白银之手新兵。'
      },
      hunter: {
        id: 'hunter',
        name: '荒野游侠雷恩',
        title: '丛林猎手',
        portrait: PORTRAITS.hunter,
        pillColor: 'bg-emerald-950/90 border-emerald-400 text-emerald-200',
        auraStyle: 'inset 0 0 16px rgba(34, 197, 94, 0.35)',
        skillName: '稳固射击',
        skillIcon: '🏹',
        skillCost: 2,
        skillNeedsTarget: false,
        skillDesc: '英雄技能：对敌方英雄造成 2 点伤害。'
      }
    };

    const DUNGEON_BOSSES = [
      {
        stage: 1,
        name: '暗影游侠·希尔瓦',
        portrait: PORTRAITS.hunter,
        hp: 26,
        armor: 2,
        skillIcon: '🏹',
        skillTitle: '暗影冷箭（2费：对敌方英雄造成 2 点伤害）',
        mode: 'hunter'
      },
      {
        stage: 2,
        name: '冰冠女巫·辛达苟萨',
        portrait: PORTRAITS.lich,
        hp: 35,
        armor: 5,
        skillIcon: '❄️',
        skillTitle: '凛冬吐息（2费：随机冻结一个敌人并造成 1 点伤害）',
        mode: 'frost'
      },
      {
        stage: 3,
        name: '黑曜龙王·奈法利斯',
        portrait: PORTRAITS.dragon,
        hp: 45,
        armor: 8,
        skillIcon: '🔥',
        skillTitle: '灭世龙息（2费：随机对敌人造成 2 点伤害并获得 2 点护甲）',
        mode: 'dragon'
      }
    ];

    const PASSIVE_TREASURES = [
      {
        id: 'orb_of_khadgar',
        name: '卡德加的占卜宝珠',
        icon: '🔮',
        desc: '被动宝藏：你的所有法术牌法力值消耗减少 (1) 点。'
      },
      {
        id: 'silver_horn',
        name: '白银远征军号角',
        icon: '📯',
        desc: '被动宝藏：每当你召唤一个随从，使其永久获得 +1/+1。'
      },
      {
        id: 'tree_of_life',
        name: '世界之树嫩枝',
        icon: '🌿',
        desc: '被动宝藏：英雄最大生命值 +10，且在你的回合开始时恢复 2 点生命值。'
      },
      {
        id: 'astral_crystal',
        name: '星界充能水晶',
        icon: '💎',
        desc: '被动宝藏：对战开始时额外拥有 1 颗法力水晶，且起手多抽 1 张牌。'
      },
      {
        id: 'stormwind_banner',
        name: '暴风城皇家战旗',
        icon: '🚩',
        desc: '被动宝藏：你的英雄技能法力值消耗变为 (1) 点，且每回合可使用两次！'
      }
    ];

    // 多图层精致奇幻矢量插画生成器（优先加载写实插画，失败时无缝降级为矢量纹章）
    function makeCardArt(bg1, bg2, symbol, accent = '#fde68a', motif = 'arcane', cardId = null) {
      let patternSvg = '';
      if (motif === 'fire') {
        patternSvg = `
          <path d="M50 8 Q78 38 66 72 Q50 92 34 72 Q22 38 50 8 Z" fill="${accent}" opacity="0.22"/>
          <circle cx="50" cy="52" r="28" fill="none" stroke="${accent}" stroke-width="2" opacity="0.35"/>
          <path d="M15 88 L50 32 L85 88 Z" fill="${accent}" opacity="0.14"/>
        `;
      } else if (motif === 'frost') {
        patternSvg = `
          <polygon points="50,6 62,38 94,50 62,62 50,94 38,62 6,50 38,38" fill="${accent}" opacity="0.24"/>
          <polygon points="50,18 78,50 50,82 22,50" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.4"/>
        `;
      } else if (motif === 'holy') {
        patternSvg = `
          <line x1="50" y1="0" x2="50" y2="100" stroke="${accent}" stroke-width="10" opacity="0.22"/>
          <line x1="0" y1="48" x2="100" y2="48" stroke="${accent}" stroke-width="10" opacity="0.22"/>
          <circle cx="50" cy="48" r="32" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.45"/>
        `;
      } else if (motif === 'beast') {
        patternSvg = `
          <path d="M18 18 L82 82 M36 12 L88 64 M12 36 L64 88" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" opacity="0.24"/>
          <polygon points="0,100 28,58 55,84 78,48 100,100" fill="#000000" opacity="0.32"/>
        `;
      } else if (motif === 'mech') {
        patternSvg = `
          <circle cx="50" cy="50" r="34" fill="none" stroke="${accent}" stroke-width="6" stroke-dasharray="10 7" opacity="0.34"/>
          <circle cx="50" cy="50" r="20" fill="none" stroke="${accent}" stroke-width="2" opacity="0.45"/>
        `;
      } else if (motif === 'shadow') {
        patternSvg = `
          <ellipse cx="50" cy="50" rx="40" ry="22" transform="rotate(32 50 50)" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.35"/>
          <ellipse cx="50" cy="50" rx="40" ry="22" transform="rotate(-32 50 50)" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.35"/>
        `;
      } else {
        patternSvg = `
          <circle cx="50" cy="48" r="35" fill="none" stroke="${accent}" stroke-width="2.2" stroke-dasharray="6 4" opacity="0.42"/>
          <polygon points="50,14 80,68 20,68" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.32"/>
          <polygon points="50,82 80,28 20,28" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.32"/>
        `;
      }
      const vectorFallback = `
        <div class="w-full h-full relative flex items-center justify-center overflow-hidden" style="background: radial-gradient(circle at 50% 35%, ${bg1} 0%, ${bg2} 95%);">
          <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            ${patternSvg}
          </svg>
          <div class="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/15 to-transparent pointer-events-none"></div>
          <span class="relative z-10 text-xl sm:text-2xl drop-shadow-[0_3px_6px_rgba(0,0,0,0.92)]">${symbol}</span>
        </div>
      `;
      if (cardId && CARD_ARTS[cardId]) {
        return `
          <div class="w-full h-full relative overflow-hidden bg-stone-950">
            <img src="${CARD_ARTS[cardId]}" alt="" draggable="false" decoding="async" class="card-art-img pointer-events-none select-none" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
            <div class="hidden w-full h-full">${vectorFallback}</div>
            <div class="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/15 to-transparent pointer-events-none"></div>
          </div>
        `;
      }
      return vectorFallback;
    }

    const CARD_DB = {
      coin: {
        id: 'coin', name: '幸运币', type: 'spell', cost: 0, rarity: 'common',
        art: makeCardArt('#eab308', '#422006', '🪙', '#fef08a', 'holy', 'coin'),
        desc: '在本回合中，获得一颗临时法力水晶。',
        collectible: false
      },
      arcane_missiles: {
        id: 'arcane_missiles', name: '奥术飞弹', type: 'spell', cost: 1, rarity: 'common',
        baseDmg: 3, isMissile: true,
        art: makeCardArt('#9333ea', '#1e1b4b', '☄️', '#e9d5ff', 'arcane', 'arcane_missiles'),
        desc: '造成 $3$ 点伤害，随机分配到所有敌人身上。',
        collectible: true
      },
      elven_archer: {
        id: 'elven_archer', name: '精灵弓箭手', type: 'minion', cost: 1, atk: 1, hp: 1, rarity: 'common',
        battlecryTarget: 'any', battlecryDmg: 1,
        art: makeCardArt('#16a34a', '#052e16', '🏹', '#bbf7d0', 'beast', 'elven_archer'),
        desc: '战吼：造成 1 点伤害。',
        collectible: true
      },
      argent_squire: {
        id: 'argent_squire', name: '银色侍从', type: 'minion', cost: 1, atk: 1, hp: 1, rarity: 'common',
        keywords: ['divineShield'],
        art: makeCardArt('#f59e0b', '#451a03', '✨', '#fef9c3', 'holy', 'argent_squire'),
        desc: '圣盾。',
        collectible: true
      },
      goldshire_footman: {
        id: 'goldshire_footman', name: '闪金镇步兵', type: 'minion', cost: 1, atk: 1, hp: 2, rarity: 'common',
        keywords: ['taunt'],
        art: makeCardArt('#64748b', '#0f172a', '🛡️', '#e2e8f0', 'holy', 'goldshire_footman'),
        desc: '嘲讽。',
        collectible: true
      },
      mana_wyrm: {
        id: 'mana_wyrm', name: '奥术浮龙', type: 'minion', cost: 1, atk: 1, hp: 3, rarity: 'common',
        passive: 'spellBuffAtk',
        art: makeCardArt('#3b82f6', '#172554', '🐉', '#93c5fd', 'arcane', 'mana_wyrm'),
        desc: '每当你施放一个法术，便获得 +1 攻击力。',
        collectible: true
      },
      primordial_glyph: {
        id: 'primordial_glyph', name: '远古雕文', type: 'spell', cost: 2, rarity: 'rare',
        discoverPool: 'spell', discoverDiscount: 2,
        art: makeCardArt('#a855f7', '#2e1065', '🔯', '#f3e8ff', 'arcane', 'primordial_glyph'),
        desc: '发现一张法术牌，其法力值消耗减少 (2) 点。',
        collectible: true
      },
      explosive_trap: {
        id: 'explosive_trap', name: '爆炸陷阱', type: 'spell', cost: 2, rarity: 'common',
        secretType: 'onHeroAttackedAoe2', secretColor: 'bg-emerald-500 border-emerald-200',
        art: makeCardArt('#15803d', '#14532d', '🧨', '#86efac', 'fire', 'explosive_trap'),
        desc: '奥秘：当你的英雄受到攻击时，对所有敌人造成 $2$ 点伤害。',
        collectible: true
      },
      frostbolt: {
        id: 'frostbolt', name: '寒冰箭', type: 'spell', cost: 2, rarity: 'common',
        targetType: 'any', baseDmg: 3, freezeTarget: true,
        art: makeCardArt('#0ea5e9', '#082f49', '❄️', '#bae6fd', 'frost', 'frostbolt'),
        desc: '对一个角色造成 $3$ 点伤害，并使其冻结。',
        collectible: true
      },
      loot_hoarder: {
        id: 'loot_hoarder', name: '战利品贮藏者', type: 'minion', cost: 2, atk: 2, hp: 1, rarity: 'common',
        deathrattle: 'draw1',
        art: makeCardArt('#ca8a04', '#292524', '💰', '#fde047', 'mech', 'loot_hoarder'),
        desc: '亡语：抽一张牌。',
        collectible: true
      },
      kobold_geomancer: {
        id: 'kobold_geomancer', name: '狗头人地卜师', type: 'minion', cost: 2, atk: 2, hp: 2, rarity: 'common',
        spellPower: 1,
        art: makeCardArt('#9333ea', '#3b0764', '🕯️', '#f3e8ff', 'arcane', 'kobold_geomancer'),
        desc: '法术伤害 +1。',
        collectible: true
      },
      explosive_sheep: {
        id: 'explosive_sheep', name: '自爆绵羊', type: 'minion', cost: 2, atk: 1, hp: 1, rarity: 'common',
        deathrattle: 'aoeAllMinions2',
        art: makeCardArt('#ef4444', '#450a0a', '💣', '#fecaca', 'mech', 'explosive_sheep'),
        desc: '亡语：对所有随从造成 2 点伤害。',
        collectible: true
      },
      stonehill_defender: {
        id: 'stonehill_defender', name: '石丘防御者', type: 'minion', cost: 3, atk: 1, hp: 4, rarity: 'rare',
        keywords: ['taunt'], discoverPool: 'taunt',
        art: makeCardArt('#0d9488', '#134e4a', '🐢', '#99f6e4', 'holy', 'stonehill_defender'),
        desc: '嘲讽。战吼：发现一张具有嘲讽的随从牌。',
        collectible: true
      },
      emperor_cobra: {
        id: 'emperor_cobra', name: '帝王眼镜蛇', type: 'minion', cost: 3, atk: 2, hp: 3, rarity: 'rare',
        keywords: ['poisonous'],
        art: makeCardArt('#65a30d', '#14532d', '🐍', '#bef264', 'beast', 'emperor_cobra'),
        desc: '剧毒（消灭任何受到该随从伤害的随从）。',
        collectible: true
      },
      acolyte_of_pain: {
        id: 'acolyte_of_pain', name: '苦痛侍僧', type: 'minion', cost: 3, atk: 1, hp: 3, rarity: 'common',
        passive: 'drawOnDamage',
        art: makeCardArt('#6366f1', '#1e1b4b', '⛓️', '#c7d2fe', 'shadow', 'acolyte_of_pain'),
        desc: '每当该随从受到伤害时，抽一张牌。',
        collectible: true
      },
      mirror_entity: {
        id: 'mirror_entity', name: '镜像实体', type: 'spell', cost: 3, rarity: 'common',
        secretType: 'onEnemyMinionCopy', secretColor: 'bg-pink-500 border-pink-200',
        art: makeCardArt('#db2777', '#500724', '🪞', '#fbcfe8', 'arcane', 'mirror_entity'),
        desc: '奥秘：当敌方打出一张随从牌后，召唤一个它的复制。',
        collectible: true
      },
      ice_barrier: {
        id: 'ice_barrier', name: '寒冰护体', type: 'spell', cost: 3, rarity: 'common',
        secretType: 'onHeroAttackedArmor8', secretColor: 'bg-pink-500 border-pink-200',
        art: makeCardArt('#38bdf8', '#0c4a6e', '🧊', '#e0f2fe', 'frost', 'ice_barrier'),
        desc: '奥秘：当你的英雄受到攻击时，立即获得 8 点护甲值。',
        collectible: true
      },
      fiery_war_axe: {
        id: 'fiery_war_axe', name: '炽炎战斧', type: 'weapon', cost: 3, atk: 3, durability: 2, icon: '🪓', rarity: 'common',
        art: makeCardArt('#dc2626', '#3f1111', '🪓', '#fca5a5', 'fire', 'fiery_war_axe'),
        desc: '装备一把 3/2 的战斧，英雄可亲自攻击。',
        collectible: true
      },
      arcane_intellect: {
        id: 'arcane_intellect', name: '奥术智慧', type: 'spell', cost: 3, rarity: 'common',
        drawCards: 2,
        art: makeCardArt('#4f46e5', '#1e1b4b', '📘', '#c7d2fe', 'arcane', 'arcane_intellect'),
        desc: '抽两张牌。',
        collectible: true
      },
      harvest_golem: {
        id: 'harvest_golem', name: '麦田傀儡', type: 'minion', cost: 3, atk: 2, hp: 3, rarity: 'common',
        deathrattle: 'summonDamagedGolem',
        art: makeCardArt('#d97706', '#3f2e12', '⚙️', '#fef08a', 'mech', 'harvest_golem'),
        desc: '亡语：召唤一个 2/1 的损坏的傀儡。',
        collectible: true
      },
      shattered_sun: {
        id: 'shattered_sun', name: '破碎残阳祭司', type: 'minion', cost: 3, atk: 3, hp: 2, rarity: 'common',
        battlecryTarget: 'friendlyMinion', battlecryBuff: [1, 1],
        art: makeCardArt('#eab308', '#451a03', '☀️', '#fef9c3', 'holy', 'shattered_sun'),
        desc: '战吼：使一个友方随从获得 +1/+1。',
        collectible: true
      },
      wolfrider: {
        id: 'wolfrider', name: '狼骑兵', type: 'minion', cost: 3, atk: 3, hp: 1, rarity: 'common',
        keywords: ['charge'],
        art: makeCardArt('#65a30d', '#1a2e05', '🐺', '#d9f99d', 'beast', 'wolfrider'),
        desc: '冲锋。',
        collectible: true
      },
      astral_mystic: {
        id: 'astral_mystic', name: '星界秘术师', type: 'minion', cost: 4, atk: 3, hp: 3, rarity: 'epic',
        discoverPool: 'legendary',
        art: makeCardArt('#7c3aed', '#1e1b4b', '🌌', '#ddd6fe', 'arcane', 'astral_mystic'),
        desc: '战吼：发现一张传说或史诗品质的强力卡牌！',
        collectible: true
      },
      fireball: {
        id: 'fireball', name: '火球术', type: 'spell', cost: 4, rarity: 'rare',
        targetType: 'any', baseDmg: 6,
        art: makeCardArt('#ea580c', '#431407', '🔥', '#fed7aa', 'fire', 'fireball'),
        desc: '对一个目标造成 $6$ 点伤害。',
        collectible: true
      },
      polymorph: {
        id: 'polymorph', name: '变形术', type: 'spell', cost: 4, rarity: 'rare',
        targetType: 'anyMinion', morphSheep: true,
        art: makeCardArt('#ec4899', '#500724', '🐑', '#fbcfe8', 'arcane', 'polymorph'),
        desc: '使一个随从变形成为 1/1 的绵羊。',
        collectible: true
      },
      senjin_shieldmasta: {
        id: 'senjin_shieldmasta', name: '森金持盾卫士', type: 'minion', cost: 4, atk: 3, hp: 5, rarity: 'common',
        keywords: ['taunt'],
        art: makeCardArt('#0d9488', '#042f2e', '🗿', '#99f6e4', 'beast', 'senjin_shieldmasta'),
        desc: '嘲讽。',
        collectible: true
      },
      truesilver_champion: {
        id: 'truesilver_champion', name: '真银圣剑', type: 'weapon', cost: 4, atk: 4, durability: 2, icon: '🗡️', healOnAtk: 2, rarity: 'rare',
        art: makeCardArt('#3b82f6', '#1e293b', '🗡️', '#dbeafe', 'holy', 'truesilver_champion'),
        desc: '每当你的英雄攻击时，为其恢复 2 点生命值。',
        collectible: true
      },
      spellbreaker: {
        id: 'spellbreaker', name: '破法者', type: 'minion', cost: 4, atk: 4, hp: 3, rarity: 'rare',
        battlecryTarget: 'anyMinion', battlecrySilence: true,
        art: makeCardArt('#e11d48', '#4c0519', '🔇', '#fecdd3', 'arcane', 'spellbreaker'),
        desc: '战吼：沉默一个随从，消除其所有效果。',
        collectible: true
      },
      holy_nova: {
        id: 'holy_nova', name: '神圣新星', type: 'spell', cost: 4, rarity: 'common',
        baseDmg: 2, holyNova: true,
        art: makeCardArt('#facc15', '#713f12', '🌟', '#fef9c3', 'holy', 'holy_nova'),
        desc: '对所有敌人造成 $2$ 点伤害，为所有友方恢复 2 点生命。',
        collectible: true
      },
      doomhammer: {
        id: 'doomhammer', name: '雷霆战锤', type: 'weapon', cost: 5, atk: 2, durability: 6, icon: '🔨', windfury: true, rarity: 'epic',
        art: makeCardArt('#0284c7', '#172554', '🔨', '#bae6fd', 'frost', 'doomhammer'),
        desc: '风怒（英雄每回合可挥舞战锤攻击两次！）。',
        collectible: true
      },
      zilliax: {
        id: 'zilliax', name: '奇利亚斯', type: 'minion', cost: 5, atk: 3, hp: 2, rarity: 'legendary',
        keywords: ['divineShield', 'taunt', 'lifesteal', 'rush'],
        art: makeCardArt('#f59e0b', '#3b0764', '💠', '#fef08a', 'mech', 'zilliax'),
        desc: '圣盾，嘲讽，吸血，突袭（完美团结精准模块）。',
        collectible: true
      },
      azure_drake: {
        id: 'azure_drake', name: '碧蓝幼龙', type: 'minion', cost: 5, atk: 4, hp: 4, rarity: 'rare',
        spellPower: 1, battlecryDraw: 1,
        art: makeCardArt('#2563eb', '#0f172a', '🐲', '#bfdbfe', 'arcane', 'azure_drake'),
        desc: '法术伤害 +1。战吼：抽一张牌。',
        collectible: true
      },
      sludge_belcher: {
        id: 'sludge_belcher', name: '淤泥喷射者', type: 'minion', cost: 5, atk: 3, hp: 5, rarity: 'rare',
        keywords: ['taunt'], deathrattle: 'summonSlime',
        art: makeCardArt('#4d7c0f', '#14532d', '🧪', '#bef264', 'shadow', 'sludge_belcher'),
        desc: '嘲讽。亡语：召唤一个 1/2 并具有嘲讽的泥浆怪。',
        collectible: true
      },
      argent_commander: {
        id: 'argent_commander', name: '银色指挥官', type: 'minion', cost: 6, atk: 4, hp: 2, rarity: 'rare',
        keywords: ['charge', 'divineShield'],
        art: makeCardArt('#f59e0b', '#78350f', '🏇', '#fef3c7', 'holy', 'argent_commander'),
        desc: '冲锋，圣盾。',
        collectible: true
      },
      siphon_soul: {
        id: 'siphon_soul', name: '暗影虹吸', type: 'spell', cost: 6, rarity: 'rare',
        targetType: 'anyMinion', destroyMinionHeal: 3,
        art: makeCardArt('#7e22ce', '#2e1065', '🩸', '#f3e8ff', 'shadow', 'siphon_soul'),
        desc: '消灭一个随从，为你的英雄恢复 3 点生命值。',
        collectible: true
      },
      flamestrike: {
        id: 'flamestrike', name: '烈焰风暴', type: 'spell', cost: 7, rarity: 'epic',
        baseDmg: 4, aoeEnemyMinions: true,
        art: makeCardArt('#dc2626', '#450a0a', '🌋', '#fed7aa', 'fire', 'flamestrike'),
        desc: '对所有敌方随从造成 $4$ 点伤害。',
        collectible: true
      },
      dr_boom: {
        id: 'dr_boom', name: '砰砰博士', type: 'minion', cost: 7, atk: 7, hp: 7, rarity: 'legendary',
        battlecryBoomBots: true,
        art: makeCardArt('#ea580c', '#1c1917', '🤖', '#fdba74', 'mech', 'dr_boom'),
        desc: '战吼：召唤两个 1/1 的砰砰机器人（亡语随机炸 1-4 血）。',
        collectible: true
      },
      lich_king: {
        id: 'lich_king', name: '巫妖王阿尔萨斯', type: 'minion', cost: 8, atk: 8, hp: 8, rarity: 'legendary',
        keywords: ['taunt'], endTurnDKCard: true,
        art: makeCardArt('#0284c7', '#082f49', '👑', '#bae6fd', 'frost', 'lich_king'),
        desc: '嘲讽。回合结束时，随机将一张超模【死亡骑士牌】置入你的手牌！',
        collectible: true
      },
      ragnaros: {
        id: 'ragnaros', name: '炎魔之王拉格纳萨', type: 'minion', cost: 8, atk: 8, hp: 8, rarity: 'legendary',
        cantAttack: true, endTurnSnipe: 8,
        art: makeCardArt('#ef4444', '#450a0a', '☄️', '#fde047', 'fire', 'ragnaros'),
        desc: '无法攻击。回合结束时，随机对一个敌人造成 8 点伤害！',
        collectible: true
      },

      // 巫妖王专属衍生死亡骑士神卡
      dk_death_coil: {
        id: 'dk_death_coil', name: '凋零缠绕', type: 'spell', cost: 1, rarity: 'legendary',
        targetType: 'any', baseDmg: 4, drawCards: 1,
        art: makeCardArt('#10b981', '#022c22', '💀', '#a7f3d0', 'shadow', 'dk_death_coil'),
        desc: '死骑牌：对一个目标造成 $4$ 点伤害，并抽一张牌。',
        collectible: false
      },
      dk_army_buff: {
        id: 'dk_army_buff', name: '反魔法护罩', type: 'spell', cost: 2, rarity: 'legendary',
        buffAllFriendly: [2, 2],
        art: makeCardArt('#06b6d4', '#083344', '🛡️', '#cffafe', 'frost', 'dk_army_buff'),
        desc: '死骑牌：使你的所有随从获得 +2/+2 与圣盾！',
        collectible: false
      },
      dk_frostmourne: {
        id: 'dk_frostmourne', name: '霜之哀伤', type: 'weapon', cost: 3, atk: 5, durability: 2, icon: '❄️', healOnAtk: 3, rarity: 'legendary',
        art: makeCardArt('#38bdf8', '#0f172a', '⚔️', '#e0f2fe', 'frost', 'dk_frostmourne'),
        desc: '死骑神剑：5/2 武器，每次挥剑攻击恢复 3 点生命值。',
        collectible: false
      },

      // 战场召唤衍生物
      silver_recruit: {
        id: 'silver_recruit', name: '白银新兵', type: 'minion', cost: 1, atk: 1, hp: 1, rarity: 'common',
        art: makeCardArt('#eab308', '#422006', '⚔️', '#fef9c3', 'holy', 'silver_recruit'),
        desc: '白银之手新兵。', collectible: false
      },
      damaged_golem: {
        id: 'damaged_golem', name: '损坏的傀儡', type: 'minion', cost: 1, atk: 2, hp: 1, rarity: 'common',
        art: makeCardArt('#a16207', '#292524', '🔩', '#fde047', 'mech', 'damaged_golem'),
        desc: '零件散落的傀儡。', collectible: false
      },
      slime_taunt: {
        id: 'slime_taunt', name: '剧毒泥浆怪', type: 'minion', cost: 1, atk: 1, hp: 2, rarity: 'common',
        keywords: ['taunt'],
        art: makeCardArt('#3f6212', '#14532d', '🟢', '#bef264', 'shadow', 'slime_taunt'),
        desc: '嘲讽。', collectible: false
      },
      sheep_token: {
        id: 'sheep_token', name: '绵羊', type: 'minion', cost: 1, atk: 1, hp: 1, rarity: 'common',
        art: makeCardArt('#f8fafc', '#475569', '🐑', '#ffffff', 'beast', 'sheep_token'),
        desc: '咩～', collectible: false
      },
      boom_bot: {
        id: 'boom_bot', name: '砰砰机器人', type: 'minion', cost: 1, atk: 1, hp: 1, rarity: 'common',
        deathrattle: 'boomBotBlast',
        art: makeCardArt('#ea580c', '#292524', '🧨', '#fed7aa', 'mech', 'boom_bot'),
        desc: '亡语：随机对一个敌人造成 1-4 点伤害。', collectible: false
      }
    };

    // =========================================================================
    // F3. 双语（中文 / English）
    // 语言切换：顶栏按钮，localStorage 持久化（hs_tavern_lang），默认中文。
    // 卡牌/英雄/BOSS/宝藏名称用“并行英文表 + 运行时换名”，不改任何读取 tpl.name/desc 的调用点。
    // =========================================================================
    let currentLang = 'zh';
    try { currentLang = localStorage.getItem('hs_tavern_lang') || 'zh'; } catch (e) { currentLang = 'zh'; }
    if (currentLang !== 'en') currentLang = 'zh';

    const CARD_EN = {
      coin: { name: 'Lucky Coin', desc: 'Gain 1 temporary Mana Crystal this turn.' },
      arcane_missiles: { name: 'Arcane Missiles', desc: 'Deal $3$ damage randomly split among all enemies.' },
      elven_archer: { name: 'Elven Archer', desc: 'Battlecry: Deal 1 damage.' },
      argent_squire: { name: 'Argent Squire', desc: 'Divine Shield.' },
      goldshire_footman: { name: 'Goldshire Footman', desc: 'Taunt.' },
      mana_wyrm: { name: 'Mana Wyrm', desc: 'Whenever you cast a spell, gain +1 Attack.' },
      primordial_glyph: { name: 'Primordial Glyph', desc: 'Discover a spell. It costs (2) less.' },
      explosive_trap: { name: 'Explosive Trap', desc: 'Secret: When your hero is attacked, deal $2$ damage to all enemies.' },
      frostbolt: { name: 'Frostbolt', desc: 'Deal $3$ damage to a character and Freeze it.' },
      loot_hoarder: { name: 'Loot Hoarder', desc: 'Deathrattle: Draw a card.' },
      kobold_geomancer: { name: 'Kobold Geomancer', desc: 'Spell Damage +1.' },
      explosive_sheep: { name: 'Explosive Sheep', desc: 'Deathrattle: Deal 2 damage to all minions.' },
      stonehill_defender: { name: 'Stonehill Defender', desc: 'Taunt. Battlecry: Discover a Taunt minion.' },
      emperor_cobra: { name: 'Emperor Cobra', desc: 'Poisonous (destroy any minion damaged by this minion).' },
      acolyte_of_pain: { name: 'Acolyte of Pain', desc: 'Whenever this minion takes damage, draw a card.' },
      mirror_entity: { name: 'Mirror Entity', desc: 'Secret: After your opponent plays a minion, summon a copy of it.' },
      ice_barrier: { name: 'Ice Barrier', desc: 'Secret: When your hero is attacked, gain 8 Armor.' },
      fiery_war_axe: { name: 'Fiery War Axe', desc: 'Equip a 3/2 axe. Your hero can attack.' },
      arcane_intellect: { name: 'Arcane Intellect', desc: 'Draw two cards.' },
      harvest_golem: { name: 'Harvest Golem', desc: 'Deathrattle: Summon a 2/1 Damaged Golem.' },
      shattered_sun: { name: 'Shattered Sun Cleric', desc: 'Battlecry: Give a friendly minion +1/+1.' },
      wolfrider: { name: 'Wolfrider', desc: 'Charge.' },
      astral_mystic: { name: 'Astral Mystic', desc: 'Battlecry: Discover a powerful Legendary or Epic card!' },
      fireball: { name: 'Fireball', desc: 'Deal $6$ damage to a target.' },
      polymorph: { name: 'Polymorph', desc: 'Transform a minion into a 1/1 Sheep.' },
      senjin_shieldmasta: { name: "Sen'jin Shieldmasta", desc: 'Taunt.' },
      truesilver_champion: { name: 'Truesilver Champion', desc: 'Whenever your hero attacks, restore 2 Health to it.' },
      spellbreaker: { name: 'Spellbreaker', desc: 'Battlecry: Silence a minion, removing all its effects.' },
      holy_nova: { name: 'Holy Nova', desc: 'Deal $2$ damage to all enemies. Restore 2 Health to all friendly characters.' },
      doomhammer: { name: 'Doomhammer', desc: 'Windfury (your hero can attack twice each turn!).' },
      zilliax: { name: 'Zilliax', desc: 'Divine Shield, Taunt, Lifesteal, Rush.' },
      azure_drake: { name: 'Azure Drake', desc: 'Spell Damage +1. Battlecry: Draw a card.' },
      sludge_belcher: { name: 'Sludge Belcher', desc: 'Taunt. Deathrattle: Summon a 1/2 Sludge with Taunt.' },
      argent_commander: { name: 'Argent Commander', desc: 'Charge, Divine Shield.' },
      siphon_soul: { name: 'Siphon Soul', desc: 'Destroy a minion. Restore 3 Health to your hero.' },
      flamestrike: { name: 'Flamestrike', desc: 'Deal $4$ damage to all enemy minions.' },
      dr_boom: { name: 'Dr. Boom', desc: 'Battlecry: Summon two 1/1 Boom Bots (Deathrattle: deal 1-4 damage to a random enemy).' },
      lich_king: { name: 'The Lich King', desc: 'Taunt. At the end of your turn, add a random overpowered Death Knight card to your hand!' },
      ragnaros: { name: 'Ragnaros the Firelord', desc: "Can't attack. At the end of your turn, deal 8 damage to a random enemy!" },
      dk_death_coil: { name: 'Death Coil', desc: 'Death Knight card: Deal $4$ damage to a target and draw a card.' },
      dk_army_buff: { name: 'Anti-Magic Shell', desc: 'Death Knight card: Give your minions +2/+2 and Divine Shield!' },
      dk_frostmourne: { name: 'Frostmourne', desc: 'Death Knight blade: 5/2 weapon. Restore 3 Health whenever you attack.' },
      silver_recruit: { name: 'Silver Hand Recruit', desc: 'Silver Hand Recruit.' },
      damaged_golem: { name: 'Damaged Golem', desc: 'A golem in pieces.' },
      slime_taunt: { name: 'Sludge', desc: 'Taunt.' },
      sheep_token: { name: 'Sheep', desc: 'Baa~' },
      boom_bot: { name: 'Boom Bot', desc: 'Deathrattle: Deal 1-4 damage to a random enemy.' }
    };

    const HERO_EN = {
      mage: { name: 'Archmage Eileen', title: 'Arcane Mage', skillName: 'Fireblast', skillDesc: 'Hero Power: Deal 1 damage to any target.' },
      paladin: { name: 'Marshal Lothar', title: 'Paladin', skillName: 'Reinforce', skillDesc: 'Hero Power: Summon a 1/1 Silver Hand Recruit.' },
      hunter: { name: 'Ranger Wren', title: 'Hunter', skillName: 'Steady Shot', skillDesc: 'Hero Power: Deal 2 damage to the enemy hero.' }
    };

    const BOSS_EN = [
      { name: 'Sylvara the Dark Ranger', skillTitle: 'Shadow Arrow (2 mana: deal 2 damage to the enemy hero)' },
      { name: 'Sindragosa the Ice Witch', skillTitle: "Winter's Breath (2 mana: Freeze a random enemy and deal 1 damage)" },
      { name: 'Nepharis the Obsidian Dragon', skillTitle: 'Worldbreaker Breath (2 mana: deal 2 damage to a random enemy and gain 2 Armor)' }
    ];

    const TREASURE_EN = {
      orb_of_khadgar: { name: "Khadgar's Scrying Orb", desc: 'Passive treasure: Your spells cost (1) less.' },
      silver_horn: { name: 'Silver Horn', desc: 'Passive treasure: Whenever you summon a minion, give it +1/+1 permanently.' },
      tree_of_life: { name: 'Sapling of the World Tree', desc: 'Passive treasure: Your hero has +10 max Health and heals 2 Health at the start of your turn.' },
      astral_crystal: { name: 'Astral Charge Crystal', desc: 'Passive treasure: Start with 1 extra Mana Crystal and draw 1 extra card at the start.' },
      stormwind_banner: { name: 'Stormwind Royal Banner', desc: 'Passive treasure: Your Hero Power costs (1) and can be used twice per turn!' }
    };

    // 界面文案（data-i18n 静态元素与 t() 动态文案共用同一张表）
    const I18N = {
      zh: {
        you: '你', lang_btn: 'EN', lang_title: '切换到 English',
        game_title: '炉石酒馆：奥术纪元', page_title: '炉石酒馆：奥术纪元 2.0 - 策略卡牌对战',
        btn_tutorial: '引导', btn_tutorial_title: '新手引导', btn_new_game: '换职/新局', btn_concede: '认输', btn_concede_title: '认输本局', btn_concede_confirm: '确认认输？',
        btn_deck_builder: '组牌工坊', btn_codex: '图鉴规则', btn_log: '战报', btn_feedback: '反馈', btn_feedback_title: '反馈 Bug 或改进建议', btn_sound: '切换音效', btn_more: '更多',
        log_drawer_title: '📜 酒馆战况记录', log_close: '收起', enemy_hand_title: '敌方手牌数',
        prop_brazier: '拨弄酒馆火盆', prop_gem: '轻敲奥术水晶', prop_mug: '畅饮炉石麦酒',
        score_wins: '胜场', dungeon_stage: '地下城第 {n} 层', enemy_deck: '敌方牌库', turn_badge: '第 {n} 回合', dungeon_badge: '🏰 地下城 {n}/3', dungeon_suffix: ' · 地下城第 {n}/3 关【{boss}】',
        difficulty_standard: '🍺 标准酒馆', difficulty_heroic: '🐉 英雄黑龙',
        sp_pill: '✨ 法伤 +{n}',
        tip_enemy: '🐉 {boss}正在运筹出牌...', tip_target: '🎯 请点击高亮目标（按 Esc 取消）',
        tip_discover: '✨ 请从三张选项中挑选一张卡牌', tip_mulligan: '🃏 请完成起手换牌',
        tip_selected: '✨ 再次点击该卡牌或点击战场中央即可打出',
        tip_default: '💡 悬停卡牌可看大图，点击或拖拽绿光牌与随从行动',
        end_opponent: '对手回合', end_mulligan: '起手换牌中', end_discover: '请选择卡牌', end_done: '回合结束 ✓', end_turn: '结束回合', end_over: '对局已结束',
        target_default: '请选择一个有效目标', cancel_esc: '取消 (Esc)', play_drop_hint: '✨ 点击此处将卡牌打入战场 ✨',
        victory: '璀璨胜利！', victory_dungeon: '制霸地下城！', defeat: '惜败退场', draw: '同归于尽！',
        victory_desc: '精彩绝伦的博弈！你击败了{boss}，酒馆全员为你欢呼干杯！',
        victory_desc_dungeon: '不可思议！你连克三大地下城首领，夺得了酒馆最高传奇荣耀！',
        defeat_desc: '{boss}略胜一筹，前往【组牌工坊】微调法力曲线再战一局吧！',
        draw_desc: '双方英雄在烈焰中同时倒下，这是一场载入酒馆史册的平局！',
        stat_turns: '总回合数', stat_cards: '打出卡牌', stat_wins: '累计胜场',
        stat_dmg_dealt: '对英雄伤害', stat_dmg_taken: '受到伤害', stat_summoned: '召唤随从', stat_destroyed: '消灭敌方随从',
        play_again: '再来一局', change_hero: '切换职业',
        toast_no_mana: '我没有足够的法力值！', toast_board_full: '战场上随从已经满了（最多 7 个）！',
        toast_hp_mana: '法力值不足，无法使用英雄技能！', toast_hand_full: '手牌已满 10 张，无法置入更多卡牌！',
        toast_discover_first: '请先完成发现选择',
        rarity_legendary: '★ 传说卡牌', rarity_epic: '◆ 史诗卡牌', rarity_rare: '● 稀有卡牌', rarity_common: '普通卡牌',
        rarity_dk: '👑死骑衍生', rarity_legendary_s: '★传说', rarity_epic_s: '史诗', rarity_rare_s: '稀有', rarity_common_s: '普通',
        hand_legendary: '★传说', board_legendary: '🐉传说', hand_tap_play: '点击打出',
        type_minion: '随从', type_weapon: '武器', type_spell: '法术', type_secret: '奥秘',
        codex_count_suffix: '张全卡牌图鉴', freeze_suffix: '并冻结',
        mulligan_title: '起手换牌阶段', mulligan_desc: '点击卡牌标为「待替换」（再点可取消），选好后点下方按钮重抽开局',
        mulligan_confirm: '保留全部并开局', mulligan_confirm_replace: '替换已选 {n} 张并开局', mulligan_clear: '取消全选',
        mulligan_replace: '待替换', mulligan_replace_sub: '再点保留',
        mulligan_first: '⚡ 先手开局', mulligan_second: '🪙 后手开局（确认后额外获赠 0 费幸运币）',
        discover_badge: '✨ 奥术发现 (Discover)', discover_title_spell: '挑选一张法术（法力消耗 -{n}）', discover_title_any: '挑选一张卡牌置入手牌',
        discover_subtitle: '根据当前战局选择最理想的一张支援手牌', discover_pick_btn: '点击收入手牌',
        treasure_badge: '🏰 地下城第 {n} 层突破！', treasure_title: '选择一件远古被动宝藏', treasure_subtitle: '永久强化本轮地下城征程，下一战对手：【{boss}】', treasure_equip_btn: '装备宝藏 · 进入下一层',
        deck_title: '🃏 酒馆套牌构筑工坊', deck_desc: '点击卡牌库中的卡牌加入套牌，在当前套牌中点击条目移除（同名普通/稀有/史诗限2张，★传说限1张，满 22 张可开战）',
        deck_tab_pool: '卡牌库',
        deck_auto: '✨ 智能推荐满编', deck_clear: '清空', deck_save: '保存并用此套牌开战', deck_close: '关闭',
        deck_filter: '法力筛选:', deck_filter_all: '全部',
        mana_f1: '0-1费', mana_f2: '2费', mana_f3: '3费', mana_f4: '4费', mana_f5: '5费', mana_f6: '6+费',
        codex_title_prefix: '📖 酒馆规则与', codex_title_suffix: '张全卡牌图鉴',
        codex_subtitle: '涵盖发现、奥秘、突袭、风怒、吸血、剧毒、战吼、亡语、沉默与地下城宝藏',
        codex_pool_title: '全收集牌池与巫妖王专属衍生牌一览：', close: '关闭',
        rule_discover: '<strong class="text-purple-300">✨ 发现：</strong>从三张符合条件的随机卡牌中选择一张置入你的手牌。',
        rule_secret: '<strong class="text-pink-300">❓ 奥秘：</strong>隐藏法术，当对手在回合中触发特定条件时自动揭晓生效。',
        rule_rush: '<strong class="text-emerald-300">🏃 突袭 / ⚡冲锋：</strong>突袭登场当回合可攻击随从；冲锋可直接攻击英雄。',
        rule_lifesteal: '<strong class="text-rose-300">🩸 吸血：</strong>造成伤害时，为你的英雄恢复等量的生命值。',
        rule_poisonous: '<strong class="text-lime-300">☠️ 剧毒：</strong>消灭任何受到该随从伤害的非圣盾随从。',
        rule_windfury: '<strong class="text-teal-300">🌪️ 风怒：</strong>每个回合可以发起两次攻击！',
        rule_taunt: '<strong class="text-amber-300">🛡️ 嘲讽 / ✨圣盾：</strong>嘲讽强制优先受击；圣盾免疫第一次任意伤害。',
        rule_freeze: '<strong class="text-sky-300">❄️ 冻结 / 🔇沉默：</strong>冻结跳过下次攻击；沉默抹除随从所有词条与增益。',
        newgame_title: '⚔️ 选择出战英雄与游戏模式', newgame_back: '返回牌局',
        newgame_step1: '1. 选择你的专属英雄（均配独立原画肖像与职业套牌）：', newgame_step2: '2. 选择挑战模式：', newgame_step3: '3. 先后手设置：',
        newgame_dungeon_note: '地下城闯关需连续击败 3 名首领，前两关胜利后可三选一获得一件永久被动宝藏。',
        newgame_start: '🔥 开启全新对局',
        hero_mage_name: '大法师艾琳', hero_mage_title: '奥术法师', hero_mage_desc: '技能【火焰冲击】：2费点伤1点。擅长【远古雕文】发现减费法术、【寒冰护体】奥秘与高额法强清场。',
        hero_paladin_name: '圣光统帅洛萨', hero_paladin_title: '圣殿骑士', hero_paladin_desc: '技能【白银援军】：2费召1/1新兵。擅长圣盾铺场、【石丘防御者】发现嘲讽、【奇利亚斯】吸血嘲讽与圣剑。',
        hero_hunter_name: '荒野游侠雷恩', hero_hunter_title: '丛林猎手', hero_hunter_desc: '技能【稳固射击】：2费对敌英雄打2。擅长【爆炸陷阱】奥秘、【雷霆战锤】风怒双砍、剧毒与冲锋抢血。',
        diff_normal: '🍺 标准酒馆 (30血)', diff_heroic: '🐉 英雄黑龙 (40血+5甲)', diff_dungeon: '🏰 地下城闯关 (3连战+宝藏)',
        order_first: '⚡ 先手 (3张牌)', order_second: '🪙 后手 (4张+幸运币)',
        deck_current: '当前套牌', deck_curve: '📊 法力曲线 (Mana Curve)',
        deck_full: '套牌已满 22 张！可先在当前套牌中移除后再添加。', deck_limit_legendary: '传说卡牌每套牌限带 1 张！', deck_limit_copy: '同名卡牌每套牌最多携带 2 张！',
        deck_need_22: '套牌需要恰好 22 张卡牌（当前 {n}/22），也可点“智能推荐满编”！', deck_saved: '✅ 专属套牌已保存，立即开启新对局！',
        toast_secret_mounted: '同名奥秘已挂载或奥秘栏已满！', toast_recruit_full: '战场随从已满，无法召唤新兵！', toast_mirror: '❓ 奥秘触发：镜像实体复制了【{name}】！',
        cards_unit: '张', deck_label: '牌库', hand_label: '手牌', deck_tooltip: '牌库抽空后每次抽牌将受到递增的疲劳伤害',
        target_spell: '正在使用【{name}】：请点击高亮目标', target_hero_power: '英雄技能【{name}】：请选择目标',
        target_rush: '【突袭】激活：请选择要攻击的敌方随从', target_attack: '请选择要攻击的敌方目标',
        toast_explosive: '❓ 奥秘触发：爆炸陷阱！', toast_no_spell_target: '场上没有有效的法术目标！', toast_hp_used: '本回合英雄技能使用次数已用尽！',
        toast_hero_frozen: '角色已被冻结，本回合无法攻击！', toast_hero_exhausted: '你的英雄本回合攻击次数已用尽！',
        toast_cant_attack: '该随从无法主动发起攻击！', toast_minion_frozen: '随从已被冻结，无法攻击！',
        toast_rush_minion_only: '具有【突袭】的随从登场首回合只能攻击敌方随从！', toast_summoning_sick: '随从刚登场需要准备一回合（突袭/冲锋除外）！',
        toast_minion_exhausted: '该随从本回合攻击次数已用尽！', toast_rush_no_hero: '【突袭】随从登场当回合不能攻击敌方英雄！',
        toast_taunt_first: '你必须先攻击具有嘲讽的随从！', toast_cheers: '🍺 干杯！愿炉石指引你的神抽！', toast_turn: '第 {n} 回合 · 你的回合',
        tip_deck_remove: '点击移除 1 张', tip_enemy_hp: '敌方英雄技能：熔岩龙息（2费：造成1点伤害并获得1点护甲）', tip_hp_cost: '（当前消耗 {n} 费）',
        tip_secret_own: '已挂载奥秘：【{name}】', tip_secret_enemy: '敌方奥秘：触发特定条件时揭晓！', tip_windfury: ' · 风怒',
        tip_weapon_empty: '武器栏：打出武器牌后英雄可亲自发起攻击', board_empty_friendly: '— 我方战线（最多 7 名随从）—', board_empty_enemy: '— 敌方战线 —',
        your_hero: '你的英雄', card_inspect: '查看完整说明', tap_to_close: '点击空白处或按 Esc 关闭',
        audio_title: '🔊 音效与氛围', audio_bgm: '酒馆配乐', audio_sfx: '战斗音效', audio_voice: '中文配音', audio_hearth: '壁炉柴火氛围',
        audio_mute: '全部静音', audio_unmute: '取消静音',
        turn_banner_player: '你的回合', turn_banner_enemy: '{boss} 的回合', turn_banner_sub: '第 {n} 回合 · 运筹帷幄',
        ai_reveal_label: '对手打出',
        feedback_title: '💬 问题反馈与改进建议',
        feedback_subtitle: '发现 Bug、平衡问题或有新想法？填写后可一键提交至 GitHub 或复制诊断信息。',
        feedback_type_label: '反馈类型',
        feedback_type_bug: '🐛 Bug 反馈',
        feedback_type_feature: '💡 玩法建议',
        feedback_type_ui: '🎨 界面/音效',
        feedback_summary_label: '一句话标题（选填）',
        feedback_summary_ph: '例如：第 3 回合使用寒冰箭时目标高亮异常',
        feedback_desc_label: '详细描述 / 复现步骤',
        feedback_desc_ph: '请描述遇到的问题、触发前后的操作，或你希望新增的功能与体验建议...',
        feedback_include_env: '附带当前对局与设备视口信息（便于快速定位复现）',
        feedback_copy: '📋 复制诊断报告',
        feedback_github: '🚀 前往 GitHub 提交',
        feedback_empty_warn: '请先填写一点问题描述或建议内容哦',
        feedback_copied: '✅ 反馈与诊断内容已复制到剪贴板！',
        feedback_copy_fail: '复制失败，请手动选中文本框内容复制',
        feedback_opened_gh: '🚀 已打开预填好的 GitHub Issue 页面'
      },
      en: {
        you: 'You', lang_btn: '中文', lang_title: 'Switch to 中文',
        game_title: 'Tavern Cards: Arcane Era', page_title: 'Tavern Cards: Arcane Era - Card Battle',
        btn_tutorial: 'Guide', btn_tutorial_title: 'Beginner Guide', btn_new_game: 'New Game', btn_concede: 'Concede', btn_concede_title: 'Concede this match', btn_concede_confirm: 'Confirm Concede?',
        btn_deck_builder: 'Deck Builder', btn_codex: 'Codex & Rules', btn_log: 'Battle Log', btn_feedback: 'Feedback', btn_feedback_title: 'Report a bug or suggest an improvement', btn_sound: 'Toggle sound', btn_more: 'More',
        log_drawer_title: '📜 Battle Log', log_close: 'Hide', enemy_hand_title: 'Enemy hand size',
        prop_brazier: 'Poke tavern brazier', prop_gem: 'Tap arcane crystal', prop_mug: 'Drink tavern ale',
        score_wins: 'Wins', dungeon_stage: 'Dungeon Floor {n}', enemy_deck: 'Enemy Deck', turn_badge: 'Turn {n}', dungeon_badge: '🏰 Dungeon {n}/3', dungeon_suffix: ' · Dungeon Floor {n}/3 【{boss}】',
        difficulty_standard: '🍺 Standard Tavern', difficulty_heroic: '🐉 Heroic Dragon',
        sp_pill: '✨ Spell Damage +{n}',
        tip_enemy: '🐉 {boss} is plotting their moves...', tip_target: '🎯 Click a highlighted target (Esc to cancel)',
        tip_discover: '✨ Choose one of the three cards', tip_mulligan: '🃏 Finish your opening mulligan',
        tip_selected: '✨ Click the card again or click the center prompt to play it',
        tip_default: '💡 Hover a card for a big preview; click or drag glowing cards and minions to act',
        end_opponent: "Opponent's Turn", end_mulligan: 'Mulligan', end_discover: 'Choose a Card', end_done: 'End Turn ✓', end_turn: 'End Turn', end_over: 'Game Over',
        target_default: 'Choose a valid target', cancel_esc: 'Cancel (Esc)', play_drop_hint: '✨ Click here to play onto the board ✨',
        victory: 'Glorious Victory!', victory_dungeon: 'Dungeon Conquered!', defeat: 'Defeat', draw: 'Mutual Destruction!',
        victory_desc: 'A brilliant duel! You defeated {boss} — the whole tavern cheers for you!',
        victory_desc_dungeon: 'Unbelievable! You conquered all three dungeon bosses and claimed the tavern\'s highest legendary honor!',
        defeat_desc: '{boss} had the edge this time. Tune your mana curve in the 【Deck Builder】 and fight again!',
        draw_desc: 'Both heroes fell in the flames at once — a draw for the tavern history books!',
        stat_turns: 'Turns', stat_cards: 'Cards Played', stat_wins: 'Total Wins',
        stat_dmg_dealt: 'Hero Damage Dealt', stat_dmg_taken: 'Damage Taken', stat_summoned: 'Minions Summoned', stat_destroyed: 'Enemy Minions Destroyed',
        play_again: 'Play Again', change_hero: 'Change Hero',
        toast_no_mana: 'Not enough Mana!', toast_board_full: 'The board is full (max 7 minions)!',
        toast_hp_mana: 'Not enough Mana for your Hero Power!', toast_hand_full: 'Your hand is full (10 cards)!',
        toast_discover_first: 'Please finish your Discover pick first',
        rarity_legendary: '★ Legendary', rarity_epic: '◆ Epic', rarity_rare: '● Rare', rarity_common: 'Common',
        rarity_dk: '👑 Death Knight', rarity_legendary_s: '★ Legendary', rarity_epic_s: 'Epic', rarity_rare_s: 'Rare', rarity_common_s: 'Common',
        hand_legendary: '★Legend', board_legendary: '🐉Legend', hand_tap_play: 'Tap to Play',
        type_minion: 'Minion', type_weapon: 'Weapon', type_spell: 'Spell', type_secret: 'Secret',
        codex_count_suffix: 'cards in the Codex', freeze_suffix: ' and Freeze it',
        mulligan_title: 'Mulligan Phase', mulligan_desc: 'Tap cards to mark for redraw (tap again to keep), then confirm below',
        mulligan_confirm: 'Keep All & Start', mulligan_confirm_replace: 'Replace {n} & Start', mulligan_clear: 'Keep All',
        mulligan_replace: 'WILL REPLACE', mulligan_replace_sub: 'Tap to keep',
        mulligan_first: '⚡ Going first', mulligan_second: '🪙 Going second (you get a free 0-cost Lucky Coin after confirming)',
        discover_badge: '✨ Arcane Discover', discover_title_spell: 'Pick a spell (costs {n} less)', discover_title_any: 'Pick a card to add to your hand',
        discover_subtitle: 'Choose the best support card for the current board', discover_pick_btn: 'Add to Hand',
        treasure_badge: '🏰 Dungeon Floor {n} cleared!', treasure_title: 'Choose an ancient passive treasure', treasure_subtitle: 'Permanently empower this dungeon run. Next opponent: 【{boss}】', treasure_equip_btn: 'Equip · Next Floor',
        deck_title: '🃏 Tavern Deck Builder', deck_desc: 'Tap cards in the pool to add; tap entries in Current Deck to remove (max 2 copies, 1 Legendary; 22 cards total)',
        deck_tab_pool: 'Card Pool',
        deck_auto: '✨ Auto-Fill (Recommended)', deck_clear: 'Clear', deck_save: 'Save & Play This Deck', deck_close: 'Close',
        deck_filter: 'Mana filter:', deck_filter_all: 'All',
        mana_f1: '0-1', mana_f2: '2', mana_f3: '3', mana_f4: '4', mana_f5: '5', mana_f6: '6+',
        codex_title_prefix: '📖 Tavern Rules &', codex_title_suffix: 'cards in the Codex',
        codex_subtitle: 'Covers Discover, Secrets, Rush, Windfury, Lifesteal, Poisonous, Battlecry, Deathrattle, Silence & dungeon treasures',
        codex_pool_title: 'Full collectible pool & Lich King exclusive cards:', close: 'Close',
        rule_discover: '<strong class="text-purple-300">✨ Discover:</strong> Choose one of three random matching cards to add to your hand.',
        rule_secret: '<strong class="text-pink-300">❓ Secret:</strong> A hidden spell that reveals itself when your opponent meets its condition.',
        rule_rush: '<strong class="text-emerald-300">🏃 Rush / ⚡Charge:</strong> Rush can attack minions the turn it is played; Charge can attack heroes too.',
        rule_lifesteal: '<strong class="text-rose-300">🩸 Lifesteal:</strong> Restore Health to your hero equal to the damage dealt.',
        rule_poisonous: '<strong class="text-lime-300">☠️ Poisonous:</strong> Destroy any non-Divine-Shield minion damaged by this minion.',
        rule_windfury: '<strong class="text-teal-300">🌪️ Windfury:</strong> Can attack twice each turn!',
        rule_taunt: '<strong class="text-amber-300">🛡️ Taunt / ✨Divine Shield:</strong> Taunt must be attacked first; Divine Shield blocks the first damage.',
        rule_freeze: '<strong class="text-sky-300">❄️ Freeze / 🔇Silence:</strong> Frozen minions skip their next attack; Silence removes all keywords and buffs.',
        newgame_title: '⚔️ Choose Your Hero & Game Mode', newgame_back: 'Back to Game',
        newgame_step1: '1. Choose your hero (each with unique art and a class deck):', newgame_step2: '2. Choose a game mode:', newgame_step3: '3. Turn order:',
        newgame_dungeon_note: 'Dungeon Run challenges 3 bosses in a row, awarding a passive treasure pick after each of the first two wins.',
        newgame_start: '🔥 Start a New Match',
        hero_mage_name: 'Archmage Eileen', hero_mage_title: 'Arcane Mage', hero_mage_desc: 'Hero Power 【Fireblast】: 2 mana, deal 1 damage. Excels at 【Primordial Glyph】 Discover discounts, 【Ice Barrier】 Secrets and big Spell Damage clears.',
        hero_paladin_name: 'Marshal Lothar', hero_paladin_title: 'Paladin', hero_paladin_desc: 'Hero Power 【Reinforce】: 2 mana, summon a 1/1 Recruit. Excels at Divine Shield boards, 【Stonehill Defender】 Taunt Discover, 【Zilliax】 Lifesteal and holy blades.',
        hero_hunter_name: 'Ranger Wren', hero_hunter_title: 'Hunter', hero_hunter_desc: 'Hero Power 【Steady Shot】: 2 mana, deal 2 damage to the enemy hero. Excels at 【Explosive Trap】 Secrets, 【Doomhammer】 Windfury double strikes, Poisonous and Charge burst.',
        diff_normal: '🍺 Standard Tavern (30 HP)', diff_heroic: '🐉 Heroic Dragon (40 HP + 5 Armor)', diff_dungeon: '🏰 Dungeon Run (3 battles + treasures)',
        order_first: '⚡ First (3 cards)', order_second: '🪙 Second (4 cards + The Coin)',
        deck_current: 'Current Deck', deck_curve: '📊 Mana Curve',
        deck_full: 'Deck is full (22 cards)! Remove a card from Current Deck first.', deck_limit_legendary: 'Legendary cards: max 1 copy per deck!', deck_limit_copy: 'Max 2 copies of the same card per deck!',
        deck_need_22: 'Your deck needs exactly 22 cards (currently {n}/22). You can also tap "Auto-Fill"!', deck_saved: '✅ Your custom deck is saved — starting a new match!',
        toast_secret_mounted: 'That Secret is already active or your Secret slots are full!', toast_recruit_full: 'The board is full — cannot summon a Recruit!', toast_mirror: '❓ Secret triggered: Mirror Entity copied 【{name}】!',
        cards_unit: 'cards', deck_label: 'Deck', hand_label: 'Hand', deck_tooltip: 'When your deck is empty, each draw deals increasing fatigue damage',
        target_spell: 'Using 【{name}】: click a highlighted target', target_hero_power: 'Hero Power 【{name}】: choose a target',
        target_rush: '【Rush】 active: choose an enemy minion to attack', target_attack: 'Choose an enemy target to attack',
        toast_explosive: '❓ Secret triggered: Explosive Trap!', toast_no_spell_target: 'No valid spell target on the board!', toast_hp_used: 'Hero Power already used this turn!',
        toast_hero_frozen: 'Frozen — cannot attack this turn!', toast_hero_exhausted: 'Your hero has already attacked this turn!',
        toast_cant_attack: 'This minion cannot attack!', toast_minion_frozen: 'This minion is Frozen and cannot attack!',
        toast_rush_minion_only: '【Rush】 minions can only attack enemy minions on the turn they are played!', toast_summoning_sick: 'This minion just arrived and needs a turn to prepare (except Rush/Charge)!',
        toast_minion_exhausted: 'This minion has already attacked this turn!', toast_rush_no_hero: '【Rush】 minions cannot attack the enemy hero on the turn they are played!',
        toast_taunt_first: 'You must attack a Taunt minion first!', toast_cheers: '🍺 Cheers! May the Hearthstone guide your topdecks!', toast_turn: 'Turn {n} · Your turn',
        tip_deck_remove: 'Click to remove 1 copy', tip_enemy_hp: 'Enemy Hero Power: Molten Dragon Breath (2 mana: deal 1 damage and gain 1 Armor)', tip_hp_cost: ' (Current cost: {n} mana)',
        tip_secret_own: 'Active Secret: 【{name}】', tip_secret_enemy: 'Enemy Secret: reveals when its condition is met!', tip_windfury: ' · Windfury',
        tip_weapon_empty: 'Weapon slot: play a weapon card and your hero can attack directly', board_empty_friendly: '— Your board (max 7 minions) —', board_empty_enemy: '— Enemy board —',
        your_hero: 'Your hero', card_inspect: 'Inspect full text', tap_to_close: 'Tap outside or press Esc to close',
        audio_title: '🔊 Sound & Ambiance', audio_bgm: 'Tavern Music', audio_sfx: 'Sound Effects', audio_voice: 'Mandarin Voices', audio_hearth: 'Hearth Crackle',
        audio_mute: 'Mute All', audio_unmute: 'Unmute',
        turn_banner_player: 'Your Turn', turn_banner_enemy: "{boss}'s Turn", turn_banner_sub: 'Turn {n} · Make your move',
        ai_reveal_label: 'Opponent Played',
        feedback_title: '💬 Feedback & Bug Report',
        feedback_subtitle: 'Spotted a bug, balance issue, or idea? Open a pre-filled GitHub Issue or copy the diagnostic report.',
        feedback_type_label: 'Category',
        feedback_type_bug: '🐛 Bug Report',
        feedback_type_feature: '💡 Suggestion',
        feedback_type_ui: '🎨 UI / Audio',
        feedback_summary_label: 'Short Title (optional)',
        feedback_summary_ph: 'e.g., Frostbolt target highlight glitch on Turn 3',
        feedback_desc_label: 'Details / Steps to Reproduce',
        feedback_desc_ph: 'Describe what happened, steps to reproduce, or any feature/UI/audio ideas...',
        feedback_include_env: 'Include current match & viewport diagnostics (helps reproduce faster)',
        feedback_copy: '📋 Copy Report',
        feedback_github: '🚀 Open GitHub Issue',
        feedback_empty_warn: 'Please enter a short description or suggestion first',
        feedback_copied: '✅ Feedback report copied to clipboard!',
        feedback_copy_fail: 'Copy failed — please select and copy the text manually',
        feedback_opened_gh: '🚀 Opened pre-filled GitHub Issue tab'
      }
    };
    function t(key, vars) {
      let s = (I18N[currentLang] && I18N[currentLang][key] !== undefined) ? I18N[currentLang][key] : (I18N.zh[key] !== undefined ? I18N.zh[key] : key);
      if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
      return s;
    }

    // 战报消息模板（{...} 为占位符；卡牌名随 CARD_EN 自动切换）
    const LOG_T = {
      zh: {
        fatigue: '⚠️ {who}牌库已空！受到 {n} 点疲劳伤害！',
        mill: '🔥 {who}手牌已满，【{name}】被爆牌销毁！',
        divineShield: '✨ 【{name}】的圣盾抵消了伤害！',
        drawOnDamage: '⛓️ 【{name}】受到伤害，触发抽一张牌！',
        poisonous: '☠️ 剧毒生效，直接消灭【{name}】！',
        secret_armor: '❓ 奥秘揭晓！【寒冰护体】触发，立即获得 8 点护甲！',
        secret_aoe: '❓ 奥秘揭晓！【爆炸陷阱】引爆，对所有敌人造成 {dmg} 点伤害！',
        secret_copy: '❓ 奥秘揭晓！【镜像实体】召唤了【{name}】的镜像复制！',
        minion_died: '💀 【{name}】阵亡。',
        dr_draw: '💀 亡语触发：【{name}】抽一张牌。',
        dr_golem: '⚙️ 亡语触发：召唤了 2/1 的【损坏的傀儡】。',
        dr_slime: '🧪 亡语触发：召唤了 1/2 嘲讽【剧毒泥浆怪】。',
        dr_sheep: '💣 【自爆绵羊】爆炸！对全场所有随从造成 2 点伤害！',
        dr_boombot: '🧨 砰砰机器人爆炸，对{label}造成 {dmg} 点伤害！',
        discover_pick: '✨ 你通过【发现】选择了【{name}】置入手牌！',
        secret_play: '❓ {who}挂上了一道神秘的【奥秘】！',
        weapon_equip: '⚔️ {who}装备了武器【{name}】({atk}/{dur})。',
        summon: '📣 {who}召唤了【{name}】({atk}/{hp})。',
        dr_boom_summon: '🤖 砰砰博士召唤了两个【砰砰机器人】！',
        battlecry_dmg: '🏹 【{name}】战吼对{label}造成 {dmg} 点伤害。',
        battlecry_buff: '☀️ 【{name}】使{label}获得 +1/+1。',
        battlecry_silence: '🔇 【{name}】沉默了{label}！',
        coin: '🪙 {who}使用【幸运币】，本回合获得 1 颗法力水晶。',
        glyph: '🔯 {who}施放【{name}】，开启奥术发现！',
        army_buff: '🛡️ {who}施放【{name}】，全体友方随从获得 +2/+2 与圣盾！',
        siphon: '🩸 {who}施放【暗影虹吸】消灭了{label}，并恢复 {heal} 点生命！',
        draw_spell: '📘 {who}施放【{name}】，抽 {n} 张牌。',
        missiles: '☄️ {who}施放【奥术飞弹】，发射 {n} 枚飞弹！',
        polymorph: '🐑 {who}施放【变形术】，将【{name}】变成了 1/1 的绵羊！',
        holy_nova: '🌟 {who}施放【神圣新星】，对所有敌人造成 {dmg} 点伤害并为友方恢复 2 点生命！',
        flamestrike: '🌋 {who}施放【{name}】，对所有敌方随从造成 {dmg} 点伤害！',
        base_dmg: '🔥 {who}对{label}施放【{name}】，造成 {dmg} 点伤害{freeze}！',
        hp_recruit: '🛡️ 你使用【白银援军】，召唤了白银新兵。',
        hp_hunter: '🏹 你使用【稳固射击】，对{boss}造成 2 点伤害！',
        hp_mage: '🔥 你使用【火焰冲击】，对{label}造成 1 点伤害。',
        hero_atk_minion: '⚔️ {who}劈砍{label}！',
        hero_atk_hero: '⚔️ {who}直击敌方英雄，造成 {dmg} 点伤害！',
        weapon_break: '🔨 武器【{name}】耐久耗尽碎裂。',
        minion_vs_minion: '⚔️ 【{name}】与{label}激烈交锋！',
        minion_atk: '⚔️ 【{name}】攻击{label}，造成 {dmg} 点伤害！',
        lich_king_gift: '👑 【巫妖王阿尔萨斯】赐予了一张死亡骑士神卡！',
        rag_snipe: '☄️ “让火焰净化一切！”【{name}】轰击{label}造成 {dmg} 点伤害！',
        turn_player: '🌟 === 第 {n} 回合：你的回合 ({mana} 法力) ===',
        turn_enemy: '🐉 === {boss}的回合 ({mana} 法力) ===',
        boss_hunter: '🏹 {boss}使用【暗影冷箭】，对你的英雄造成 2 点伤害！',
        boss_frost: '❄️ {boss}使用【凛冬吐息】，冻结{label}并造成 1 点伤害！',
        boss_dragon: '🔥 {boss}使用【熔岩龙息】，获得 {n} 点护甲并对{label}造成 {n} 点伤害！',
        game_start: '🍺 对决打响！你是【{hero}】，迎战【{boss}】！',
        concede: '你认输了本局对战。'
      },
      en: {
        fatigue: '⚠️ {who} deck is empty! Takes {n} fatigue damage!',
        mill: '🔥 {who} hand is full! 【{name}】 is milled and destroyed!',
        divineShield: '✨ 【{name}】 Divine Shield blocked the damage!',
        drawOnDamage: '⛓️ 【{name}】 took damage and drew a card!',
        poisonous: '☠️ Poisonous! 【{name}】 was destroyed instantly!',
        secret_armor: '❓ Secret revealed! 【Ice Barrier】 triggered — gained 8 Armor!',
        secret_aoe: '❓ Secret revealed! 【Explosive Trap】 detonated, dealing {dmg} damage to all enemies!',
        secret_copy: '❓ Secret revealed! 【Mirror Entity】 summoned a copy of 【{name}】!',
        minion_died: '💀 【{name}】 died.',
        dr_draw: '💀 Deathrattle: 【{name}】 drew a card.',
        dr_golem: '⚙️ Deathrattle: Summoned a 2/1 【Damaged Golem】.',
        dr_slime: '🧪 Deathrattle: Summoned a 1/2 Taunt 【Sludge】.',
        dr_sheep: '💣 【Explosive Sheep】 exploded! Dealt 2 damage to all minions!',
        dr_boombot: '🧨 Boom Bot exploded, dealing {dmg} damage to {label}!',
        discover_pick: '✨ You Discovered 【{name}】 and added it to your hand!',
        secret_play: '❓ {who} played a mysterious 【Secret】!',
        weapon_equip: '⚔️ {who} equipped 【{name}】 ({atk}/{dur}).',
        summon: '📣 {who} summoned 【{name}】 ({atk}/{hp}).',
        dr_boom_summon: '🤖 Dr. Boom summoned two 【Boom Bots】!',
        battlecry_dmg: '🏹 【{name}】 Battlecry dealt {dmg} damage to {label}.',
        battlecry_buff: '☀️ 【{name}】 gave {label} +1/+1.',
        battlecry_silence: '🔇 【{name}】 Silenced {label}!',
        coin: '🪙 {who} used 【Lucky Coin】 and gained 1 Mana Crystal this turn.',
        glyph: '🔯 {who} cast 【{name}】 and opened Arcane Discover!',
        army_buff: '🛡️ {who} cast 【{name}】 — all friendly minions gained +2/+2 and Divine Shield!',
        siphon: '🩸 {who} cast 【Siphon Soul】, destroying {label} and restoring {heal} Health!',
        draw_spell: '📘 {who} cast 【{name}】 and drew {n} cards.',
        missiles: '☄️ {who} cast 【Arcane Missiles】, firing {n} missiles!',
        polymorph: '🐑 {who} cast 【Polymorph】, turning 【{name}】 into a 1/1 Sheep!',
        holy_nova: '🌟 {who} cast 【Holy Nova】, dealing {dmg} damage to all enemies and restoring 2 Health to friends!',
        flamestrike: '🌋 {who} cast 【{name}】, dealing {dmg} damage to all enemy minions!',
        base_dmg: '🔥 {who} cast 【{name}】 on {label}, dealing {dmg} damage{freeze}!',
        hp_recruit: '🛡️ You used 【Reinforce】 and summoned a Silver Hand Recruit.',
        hp_hunter: '🏹 You used 【Steady Shot】, dealing 2 damage to {boss}!',
        hp_mage: '🔥 You used 【Fireblast】, dealing 1 damage to {label}.',
        hero_atk_minion: '⚔️ {who} slashed {label}!',
        hero_atk_hero: '⚔️ {who} struck the enemy hero for {dmg} damage!',
        weapon_break: '🔨 Weapon 【{name}】 broke — its durability is spent.',
        minion_vs_minion: '⚔️ 【{name}】 clashed with {label}!',
        minion_atk: '⚔️ 【{name}】 attacked {label}, dealing {dmg} damage!',
        lich_king_gift: '👑 【The Lich King】 granted a Death Knight card!',
        rag_snipe: '☄️ “Let the flames cleanse all!” 【{name}】 blasted {label} for {dmg} damage!',
        turn_player: '🌟 === Turn {n}: Your turn ({mana} Mana) ===',
        turn_enemy: "🐉 === {boss}'s turn ({mana} Mana) ===",
        boss_hunter: '🏹 {boss} used 【Shadow Arrow】, dealing 2 damage to your hero!',
        boss_frost: "❄️ {boss} used 【Winter's Breath】, Freezing {label} and dealing 1 damage!",
        boss_dragon: '🔥 {boss} used 【Molten Breath】, gaining {n} Armor and dealing {n} damage to {label}!',
        game_start: '🍺 The duel begins! You are 【{hero}】, facing 【{boss}】!',
        concede: 'You conceded the match.'
      }
    };
    function logT(key, vars) {
      let s = (LOG_T[currentLang] && LOG_T[currentLang][key] !== undefined) ? LOG_T[currentLang][key] : (LOG_T.zh[key] !== undefined ? LOG_T.zh[key] : key);
      if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
      return s;
    }
    // 所有格（疲劳/爆牌两条日志用）：英文 Your / Boss's，中文 你 / BOSS名
    function possName(side) {
      if (side.isPlayer) return currentLang === 'en' ? 'Your' : '你';
      const name = getEnemyBossName();
      return currentLang === 'en' ? name + "'s" : name;
    }

    // 运行时换名：把卡牌/英雄/BOSS/宝藏的名称与描述切换到当前语言。
    // 首次调用时先把中文原文备份到 _nameZh/_descZh 等字段，之后双向切换都从备份恢复。
    function applyCardLanguage(lang) {
      Object.values(CARD_DB).forEach(tpl => {
        if (tpl._nameZh === undefined) { tpl._nameZh = tpl.name; tpl._descZh = tpl.desc; }
        const en = CARD_EN[tpl.id];
        if (lang === 'en' && en) { tpl.name = en.name; tpl.desc = en.desc; }
        else { tpl.name = tpl._nameZh; tpl.desc = tpl._descZh; }
      });
      Object.keys(HERO_CLASSES).forEach(id => {
        const cfg = HERO_CLASSES[id];
        if (cfg._nameZh === undefined) { cfg._nameZh = cfg.name; cfg._titleZh = cfg.title; cfg._skillNameZh = cfg.skillName; cfg._skillDescZh = cfg.skillDesc; }
        const en = HERO_EN[id];
        if (lang === 'en' && en) { cfg.name = en.name; cfg.title = en.title; cfg.skillName = en.skillName; cfg.skillDesc = en.skillDesc; }
        else { cfg.name = cfg._nameZh; cfg.title = cfg._titleZh; cfg.skillName = cfg._skillNameZh; cfg.skillDesc = cfg._skillDescZh; }
      });
      DUNGEON_BOSSES.forEach((boss, i) => {
        if (boss._nameZh === undefined) { boss._nameZh = boss.name; boss._skillTitleZh = boss.skillTitle; }
        const en = BOSS_EN[i];
        if (lang === 'en' && en) { boss.name = en.name; boss.skillTitle = en.skillTitle; }
        else { boss.name = boss._nameZh; boss.skillTitle = boss._skillTitleZh; }
      });
      PASSIVE_TREASURES.forEach(tr => {
        if (tr._nameZh === undefined) { tr._nameZh = tr.name; tr._descZh = tr.desc; }
        const en = TREASURE_EN[tr.id];
        if (lang === 'en' && en) { tr.name = en.name; tr.desc = en.desc; }
        else { tr.name = tr._nameZh; tr.desc = tr._descZh; }
      });
      // 已在场的随从实例名随语言同步（手牌读模板名，自动同步）
      [Game.player, Game.enemy].forEach(side => {
        if (!side) return;
        side.board.forEach(m => { const tpl = CARD_DB[m.cardId]; if (tpl) m.name = tpl.name; });
      });
    }

    // 静态文案（data-i18n）应用到当前语言；动态文案由 renderAll / checkGameOver 等用 t() 实时取。
    function applyUILanguage() {
      document.documentElement.lang = currentLang === 'en' ? 'en' : 'zh-CN';
      document.title = t('page_title');
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = t(key);
      });
      document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        el.innerHTML = t(key);
      });
      document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        el.title = t(key);
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.placeholder = t(key);
      });
      const langBtn = document.getElementById('btn-lang-toggle');
      if (langBtn) {
        langBtn.querySelector('span:last-child').textContent = t('lang_btn');
        langBtn.title = t('lang_title');
      }
      const menuLangLabel = document.getElementById('menu-lang-label');
      if (menuLangLabel) {
        menuLangLabel.textContent = currentLang === 'en' ? '切换到中文' : 'English';
      }
    }

    function getCardTypeLabel(tpl) {
      if (tpl.secretType) return t('type_secret');
      if (tpl.type === 'minion') return t('type_minion');
      if (tpl.type === 'weapon') return t('type_weapon');
      return t('type_spell');
    }

    function getRarityShortLabel(tpl) {
      if (tpl.id && tpl.id.startsWith('dk_')) return t('rarity_dk');
      if (tpl.rarity === 'legendary') return t('rarity_legendary_s');
      if (tpl.rarity === 'epic') return t('rarity_epic_s');
      if (tpl.rarity === 'rare') return t('rarity_rare_s');
      return t('rarity_common_s');
    }

    function syncAudioPopoverUI() {
      const api = typeof window !== 'undefined' ? window.TavernAudio : null;
      const s = (api && typeof api.getSettings === 'function')
        ? api.getSettings()
        : { bgmVol: 0.35, sfxVol: 0.75, hearth: true, muted: false };
      const bgmPct = Math.round(Math.max(0, Math.min(1, Number(s.bgmVol) || 0)) * 100);
      const sfxPct = Math.round(Math.max(0, Math.min(1, Number(s.sfxVol) || 0)) * 100);

      const bgmSlider = document.getElementById('audio-bgm-slider');
      const bgmVal = document.getElementById('audio-bgm-val');
      if (bgmSlider) bgmSlider.value = String(bgmPct);
      if (bgmVal) bgmVal.textContent = `${bgmPct}%`;

      const sfxSlider = document.getElementById('audio-sfx-slider');
      const sfxVal = document.getElementById('audio-sfx-val');
      if (sfxSlider) sfxSlider.value = String(sfxPct);
      if (sfxVal) sfxVal.textContent = `${sfxPct}%`;

      const voicePct = Math.round((s.voiceVol ?? 0.8) * 100);
      document.getElementById('audio-voice-slider').value = String(voicePct);
      document.getElementById('audio-voice-val').textContent = `${voicePct}%`;

      const hearthBtn = document.getElementById('audio-hearth-toggle');
      if (hearthBtn) hearthBtn.setAttribute('aria-checked', s.hearth ? 'true' : 'false');

      const muteIcon = document.getElementById('audio-mute-icon');
      const muteLabel = document.getElementById('audio-mute-label');
      if (muteIcon) muteIcon.textContent = s.muted ? '🔊' : '🔇';
      if (muteLabel) muteLabel.textContent = s.muted ? t('audio_unmute') : t('audio_mute');

      const icon = s.muted ? '🔇' : '🔊';
      const headerBtn = document.getElementById('btn-sound-toggle');
      if (headerBtn) headerBtn.textContent = icon;
      const menuIcon = document.getElementById('menu-sound-icon');
      if (menuIcon) menuIcon.textContent = icon;
    }

    function setLanguage(lang) {
      currentLang = (lang === 'en') ? 'en' : 'zh';
      try { localStorage.setItem('hs_tavern_lang', currentLang); } catch (e) {}
      applyCardLanguage(currentLang);
      applyUILanguage();
      syncAudioPopoverUI();
      if (window.TutorialGuide && typeof window.TutorialGuide.setLanguage === 'function') {
        window.TutorialGuide.setLanguage(currentLang);
      }
      if (!document.getElementById('codex-modal').classList.contains('hidden')) populateCodexModal();
      if (Game.phase === 'mulligan' && !document.getElementById('mulligan-modal').classList.contains('hidden')) {
        renderMulliganModal();
      }
      if (!document.getElementById('deckbuilder-modal').classList.contains('hidden')) {
        renderDeckBuilder();
      }
      if (Game.activeDiscover && !document.getElementById('discover-modal').classList.contains('hidden')) {
        renderActiveDiscoverModal();
      }
      if (Game.lastGameOver && !document.getElementById('gameover-modal').classList.contains('hidden')) {
        renderGameOverTexts();
      }
      updateTargetingText();
      renderAll();
    }

    function getRecommendedCardIds(heroId) {
      if (heroId === 'mage') {
        return [
          'arcane_missiles', 'mana_wyrm', 'mana_wyrm', 'elven_archer',
          'primordial_glyph', 'primordial_glyph', 'frostbolt', 'frostbolt',
          'kobold_geomancer', 'arcane_intellect', 'mirror_entity', 'ice_barrier',
          'stonehill_defender', 'astral_mystic', 'fireball', 'fireball',
          'polymorph', 'azure_drake', 'zilliax', 'flamestrike',
          'lich_king', 'ragnaros'
        ];
      }
      if (heroId === 'paladin') {
        return [
          'argent_squire', 'argent_squire', 'goldshire_footman', 'loot_hoarder',
          'stonehill_defender', 'stonehill_defender', 'acolyte_of_pain', 'harvest_golem',
          'shattered_sun', 'shattered_sun', 'truesilver_champion', 'truesilver_champion',
          'senjin_shieldmasta', 'spellbreaker', 'holy_nova', 'zilliax',
          'sludge_belcher', 'argent_commander', 'siphon_soul', 'dr_boom',
          'lich_king', 'ragnaros'
        ];
      }
      return [
        'arcane_missiles', 'elven_archer', 'argent_squire', 'explosive_trap',
        'explosive_trap', 'frostbolt', 'loot_hoarder', 'emperor_cobra',
        'fiery_war_axe', 'fiery_war_axe', 'wolfrider', 'wolfrider',
        'harvest_golem', 'astral_mystic', 'fireball', 'spellbreaker',
        'doomhammer', 'zilliax', 'argent_commander', 'argent_commander',
        'dr_boom', 'lich_king'
      ];
    }

    let uidSeed = 1;
    function createCardInstance(cardId, costOverride = null) {
      const tpl = CARD_DB[cardId];
      return {
        uid: 'c_' + (uidSeed++),
        cardId: tpl.id,
        cost: costOverride !== null ? Math.max(0, costOverride) : tpl.cost
      };
    }

    function createMinionInstance(cardId, owner) {
      const tpl = CARD_DB[cardId];
      const kw = tpl.keywords || [];
      let bonusAtk = 0;
      let bonusHp = 0;
      if (owner === 'player' && Game.activeTreasures.includes('silver_horn')) {
        bonusAtk = 1;
        bonusHp = 1;
      }
      const charge = kw.includes('charge');
      const rush = kw.includes('rush');
      const windfury = kw.includes('windfury');
      if (owner === 'player') Game.minionsSummoned += 1;
      return {
        uid: 'm_' + (uidSeed++),
        owner,
        cardId: tpl.id,
        name: tpl.name,
        atk: tpl.atk + bonusAtk,
        baseAtk: tpl.atk,
        hp: tpl.hp + bonusHp,
        maxHp: tpl.hp + bonusHp,
        taunt: kw.includes('taunt'),
        divineShield: kw.includes('divineShield'),
        lifesteal: kw.includes('lifesteal'),
        poisonous: kw.includes('poisonous'),
        windfury,
        charge,
        rush,
        summonedThisTurn: true,
        frozen: false,
        silenced: false,
        cantAttack: Boolean(tpl.cantAttack),
        endTurnSnipe: tpl.endTurnSnipe || 0,
        endTurnDKCard: Boolean(tpl.endTurnDKCard),
        spellPower: tpl.spellPower || 0,
        passive: tpl.passive || null,
        deathrattle: tpl.deathrattle || null,
        exhausted: !(charge || rush),
        attacksLeft: windfury ? 2 : 1
      };
    }

    // =========================================================================
    // 4. 游戏全局状态机（含组牌工坊与地下城连战状态）
    // =========================================================================
    const Game = {
      heroClass: 'mage',
      difficulty: 'normal', // 'normal' | 'heroic' | 'dungeon'
      turnOrder: 'first',
      wins: 0,

      // 组牌工坊自定义套牌
      customDecks: {},
      builderDraft: [],
      builderFilter: 'all',
      builderTab: 'pool',
      builderCurveOpen: null,

      // 弹窗与未提交状态保护
      pendingNewGame: null,
      activeDiscover: null,
      lastGameOver: null,
      modalStack: [],

      // 地下城闯关进度
      dungeonStage: 0, // 0, 1, 2
      activeTreasures: [],

      phase: 'mulligan', // 'mulligan' | 'player' | 'discover' | 'enemy' | 'gameover'
      turnNumber: 1,
      cardsPlayedCount: 0,
      // 终局统计（F2）：对敌方英雄总伤害 / 受到的总伤害 / 召唤随从数 / 消灭敌方随从数
      dmgDealtToEnemyHero: 0,
      dmgTakenToHero: 0,
      minionsSummoned: 0,
      minionsDestroyed: 0,
      mulliganChoices: [],
      historyItems: [],

      selectedHandUid: null,
      pendingAction: null,
      isDragging: false,

      player: null,
      enemy: null
    };

    function loadSavedData() {
      try {
        const savedWins = localStorage.getItem('hs_tavern_wins');
        if (savedWins) Game.wins = Math.max(0, parseInt(savedWins, 10) || 0);
        const savedDecks = localStorage.getItem('hs_tavern_decks_v2');
        if (savedDecks) Game.customDecks = JSON.parse(savedDecks) || {};
      } catch (e) {}
    }

    function savePersistentData() {
      try {
        localStorage.setItem('hs_tavern_wins', String(Game.wins));
        localStorage.setItem('hs_tavern_decks_v2', JSON.stringify(Game.customDecks));
      } catch (e) {}
    }

    function buildDeckFromList(cardIds, applySpellOrb = false) {
      const deck = cardIds.map(cid => {
        const tpl = CARD_DB[cid];
        const discount = (applySpellOrb && tpl.type === 'spell') ? 1 : 0;
        return createCardInstance(cid, Math.max(0, tpl.cost - discount));
      });
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      return deck;
    }

    function getPlayerDeckCardIds(heroId) {
      const custom = Game.customDecks[heroId];
      if (Array.isArray(custom) && custom.length === 22 && custom.every(id => CARD_DB[id])) {
        return [...custom];
      }
      return getRecommendedCardIds(heroId);
    }

    function createParticipant(isPlayer) {
      let maxHp = 30;
      let startArmor = 0;
      let startMana = 0;
      let bossCfg = null;

      if (isPlayer) {
        if (Game.activeTreasures.includes('tree_of_life')) maxHp += 10;
        if (Game.activeTreasures.includes('astral_crystal')) startMana = 1;
      } else {
        if (Game.difficulty === 'heroic') {
          maxHp = 40;
          startArmor = 5;
        } else if (Game.difficulty === 'dungeon') {
          bossCfg = DUNGEON_BOSSES[Game.dungeonStage] || DUNGEON_BOSSES[0];
          maxHp = bossCfg.hp;
          startArmor = bossCfg.armor;
        }
      }

      const cardList = isPlayer
        ? getPlayerDeckCardIds(Game.heroClass)
        : getRecommendedCardIds(bossCfg && bossCfg.mode === 'hunter' ? 'hunter' : 'mage');

      return {
        isPlayer,
        bossCfg,
        hp: maxHp,
        maxHp,
        armor: startArmor,
        atk: 0,
        frozen: false,
        attacksDoneThisTurn: 0,
        heroPowerUsesThisTurn: 0,
        mana: startMana,
        maxMana: startMana,
        fatigue: 0,
        weapon: null,
        secrets: [], // [{ cardId, secretType, name, color }]
        deck: buildDeckFromList(cardList, isPlayer && Game.activeTreasures.includes('orb_of_khadgar')),
        hand: [],
        board: []
      };
    }

    // =========================================================================
    // 5. UI 辅助工具：日志、左侧历史行动条、悬停高清大卡预览、物理冲撞动画
    // =========================================================================
    function addLog(msg, tone = 'info', icon = '⚔️') {
      const list = document.getElementById('battle-log-list');
      const div = document.createElement('div');
      const colorMap = {
        player: 'border-sky-500/60 bg-sky-950/40 text-sky-100',
        enemy: 'border-red-500/60 bg-red-950/40 text-red-100',
        event: 'border-amber-500/60 bg-amber-950/40 text-amber-100',
        info: 'border-stone-700 bg-stone-900/70 text-stone-300'
      };
      div.className = `p-1.5 rounded border-l-2 ${colorMap[tone] || colorMap.info} leading-snug`;
      div.textContent = msg;
      list.prepend(div);
      while (list.children.length > 50) list.removeChild(list.lastChild);

      // 更新左侧炉石动作历史磁贴栏
      if (tone === 'player' || tone === 'enemy' || tone === 'event') {
        Game.historyItems.unshift({ msg, tone, icon });
        if (Game.historyItems.length > 7) Game.historyItems.pop();
        renderHistoryStrip();
      }
    }

    function renderHistoryStrip() {
      const strip = document.getElementById('history-strip');
      strip.innerHTML = '';
      Game.historyItems.forEach(item => {
        const tile = document.createElement('div');
        const border = item.tone === 'player' ? 'border-sky-400 bg-sky-950/90' : item.tone === 'enemy' ? 'border-red-400 bg-red-950/90' : 'border-amber-400 bg-amber-950/90';
        tile.className = `w-8 h-8 rounded-lg border-2 ${border} flex items-center justify-center text-sm cursor-help shadow transition hover:scale-110`;
        tile.textContent = item.icon;
        tile.title = item.msg;
        strip.appendChild(tile);
      });
    }

    function getCardRarityClass(tpl) {
      if (!tpl) return 'card-rarity-common';
      if (tpl.rarity === 'legendary') return 'card-rarity-legendary';
      if (tpl.rarity === 'epic') return 'card-rarity-epic';
      if (tpl.rarity === 'rare') return 'card-rarity-rare';
      return 'card-rarity-common';
    }

    function getCardArtWindowClass(tpl) {
      if (!tpl) return 'card-art-spell';
      if (tpl.type === 'minion') return 'card-art-minion';
      if (tpl.type === 'weapon') return 'card-art-weapon';
      return 'card-art-spell';
    }

    function getDragonCrestHtml(tpl, compact = false) {
      if (!tpl || tpl.rarity !== 'legendary') return '';
      const label = compact ? t('hand_legendary') : t('rarity_legendary_s');
      return `<div class="card-dragon-crest${compact ? ' card-dragon-crest-compact' : ''}">🐉 ${label}</div>`;
    }

    function buildCardDetailMarkup(tpl, currentCost = null, sp = 0, curAtk = null, curHp = null) {
      const costVal = currentCost !== null ? currentCost : tpl.cost;
      const rarityName = tpl.rarity === 'legendary' ? t('rarity_legendary') : tpl.rarity === 'epic' ? t('rarity_epic') : tpl.rarity === 'rare' ? t('rarity_rare') : t('rarity_common');
      return `
        <div class="hs-card-frame ${getCardRarityClass(tpl)} relative rounded-2xl border-2 p-3 shadow-2xl">
          ${getDragonCrestHtml(tpl, false)}
          <div class="flex items-center justify-between mb-1.5">
            <span class="w-8 h-8 rounded-full mana-crystal-orb border-2 border-sky-100 text-white font-black text-base flex items-center justify-center">${costVal}</span>
            <span class="text-xs font-bold text-amber-200">${rarityName}</span>
          </div>
          <div class="h-40 ${getCardArtWindowClass(tpl)} shadow-inner">${tpl.art}</div>
          <div class="hs-ribbon py-1 px-2 rounded my-2 text-center font-fantasy font-black text-amber-100 text-sm">${tpl.name}</div>
          <div class="hs-parchment rounded-lg p-3 text-xs sm:text-sm font-semibold text-center leading-relaxed min-h-[72px] flex items-center justify-center">
            <div>${formatCardDesc(tpl, sp, true)}</div>
          </div>
          <div class="flex justify-between items-center mt-2.5 px-1 min-h-[26px]">
            ${tpl.type !== 'spell'
              ? `<span class="px-2.5 py-0.5 rounded-full atk-sword-orb text-stone-950 font-black text-xs border border-amber-950">⚔️ ${curAtk !== null ? curAtk : tpl.atk}</span>`
              : '<span></span>'}
            <span class="text-xs text-amber-200/85 font-bold">${getCardTypeLabel(tpl)}</span>
            ${tpl.type === 'minion'
              ? `<span class="px-2.5 py-0.5 rounded-full hp-blood-orb text-white border-red-950 font-black text-xs border">❤️ ${curHp !== null ? curHp : tpl.hp}</span>`
              : tpl.type === 'weapon'
                ? `<span class="px-2.5 py-0.5 rounded-full bg-stone-600 text-white border-stone-300 font-black text-xs border">🛡️ ${tpl.durability}</span>`
                : '<span></span>'}
          </div>
        </div>
      `;
    }

    function showCardZoom(tpl, currentCost = null, sp = 0, curAtk = null, curHp = null) {
      const box = document.getElementById('card-zoom-preview');
      if (!tpl || window.innerWidth < 768) {
        box.classList.add('hidden');
        return;
      }
      box.innerHTML = buildCardDetailMarkup(tpl, currentCost, sp, curAtk, curHp);
      box.classList.remove('hidden');
      box.classList.add('flex');
    }

    function hideCardZoom() {
      const box = document.getElementById('card-zoom-preview');
      box.classList.add('hidden');
      box.classList.remove('flex');
    }

    function openCardDetailModal(tpl, currentCost = null, sp = 0, curAtk = null, curHp = null) {
      const modal = document.getElementById('card-detail-modal');
      const content = document.getElementById('card-detail-content');
      if (!modal || !content || !tpl) return;
      hideCardZoom();
      content.innerHTML = `
        ${buildCardDetailMarkup(tpl, currentCost, sp, curAtk, curHp)}
        <div class="text-center mt-2.5 text-xs text-stone-300">${t('tap_to_close')}</div>
      `;
      modal.classList.remove('hidden');
    }

    function closeCardDetailModal() {
      const modal = document.getElementById('card-detail-modal');
      if (modal) modal.classList.add('hidden');
    }

    let toastTimer = null;
    // Only speak on committed actions, never during UI redraws.
    let firstGreeting = true;
    let frostReplyTurn = 0;
    function bossVoice() {
      const mode = Game.enemy.bossCfg?.mode;
      return mode === 'hunter' ? 'shadow' : mode === 'frost' ? 'ice' : 'dragon';
    }

    function speak(key, priority = 1) {
      window.TavernAudio?.playVoice(key, priority);
    }

    function showSpeechToast(text, voice) {
      if (voice) speak(voice, 0);
      const el = document.getElementById('speech-toast');
      el.textContent = text;
      el.classList.remove('opacity-0');
      el.classList.add('opacity-100');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.classList.remove('opacity-100');
        el.classList.add('opacity-0');
      }, 1800);
    }

    function getEntityElement(targetId) {
      if (targetId === 'player-hero') return document.getElementById('player-hero-el');
      if (targetId === 'enemy-hero') return document.getElementById('enemy-hero-el');
      return document.querySelector(`[data-entity-uid="${targetId}"]`);
    }

    function getEntityCenter(targetId) {
      const el = getEntityElement(targetId);
      if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }

    // 真实 DOM 飞扑碰撞与受击闪红动画
    function animateLunge(attackerId, defenderId, onImpact) {
      const atkEl = getEntityElement(attackerId);
      const defEl = getEntityElement(defenderId);
      if (!atkEl || !defEl) {
        onImpact();
        return;
      }
      const r1 = atkEl.getBoundingClientRect();
      const r2 = defEl.getBoundingClientRect();
      const dx = (r2.left + r2.width / 2 - (r1.left + r1.width / 2)) * 0.72;
      const dy = (r2.top + r2.height / 2 - (r1.top + r1.height / 2)) * 0.72;

      atkEl.style.zIndex = '90';
      atkEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.16)`;

      setTimeout(() => {
        defEl.classList.add('hit-flash');
        atkEl.style.transform = '';
        atkEl.style.zIndex = '';
        onImpact();
      }, 175);
    }

    function spawnFloatingText(targetId, text, styleClass = 'bg-red-600 text-white border-red-200') {
      const pos = getEntityCenter(targetId);
      const badge = document.createElement('div');
      badge.className = `floating-badge px-2.5 py-0.5 rounded-full font-extrabold text-xs sm:text-sm border-2 shadow-xl ${styleClass}`;
      badge.style.left = `${pos.x}px`;
      badge.style.top = `${pos.y}px`;
      badge.textContent = text;
      document.body.appendChild(badge);
      setTimeout(() => badge.remove(), 1100);
    }

    function triggerBoardShake() {
      const arena = document.getElementById('board-arena');
      arena.classList.remove('shake-anim');
      void arena.offsetWidth;
      arena.classList.add('shake-anim');
    }

    function getSpellPower(side) {
      return side.board.reduce((sum, m) => sum + (m.silenced ? 0 : (m.spellPower || 0)), 0);
    }

    const KW_CLASS_MAP = {
      'taunt': 'kw-taunt',
      '嘲讽': 'kw-taunt',
      'divine shield': 'kw-shield',
      '圣盾': 'kw-shield',
      'lifesteal': 'kw-lifesteal',
      '吸血': 'kw-lifesteal',
      'rush': 'kw-rush',
      '突袭': 'kw-rush',
      'charge': 'kw-rush',
      '冲锋': 'kw-rush',
      'poisonous': 'kw-poison',
      '剧毒': 'kw-poison',
      'battlecry': 'kw-keyword',
      '战吼': 'kw-keyword',
      'deathrattle': 'kw-keyword',
      '亡语': 'kw-keyword',
      'windfury': 'kw-keyword',
      '风怒': 'kw-keyword',
      'discover': 'kw-keyword',
      '发现': 'kw-keyword',
      'secret': 'kw-keyword',
      '奥秘': 'kw-keyword',
      'freeze': 'kw-keyword',
      '冻结': 'kw-keyword',
      'silence': 'kw-keyword',
      '沉默': 'kw-keyword',
      'spell damage': 'kw-keyword',
      '法术伤害': 'kw-keyword'
    };

    const KW_REGEX = /<[^>]+>|(\b(?:Divine Shield|Spell Damage|Battlecry|Deathrattle|Lifesteal|Poisonous|Windfury|Silence|Secret|Freeze|Charge|Taunt|Rush|Discover)\b|圣盾|法术伤害|战吼|亡语|吸血|剧毒|风怒|沉默|奥秘|冻结|冲锋|嘲讽|突袭|发现)/gi;

    function formatCardDesc(tpl, sp, darkText = false) {
      const substituted = tpl.desc.replace(/\$(\d+)\$/g, (_, baseStr) => {
        const base = parseInt(baseStr, 10);
        const total = base + sp;
        if (sp > 0) {
          return `<strong class="${darkText ? 'text-emerald-700' : 'text-emerald-300'} underline font-black">*${total}*</strong>`;
        }
        return `${base}`;
      });
      return substituted.replace(KW_REGEX, (match, kw) => {
        if (!kw) return match;
        const cls = KW_CLASS_MAP[kw.toLowerCase()] || KW_CLASS_MAP[kw];
        return cls ? `<span class="${cls}">${kw}</span>` : match;
      });
    }

    const justSummonedUids = new Set();
    function markJustSummoned(uid) {
      if (!uid) return;
      justSummonedUids.add(uid);
      setTimeout(() => {
        justSummonedUids.delete(uid);
      }, 450);
    }

    let turnBannerTimer = null;
    let aiRevealTimer = null;

    function hideCombatOverlays() {
      if (turnBannerTimer) {
        clearTimeout(turnBannerTimer);
        turnBannerTimer = null;
      }
      if (aiRevealTimer) {
        clearTimeout(aiRevealTimer);
        aiRevealTimer = null;
      }
      const banner = document.getElementById('turn-banner');
      if (banner) banner.classList.add('hidden');
      const reveal = document.getElementById('ai-card-reveal');
      if (reveal) reveal.classList.add('hidden');
    }

    function showTurnBanner(isPlayer) {
      const banner = document.getElementById('turn-banner');
      const box = document.getElementById('turn-banner-box');
      const title = document.getElementById('turn-banner-title');
      const sub = document.getElementById('turn-banner-sub');
      if (!banner || !box || !title || !sub) return;
      if (turnBannerTimer) {
        clearTimeout(turnBannerTimer);
        turnBannerTimer = null;
      }
      SoundFX.turnBanner(isPlayer);
      box.className = `turn-banner-box px-6 sm:px-10 py-2.5 sm:py-3.5 rounded-2xl border-2 text-center shadow-2xl${isPlayer ? '' : ' turn-banner-enemy'}`;
      title.textContent = isPlayer ? t('turn_banner_player') : t('turn_banner_enemy', { boss: getEnemyBossName() });
      sub.textContent = isPlayer ? t('turn_banner_sub', { n: Game.turnNumber }) : t('tip_enemy', { boss: getEnemyBossName() });
      banner.classList.remove('hidden');
      box.classList.remove('turn-banner-enter');
      void box.offsetWidth;
      box.classList.add('turn-banner-enter');
      turnBannerTimer = setTimeout(() => {
        banner.classList.add('hidden');
        turnBannerTimer = null;
      }, 1250);
    }

    function showAiCardReveal(tpl, cost) {
      const wrap = document.getElementById('ai-card-reveal');
      const cardEl = document.getElementById('ai-reveal-card');
      const labelEl = document.getElementById('ai-reveal-label');
      if (!wrap || !cardEl || !tpl) return;
      if (aiRevealTimer) {
        clearTimeout(aiRevealTimer);
        aiRevealTimer = null;
      }
      SoundFX.aiReveal();
      if (labelEl) labelEl.textContent = t('ai_reveal_label');
      cardEl.innerHTML = buildCardDetailMarkup(tpl, cost, Game.enemy ? getSpellPower(Game.enemy) : 0);
      wrap.classList.remove('hidden');
      wrap.classList.remove('ai-reveal-show');
      void wrap.offsetWidth;
      wrap.classList.add('ai-reveal-show');
      aiRevealTimer = setTimeout(() => {
        wrap.classList.add('hidden');
        aiRevealTimer = null;
      }, 1150);
    }

    function syncBoardThemeAndMusic() {
      const theme = Game.difficulty === 'heroic'
        ? 'heroic'
        : Game.difficulty === 'dungeon'
          ? `dungeon-${Math.min(2, Math.max(0, Game.dungeonStage || 0))}`
          : 'standard';
      if (document.body) document.body.dataset.boardTheme = theme;

      if (!Game.player || !Game.enemy) return;
      const deckEl = document.getElementById('deckbuilder-modal');
      const codexEl = document.getElementById('codex-modal');
      const deckOpen = Boolean(deckEl && !deckEl.classList.contains('hidden'));
      const codexOpen = Boolean(codexEl && !codexEl.classList.contains('hidden'));

      let mood = 'battle';
      if (deckOpen || codexOpen || Game.phase === 'mulligan' || Game.phase === 'gameover') {
        mood = 'calm';
      } else if (Game.player.hp <= 10 || Game.enemy.hp <= 10) {
        mood = 'danger';
      } else if (Game.difficulty === 'heroic' || Game.difficulty === 'dungeon') {
        mood = 'boss';
      }

      const api = typeof window !== 'undefined' ? window.TavernAudio : null;
      if (api && typeof api.setMood === 'function') {
        api.setMood(mood);
      }
    }

    function getEnemyBossName() {
      if (Game.enemy && Game.enemy.bossCfg) return Game.enemy.bossCfg.name;
      return currentLang === 'en' ? 'Obsidian Dragonlord' : '黑曜龙王';
    }

    // =========================================================================
    // 6. 核心伤害、吸血、剧毒、苦痛抽牌、奥秘触发与亡语结算引擎
    // =========================================================================
    function drawCard(side, silent = false) {
      if (Game.phase === 'gameover') return;
      const who = side.isPlayer ? t('you') : getEnemyBossName();
      const heroTargetId = side.isPlayer ? 'player-hero' : 'enemy-hero';

      if (side.deck.length === 0) {
        side.fatigue += 1;
        addLog(logT('fatigue', { who: possName(side), n: side.fatigue }), 'event', '💀');
        dealDamageToHero(side, side.fatigue);
        checkGameOver();
        return;
      }

      const card = side.deck.shift();
      if (side.hand.length >= 10) {
        const tpl = CARD_DB[card.cardId];
        addLog(logT('mill', { who: possName(side), name: tpl.name }), 'event', '🔥');
        spawnFloatingText(heroTargetId, `爆牌: ${tpl.name}`, 'bg-amber-700 text-amber-100 border-amber-300');
        return;
      }

      side.hand.push(card);
      if (!silent) SoundFX.cardDraw();
    }

    function dealDamageToHero(side, amount, sourceSide = null, hasLifesteal = false) {
      if (amount <= 0) return 0;
      const targetId = side.isPlayer ? 'player-hero' : 'enemy-hero';
      const pos = getEntityCenter(targetId);
      FXEngine.spawnBurst(pos.x, pos.y, '#ef4444', 18, 5);

      let rem = amount;
      if (side.armor > 0) {
        const absorbed = Math.min(side.armor, rem);
        side.armor -= absorbed;
        rem -= absorbed;
      }
      side.hp -= rem;
      side.hp = Math.max(0, side.hp);
      // 终局统计：来源方对英雄造成的伤害（疲劳无 sourceSide，不计入）
      if (sourceSide) {
        if (!side.isPlayer && sourceSide.isPlayer) Game.dmgDealtToEnemyHero += amount;
        else if (side.isPlayer && !sourceSide.isPlayer) Game.dmgTakenToHero += amount;
      }
      spawnFloatingText(targetId, `-${amount}`, 'bg-red-600 text-white border-red-200');
      if (amount >= 5) triggerBoardShake();

      if (hasLifesteal && sourceSide) {
        healTarget(null, true, sourceSide, amount);
      }
      return amount;
    }

    function healTarget(targetObj, isHero, side, amount) {
      if (amount <= 0) return;
      SoundFX.heal();
      if (isHero) {
        const before = side.hp;
        side.hp = Math.min(side.maxHp, side.hp + amount);
        const gained = side.hp - before;
        const tid = side.isPlayer ? 'player-hero' : 'enemy-hero';
        const pos = getEntityCenter(tid);
        FXEngine.spawnElementBurst(pos.x, pos.y, 'heal');
        if (gained > 0) spawnFloatingText(tid, `+${gained}`, 'bg-emerald-600 text-white border-emerald-200');
      } else {
        const before = targetObj.hp;
        targetObj.hp = Math.min(targetObj.maxHp, targetObj.hp + amount);
        const gained = targetObj.hp - before;
        const pos = getEntityCenter(targetObj.uid);
        FXEngine.spawnElementBurst(pos.x, pos.y, 'heal');
        if (gained > 0) spawnFloatingText(targetObj.uid, `+${gained}`, 'bg-emerald-600 text-white border-emerald-200');
      }
    }

    function dealDamageToMinion(minion, amount, opts = {}) {
      if (amount <= 0) return 0;
      const pos = getEntityCenter(minion.uid);
      if (minion.divineShield) {
        minion.divineShield = false;
        SoundFX.shieldBreak();
        FXEngine.spawnElementBurst(pos.x, pos.y, 'shield');
        spawnFloatingText(minion.uid, '圣盾抵消', 'bg-yellow-500 text-stone-950 border-yellow-100');
        addLog(logT('divineShield', { name: minion.name }), 'info', '✨');
        return 0;
      }

      minion.hp -= amount;
      FXEngine.spawnBurst(pos.x, pos.y, '#ef4444', 16, 4.8);
      spawnFloatingText(minion.uid, `-${amount}`, 'bg-red-600 text-white border-red-200');

      // 苦痛侍僧受伤抽牌
      if (!minion.silenced && minion.passive === 'drawOnDamage') {
        const ownerSide = minion.owner === 'player' ? Game.player : Game.enemy;
        addLog(logT('drawOnDamage', { name: minion.name }), 'event', '📘');
        drawCard(ownerSide);
      }

      // 剧毒一击必杀
      if (opts.poisonous && minion.hp > 0) {
        minion.hp = 0;
        SoundFX.poisonTrigger();
        FXEngine.spawnElementBurst(pos.x, pos.y, 'poison');
        spawnFloatingText(minion.uid, '☠️ 剧毒必杀!', 'bg-lime-600 text-stone-950 border-lime-200');
        addLog(logT('poisonous', { name: minion.name }), 'event', '☠️');
      }

      // 吸血恢复英雄生命
      if (opts.lifesteal && opts.sourceSide) {
        healTarget(null, true, opts.sourceSide, amount);
      }
      return amount;
    }

    function applyDamageByDescriptor(desc, amount, opts = {}) {
      if (desc.kind === 'player-hero') dealDamageToHero(Game.player, amount, opts.sourceSide, opts.lifesteal);
      else if (desc.kind === 'enemy-hero') dealDamageToHero(Game.enemy, amount, opts.sourceSide, opts.lifesteal);
      else if (desc.kind === 'minion') dealDamageToMinion(desc.minion, amount, opts);
    }

    // 检查并触发英雄被攻击类奥秘（爆炸陷阱、寒冰护体）
    function checkHeroAttackedSecrets(defenderSide, attackerSide) {
      if (defenderSide.secrets.length === 0) return;
      const triggered = [];
      for (let i = defenderSide.secrets.length - 1; i >= 0; i--) {
        const sec = defenderSide.secrets[i];
        if (sec.secretType === 'onHeroAttackedArmor8') {
          defenderSide.secrets.splice(i, 1);
          defenderSide.armor += 8;
          triggered.push(sec);
          const tid = defenderSide.isPlayer ? 'player-hero' : 'enemy-hero';
          spawnFloatingText(tid, '❓寒冰护体 +8甲!', 'bg-sky-500 text-stone-950 border-white');
          addLog(logT('secret_armor'), 'event', '🧊');
        } else if (sec.secretType === 'onHeroAttackedAoe2') {
          defenderSide.secrets.splice(i, 1);
          triggered.push(sec);
          const dmg = 2 + getSpellPower(defenderSide);
          triggerBoardShake();
          showSpeechToast(t('toast_explosive'));
          addLog(logT('secret_aoe', { dmg }), 'event', '🧨');
          dealDamageToHero(attackerSide, dmg, defenderSide);
          [...attackerSide.board].forEach(m => dealDamageToMinion(m, dmg));
          resolveDeaths();
        }
      }
      if (triggered.length > 0) SoundFX.secretTrigger();
    }

    // 检查并触发对手召唤随从时的奥秘（镜像实体）
    function checkMinionPlayedSecrets(summonerSide, oppSide, summonedMinion) {
      const idx = oppSide.secrets.findIndex(s => s.secretType === 'onEnemyMinionCopy');
      if (idx === -1 || oppSide.board.length >= 7) return;
      oppSide.secrets.splice(idx, 1);
      SoundFX.secretTrigger();
      const copy = createMinionInstance(summonedMinion.cardId, oppSide.isPlayer ? 'player' : 'enemy');
      copy.atk = summonedMinion.atk;
      copy.hp = summonedMinion.hp;
      copy.maxHp = summonedMinion.maxHp;
      oppSide.board.push(copy);
      markJustSummoned(copy.uid);
      showSpeechToast(t('toast_mirror', { name: summonedMinion.name }));
      addLog(logT('secret_copy', { name: summonedMinion.name }), 'event', '🪞');
    }

    function resolveDeaths() {
      for (let loop = 0; loop < 5; loop++) {
        const deadPlayer = Game.player.board.filter(m => m.hp <= 0);
        const deadEnemy = Game.enemy.board.filter(m => m.hp <= 0);
        if (deadPlayer.length === 0 && deadEnemy.length === 0) break;

        Game.player.board = Game.player.board.filter(m => m.hp > 0);
        Game.enemy.board = Game.enemy.board.filter(m => m.hp > 0);
        // 终局统计：“消灭随从”仅计敌方随从阵亡数
        Game.minionsDestroyed += deadEnemy.length;

        const allDead = [...deadPlayer, ...deadEnemy];
        if (allDead.length > 0) SoundFX.minionDeath();
        for (const m of allDead) {
          speak(m.cardId + '-death', 0);
          addLog(logT('minion_died', { name: m.name }), 'info', '💀');
          if (!m.silenced && m.deathrattle) {
            triggerDeathrattle(m);
          }
        }
      }
      checkGameOver();
    }

    function triggerDeathrattle(minion) {
      const ownerSide = minion.owner === 'player' ? Game.player : Game.enemy;
      const oppSide = minion.owner === 'player' ? Game.enemy : Game.player;

      if (minion.deathrattle === 'draw1') {
        addLog(logT('dr_draw', { name: minion.name }), 'event', '💰');
        drawCard(ownerSide);
      } else if (minion.deathrattle === 'summonDamagedGolem') {
        if (ownerSide.board.length < 7) {
          const g = createMinionInstance('damaged_golem', minion.owner);
          ownerSide.board.push(g);
          markJustSummoned(g.uid);
          addLog(logT('dr_golem'), 'event', '⚙️');
        }
      } else if (minion.deathrattle === 'summonSlime') {
        if (ownerSide.board.length < 7) {
          const sl = createMinionInstance('slime_taunt', minion.owner);
          ownerSide.board.push(sl);
          markJustSummoned(sl.uid);
          addLog(logT('dr_slime'), 'event', '🧪');
        }
      } else if (minion.deathrattle === 'aoeAllMinions2') {
        SoundFX.spellFire();
        triggerBoardShake();
        addLog(logT('dr_sheep'), 'event', '💣');
        [...Game.player.board, ...Game.enemy.board].forEach(other => {
          dealDamageToMinion(other, 2);
        });
      } else if (minion.deathrattle === 'boomBotBlast') {
        const dmg = 1 + Math.floor(Math.random() * 4);
        const candidates = [
          { kind: oppSide.isPlayer ? 'player-hero' : 'enemy-hero' },
          ...oppSide.board.filter(x => x.hp > 0).map(x => ({ kind: 'minion', minion: x }))
        ];
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        SoundFX.spellFire();
        applyDamageByDescriptor(pick, dmg, { sourceSide: ownerSide });
        const targetLabel = pick.kind === 'minion' ? `【${pick.minion.name}】` : (oppSide.isPlayer ? '你的英雄' : getEnemyBossName());
        addLog(logT('dr_boombot', { label: targetLabel, dmg }), 'event', '🧨');
      }
    }

    function silenceMinion(minion) {
      minion.silenced = true;
      minion.taunt = false;
      minion.divineShield = false;
      minion.lifesteal = false;
      minion.poisonous = false;
      minion.windfury = false;
      minion.rush = false;
      minion.frozen = false;
      minion.spellPower = 0;
      minion.passive = null;
      minion.deathrattle = null;
      minion.endTurnSnipe = 0;
      minion.endTurnDKCard = false;
      minion.cantAttack = false;
      minion.attacksLeft = Math.min(1, minion.attacksLeft);
      const tpl = CARD_DB[minion.cardId];
      if (minion.atk > tpl.atk) minion.atk = tpl.atk;
      if (minion.maxHp > tpl.hp) {
        minion.maxHp = tpl.hp;
        minion.hp = Math.min(minion.hp, minion.maxHp);
      }
      spawnFloatingText(minion.uid, '沉默!', 'bg-purple-700 text-white border-purple-300');
    }

    // =========================================================================
    // 7. 【发现（Discover）】弹窗与【地下城宝藏】三选一结算
    // =========================================================================
    function renderActiveDiscoverModal() {
      const state = Game.activeDiscover;
      if (!state) return;
      const modal = document.getElementById('discover-modal');
      const grid = document.getElementById('discover-options');
      grid.innerHTML = '';

      if (state.mode === 'card') {
        document.getElementById('discover-badge').textContent = t('discover_badge');
        document.getElementById('discover-title').textContent = state.costDiscount > 0
          ? t('discover_title_spell', { n: state.costDiscount })
          : t('discover_title_any');
        document.getElementById('discover-subtitle').textContent = t('discover_subtitle');

        state.cardIds.forEach(cid => {
          const tpl = CARD_DB[cid];
          const finalCost = Math.max(0, tpl.cost - state.costDiscount);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `hs-card-frame ${getCardRarityClass(tpl)} card-grid-shell card-grid-discover relative rounded-2xl border-2 hover:border-amber-300 p-3 text-left transition hover:-translate-y-1 hover:shadow-[0_0_24px_rgba(250,204,21,0.45)]`;
          btn.innerHTML = `
            ${getDragonCrestHtml(tpl, false)}
            <div class="w-full flex items-center justify-between">
              <span class="w-7 h-7 rounded-full mana-crystal-orb border-2 border-white text-white font-black text-sm flex items-center justify-center">${finalCost}</span>
              <span class="text-xs font-bold text-amber-200">${getRarityShortLabel(tpl)} · ${getCardTypeLabel(tpl)}</span>
            </div>
            <div class="w-full h-full ${getCardArtWindowClass(tpl)}">${tpl.art}</div>
            <div class="w-full hs-ribbon px-2 rounded flex items-center justify-center font-fantasy font-black text-amber-100 text-sm truncate">${tpl.name}</div>
            <div class="w-full hs-parchment card-desc-box rounded-lg px-2.5 py-2 text-xs font-semibold leading-snug">
              <div>${formatCardDesc(tpl, getSpellPower(Game.player), true)}</div>
            </div>
            <div class="w-full flex justify-between items-center text-xs font-black">
              ${tpl.type !== 'spell' ? `<span class="px-2 py-0.5 rounded-full atk-sword-orb text-stone-950">⚔️ ${tpl.atk}</span>` : '<span class="w-10"></span>'}
              <span class="text-amber-200 font-bold">${t('discover_pick_btn')}</span>
              ${tpl.type === 'minion' ? `<span class="px-2 py-0.5 rounded-full hp-blood-orb text-white">❤️ ${tpl.hp}</span>` : tpl.type === 'weapon' ? `<span class="px-2 py-0.5 rounded-full bg-stone-600 text-white">🛡️ ${tpl.durability}</span>` : '<span class="w-10"></span>'}
            </div>
          `;
          btn.addEventListener('click', () => {
            SoundFX.cardDraw();
            if (Game.player.hand.length < 10) {
              Game.player.hand.push(createCardInstance(tpl.id, finalCost));
              addLog(logT('discover_pick', { name: tpl.name }), 'player', '✨');
            } else {
              showSpeechToast(t('toast_hand_full'));
            }
            Game.activeDiscover = null;
            modal.classList.add('hidden');
            Game.phase = state.prevPhase === 'discover' ? 'player' : state.prevPhase;
            renderAll();
          });
          grid.appendChild(btn);
        });
      } else if (state.mode === 'treasure') {
        document.getElementById('discover-badge').textContent = t('treasure_badge', { n: Game.dungeonStage });
        document.getElementById('discover-title').textContent = t('treasure_title');
        document.getElementById('discover-subtitle').textContent = t('treasure_subtitle', { boss: DUNGEON_BOSSES[Game.dungeonStage].name });

        state.treasureIds.forEach(tid => {
          const tr = PASSIVE_TREASURES.find(x => x.id === tid);
          if (!tr) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hs-card-frame rounded-2xl border border-amber-500/60 hover:border-emerald-300 p-4 text-center transition hover:-translate-y-1 hover:shadow-[0_0_24px_rgba(52,211,153,0.45)] flex flex-col items-center justify-between gap-3';
          btn.innerHTML = `
            <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/30 to-purple-900/60 border border-amber-300/80 flex items-center justify-center text-4xl shadow-lg">${tr.icon}</div>
            <div class="font-fantasy font-black text-base text-amber-200">${tr.name}</div>
            <div class="hs-parchment rounded-xl p-3 text-xs font-semibold leading-relaxed w-full flex-1 flex items-center justify-center">${tr.desc}</div>
            <span class="px-4 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-black text-xs">${t('treasure_equip_btn')}</span>
          `;
          btn.addEventListener('click', () => {
            Game.activeTreasures.push(tr.id);
            Game.activeDiscover = null;
            modal.classList.add('hidden');
            startCurrentBattle();
          });
          grid.appendChild(btn);
        });
      }

      modal.classList.remove('hidden');
    }

    function openDiscoverCardModal(poolType, costDiscount = 0) {
      const prevPhase = Game.phase;
      Game.phase = 'discover';
      SoundFX.discoverOpen();

      let candidates = Object.values(CARD_DB).filter(c => c.collectible);
      if (poolType === 'spell') {
        candidates = candidates.filter(c => c.type === 'spell');
      } else if (poolType === 'taunt') {
        candidates = candidates.filter(c => c.type === 'minion' && (c.keywords || []).includes('taunt'));
      } else if (poolType === 'legendary') {
        candidates = candidates.filter(c => c.rarity === 'legendary' || c.rarity === 'epic');
      }

      const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 3);
      Game.activeDiscover = {
        mode: 'card',
        cardIds: shuffled.map(c => c.id),
        costDiscount,
        prevPhase
      };

      renderActiveDiscoverModal();
      renderAll();
    }

    function openDungeonTreasureModal() {
      // Give the defeated boss time to finish. Skip if the player already chose.
      const stage = Game.dungeonStage;
      setTimeout(() => {
        if (Game.dungeonStage === stage && Game.activeDiscover?.mode === 'treasure') speak('treasure');
      }, 2600);
      Game.phase = 'discover';
      SoundFX.victory();

      const available = PASSIVE_TREASURES.filter(tr => !Game.activeTreasures.includes(tr.id));
      const choices = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
      Game.activeDiscover = {
        mode: 'treasure',
        treasureIds: choices.map(tr => tr.id),
        prevPhase: 'player'
      };

      renderActiveDiscoverModal();
      renderAll();
    }

    function renderGameOverTexts() {
      if (!Game.lastGameOver) return;
      const icon = document.getElementById('gameover-icon');
      const title = document.getElementById('gameover-title');
      const desc = document.getElementById('gameover-desc');
      if (Game.lastGameOver === 'victory') {
        icon.textContent = '🏆';
        title.textContent = Game.difficulty === 'dungeon' ? t('victory_dungeon') : t('victory');
        title.className = 'ui-modal-title !text-amber-300 mb-2';
        desc.textContent = Game.difficulty === 'dungeon'
          ? t('victory_desc_dungeon')
          : t('victory_desc', { boss: getEnemyBossName() });
      } else if (Game.lastGameOver === 'draw') {
        icon.textContent = '⚖️';
        title.textContent = t('draw');
        title.className = 'ui-modal-title !text-sky-300 mb-2';
        desc.textContent = t('draw_desc');
      } else {
        icon.textContent = '💀';
        title.textContent = t('defeat');
        title.className = 'ui-modal-title !text-red-400 mb-2';
        desc.textContent = t('defeat_desc', { boss: getEnemyBossName() });
      }
    }

    function checkGameOver() {
      if (Game.phase === 'gameover') return true;
      const pDead = Game.player.hp <= 0;
      const eDead = Game.enemy.hp <= 0;
      if (!pDead && !eDead) return false;

      clearPendingSelection();
      hideCardZoom();
      hideCombatOverlays();

      // 地下城闯关连战推进逻辑
      if (eDead && !pDead && Game.difficulty === 'dungeon' && Game.dungeonStage < DUNGEON_BOSSES.length - 1) {
        speak(bossVoice() + '-loss', 3);
        Game.wins += 1;
        savePersistentData();
        Game.dungeonStage += 1;
        renderAll();
        setTimeout(openDungeonTreasureModal, 450);
        return true;
      }

      Game.phase = 'gameover';
      renderAll();
      window.TavernAudio?.stopVoice();

      const modal = document.getElementById('gameover-modal');

      if (eDead && !pDead) {
        Game.wins += 1;
        savePersistentData();
        SoundFX.victory();
        Game.lastGameOver = 'victory';
        speak(Game.difficulty === 'dungeon' ? 'clear' :
          (Math.random() < 0.3 ? 'dragon-loss' : Game.heroClass + '-win'), 3);
      } else if (pDead && eDead) {
        SoundFX.defeat();
        Game.lastGameOver = 'draw';
      } else {
        SoundFX.defeat();
        Game.lastGameOver = 'defeat';
        speak(Game.heroClass + '-loss', 3);
      }
      renderGameOverTexts();

      document.getElementById('stat-turns').textContent = String(Game.turnNumber);
      document.getElementById('stat-cards').textContent = String(Game.cardsPlayedCount);
      document.getElementById('stat-wins').textContent = String(Game.wins);
      document.getElementById('stat-dmg-dealt').textContent = String(Game.dmgDealtToEnemyHero);
      document.getElementById('stat-dmg-taken').textContent = String(Game.dmgTakenToHero);
      document.getElementById('stat-summoned').textContent = String(Game.minionsSummoned);
      document.getElementById('stat-destroyed').textContent = String(Game.minionsDestroyed);
      document.getElementById('score-badge').textContent = `${t('score_wins')}: ${Game.wins}`;
      modal.classList.remove('hidden');
      return true;
    }

    // =========================================================================
    // 8. 合法目标计算（含突袭当回合仅能打随从的精准判定）与出牌/攻击执行
    // =========================================================================
    function getHeroPowerCost(side) {
      if (side.isPlayer && Game.activeTreasures.includes('stormwind_banner')) return 1;
      return HERO_CLASSES[Game.heroClass].skillCost;
    }

    function getMaxHeroPowerUses(side) {
      if (side.isPlayer && Game.activeTreasures.includes('stormwind_banner')) return 2;
      return 1;
    }

    function getValidAttackTargets(enemySide, attackerMinion = null) {
      const onlyMinions = Boolean(attackerMinion && attackerMinion.summonedThisTurn && attackerMinion.rush && !attackerMinion.charge);
      const taunts = enemySide.board.filter(m => m.taunt && m.hp > 0);
      if (taunts.length > 0) {
        return taunts.map(m => m.uid);
      }
      if (onlyMinions) {
        return enemySide.board.map(m => m.uid);
      }
      const heroId = enemySide.isPlayer ? 'player-hero' : 'enemy-hero';
      return [heroId, ...enemySide.board.map(m => m.uid)];
    }

    function getValidTargetsForCard(tpl, side, oppSide) {
      const targetSpec = tpl.targetType || tpl.battlecryTarget;
      if (!targetSpec) return [];
      const pHero = side.isPlayer ? 'player-hero' : 'enemy-hero';
      const eHero = oppSide.isPlayer ? 'player-hero' : 'enemy-hero';

      if (targetSpec === 'any') {
        return [eHero, pHero, ...oppSide.board.map(m => m.uid), ...side.board.map(m => m.uid)];
      }
      if (targetSpec === 'anyMinion') {
        return [...oppSide.board.map(m => m.uid), ...side.board.map(m => m.uid)];
      }
      if (targetSpec === 'friendlyMinion') {
        return side.board.map(m => m.uid);
      }
      return [];
    }

    function findTargetDescriptorById(targetId) {
      if (targetId === 'player-hero') return { kind: 'player-hero', side: Game.player, id: 'player-hero', label: t('your_hero') };
      if (targetId === 'enemy-hero') return { kind: 'enemy-hero', side: Game.enemy, id: 'enemy-hero', label: getEnemyBossName() };
      const pm = Game.player.board.find(m => m.uid === targetId);
      if (pm) return { kind: 'minion', minion: pm, side: Game.player, id: pm.uid, label: `【${pm.name}】` };
      const em = Game.enemy.board.find(m => m.uid === targetId);
      if (em) return { kind: 'minion', minion: em, side: Game.enemy, id: em.uid, label: `【${em.name}】` };
      return null;
    }

    function updateTargetingText() {
      if (!Game.pendingAction) return;
      const el = document.getElementById('targeting-text');
      if (!el) return;
      if (Game.pendingAction.kind === 'card') {
        const card = Game.player && Game.player.hand.find(c => c.uid === Game.pendingAction.cardUid);
        const tpl = card ? CARD_DB[card.cardId] : null;
        el.textContent = tpl ? t('target_spell', { name: tpl.name }) : t('target_default');
      } else if (Game.pendingAction.kind === 'heropower') {
        const cfg = HERO_CLASSES[Game.heroClass];
        el.textContent = t('target_hero_power', { name: cfg.skillName });
      } else if (Game.pendingAction.kind === 'attack') {
        const atkMinion = Game.pendingAction.sourceUid === 'player-hero'
          ? null
          : (Game.player && Game.player.board.find(x => x.uid === Game.pendingAction.sourceUid));
        el.textContent = atkMinion && atkMinion.summonedThisTurn && atkMinion.rush && !atkMinion.charge
          ? t('target_rush')
          : t('target_attack');
      }
    }

    function clearPendingSelection() {
      Game.selectedHandUid = null;
      Game.pendingAction = null;
      Game.isDragging = false;
      FXEngine.setAimLine(null);
      document.getElementById('targeting-banner').classList.add('hidden');
      document.getElementById('play-drop-hint').classList.add('hidden');
    }

    function canMinionAttack(m, oppSide) {
      if (m.exhausted || m.frozen || m.cantAttack || m.atk <= 0 || m.attacksLeft <= 0) return false;
      if (m.summonedThisTurn && m.rush && !m.charge && oppSide.board.length === 0) return false;
      return true;
    }

    function canHeroAttack(side) {
      const totalAtk = side.atk + (side.weapon ? side.weapon.atk : 0);
      const maxSwings = (side.weapon && side.weapon.windfury) ? 2 : 1;
      return totalAtk > 0 && !side.frozen && side.attacksDoneThisTurn < maxSwings;
    }

    function canPlayCardNow(card, side, oppSide) {
      if (card.cost > side.mana) return false;
      const tpl = CARD_DB[card.cardId];
      if (tpl.type === 'minion' && side.board.length >= 7) return false;
      if (tpl.secretType) {
        if (side.secrets.length >= 3 || side.secrets.some(s => s.cardId === tpl.id)) return false;
      }
      if (tpl.type === 'spell' && tpl.targetType && getValidTargetsForCard(tpl, side, oppSide).length === 0) return false;
      return true;
    }

    function hasAnyPlayableAction() {
      if (Game.phase !== 'player') return false;
      const p = Game.player;
      if (p.hand.some(c => canPlayCardNow(c, p, Game.enemy))) return true;
      const heroCfg = HERO_CLASSES[Game.heroClass];
      if (p.heroPowerUsesThisTurn < getMaxHeroPowerUses(p) && p.mana >= getHeroPowerCost(p)) {
        if (!(heroCfg.id === 'paladin' && p.board.length >= 7)) return true;
      }
      if (canHeroAttack(p)) return true;
      if (p.board.some(m => canMinionAttack(m, Game.enemy))) return true;
      return false;
    }

    function onHandCardClick(cardUid) {
      if (Game.phase !== 'player') return;
      const p = Game.player;
      const card = p.hand.find(c => c.uid === cardUid);
      if (!card) return;
      const tpl = CARD_DB[card.cardId];

      if (Game.selectedHandUid === cardUid && (!Game.pendingAction || Game.pendingAction.validTargets.length === 0)) {
        executePlayCard(p, Game.enemy, cardUid, null);
        return;
      }

      clearPendingSelection();

      if (card.cost > p.mana) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_no_mana'), 'mana');
        renderAll();
        return;
      }
      if (tpl.type === 'minion' && p.board.length >= 7) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_board_full'), 'full');
        renderAll();
        return;
      }
      if (tpl.secretType && (p.secrets.length >= 3 || p.secrets.some(s => s.cardId === tpl.id))) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_secret_mounted'));
        renderAll();
        return;
      }

      const validTargets = getValidTargetsForCard(tpl, p, Game.enemy);
      if (tpl.type === 'spell' && tpl.targetType && validTargets.length === 0) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_no_spell_target'), 'target');
        renderAll();
        return;
      }

      Game.selectedHandUid = cardUid;
      if (validTargets.length > 0) {
        Game.pendingAction = {
          kind: 'card',
          cardUid,
          validTargets
        };
        const banner = document.getElementById('targeting-banner');
        document.getElementById('targeting-text').textContent = t('target_spell', { name: tpl.name });
        banner.classList.remove('hidden');
      } else {
        document.getElementById('play-drop-hint').classList.remove('hidden');
      }
      renderAll();
    }

    function executePlayCard(side, oppSide, cardUid, targetId) {
      const idx = side.hand.findIndex(c => c.uid === cardUid);
      if (idx === -1) return;
      const card = side.hand[idx];
      const tpl = CARD_DB[card.cardId];
      if (!canPlayCardNow(card, side, oppSide)) return;

      side.mana -= card.cost;
      side.hand.splice(idx, 1);
      if (side.isPlayer) Game.cardsPlayedCount += 1;
      const who = side.isPlayer ? t('you') : getEnemyBossName();
      const tone = side.isPlayer ? 'player' : 'enemy';
      const sp = getSpellPower(side);

      clearPendingSelection();
      hideCardZoom();

      // 法术联动奥术浮龙 +1 攻
      if (tpl.type === 'spell') {
        side.board.forEach(m => {
          if (!m.silenced && m.passive === 'spellBuffAtk') {
            m.atk += 1;
            spawnFloatingText(m.uid, '+1 攻', 'bg-sky-600 text-white border-sky-200');
          }
        });
      }

      // 奥秘挂载
      if (tpl.secretType) {
        SoundFX.secretPlay();
        side.secrets.push({
          cardId: tpl.id,
          secretType: tpl.secretType,
          name: tpl.name,
          color: tpl.secretColor || 'bg-pink-500 border-pink-200'
        });
        addLog(logT('secret_play', { who }), tone, '❓');
        renderAll();
        return;
      }

      // 装备武器
      if (tpl.type === 'weapon') {
        SoundFX.weaponEquip();
        side.weapon = {
          name: tpl.name,
          atk: tpl.atk,
          durability: tpl.durability,
          icon: tpl.icon || '⚔️',
          healOnAtk: tpl.healOnAtk || 0,
          windfury: Boolean(tpl.windfury)
        };
        addLog(logT('weapon_equip', { who, name: tpl.name, atk: tpl.atk, dur: tpl.durability }), tone, tpl.icon || '⚔️');
        renderAll();
        return;
      }

      // 召唤随从
      if (tpl.type === 'minion') {
        SoundFX.summon(tpl.rarity === 'legendary');
        speak(tpl.id + '-enter', tpl.rarity === 'legendary' ? 2 : 1);
        const minion = createMinionInstance(tpl.id, side.isPlayer ? 'player' : 'enemy');
        side.board.push(minion);
        markJustSummoned(minion.uid);
        addLog(logT('summon', { who, name: tpl.name, atk: minion.atk, hp: minion.hp }), tone, '🛡️');
        renderAll();

        const spawnPos = getEntityCenter(minion.uid);
        FXEngine.spawnShockwave(spawnPos.x, spawnPos.y, tpl.rarity === 'legendary' ? '#fbbf24' : '#d6b87c', 58);
        if (tpl.rarity === 'legendary') {
          FXEngine.spawnLegendaryEntrance(spawnPos.x, spawnPos.y);
        }

        if (tpl.battlecryDraw) {
          for (let d = 0; d < tpl.battlecryDraw; d++) drawCard(side);
        }
        if (tpl.battlecryBoomBots) {
          for (let b = 0; b < 2; b++) {
            if (side.board.length < 7) {
              const bot = createMinionInstance('boom_bot', side.isPlayer ? 'player' : 'enemy');
              side.board.push(bot);
              markJustSummoned(bot.uid);
            }
          }
          addLog(logT('dr_boom_summon'), 'event', '🤖');
        }
        if (targetId) {
          const desc = findTargetDescriptorById(targetId);
          if (desc) {
            if (tpl.battlecryDmg) {
              SoundFX.attackHit(false);
              applyDamageByDescriptor(desc, tpl.battlecryDmg, { sourceSide: side });
              addLog(logT('battlecry_dmg', { name: tpl.name, label: desc.label, dmg: tpl.battlecryDmg }), 'event', '🏹');
            }
            if (tpl.battlecryBuff && desc.kind === 'minion') {
              desc.minion.atk += tpl.battlecryBuff[0];
              desc.minion.hp += tpl.battlecryBuff[1];
              desc.minion.maxHp += tpl.battlecryBuff[1];
              SoundFX.heal();
              spawnFloatingText(desc.id, `+${tpl.battlecryBuff[0]}/+${tpl.battlecryBuff[1]}`, 'bg-amber-500 text-stone-950 border-amber-100');
              addLog(logT('battlecry_buff', { name: tpl.name, label: desc.label }), 'event', '☀️');
            }
            if (tpl.battlecrySilence && desc.kind === 'minion') {
              silenceMinion(desc.minion);
              addLog(logT('battlecry_silence', { name: tpl.name, label: desc.label }), 'event', '🔇');
            }
          }
        }

        // 检查对手【镜像实体】奥秘
        checkMinionPlayedSecrets(side, oppSide, minion);

        resolveDeaths();
        renderAll();

        // 战吼发现（玩家弹出三选一，AI 自动随机选一张）
        if (tpl.discoverPool && Game.phase !== 'gameover') {
          if (side.isPlayer) {
            openDiscoverCardModal(tpl.discoverPool, tpl.discoverDiscount || 0);
          } else if (side.hand.length < 10) {
            const pool = Object.values(CARD_DB).filter(c => c.collectible && (tpl.discoverPool === 'taunt' ? (c.keywords || []).includes('taunt') : c.rarity === 'legendary'));
            const pick = pool[Math.floor(Math.random() * pool.length)];
            if (pick) side.hand.push(createCardInstance(pick.id));
          }
        }
        return;
      }

      // 普通与特殊法术牌结算
      if (tpl.id === 'coin') {
        SoundFX.manaGem();
        side.mana = Math.min(10, side.mana + 1);
        addLog(logT('coin', { who }), tone, '🪙');
        renderAll();
        return;
      }

      if (tpl.discoverPool) {
        addLog(logT('glyph', { who, name: tpl.name }), tone, '🔯');
        if (side.isPlayer) {
          openDiscoverCardModal(tpl.discoverPool, tpl.discoverDiscount || 0);
        } else if (side.hand.length < 10) {
          const spells = Object.values(CARD_DB).filter(c => c.collectible && c.type === 'spell');
          const pick = spells[Math.floor(Math.random() * spells.length)];
          if (pick) side.hand.push(createCardInstance(pick.id, Math.max(0, pick.cost - (tpl.discoverDiscount || 0))));
        }
        renderAll();
        return;
      }

      if (tpl.buffAllFriendly) {
        SoundFX.heal();
        side.board.forEach(m => {
          m.atk += tpl.buffAllFriendly[0];
          m.hp += tpl.buffAllFriendly[1];
          m.maxHp += tpl.buffAllFriendly[1];
          m.divineShield = true;
          spawnFloatingText(m.uid, '+2/+2 圣盾', 'bg-cyan-500 text-stone-950 border-white');
        });
        addLog(logT('army_buff', { who, name: tpl.name }), tone, '🛡️');
        renderAll();
        return;
      }

      if (tpl.destroyMinionHeal && targetId) {
        const desc = findTargetDescriptorById(targetId);
        if (desc && desc.kind === 'minion') {
          SoundFX.spellFire();
          desc.minion.hp = 0;
          spawnFloatingText(desc.id, '🩸 虹吸消灭!', 'bg-purple-700 text-white border-purple-200');
          healTarget(null, true, side, tpl.destroyMinionHeal);
          addLog(logT('siphon', { who, label: desc.label, heal: tpl.destroyMinionHeal }), tone, '🩸');
          resolveDeaths();
        }
        renderAll();
        return;
      }

      if (tpl.drawCards && !tpl.baseDmg) {
        SoundFX.manaGem();
        addLog(logT('draw_spell', { who, name: tpl.name, n: tpl.drawCards }), tone, '📘');
        for (let i = 0; i < tpl.drawCards; i++) drawCard(side);
        renderAll();
        return;
      }

      if (tpl.isMissile) {
        const totalMissiles = tpl.baseDmg + sp;
        addLog(logT('missiles', { who, n: totalMissiles }), tone, '☄️');
        const fromPos = getEntityCenter(side.isPlayer ? 'player-hero' : 'enemy-hero');
        for (let m = 0; m < totalMissiles; m++) {
          setTimeout(() => {
            if (Game.phase === 'gameover') return;
            const pool = [
              { kind: oppSide.isPlayer ? 'player-hero' : 'enemy-hero', id: oppSide.isPlayer ? 'player-hero' : 'enemy-hero' },
              ...oppSide.board.filter(x => x.hp > 0).map(x => ({ kind: 'minion', minion: x, id: x.uid }))
            ];
            const pick = pool[Math.floor(Math.random() * pool.length)];
            const toPos = getEntityCenter(pick.id);
            SoundFX.spellFire();
            FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#c084fc', 220, () => {
              applyDamageByDescriptor(pick, 1, { sourceSide: side });
              resolveDeaths();
              renderAll();
            });
          }, m * 145);
        }
        renderAll();
        return;
      }

      if (tpl.morphSheep && targetId) {
        const desc = findTargetDescriptorById(targetId);
        if (desc && desc.kind === 'minion') {
          SoundFX.spellFrost();
          const b = desc.side.board;
          const mIdx = b.findIndex(x => x.uid === desc.id);
          if (mIdx !== -1) {
            const oldName = b[mIdx].name;
            const sheep = createMinionInstance('sheep_token', desc.side.isPlayer ? 'player' : 'enemy');
            b[mIdx] = sheep;
            markJustSummoned(sheep.uid);
            renderAll();
            const sheepPos = getEntityCenter(sheep.uid);
            FXEngine.spawnElementBurst(sheepPos.x, sheepPos.y, 'frost');
            spawnFloatingText(sheep.uid, '咩～ 1/1', 'bg-pink-600 text-white border-pink-200');
            addLog(logT('polymorph', { who, name: oldName }), tone, '🐑');
            return;
          }
        }
        renderAll();
        return;
      }

      if (tpl.holyNova) {
        const dmg = tpl.baseDmg + sp;
        SoundFX.heal();
        triggerBoardShake();
        addLog(logT('holy_nova', { who, dmg }), tone, '🌟');
        dealDamageToHero(oppSide, dmg, side);
        [...oppSide.board].forEach(m => dealDamageToMinion(m, dmg));
        healTarget(null, true, side, 2);
        side.board.forEach(m => healTarget(m, false, side, 2));
        resolveDeaths();
        renderAll();
        return;
      }

      if (tpl.aoeEnemyMinions) {
        const dmg = tpl.baseDmg + sp;
        SoundFX.spellFire();
        triggerBoardShake();
        const boardRowEl = document.getElementById(oppSide.isPlayer ? 'player-board-row' : 'enemy-board-row');
        if (boardRowEl) {
          const r = boardRowEl.getBoundingClientRect();
          FXEngine.spawnElementBurst(r.left + r.width / 2, r.top + r.height / 2, 'fire');
        }
        addLog(logT('flamestrike', { who, name: tpl.name, dmg }), tone, '🌋');
        [...oppSide.board].forEach(m => dealDamageToMinion(m, dmg));
        resolveDeaths();
        renderAll();
        return;
      }

      if (tpl.baseDmg && targetId) {
        const desc = findTargetDescriptorById(targetId);
        if (desc) {
          const dmg = tpl.baseDmg + sp;
          const fromPos = getEntityCenter(side.isPlayer ? 'player-hero' : 'enemy-hero');
          const toPos = getEntityCenter(desc.id);
          const color = tpl.freezeTarget ? '#38bdf8' : tpl.id === 'dk_death_coil' ? '#10b981' : '#f97316';
          if (tpl.id === 'frostbolt') {
            if (!side.isPlayer && targetId === 'player-hero') {
              frostReplyTurn = Game.turnNumber + 1;
              if (bossVoice() === 'dragon') speak('dragon-frost', 2);
            } else if (side.isPlayer && Game.heroClass === 'mage' &&
                       targetId === 'enemy-hero' && frostReplyTurn === Game.turnNumber) {
              speak('mage-reply', 2);
              frostReplyTurn = 0;
            }
          }
          if (tpl.freezeTarget) SoundFX.spellFrost();
          else SoundFX.spellFire();

          addLog(logT('base_dmg', { who, label: desc.label, name: tpl.name, dmg, freeze: tpl.freezeTarget ? t('freeze_suffix') : '' }), tone, '🔥');
          FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, color, 250, () => {
            FXEngine.spawnElementBurst(toPos.x, toPos.y, tpl.freezeTarget ? 'frost' : tpl.id === 'dk_death_coil' ? 'poison' : 'fire');
            applyDamageByDescriptor(desc, dmg, { sourceSide: side });
            if (tpl.freezeTarget) {
              if (desc.kind === 'minion') desc.minion.frozen = true;
              else desc.side.frozen = true;
            }
            if (tpl.drawCards) {
              for (let d = 0; d < tpl.drawCards; d++) drawCard(side);
            }
            resolveDeaths();
            renderAll();
          });
        }
        renderAll();
      }
    }

    function onHeroPowerClick() {
      if (Game.phase !== 'player') return;
      const p = Game.player;
      const cfg = HERO_CLASSES[Game.heroClass];
      const cost = getHeroPowerCost(p);
      const maxUses = getMaxHeroPowerUses(p);

      if (p.heroPowerUsesThisTurn >= maxUses) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_hp_used'), 'used');
        return;
      }
      if (p.mana < cost) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_hp_mana'), 'mana');
        return;
      }
      if (cfg.id === 'paladin' && p.board.length >= 7) {
        SoundFX.errorWarn();
        showSpeechToast(t('toast_recruit_full'), 'full');
        return;
      }

      clearPendingSelection();

      if (cfg.skillNeedsTarget) {
        const validTargets = ['enemy-hero', 'player-hero', ...Game.enemy.board.map(m => m.uid), ...p.board.map(m => m.uid)];
        Game.pendingAction = { kind: 'heropower', validTargets };
        document.getElementById('targeting-text').textContent = t('target_hero_power', { name: cfg.skillName });
        document.getElementById('targeting-banner').classList.remove('hidden');
        renderAll();
        return;
      }

      p.mana -= cost;
      p.heroPowerUsesThisTurn += 1;
      speak(Game.heroClass + '-skill');
      if (cfg.id === 'paladin') {
        SoundFX.summon(false);
        const recruit = createMinionInstance('silver_recruit', 'player');
        p.board.push(recruit);
        markJustSummoned(recruit.uid);
        addLog(logT('hp_recruit'), 'player', '🛡️');
      } else if (cfg.id === 'hunter') {
        const fromPos = getEntityCenter('player-hero');
        const toPos = getEntityCenter('enemy-hero');
        SoundFX.spellFire();
        addLog(logT('hp_hunter', { boss: getEnemyBossName() }), 'player', '🏹');
        FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#22c55e', 240, () => {
          dealDamageToHero(Game.enemy, 2, Game.player);
          checkGameOver();
          renderAll();
        });
      }
      renderAll();
    }

    function executeHeroPowerTargeted(targetId) {
      const p = Game.player;
      const cost = getHeroPowerCost(p);
      if (p.heroPowerUsesThisTurn >= getMaxHeroPowerUses(p) || p.mana < cost) return;
      const desc = findTargetDescriptorById(targetId);
      if (!desc) return;

      p.mana -= cost;
      p.heroPowerUsesThisTurn += 1;
      speak(Game.heroClass + '-skill');
      clearPendingSelection();

      const fromPos = getEntityCenter('player-hero');
      const toPos = getEntityCenter(desc.id);
      SoundFX.spellFire();
      addLog(logT('hp_mage', { label: desc.label }), 'player', '🔥');
      FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#fb923c', 230, () => {
        applyDamageByDescriptor(desc, 1, { sourceSide: Game.player });
        resolveDeaths();
        renderAll();
      });
      renderAll();
    }

    function initiateAttackFrom(attackerId) {
      if (Game.phase !== 'player') return;
      const p = Game.player;
      let atkMinion = null;

      if (attackerId === 'player-hero') {
        if (!canHeroAttack(p)) {
          if (p.frozen) showSpeechToast(t('toast_hero_frozen'), 'frozen');
          else showSpeechToast(t('toast_hero_exhausted'), 'tired');
          return;
        }
      } else {
        atkMinion = p.board.find(x => x.uid === attackerId);
        if (!atkMinion) return;
        if (!canMinionAttack(atkMinion, Game.enemy)) {
          SoundFX.errorWarn();
          if (atkMinion.cantAttack) showSpeechToast(t('toast_cant_attack'));
          else if (atkMinion.frozen) showSpeechToast(t('toast_minion_frozen'), 'frozen');
          else if (atkMinion.summonedThisTurn && atkMinion.rush && Game.enemy.board.length === 0) {
            showSpeechToast(t('toast_rush_minion_only'));
          } else if (atkMinion.exhausted) showSpeechToast(t('toast_summoning_sick'), 'tired');
          else showSpeechToast(t('toast_minion_exhausted'), 'tired');
          return;
        }
      }

      clearPendingSelection();
      const validTargets = getValidAttackTargets(Game.enemy, atkMinion);
      Game.pendingAction = {
        kind: 'attack',
        sourceUid: attackerId,
        validTargets
      };
      document.getElementById('targeting-text').textContent = atkMinion && atkMinion.summonedThisTurn && atkMinion.rush && !atkMinion.charge
        ? t('target_rush')
        : t('target_attack');
      document.getElementById('targeting-banner').classList.remove('hidden');
      renderAll();
    }

    function executeAttack(attackerSide, defenderSide, attackerId, targetId, onComplete = null) {
      const isHeroAttacker = attackerId === 'player-hero' || attackerId === 'enemy-hero';
      const atkMinion = isHeroAttacker ? null : attackerSide.board.find(m => m.uid === attackerId);
      const valid = getValidAttackTargets(defenderSide, atkMinion);

      if (!valid.includes(targetId)) {
        if (attackerSide.isPlayer) {
          SoundFX.errorWarn();
          if (atkMinion && atkMinion.summonedThisTurn && atkMinion.rush && !atkMinion.charge && targetId === 'enemy-hero') {
            showSpeechToast(t('toast_rush_no_hero'));
          } else {
            showSpeechToast(t('toast_taunt_first'), 'taunt');
          }
        }
        if (onComplete) onComplete();
        return false;
      }

      clearPendingSelection();

      if (atkMinion) speak(atkMinion.cardId + '-attack', 0);
      animateLunge(attackerId, targetId, () => {
        // 如果攻击目标是敌方英雄，先结算防御方的奥秘（如爆炸陷阱可能直接炸死进攻随从！）
        if (targetId === 'player-hero' || targetId === 'enemy-hero') {
          checkHeroAttackedSecrets(defenderSide, attackerSide);
          if (Game.phase === 'gameover') {
            if (onComplete) onComplete();
            return;
          }
          // 若攻击随从已被爆炸陷阱炸死，则中止后续命中
          if (!isHeroAttacker && (!atkMinion || atkMinion.hp <= 0 || !attackerSide.board.includes(atkMinion))) {
            renderAll();
            if (onComplete) onComplete();
            return;
          }
        }

        const targetDesc = findTargetDescriptorById(targetId);
        if (!targetDesc) {
          if (onComplete) onComplete();
          return;
        }

        const tone = attackerSide.isPlayer ? 'player' : 'enemy';

        if (isHeroAttacker) {
          const totalAtk = attackerSide.atk + (attackerSide.weapon ? attackerSide.weapon.atk : 0);
          if (totalAtk <= 0) {
            if (onComplete) onComplete();
            return;
          }
          attackerSide.attacksDoneThisTurn += 1;

          if (attackerSide.weapon && attackerSide.weapon.healOnAtk) {
            healTarget(null, true, attackerSide, attackerSide.weapon.healOnAtk);
          }

          SoundFX.attackHit(totalAtk >= 4);
          const who = attackerSide.isPlayer ? '你的英雄' : getEnemyBossName();
          if (targetDesc.kind === 'minion') {
            const defM = targetDesc.minion;
            addLog(logT('hero_atk_minion', { who, label: targetDesc.label }), tone, '⚔️');
            dealDamageToMinion(defM, totalAtk);
            if (defM.atk > 0) dealDamageToHero(attackerSide, defM.atk, defenderSide);
          } else {
            addLog(logT('hero_atk_hero', { who, dmg: totalAtk }), tone, '⚔️');
            dealDamageToHero(defenderSide, totalAtk, attackerSide);
          }

          if (attackerSide.weapon) {
            attackerSide.weapon.durability -= 1;
            if (attackerSide.weapon.durability <= 0) {
              addLog(logT('weapon_break', { name: attackerSide.weapon.name }), 'info', '🔨');
              attackerSide.weapon = null;
            }
          }
        } else if (atkMinion) {
          atkMinion.attacksLeft -= 1;
          SoundFX.attackHit(atkMinion.atk >= 5);

          if (targetDesc.kind === 'minion') {
            const defM = targetDesc.minion;
            addLog(logT('minion_vs_minion', { name: atkMinion.name, label: targetDesc.label }), tone, '⚔️');
            const dmgToDef = atkMinion.atk;
            const dmgToAtk = defM.atk;
            dealDamageToMinion(defM, dmgToDef, {
              lifesteal: !atkMinion.silenced && atkMinion.lifesteal,
              poisonous: !atkMinion.silenced && atkMinion.poisonous,
              sourceSide: attackerSide
            });
            if (dmgToAtk > 0) {
              dealDamageToMinion(atkMinion, dmgToAtk, {
                lifesteal: !defM.silenced && defM.lifesteal,
                poisonous: !defM.silenced && defM.poisonous,
                sourceSide: defenderSide
              });
            }
          } else {
            addLog(logT('minion_atk', { name: atkMinion.name, label: targetDesc.label, dmg: atkMinion.atk }), tone, '⚔️');
            dealDamageToHero(
              defenderSide,
              atkMinion.atk,
              attackerSide,
              !atkMinion.silenced && atkMinion.lifesteal
            );
          }
        }

        resolveDeaths();
        renderAll();
        if (onComplete) onComplete();
      });

      return true;
    }

    function onEntityInteract(entityId) {
      if (Game.phase !== 'player') return;

      if (Game.pendingAction) {
        const act = Game.pendingAction;
        if (act.validTargets.includes(entityId)) {
          if (act.kind === 'card') {
            executePlayCard(Game.player, Game.enemy, act.cardUid, entityId);
          } else if (act.kind === 'heropower') {
            executeHeroPowerTargeted(entityId);
          } else if (act.kind === 'attack') {
            executeAttack(Game.player, Game.enemy, act.sourceUid, entityId);
          }
          return;
        }
        if (act.kind === 'attack' && (entityId === 'enemy-hero' || Game.enemy.board.some(m => m.uid === entityId))) {
          const srcM = Game.player.board.find(x => x.uid === act.sourceUid);
          SoundFX.errorWarn();
          if (srcM && srcM.summonedThisTurn && srcM.rush && !srcM.charge && entityId === 'enemy-hero') {
            showSpeechToast(t('toast_rush_no_hero'));
          } else {
            showSpeechToast(t('toast_taunt_first'), 'taunt');
          }
          return;
        }
        if (entityId === 'player-hero' || Game.player.board.some(m => m.uid === entityId)) {
          initiateAttackFrom(entityId);
          return;
        }
        clearPendingSelection();
        renderAll();
        return;
      }

      if (Game.selectedHandUid) {
        executePlayCard(Game.player, Game.enemy, Game.selectedHandUid, null);
        return;
      }

      if (entityId === 'player-hero' || Game.player.board.some(m => m.uid === entityId)) {
        initiateAttackFrom(entityId);
      }
    }

    // =========================================================================
    // 9. 回合流转、巫妖王赐牌、大罗斯炎爆与智能首领 AI 引擎
    // =========================================================================
    function processEndOfTurnEffects(activeSide, oppSide, callback) {
      // 1. 巫妖王回合末赐予死亡骑士神卡
      const lichKings = activeSide.board.filter(m => !m.silenced && m.endTurnDKCard && m.hp > 0);
      lichKings.forEach(() => {
        if (activeSide.hand.length < 10) {
          const dkPool = ['dk_death_coil', 'dk_army_buff', 'dk_frostmourne'];
          const pickId = dkPool[Math.floor(Math.random() * dkPool.length)];
          activeSide.hand.push(createCardInstance(pickId));
          SoundFX.spellFrost();
          const tid = activeSide.isPlayer ? 'player-hero' : 'enemy-hero';
          spawnFloatingText(tid, `👑 获得【${CARD_DB[pickId].name}】`, 'bg-cyan-600 text-white border-cyan-100');
          addLog(logT('lich_king_gift'), 'event', '👑');
        }
      });

      // 2. 炎魔之王回合末 8 伤陨石轰击
      const snipers = activeSide.board.filter(m => !m.silenced && m.endTurnSnipe > 0 && m.hp > 0);
      if (snipers.length === 0) {
        renderAll();
        callback();
        return;
      }
      let idx = 0;
      function nextSnipe() {
        if (idx >= snipers.length || Game.phase === 'gameover') {
          callback();
          return;
        }
        const rag = snipers[idx++];
        const pool = [
          { kind: oppSide.isPlayer ? 'player-hero' : 'enemy-hero', id: oppSide.isPlayer ? 'player-hero' : 'enemy-hero', label: oppSide.isPlayer ? t('your_hero') : getEnemyBossName() },
          ...oppSide.board.filter(m => m.hp > 0).map(m => ({ kind: 'minion', minion: m, id: m.uid, label: `【${m.name}】` }))
        ];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const fromPos = getEntityCenter(rag.uid);
        const toPos = getEntityCenter(pick.id);
        SoundFX.spellFire();
        addLog(logT('rag_snipe', { name: rag.name, label: pick.label, dmg: rag.endTurnSnipe }), 'event', '☄️');
        FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#ef4444', 330, () => {
          triggerBoardShake();
          applyDamageByDescriptor(pick, rag.endTurnSnipe, { sourceSide: activeSide });
          resolveDeaths();
          renderAll();
          setTimeout(nextSnipe, 300);
        });
      }
      nextSnipe();
    }

    function refreshSideForNewTurn(side) {
      side.maxMana = Math.min(10, side.maxMana + 1);
      side.mana = side.maxMana;
      side.heroPowerUsesThisTurn = 0;
      side.attacksDoneThisTurn = 0;
      side.board.forEach(m => {
        m.exhausted = false;
        m.summonedThisTurn = false;
        m.attacksLeft = m.windfury && !m.silenced ? 2 : 1;
      });
    }

    function thawSideAfterTurn(side) {
      if (side.frozen && side.attacksDoneThisTurn === 0) side.frozen = false;
      side.board.forEach(m => {
        const fullSwings = m.windfury && !m.silenced ? 2 : 1;
        if (m.frozen && m.attacksLeft === fullSwings) m.frozen = false;
      });
    }

    function startPlayerTurn() {
      if (Game.phase === 'gameover') return;
      Game.phase = 'player';
      SoundFX.turnStart();
      refreshSideForNewTurn(Game.player);

      // 地下城宝藏【世界之树嫩枝】：回合开始自动恢复 2 点生命
      if (Game.activeTreasures.includes('tree_of_life')) {
        healTarget(null, true, Game.player, 2);
      }

      drawCard(Game.player);
      addLog(logT('turn_player', { n: Game.turnNumber, mana: Game.player.mana }), 'player', '🌟');
      showSpeechToast(t('toast_turn', { n: Game.turnNumber }));
      showTurnBanner(true);
      renderAll();
    }

    function endPlayerTurn() {
      if (Game.phase !== 'player') return;
      clearPendingSelection();
      hideCardZoom();
      thawSideAfterTurn(Game.player);
      Game.phase = 'enemy';
      renderAll();

      processEndOfTurnEffects(Game.player, Game.enemy, () => {
        if (checkGameOver()) return;
        setTimeout(runEnemyTurn, 500);
      });
    }

    function runEnemyTurn() {
      if (Game.phase === 'gameover') return;
      const ai = Game.enemy;
      const pl = Game.player;
      const bossName = getEnemyBossName();
      refreshSideForNewTurn(ai);
      if (Game.turnNumber === 1) speak(bossVoice() + '-open');
      drawCard(ai);
      addLog(logT('turn_enemy', { boss: bossName, mana: ai.mana }), 'enemy', '🐉');
      showTurnBanner(false);
      renderAll();
      if (checkGameOver()) return;

      const stepDelay = 780;

      function aiStep() {
        if (Game.phase === 'gameover') return;

        // 1. 出牌决策
        const playable = ai.hand.filter(c => {
          if (!canPlayCardNow(c, ai, pl)) return false;
          const tpl = CARD_DB[c.cardId];
          if (tpl.type === 'weapon' && ai.weapon && ai.weapon.durability >= 2) return false;
          if ((tpl.morphSheep || tpl.destroyMinionHeal) && pl.board.filter(m => m.atk >= 4 || m.taunt || m.endTurnSnipe || m.endTurnDKCard).length === 0) return false;
          if (tpl.aoeEnemyMinions && pl.board.length < 2) return false;
          if (tpl.holyNova && pl.board.length === 0 && pl.hp > 10) return false;
          return true;
        });

        if (playable.length > 0) {
          playable.sort((a, b) => {
            if (a.cardId === 'coin') return -1;
            if (b.cardId === 'coin') return 1;
            return b.cost - a.cost;
          });
          const chosen = playable[0];
          const tpl = CARD_DB[chosen.cardId];
          let chosenTarget = null;

          const validTargets = getValidTargetsForCard(tpl, ai, pl);
          if (validTargets.length > 0) {
            if (tpl.battlecryBuff) {
              const bestFriend = [...ai.board].sort((x, y) => y.atk - x.atk)[0];
              chosenTarget = bestFriend ? bestFriend.uid : null;
            } else if (tpl.morphSheep || tpl.battlecrySilence || tpl.destroyMinionHeal) {
              const scary = [...pl.board].sort((x, y) => (y.atk + y.hp + (y.taunt ? 4 : 0) + (y.endTurnSnipe ? 8 : 0)) - (x.atk + x.hp))[0];
              chosenTarget = scary ? scary.uid : validTargets[0];
            } else if (tpl.baseDmg || tpl.battlecryDmg) {
              const dmg = (tpl.baseDmg || tpl.battlecryDmg || 1) + (tpl.type === 'spell' ? getSpellPower(ai) : 0);
              if (pl.hp + pl.armor <= dmg && validTargets.includes('player-hero')) {
                chosenTarget = 'player-hero';
              } else {
                const killable = pl.board.filter(m => !m.divineShield && m.hp <= dmg).sort((x, y) => y.atk - x.atk)[0];
                if (killable) chosenTarget = killable.uid;
                else if (pl.board.length > 0 && tpl.freezeTarget) {
                  chosenTarget = [...pl.board].sort((x, y) => y.atk - x.atk)[0].uid;
                } else {
                  chosenTarget = validTargets.includes('player-hero') ? 'player-hero' : validTargets[0];
                }
              }
            }
          }

          showAiCardReveal(tpl, chosen.cost);
          executePlayCard(ai, pl, chosen.uid, chosenTarget);
          if (!checkGameOver()) setTimeout(aiStep, stepDelay);
          return;
        }

        // 2. 首领专属英雄技能
        if (ai.heroPowerUsesThisTurn < 1 && ai.mana >= 2) {
          ai.mana -= 2;
          ai.heroPowerUsesThisTurn += 1;
          const bossMode = ai.bossCfg ? ai.bossCfg.mode : 'dragon';
          speak(bossVoice() + '-skill');

          if (bossMode === 'hunter') {
            const fromPos = getEntityCenter('enemy-hero');
            const toPos = getEntityCenter('player-hero');
            SoundFX.spellFire();
            addLog(logT('boss_hunter', { boss: bossName }), 'enemy', '🏹');
            FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#10b981', 240, () => {
              dealDamageToHero(pl, 2, ai);
              if (!checkGameOver()) {
                renderAll();
                setTimeout(aiStep, stepDelay);
              }
            });
            renderAll();
            return;
          }

          if (bossMode === 'frost') {
            const pool = [
              ...pl.board.filter(m => m.hp > 0).map(m => ({ kind: 'minion', minion: m, id: m.uid, label: `【${m.name}】` })),
              { kind: 'player-hero', id: 'player-hero', label: t('your_hero') }
            ];
            const pick = pool[0];
            const fromPos = getEntityCenter('enemy-hero');
            const toPos = getEntityCenter(pick.id);
            SoundFX.spellFrost();
            addLog(logT('boss_frost', { boss: bossName, label: pick.label }), 'enemy', '❄️');
            FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#38bdf8', 250, () => {
              applyDamageByDescriptor(pick, 1, { sourceSide: ai });
              if (pick.kind === 'minion') pick.minion.frozen = true;
              else pl.frozen = true;
              resolveDeaths();
              renderAll();
              if (!checkGameOver()) setTimeout(aiStep, stepDelay);
            });
            renderAll();
            return;
          }

          // 默认黑曜龙王技能（地下城最终战强化为2伤+2甲，标准模式1伤+1甲）
          const powerVal = (Game.difficulty === 'dungeon' && Game.dungeonStage === 2) ? 2 : 1;
          ai.armor += powerVal;
          const pool = [
            { kind: 'player-hero', id: 'player-hero', label: t('your_hero') },
            ...pl.board.filter(m => m.hp > 0).map(m => ({ kind: 'minion', minion: m, id: m.uid, label: `【${m.name}】` }))
          ];
          const pick = pool[Math.floor(Math.random() * pool.length)];
          const fromPos = getEntityCenter('enemy-hero');
          const toPos = getEntityCenter(pick.id);
          SoundFX.spellFire();
          addLog(logT('boss_dragon', { boss: bossName, n: powerVal, label: pick.label }), 'enemy', '🔥');
          FXEngine.shootProjectile(fromPos.x, fromPos.y, toPos.x, toPos.y, '#ea580c', 250, () => {
            applyDamageByDescriptor(pick, powerVal, { sourceSide: ai });
            resolveDeaths();
            renderAll();
            if (!checkGameOver()) setTimeout(aiStep, stepDelay);
          });
          renderAll();
          return;
        }

        // 3. 随从与英雄物理冲撞攻击
        const readyMinion = ai.board.find(m => canMinionAttack(m, pl));
        const heroReady = canHeroAttack(ai);
        if (readyMinion || heroReady) {
          const attackerId = readyMinion ? readyMinion.uid : 'enemy-hero';
          const atkVal = readyMinion ? readyMinion.atk : (ai.atk + (ai.weapon ? ai.weapon.atk : 0));
          const validTargets = getValidAttackTargets(pl, readyMinion);

          if (validTargets.length > 0) {
            const totalBoardDmg = ai.board.filter(m => canMinionAttack(m, pl) && !(m.summonedThisTurn && m.rush && !m.charge)).reduce((s, m) => s + m.atk * m.attacksLeft, 0) + (canHeroAttack(ai) ? (ai.atk + (ai.weapon ? ai.weapon.atk : 0)) : 0);
            let targetId = validTargets[0];

            if (validTargets.includes('player-hero') && totalBoardDmg >= pl.hp + pl.armor) {
              targetId = 'player-hero';
            } else {
              const minionTargets = validTargets
                .filter(id => id !== 'player-hero')
                .map(id => pl.board.find(m => m.uid === id))
                .filter(Boolean);

              if (minionTargets.length > 0) {
                const cleanKill = minionTargets.find(m => !m.divineShield && (m.hp <= atkVal || (readyMinion && readyMinion.poisonous)) && (!readyMinion || m.atk < readyMinion.hp));
                const highThreat = minionTargets.find(m => m.taunt || m.atk >= 4 || m.spellPower > 0 || m.endTurnSnipe > 0 || m.endTurnDKCard);
                if (cleanKill) targetId = cleanKill.uid;
                else if (highThreat) targetId = highThreat.uid;
                else if (validTargets.includes('player-hero')) targetId = 'player-hero';
                else targetId = minionTargets[0].uid;
              }
            }

            executeAttack(ai, pl, attackerId, targetId, () => {
              if (!checkGameOver()) setTimeout(aiStep, 380);
            });
            return;
          }
        }

        // 4. 敌方回合结束
        thawSideAfterTurn(ai);
        processEndOfTurnEffects(ai, pl, () => {
          if (checkGameOver()) return;
          Game.turnNumber += 1;
          setTimeout(startPlayerTurn, 420);
        });
      }

      setTimeout(aiStep, stepDelay);
    }

    // =========================================================================
    // 10. 开局流程、起手调度与套牌构筑工坊（Deck Builder）
    // =========================================================================
    function initNewMatch() {
      Game.dungeonStage = 0;
      Game.activeTreasures = [];
      startCurrentBattle();
    }

    function startCurrentBattle() {
      window.TavernAudio?.stopVoice();
      frostReplyTurn = 0;
      if (Game.difficulty === 'dungeon') speak('floor' + (Game.dungeonStage + 1));
      clearPendingSelection();
      hideCardZoom();
      hideCombatOverlays();
      justSummonedUids.clear();
      Game.turnNumber = 1;
      Game.cardsPlayedCount = 0;
      Game.dmgDealtToEnemyHero = 0;
      Game.dmgTakenToHero = 0;
      Game.minionsSummoned = 0;
      Game.minionsDestroyed = 0;
      Game.phase = 'mulligan';
      Game.mulliganChoices = [];
      Game.activeDiscover = null;
      Game.lastGameOver = null;
      Game.historyItems = [];
      renderHistoryStrip();

      Game.player = createParticipant(true);
      Game.enemy = createParticipant(false);

      document.getElementById('battle-log-list').innerHTML = '';
      document.getElementById('gameover-modal').classList.add('hidden');
      document.getElementById('newgame-modal').classList.add('hidden');
      document.getElementById('deckbuilder-modal').classList.add('hidden');
      document.getElementById('discover-modal').classList.add('hidden');
      closeCardDetailModal();
      Game.modalStack = [];

      const extraDraw = Game.activeTreasures.includes('astral_crystal') ? 1 : 0;
      const startCount = (Game.turnOrder === 'second' ? 4 : 3) + extraDraw;
      const enemyStart = Game.turnOrder === 'second' ? 3 : 4;
      for (let i = 0; i < startCount; i++) drawCard(Game.player, true);
      for (let i = 0; i < enemyStart; i++) drawCard(Game.enemy, true);
      if (Game.turnOrder === 'first') {
        Game.enemy.hand.push(createCardInstance('coin'));
      }

      renderMulliganModal();
      syncBoardThemeAndMusic();
      renderAll();
    }

    function renderMulliganModal() {
      const modal = document.getElementById('mulligan-modal');
      const container = document.getElementById('mulligan-cards');
      const tag = document.getElementById('mulligan-order-tag');
      const bossSuffix = Game.difficulty === 'dungeon' ? t('dungeon_suffix', { n: Game.dungeonStage + 1, boss: getEnemyBossName() }) : '';
      tag.textContent = (Game.turnOrder === 'second' ? t('mulligan_second') : t('mulligan_first')) + bossSuffix;

      container.innerHTML = '';
      Game.player.hand.forEach((card, idx) => {
        const tpl = CARD_DB[card.cardId];
        const marked = Game.mulliganChoices.includes(idx);
        const cardEl = document.createElement('div');
        cardEl.className = `hs-card-frame ${marked ? 'mulligan-marked border-red-500/90 opacity-90' : `${getCardRarityClass(tpl)} hover:border-amber-300`} card-grid-shell card-grid-mulligan relative rounded-xl border-2 p-2 cursor-pointer transition-transform hover:-translate-y-1 shadow-xl text-left`;
        cardEl.setAttribute('role', 'button');
        cardEl.setAttribute('tabindex', '0');
        cardEl.setAttribute('aria-pressed', marked ? 'true' : 'false');
        cardEl.innerHTML = `
          ${getDragonCrestHtml(tpl, false)}
          <div class="flex items-center justify-between gap-1">
            <span class="w-6 h-6 rounded-full mana-crystal-orb border border-sky-100 text-white font-black text-xs flex items-center justify-center shrink-0">${card.cost}</span>
            <span class="text-[11px] text-amber-200 font-semibold truncate">${getCardTypeLabel(tpl)}</span>
            <button type="button" class="mulligan-inspect-btn w-6 h-6 rounded-md bg-stone-900/80 hover:bg-stone-700 text-amber-200 text-[11px] flex items-center justify-center border border-stone-600/60 shrink-0" title="${t('card_inspect')}" aria-label="${t('card_inspect')}">🔍</button>
          </div>
          <div class="h-full ${getCardArtWindowClass(tpl)}">${tpl.art}</div>
          <div class="hs-ribbon px-1.5 rounded font-bold text-xs text-amber-100 flex items-center justify-center truncate">${tpl.name}</div>
          <div class="hs-parchment card-desc-box rounded px-1.5 py-1 text-[11px] font-semibold leading-snug">
            <div>${formatCardDesc(tpl, 0, true)}</div>
          </div>
          <div class="flex justify-between items-center text-xs font-extrabold">
            ${tpl.type !== 'spell' ? `<span class="px-1.5 py-0.5 rounded-full atk-sword-orb text-stone-950 leading-none">⚔️${tpl.atk}</span>` : '<span class="opacity-0 select-none">⚔️0</span>'}
            ${tpl.type === 'minion' ? `<span class="px-1.5 py-0.5 rounded-full hp-blood-orb text-white leading-none">❤️${tpl.hp}</span>` : tpl.type === 'weapon' ? `<span class="px-1.5 py-0.5 rounded-full bg-stone-600 text-white leading-none">🛡️${tpl.durability}</span>` : '<span class="opacity-0 select-none">❤️0</span>'}
          </div>
          ${marked ? `<div class="mulligan-stamp-overlay"><div class="mulligan-stamp"><span class="mulligan-stamp-title">${t('mulligan_replace')}</span><span class="mulligan-stamp-sub">${t('mulligan_replace_sub')}</span></div></div>` : ''}
        `;
        const inspectBtn = cardEl.querySelector('.mulligan-inspect-btn');
        if (inspectBtn) {
          inspectBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            openCardDetailModal(tpl, card.cost, 0);
          });
        }
        const toggleMark = () => {
          SoundFX.cardDraw();
          if (Game.mulliganChoices.includes(idx)) {
            Game.mulliganChoices = Game.mulliganChoices.filter(i => i !== idx);
          } else {
            Game.mulliganChoices.push(idx);
          }
          renderMulliganModal();
        };
        cardEl.addEventListener('mouseenter', () => showCardZoom(tpl, card.cost, 0));
        cardEl.addEventListener('mouseleave', hideCardZoom);
        cardEl.addEventListener('click', toggleMark);
        cardEl.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            toggleMark();
          }
        });
        container.appendChild(cardEl);
      });

      const replaceCount = Game.mulliganChoices.length;
      const confirmBtn = document.getElementById('btn-confirm-mulligan');
      if (confirmBtn) {
        confirmBtn.textContent = replaceCount > 0
          ? t('mulligan_confirm_replace', { n: replaceCount })
          : t('mulligan_confirm');
        confirmBtn.classList.toggle('mulligan-confirm-ready', replaceCount > 0);
      }
      const clearBtn = document.getElementById('btn-clear-mulligan');
      if (clearBtn) {
        clearBtn.classList.toggle('hidden', replaceCount === 0);
      }

      modal.classList.remove('hidden');
      document.body.classList.add('mulligan-open');
    }

    function confirmMulligan() {
      if (Game.phase !== 'mulligan') return;
      SoundFX.manaGem();
      const p = Game.player;
      const toReplace = [...Game.mulliganChoices].sort((a, b) => b - a);
      const returnedCards = [];

      for (const idx of toReplace) {
        const [removed] = p.hand.splice(idx, 1);
        if (removed) returnedCards.push(removed);
      }
      for (let i = 0; i < returnedCards.length; i++) {
        if (p.deck.length > 0) p.hand.push(p.deck.shift());
      }
      returnedCards.forEach(rc => {
        const pos = Math.floor(Math.random() * (p.deck.length + 1));
        p.deck.splice(pos, 0, rc);
      });

      if (Game.turnOrder === 'second') {
        const coinCost = 0;
        p.hand.push(createCardInstance('coin', coinCost));
      }

      document.getElementById('mulligan-modal').classList.add('hidden');
      document.body.classList.remove('mulligan-open');
      hideCardZoom();
      addLog(logT('game_start', { hero: HERO_CLASSES[Game.heroClass].name, boss: getEnemyBossName() }), 'event', '🍺');
      speak(firstGreeting && Game.difficulty !== 'dungeon' ? 'host' : Game.heroClass + '-open');
      firstGreeting = false;
      startPlayerTurn();
      // Warm only the next draws, after the player has confirmed their hand.
      const connection = navigator.connection;
      if (window.requestIdleCallback && !connection?.saveData && !/2g/.test(connection?.effectiveType)) {
        window.requestIdleCallback(() => {
          if (Game.player !== p || Game.phase === 'gameover') return;
          for (const card of p.deck.slice(0, 2)) {
            const url = CARD_ARTS[card.cardId];
            if (url.startsWith('data:')) continue;
            const image = new Image();
            image.fetchPriority = 'low';
            image.src = url;
          }
        });
      }
    }

    function setDeckBuilderTab(tab) {
      Game.builderTab = tab === 'deck' ? 'deck' : 'pool';
      const modal = document.getElementById('deckbuilder-modal');
      if (modal) modal.dataset.activeTab = Game.builderTab;
      const poolBtn = document.getElementById('btn-tab-pool');
      const deckBtn = document.getElementById('btn-tab-deck');
      if (poolBtn && deckBtn) {
        const isPool = Game.builderTab === 'pool';
        poolBtn.className = `flex-1 min-h-[38px] rounded-lg text-xs transition ${isPool ? 'bg-amber-500 text-stone-950 font-extrabold' : 'bg-stone-800 text-stone-200 font-bold border border-stone-700'}`;
        deckBtn.className = `flex-1 min-h-[38px] rounded-lg text-xs transition ${!isPool ? 'bg-amber-500 text-stone-950 font-extrabold' : 'bg-stone-800 text-stone-200 font-bold border border-stone-700'}`;
      }
    }

    function syncDeckBuilderCurveVisibility() {
      const isCompact = window.innerWidth < 768 || window.innerHeight < 560;
      const isOpen = Game.builderCurveOpen === null ? !isCompact : Boolean(Game.builderCurveOpen);
      const wrap = document.getElementById('builder-curve-wrap');
      const arrow = document.getElementById('curve-toggle-arrow');
      const btn = document.getElementById('btn-toggle-curve');
      if (wrap) wrap.classList.toggle('hidden', !isOpen);
      if (arrow) arrow.textContent = isOpen ? '▴' : '▾';
      if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }

    // 组牌工坊渲染与交互
    function openDeckBuilder() {
      Game.builderDraft = getPlayerDeckCardIds(Game.heroClass);
      Game.builderTab = 'pool';
      Game.builderCurveOpen = null;
      setDeckBuilderTab('pool');
      syncDeckBuilderCurveVisibility();
      renderDeckBuilder();
      pushModal('deckbuilder-modal');
    }

    function renderDeckBuilder() {
      const poolGrid = document.getElementById('builder-pool-grid');
      const deckList = document.getElementById('builder-deck-list');
      const counter = document.getElementById('builder-deck-counter');
      const counterTop = document.getElementById('builder-deck-counter-top');
      const tabCount = document.getElementById('builder-tab-count');
      const curveBox = document.getElementById('builder-mana-curve');

      const countText = `${Game.builderDraft.length} / 22`;
      const countClass = `px-2.5 py-0.5 rounded-full text-xs font-extrabold ${Game.builderDraft.length === 22 ? 'bg-emerald-800 text-emerald-100 border border-emerald-400' : 'bg-amber-900/80 text-amber-200 border border-amber-500'}`;
      if (counter) {
        counter.textContent = countText;
        counter.className = countClass;
      }
      if (counterTop) {
        counterTop.textContent = countText;
        counterTop.className = countClass;
      }
      if (tabCount) tabCount.textContent = String(Game.builderDraft.length);

      // 统计每张牌已选张数
      const counts = {};
      Game.builderDraft.forEach(cid => { counts[cid] = (counts[cid] || 0) + 1; });

      // 法力曲线柱状图 (1..7+)
      const buckets = [0, 0, 0, 0, 0, 0, 0];
      Game.builderDraft.forEach(cid => {
        const cost = CARD_DB[cid].cost;
        const bIdx = Math.min(6, Math.max(0, cost - 1));
        buckets[bIdx] += 1;
      });
      const maxBucket = Math.max(4, ...buckets);
      curveBox.innerHTML = '';
      ['1', '2', '3', '4', '5', '6', '7+'].forEach((lbl, i) => {
        const hPct = Math.round((buckets[i] / maxBucket) * 100);
        const col = document.createElement('div');
        col.className = 'flex-1 flex flex-col items-center justify-end h-full';
        col.innerHTML = `
          <div class="text-[9px] text-sky-300 font-bold leading-none mb-0.5">${buckets[i] || ''}</div>
          <div class="w-full bg-gradient-to-t from-blue-700 to-sky-400 rounded-t transition-all" style="height: ${Math.max(4, hPct)}%"></div>
          <div class="text-[9px] text-stone-400 mt-0.5">${lbl}</div>
        `;
        curveBox.appendChild(col);
      });

      // 渲染收藏池（统一 5 行对齐）
      poolGrid.innerHTML = '';
      Object.values(CARD_DB)
        .filter(c => c.collectible)
        .filter(c => {
          if (Game.builderFilter === 'all') return true;
          const f = parseInt(Game.builderFilter, 10);
          if (f === 1) return c.cost <= 1;
          if (f === 6) return c.cost >= 6;
          return c.cost === f;
        })
        .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))
        .forEach(tpl => {
          const owned = counts[tpl.id] || 0;
          const limit = tpl.rarity === 'legendary' ? 1 : 2;
          const full = owned >= limit || Game.builderDraft.length >= 22;

          const card = document.createElement('div');
          card.className = `hs-card-frame ${getCardRarityClass(tpl)} card-grid-shell card-grid-catalog relative p-2 rounded-xl border-2 ${owned > 0 ? 'ring-2 ring-amber-400/55' : ''} cursor-pointer transition-transform hover:-translate-y-0.5 ${full && owned >= limit ? 'opacity-65' : ''}`;
          card.innerHTML = `
            ${getDragonCrestHtml(tpl, true)}
            <div class="flex items-center justify-between gap-1">
              <span class="w-6 h-6 rounded-full mana-crystal-orb text-white font-black text-xs flex items-center justify-center border border-sky-200 shrink-0">${tpl.cost}</span>
              <span class="px-1.5 py-0.5 rounded bg-stone-950 text-[10px] font-bold ${owned > 0 ? 'text-emerald-300' : 'text-stone-400'}">${owned}/${limit}</span>
              <button type="button" class="catalog-inspect-btn w-6 h-6 rounded-md bg-stone-900/80 hover:bg-stone-700 text-amber-200 text-[11px] flex items-center justify-center border border-stone-600/60 shrink-0" title="${t('card_inspect')}" aria-label="${t('card_inspect')}">🔍</button>
            </div>
            <div class="h-full ${getCardArtWindowClass(tpl)}">${tpl.art.replace('<img ', '<img loading="lazy" ')}</div>
            <div class="hs-ribbon px-1 rounded flex items-center justify-center font-bold text-amber-100 text-xs truncate">${tpl.name}</div>
            <div class="hs-parchment card-desc-box rounded p-1.5 text-[10.5px] font-semibold leading-snug"><div>${formatCardDesc(tpl, 0, true)}</div></div>
            <div class="flex justify-between items-center text-[10px] font-extrabold text-amber-200">
              <span>${tpl.type === 'minion' ? `⚔️${tpl.atk} ❤️${tpl.hp}` : tpl.type === 'weapon' ? `⚔️${tpl.atk} 🛡️${tpl.durability}` : `✨ ${getCardTypeLabel(tpl)}`}</span>
              <span class="truncate">${getRarityShortLabel(tpl)}</span>
            </div>
          `;
          const inspectBtn = card.querySelector('.catalog-inspect-btn');
          if (inspectBtn) {
            inspectBtn.addEventListener('click', (ev) => {
              ev.stopPropagation();
              openCardDetailModal(tpl, tpl.cost, 0);
            });
          }
          card.addEventListener('click', () => {
            if (Game.builderDraft.length >= 22) {
              SoundFX.errorWarn();
              showSpeechToast(t('deck_full'));
              return;
            }
            if (owned >= limit) {
              SoundFX.errorWarn();
              showSpeechToast(limit === 1 ? t('deck_limit_legendary') : t('deck_limit_copy'));
              return;
            }
            SoundFX.cardDraw();
            Game.builderDraft.push(tpl.id);
            renderDeckBuilder();
          });
          poolGrid.appendChild(card);
        });

      // 渲染已选条形清单
      deckList.innerHTML = '';
      Object.keys(counts)
        .map(cid => CARD_DB[cid])
        .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))
        .forEach(tpl => {
          const qty = counts[tpl.id];
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-red-950/60 border border-stone-700/80 cursor-pointer transition';
          row.title = t('tip_deck_remove');
          row.innerHTML = `
            <div class="flex items-center gap-2 truncate">
              <span class="w-5 h-5 rounded-full mana-crystal-orb text-white font-black text-[10px] flex items-center justify-center shrink-0">${tpl.cost}</span>
              <span class="font-semibold text-amber-100 truncate">${tpl.name}</span>
            </div>
            <span class="text-amber-300 font-black ml-2 shrink-0">${tpl.rarity === 'legendary' ? '★' : qty > 1 ? `×${qty}` : '×1'}</span>
          `;
          row.addEventListener('click', () => {
            const removeIdx = Game.builderDraft.indexOf(tpl.id);
            if (removeIdx !== -1) {
              SoundFX.cardDraw();
              Game.builderDraft.splice(removeIdx, 1);
              renderDeckBuilder();
            }
          });
          deckList.appendChild(row);
        });
    }

    // =========================================================================
    // 11. DOM 全量高颜值响应式渲染（英雄肖像、奥秘球、宝藏栏、棋子、羊皮纸手牌）
    // =========================================================================
    function renderAll() {
      const p = Game.player;
      const e = Game.enemy;
      if (!p || !e) return;
      syncBoardThemeAndMusic();

      const heroCfg = HERO_CLASSES[Game.heroClass];
      const sp = getSpellPower(p);
      const validSet = new Set(Game.pendingAction ? Game.pendingAction.validTargets : []);

      // 顶栏状态徽章
      document.getElementById('turn-badge').textContent = t('turn_badge', { n: Game.turnNumber });
      document.getElementById('difficulty-badge').textContent = Game.difficulty === 'dungeon'
        ? t('dungeon_badge', { n: Game.dungeonStage + 1 })
        : Game.difficulty === 'heroic' ? t('difficulty_heroic') : t('difficulty_standard');
      document.getElementById('score-badge').textContent = `${t('score_wins')}: ${Game.wins}`;
      document.getElementById('dungeon-stage-label').textContent = Game.difficulty === 'dungeon' ? t('dungeon_stage', { n: Game.dungeonStage + 1 }) : t('enemy_deck');

      // 我方职业与法强徽标
      const classPill = document.getElementById('player-class-pill');
      classPill.textContent = heroCfg.title;
      classPill.className = `px-2 py-0.5 rounded border text-[11px] font-semibold ${heroCfg.pillColor}`;

      const spPill = document.getElementById('spell-power-pill');
      if (sp > 0) {
        spPill.textContent = t('sp_pill', { n: sp });
        spPill.classList.remove('hidden');
      } else {
        spPill.classList.add('hidden');
      }

      // 渲染已获得的地下城被动宝藏小徽章
      const trBar = document.getElementById('player-treasures-bar');
      trBar.innerHTML = '';
      Game.activeTreasures.forEach(tid => {
        const tr = PASSIVE_TREASURES.find(x => x.id === tid);
        if (!tr) return;
        const badge = document.createElement('span');
        badge.className = 'w-5 h-5 rounded-full bg-amber-900/90 border border-amber-400 flex items-center justify-center text-xs cursor-help shadow';
        badge.textContent = tr.icon;
        badge.title = `${tr.name}：${tr.desc}`;
        trBar.appendChild(badge);
      });

      const tipEl = document.getElementById('status-tip-text');
      if (Game.phase === 'enemy') tipEl.textContent = t('tip_enemy', { boss: getEnemyBossName() });
      else if (Game.phase === 'discover') tipEl.textContent = t('tip_discover');
      else if (Game.phase === 'mulligan') tipEl.textContent = t('tip_mulligan');
      else if (Game.pendingAction) tipEl.textContent = '';
      else if (Game.selectedHandUid) tipEl.textContent = t('tip_selected');
      else tipEl.textContent = t('tip_default');

      // 敌方手牌扇形卡背
      const eBacks = document.getElementById('enemy-hand-backs');
      eBacks.innerHTML = '';
      for (let i = 0; i < e.hand.length; i++) {
        const b = document.createElement('div');
        b.className = 'w-5 h-7 sm:w-6 sm:h-8 rounded bg-gradient-to-br from-amber-600 via-red-900 to-stone-950 border border-amber-300/80 shadow flex items-center justify-center text-[9px]';
        b.textContent = '🌀';
        eBacks.appendChild(b);
      }
      document.getElementById('enemy-mana-text').textContent = `${e.mana}/${e.maxMana}`;
      document.getElementById('enemy-hand-count').textContent = String(e.hand.length);
      document.getElementById('enemy-deck-count').textContent = String(e.deck.length);

      // 敌方首领肖像与技能动态更新
      const enemyImg = document.getElementById('enemy-hero-img');
      const desiredEnemySrc = e.bossCfg ? e.bossCfg.portrait : PORTRAITS.dragon;
      if (enemyImg.getAttribute('src') !== desiredEnemySrc) enemyImg.setAttribute('src', desiredEnemySrc);
      document.getElementById('enemy-hero-name').textContent = getEnemyBossName();
      document.getElementById('enemy-skill-icon').textContent = e.bossCfg ? e.bossCfg.skillIcon : '🔥';
      document.getElementById('enemy-hp-skill').title = e.bossCfg ? e.bossCfg.skillTitle : t('tip_enemy_hp');
      renderHeroBox(e, 'enemy', validSet.has('enemy-hero'), false);

      // 我方英雄肖像与技能更新
      const playerImg = document.getElementById('player-hero-img');
      if (playerImg.getAttribute('src') !== heroCfg.portrait) playerImg.setAttribute('src', heroCfg.portrait);
      document.getElementById('player-hero-name').textContent = heroCfg.name;
      document.getElementById('player-hero-aura').style.boxShadow = heroCfg.auraStyle;
      const pHeroSelected = Boolean(Game.pendingAction && Game.pendingAction.kind === 'attack' && Game.pendingAction.sourceUid === 'player-hero');
      renderHeroBox(p, 'player', validSet.has('player-hero'), pHeroSelected);

      // 英雄技能按钮
      const hpBtn = document.getElementById('btn-hero-power');
      const hpCost = getHeroPowerCost(p);
      const hpMax = getMaxHeroPowerUses(p);
      document.getElementById('hero-power-icon').textContent = heroCfg.skillIcon;
      document.getElementById('hero-power-label').textContent = heroCfg.skillName;
      document.getElementById('hero-power-cost').textContent = String(hpCost);
      hpBtn.title = heroCfg.skillDesc + t('tip_hp_cost', { n: hpCost });
      const hpReady = Game.phase === 'player' && p.heroPowerUsesThisTurn < hpMax && p.mana >= hpCost && !(heroCfg.id === 'paladin' && p.board.length >= 7);
      hpBtn.classList.toggle('ready-glow', hpReady);
      hpBtn.classList.toggle('opacity-45', p.heroPowerUsesThisTurn >= hpMax);
      hpBtn.classList.toggle('selected-glow', Boolean(Game.pendingAction && Game.pendingAction.kind === 'heropower'));

      // 法力水晶宝石槽
      document.getElementById('player-mana-text').textContent = `${p.mana}/${p.maxMana}`;
      document.getElementById('player-deck-count').textContent = String(p.deck.length);
      document.getElementById('player-hand-count').textContent = String(p.hand.length);
      const gemsBox = document.getElementById('player-mana-gems');
      gemsBox.innerHTML = '';
      const previewCost = Game.selectedHandUid ? (p.hand.find(c => c.uid === Game.selectedHandUid)?.cost || 0) : 0;
      for (let i = 0; i < 10; i++) {
        const gem = document.createElement('span');
        if (i < p.mana) {
          const isPreviewSpend = previewCost > 0 && i >= p.mana - previewCost;
          gem.className = `w-3 h-3 rounded-sm rotate-45 border ${isPreviewSpend ? 'bg-amber-300 border-white animate-pulse' : 'mana-crystal-orb border-sky-100'}`;
        } else if (i < p.maxMana) {
          gem.className = 'w-3 h-3 rounded-sm rotate-45 bg-stone-800 border border-sky-800/70';
        } else {
          gem.className = 'w-2.5 h-2.5 rounded-sm rotate-45 bg-stone-900/50 border border-stone-800';
        }
        gemsBox.appendChild(gem);
      }

      // 结束回合按钮状态（明确区分结算、换牌、发现、对手回合、我方行动）
      const endBtn = document.getElementById('btn-end-turn');
      const endBtnBase = 'relative z-10 shrink-0 px-3.5 sm:px-5 h-8 sm:h-9 rounded-full font-fantasy font-black text-xs sm:text-sm tracking-wider border-2 whitespace-nowrap';
      if (Game.phase === 'gameover') {
        endBtn.disabled = true;
        endBtn.textContent = t('end_over');
        endBtn.className = `${endBtnBase} bg-stone-700 text-stone-400 border-stone-500 cursor-not-allowed opacity-60`;
      } else if (Game.phase === 'mulligan') {
        endBtn.disabled = true;
        endBtn.textContent = t('end_mulligan');
        endBtn.className = `${endBtnBase} bg-stone-800 text-amber-200/80 border-stone-600 cursor-not-allowed`;
      } else if (Game.phase === 'discover') {
        endBtn.disabled = true;
        endBtn.textContent = t('end_discover');
        endBtn.className = `${endBtnBase} bg-purple-950/90 text-purple-200 border-purple-400/70 cursor-not-allowed`;
      } else if (Game.phase === 'enemy') {
        endBtn.disabled = true;
        endBtn.textContent = t('end_opponent');
        endBtn.className = `${endBtnBase} bg-stone-700 text-stone-400 border-stone-500 cursor-not-allowed`;
      } else if (!hasAnyPlayableAction()) {
        endBtn.disabled = false;
        endBtn.textContent = t('end_done');
        endBtn.className = `${endBtnBase} bg-emerald-500 hover:bg-emerald-400 text-stone-950 border-emerald-100 ready-glow transition active:scale-95 cursor-pointer`;
      } else {
        endBtn.disabled = false;
        endBtn.textContent = t('end_turn');
        endBtn.className = `${endBtnBase} bg-amber-500 hover:bg-amber-400 text-stone-950 border-amber-200 shadow-xl transition active:scale-95 cursor-pointer`;
      }

      renderBoardRow(e.board, document.getElementById('enemy-board-row'), false, validSet);
      renderBoardRow(p.board, document.getElementById('player-board-row'), true, validSet);
      renderPlayerHand(p, sp);

      // 对局结束后：手牌与场面置灰、禁止交互，避免看起来还能操作
      const isOver = Game.phase === 'gameover';
      ['player-hand-row', 'player-board-row', 'enemy-board-row'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.toggle('pointer-events-none', isOver);
          el.classList.toggle('opacity-60', isOver);
        }
      });
      const hpBtn2 = document.getElementById('btn-hero-power');
      if (hpBtn2) hpBtn2.classList.toggle('opacity-50', isOver);
    }

    function renderHeroBox(side, prefix, isValidTarget, isSelected) {
      const heroEl = document.getElementById(`${prefix}-hero-el`);
      const hpEl = document.getElementById(`${prefix}-hero-hp`);
      const armorEl = document.getElementById(`${prefix}-hero-armor`);
      const atkEl = document.getElementById(`${prefix}-hero-atk`);
      const frozenEl = document.getElementById(`${prefix}-hero-frozen`);
      const secretsRow = document.getElementById(`${prefix}-secrets-row`);

      hpEl.textContent = String(Math.max(0, side.hp));
      hpEl.className = `absolute -bottom-1.5 -right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full hp-blood-orb ${side.hp < side.maxHp ? 'text-amber-200' : 'text-white'} font-extrabold text-xs sm:text-sm flex items-center justify-center border-2 border-red-950`;

      if (side.armor > 0) {
        armorEl.textContent = `🛡️${side.armor}`;
        armorEl.classList.remove('hidden');
        armorEl.classList.add('flex');
      } else {
        armorEl.classList.add('hidden');
        armorEl.classList.remove('flex');
      }

      const totalAtk = side.atk + (side.weapon ? side.weapon.atk : 0);
      if (totalAtk > 0) {
        atkEl.textContent = String(totalAtk);
        atkEl.classList.remove('hidden');
        atkEl.classList.add('flex');
      } else {
        atkEl.classList.add('hidden');
        atkEl.classList.remove('flex');
      }

      // 头顶奥秘宝球渲染
      secretsRow.innerHTML = '';
      side.secrets.forEach(sec => {
        const orb = document.createElement('span');
        orb.className = `w-5 h-5 rounded-full ${sec.color} border-2 text-stone-950 font-black text-[11px] flex items-center justify-center shadow-lg cursor-help`;
        orb.textContent = '?';
        orb.title = side.isPlayer ? t('tip_secret_own', { name: sec.name }) : t('tip_secret_enemy');
        secretsRow.appendChild(orb);
      });

      frozenEl.classList.toggle('hidden', !side.frozen);
      const ready = side.isPlayer && Game.phase === 'player' && canHeroAttack(side) && !Game.pendingAction;
      heroEl.classList.toggle('ready-glow', ready);
      heroEl.classList.toggle('valid-target-glow', isValidTarget);
      heroEl.classList.toggle('selected-glow', isSelected);

      const wSlot = document.getElementById(`${prefix}-weapon-slot`);
      if (prefix === 'player') {
        const wIcon = document.getElementById('player-weapon-icon');
        const wAtk = document.getElementById('player-weapon-atk');
        const wDur = document.getElementById('player-weapon-dur');
        if (side.weapon) {
          wSlot.className = 'w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-gradient-to-b from-stone-800 to-stone-950 border-2 border-amber-400 relative flex items-center justify-center shadow-lg';
          wSlot.title = `${side.weapon.name} (${side.weapon.atk}/${side.weapon.durability})${side.weapon.windfury ? t('tip_windfury') : ''}`;
          wIcon.textContent = side.weapon.icon;
          wIcon.classList.remove('opacity-35');
          wAtk.textContent = String(side.weapon.atk);
          wDur.textContent = String(side.weapon.durability);
          wAtk.classList.replace('hidden', 'flex');
          wDur.classList.replace('hidden', 'flex');
        } else {
          wSlot.className = 'w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-stone-900/90 border-2 border-dashed border-stone-600 relative flex items-center justify-center shadow-inner';
          wSlot.title = t('tip_weapon_empty');
          wIcon.textContent = '⚔️';
          wIcon.classList.add('opacity-35');
          wAtk.classList.replace('flex', 'hidden');
          wDur.classList.replace('flex', 'hidden');
        }
      } else {
        if (side.weapon) {
          wSlot.classList.replace('hidden', 'flex');
          document.getElementById('enemy-weapon-icon').textContent = side.weapon.icon || '🪓';
          document.getElementById('enemy-weapon-atk').textContent = String(side.weapon.atk);
          document.getElementById('enemy-weapon-dur').textContent = String(side.weapon.durability);
        } else {
          wSlot.classList.replace('flex', 'hidden');
        }
      }
    }

    function renderBoardRow(minions, container, isFriendly, validSet) {
      container.innerHTML = '';
      if (minions.length === 0) {
        const emptyHint = document.createElement('div');
        emptyHint.className = 'text-[11px] text-amber-950/60 font-bold tracking-wider pointer-events-none';
        emptyHint.textContent = isFriendly ? t('board_empty_friendly') : t('board_empty_enemy');
        container.appendChild(emptyHint);
        return;
      }

      const oppSide = isFriendly ? Game.enemy : Game.player;

      minions.forEach(m => {
        const tpl = CARD_DB[m.cardId];
        const ready = isFriendly && Game.phase === 'player' && canMinionAttack(m, oppSide) && !Game.pendingAction;
        const isRushOnly = ready && m.summonedThisTurn && m.rush && !m.charge;
        const isSelected = Boolean(Game.pendingAction && Game.pendingAction.kind === 'attack' && Game.pendingAction.sourceUid === m.uid);
        const isValid = validSet.has(m.uid);

        const el = document.createElement('div');
        el.dataset.entityUid = m.uid;
        const summonPop = justSummonedUids.has(m.uid) ? 'minion-summon-pop' : '';
        el.className = `minion-token relative w-[68px] h-[84px] sm:w-[84px] sm:h-[102px] bg-stone-900 cursor-pointer select-none flex flex-col justify-between ${summonPop} ${m.taunt ? 'taunt-shield' : ''} ${isRushOnly ? 'rush-glow' : ready ? 'ready-glow' : ''} ${isSelected ? 'selected-glow' : ''} ${isValid ? 'valid-target-glow' : ''}`;

        const badges = [];
        if (!m.silenced && m.deathrattle) badges.push('💀');
        if (!m.silenced && m.spellPower > 0) badges.push('✨');
        if (!m.silenced && m.lifesteal) badges.push('🩸');
        if (!m.silenced && m.poisonous) badges.push('☠️');
        if (!m.silenced && (m.endTurnSnipe > 0 || m.endTurnDKCard)) badges.push('⚡');
        if (m.silenced) badges.push('🔇');

        el.innerHTML = `
          <div class="absolute inset-0 overflow-hidden rounded-[inherit]">${tpl.art}</div>
          ${m.windfury && !m.silenced ? `<div class="absolute -inset-1 windfury-ring rounded-[inherit] pointer-events-none"></div>` : ''}
          ${m.divineShield ? `<div class="absolute inset-0 divine-shield-overlay rounded-[inherit] pointer-events-none"></div>` : ''}
          ${m.frozen ? `<div class="absolute inset-0 frozen-overlay rounded-[inherit] pointer-events-none"></div>` : ''}
          ${m.exhausted && !m.cantAttack ? `<span class="zzz-anim absolute -top-2 right-0 text-[11px] font-black text-sky-200 drop-shadow pointer-events-none">Zzz</span>` : ''}
          ${tpl.rarity === 'legendary' ? `<span class="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[9px] font-black text-stone-950 border border-white shadow whitespace-nowrap">${t('board_legendary')}</span>` : ''}
          <div class="relative z-10 mt-auto bg-gradient-to-t from-black/90 via-black/75 to-transparent px-3 pb-1.5 pt-0.5 text-center rounded-b-[inherit]">
            <div class="text-[8px] sm:text-[9px] leading-tight font-bold text-amber-100">${m.name}</div>
            ${badges.length > 0 ? `<div class="text-[9px] leading-none">${badges.join('')}</div>` : ''}
          </div>
          <div class="z-20 absolute -bottom-1.5 -left-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full ${m.atk > m.baseAtk ? 'bg-emerald-400 text-stone-950' : 'atk-sword-orb text-stone-950'} font-extrabold text-xs flex items-center justify-center border-2 border-amber-950">${m.atk}</div>
          <div class="z-20 absolute -bottom-1.5 -right-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full hp-blood-orb ${m.hp < m.maxHp ? 'text-amber-200' : m.maxHp > tpl.hp ? 'ring-2 ring-emerald-300 text-white' : 'text-white'} font-extrabold text-xs flex items-center justify-center border-2 border-red-950">${m.hp}</div>
        `;

        el.addEventListener('mouseenter', () => showCardZoom(tpl, null, getSpellPower(Game.player), m.atk, m.hp));
        el.addEventListener('mouseleave', hideCardZoom);

        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onEntityInteract(m.uid);
        });

        if (isFriendly) {
          el.addEventListener('pointerdown', (ev) => {
            if (Game.phase !== 'player' || !canMinionAttack(m, oppSide)) return;
            initiateAttackFrom(m.uid);
            Game.isDragging = true;
            const c = getEntityCenter(m.uid);
            FXEngine.setAimLine({ x1: c.x, y1: c.y, x2: ev.clientX, y2: ev.clientY, color: '#ef4444' });
          });
        }

        container.appendChild(el);
      });
    }

    function renderPlayerHand(p, sp) {
      const row = document.getElementById('player-hand-row');
      row.innerHTML = '';
      const total = p.hand.length;

      const rarityGem = {
        common: 'bg-stone-300',
        rare: 'bg-sky-400',
        epic: 'bg-purple-500',
        legendary: 'bg-amber-400'
      };

      const isCompactH = window.innerHeight <= 620;
      const isUltraCompactH = window.innerHeight <= 440;
      const cardW = isUltraCompactH ? 82 : isCompactH ? 94 : (window.innerWidth >= 640 ? 122 : 102);
      const availW = Math.max(260, (row.parentElement ? row.parentElement.clientWidth : window.innerWidth) - 24);
      let overlapPx = 6;
      if (total > 1) {
        const neededStep = (availW - cardW) / (total - 1);
        if (neededStep < cardW) {
          // 适度重叠，但保证每张牌至少露出 44px 可点击，超出手牌区时可横向独立滚动浏览
          const minExposed = isUltraCompactH ? 46 : 52;
          const clampedStep = Math.max(minExposed, Math.floor(neededStep));
          overlapPx = Math.max(4, cardW - clampedStep);
        } else {
          overlapPx = -4;
        }
      }

      p.hand.forEach((card, idx) => {
        const tpl = CARD_DB[card.cardId];
        const canAfford = Game.phase === 'player' && canPlayCardNow(card, p, Game.enemy);
        const isSelected = Game.selectedHandUid === card.uid;
        const discounted = card.cost < tpl.cost;

        const mid = (total - 1) / 2;
        const deg = (!isCompactH && total > 1) ? (idx - mid) * Math.min(2.6, 16 / total) : 0;
        const yOff = (!isCompactH && total > 1) ? Math.abs(idx - mid) * 1.6 : 0;

        const el = document.createElement('div');
        el.dataset.cardUid = card.uid;
        el.style.transform = `translateY(${yOff}px) rotate(${deg}deg)`;
        el.style.zIndex = String(10 + idx);
        if (idx > 0) el.style.marginLeft = `${-overlapPx}px`;
        el.className = `hand-card hs-card-frame ${getCardRarityClass(tpl)} card-grid-hand relative rounded-xl border-2 cursor-pointer shrink-0 ${canAfford ? 'ready-glow' : ''} ${isSelected ? 'card-selected' : ''}`;

        el.innerHTML = `
          ${getDragonCrestHtml(tpl, true)}
          <span class="absolute -top-1.5 -left-1.5 z-20 w-6 h-6 rounded-full mana-crystal-orb border-2 border-sky-100 ${discounted ? 'text-emerald-300' : 'text-white'} font-black text-xs flex items-center justify-center shadow-lg">${card.cost}</span>
          <span class="absolute top-1.5 right-1.5 z-20 w-2.5 h-2.5 rounded-full ${rarityGem[tpl.rarity] || 'bg-stone-300'} border border-black/70 shadow"></span>
          <div class="h-full ${getCardArtWindowClass(tpl)} shadow-inner">${tpl.art}</div>
          <div class="hs-ribbon px-1 rounded text-[9.5px] sm:text-[10.5px] font-bold text-amber-100 flex items-center justify-center truncate leading-tight">${tpl.name}</div>
          <div class="hand-card-lower">
            <div class="hs-parchment hand-card-desc rounded font-semibold">
              <div class="hand-card-desc-text">${formatCardDesc(tpl, sp, true)}</div>
            </div>
            <div class="hand-card-type-row">${getCardTypeLabel(tpl)}</div>
          </div>
          ${tpl.type !== 'spell' ? `<span class="absolute -bottom-1.5 -left-1.5 z-20 w-6 h-6 rounded-full atk-sword-orb text-stone-950 font-black text-[11px] flex items-center justify-center border-2 border-amber-950 shadow-lg">${tpl.atk}</span>` : ''}
          ${tpl.type === 'minion' ? `<span class="absolute -bottom-1.5 -right-1.5 z-20 w-6 h-6 rounded-full hp-blood-orb text-white font-black text-[11px] flex items-center justify-center border-2 border-red-950 shadow-lg">${tpl.hp}</span>` : tpl.type === 'weapon' ? `<span class="absolute -bottom-1.5 -right-1.5 z-20 w-6 h-6 rounded-full bg-stone-600 text-white font-black text-[11px] flex items-center justify-center border-2 border-stone-300 shadow-lg">${tpl.durability}</span>` : ''}
          ${isSelected && (!Game.pendingAction || Game.pendingAction.validTargets.length === 0) ? `<div class="absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-500 text-stone-950 font-black text-[9.5px] whitespace-nowrap shadow-lg border border-white z-30">${t('hand_tap_play')}</div>` : ''}
        `;

        el.addEventListener('mouseenter', () => {
          SoundFX.cardHover();
          showCardZoom(tpl, card.cost, sp);
        });
        el.addEventListener('mouseleave', hideCardZoom);

        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onHandCardClick(card.uid);
        });

        el.addEventListener('pointerdown', (ev) => {
          if (!canAfford) return;
          Game.isDragging = true;
          onHandCardClick(card.uid);
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          if (Game.pendingAction && Game.pendingAction.validTargets.length > 0) {
            FXEngine.setAimLine({ x1: cx, y1: cy, x2: ev.clientX, y2: ev.clientY, color: '#38bdf8' });
          }
        });

        row.appendChild(el);
      });
    }

    function populateCodexModal() {
      const grid = document.getElementById('codex-card-grid');
      grid.innerHTML = '';
      const codexList = Object.values(CARD_DB)
        .filter(c => c.collectible || c.id.startsWith('dk_'))
        .sort((a, b) => a.cost - b.cost);
      const codexCountEl = document.getElementById('codex-card-count');
      if (codexCountEl) codexCountEl.textContent = String(codexList.length);
      codexList
        .forEach(tpl => {
          const card = document.createElement('div');
          card.className = `hs-card-frame ${getCardRarityClass(tpl)} card-grid-shell card-grid-catalog relative p-2 rounded-xl border-2 hover:border-amber-500/70 cursor-pointer transition-transform hover:-translate-y-0.5`;
          card.innerHTML = `
            ${getDragonCrestHtml(tpl, true)}
            <div class="flex items-center justify-between gap-1">
              <span class="w-5 h-5 rounded-full mana-crystal-orb text-white font-bold text-[10px] flex items-center justify-center shrink-0">${tpl.cost}</span>
              <span class="text-[10px] text-amber-300 font-bold truncate">${getRarityShortLabel(tpl)}</span>
            </div>
            <div class="h-full ${getCardArtWindowClass(tpl)}">${tpl.art.replace('<img ', '<img loading="lazy" ')}</div>
            <div class="hs-ribbon px-1 rounded flex items-center justify-center font-bold text-amber-100 text-xs truncate">${tpl.name}</div>
            <div class="hs-parchment card-desc-box rounded p-1.5 text-[10.5px] font-semibold leading-snug"><div>${formatCardDesc(tpl, 0, true)}</div></div>
            <div class="text-[10px] font-bold text-amber-200/85 flex justify-between items-center">
              <span>${getCardTypeLabel(tpl)}</span>
              <span>${tpl.type === 'minion' ? `⚔️${tpl.atk} ❤️${tpl.hp}` : tpl.type === 'weapon' ? `⚔️${tpl.atk} 🛡️${tpl.durability}` : ''}</span>
            </div>
          `;
          card.addEventListener('click', () => openCardDetailModal(tpl, tpl.cost, 0));
          grid.appendChild(card);
        });
    }

    // =========================================================================
    // 12. 全局事件绑定（拖拽释放、快捷键、组牌工坊、彩蛋机关）
    // =========================================================================
    function pushModal(id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'codex-modal') populateCodexModal();
      el.classList.remove('hidden');
      Game.modalStack = Game.modalStack.filter(m => m !== id);
      Game.modalStack.push(id);
      syncBoardThemeAndMusic();
    }

    function popModal(id) {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
      Game.modalStack = Game.modalStack.filter(m => m !== id);
      if (id === 'newgame-modal') {
        Game.pendingNewGame = null;
      }
      syncBoardThemeAndMusic();
    }

    function syncNewGameSelectionUI() {
      const draft = Game.pendingNewGame || { heroClass: Game.heroClass, difficulty: Game.difficulty, turnOrder: Game.turnOrder };
      document.querySelectorAll('.hero-pick-btn').forEach(b => {
        const active = b.dataset.hero === draft.heroClass;
        b.className = `hero-pick-btn p-3 rounded-xl ${active ? 'bg-sky-950/60 border-2 border-amber-400' : 'bg-stone-800/75 border border-stone-700'} text-left transition flex flex-col gap-2`;
      });
      document.querySelectorAll('.diff-pick-btn').forEach(b => {
        const active = b.dataset.diff === draft.difficulty;
        b.className = `diff-pick-btn min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold ${active ? 'bg-amber-800/80 text-white border-2 border-amber-400' : 'bg-stone-800/80 text-stone-300 border border-stone-700'}`;
      });
      document.querySelectorAll('.order-pick-btn').forEach(b => {
        const active = b.dataset.order === draft.turnOrder;
        b.className = `order-pick-btn min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold ${active ? 'bg-amber-800/80 text-white border-2 border-amber-400' : 'bg-stone-800/80 text-stone-300 border border-stone-700'}`;
      });
    }

    function openNewGameModal() {
      for (const id of Object.keys(HERO_CLASSES)) {
        document.getElementById('pick-img-' + id).src = PORTRAITS[id];
      }
      Game.pendingNewGame = {
        heroClass: Game.heroClass,
        difficulty: Game.difficulty,
        turnOrder: Game.turnOrder
      };
      syncNewGameSelectionUI();
      pushModal('newgame-modal');
    }

    function bindEvents() {
      window.addEventListener('resize', () => {
        FXEngine.resize();
        if (Game.player) renderPlayerHand(Game.player, getSpellPower(Game.player));
        if (!document.getElementById('deckbuilder-modal').classList.contains('hidden')) {
          syncDeckBuilderCurveVisibility();
        }
      });

      const moreBtn = document.getElementById('btn-header-more');
      const moreMenu = document.getElementById('header-more-menu');
      const soundBtn = document.getElementById('btn-sound-toggle');
      const audioPopover = document.getElementById('audio-popover');
      const closeAudioPopover = () => {
        if (!audioPopover || audioPopover.classList.contains('hidden')) return false;
        audioPopover.classList.add('hidden');
        if (soundBtn) soundBtn.setAttribute('aria-expanded', 'false');
        return true;
      };
      const closeMoreMenu = () => {
        if (!moreMenu || moreMenu.classList.contains('hidden')) return false;
        moreMenu.classList.add('hidden');
        if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
        return true;
      };
      const toggleAudioPopover = () => {
        if (!audioPopover) return;
        const opening = audioPopover.classList.contains('hidden');
        if (opening) closeMoreMenu();
        audioPopover.classList.toggle('hidden', !opening);
        if (soundBtn) soundBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        if (opening) syncAudioPopoverUI();
      };
      if (moreBtn && moreMenu) {
        moreBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const opening = moreMenu.classList.contains('hidden');
          if (opening) closeAudioPopover();
          moreMenu.classList.toggle('hidden', !opening);
          moreBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        });
        document.addEventListener('click', (ev) => {
          if (!moreMenu.classList.contains('hidden') && !moreMenu.contains(ev.target) && !moreBtn.contains(ev.target)) {
            closeMoreMenu();
          }
        });
      }
      if (audioPopover) {
        audioPopover.addEventListener('click', (ev) => ev.stopPropagation());
        document.addEventListener('click', (ev) => {
          if (!audioPopover.classList.contains('hidden')
            && !audioPopover.contains(ev.target)
            && !(soundBtn && soundBtn.contains(ev.target))
            && !(ev.target && ev.target.closest && ev.target.closest('[data-menu-action="sound"]'))) {
            closeAudioPopover();
          }
        });
      }

      const cardDetailModal = document.getElementById('card-detail-modal');
      if (cardDetailModal) {
        cardDetailModal.addEventListener('click', (ev) => {
          if (ev.target === cardDetailModal || ev.target.closest('#card-detail-content')) {
            closeCardDetailModal();
          }
        });
      }

      window.addEventListener('pointermove', (ev) => {
        if (!Game.pendingAction) {
          FXEngine.setAimLine(null);
          return;
        }
        let origin = { x: window.innerWidth / 2, y: window.innerHeight - 90 };
        if (Game.pendingAction.kind === 'attack') {
          origin = getEntityCenter(Game.pendingAction.sourceUid);
        } else if (Game.pendingAction.kind === 'heropower') {
          origin = getEntityCenter('player-hero');
        }
        const color = Game.pendingAction.kind === 'attack' ? '#ef4444' : '#38bdf8';
        FXEngine.setAimLine({ x1: origin.x, y1: origin.y, x2: ev.clientX, y2: ev.clientY, color });
      });

      window.addEventListener('pointerup', (ev) => {
        if (!Game.isDragging) return;
        Game.isDragging = false;
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        if (!under) return;

        const entityEl = under.closest('[data-entity-uid]');
        const isEnemyHero = Boolean(under.closest('#enemy-hero-el'));
        const isPlayerHero = Boolean(under.closest('#player-hero-el'));

        if (Game.pendingAction) {
          if (isEnemyHero) onEntityInteract('enemy-hero');
          else if (isPlayerHero && Game.pendingAction.sourceUid !== 'player-hero') onEntityInteract('player-hero');
          else if (entityEl && entityEl.dataset.entityUid !== Game.pendingAction.sourceUid) {
            onEntityInteract(entityEl.dataset.entityUid);
          }
          return;
        }

        if (Game.selectedHandUid && under.closest('#board-arena')) {
          executePlayCard(Game.player, Game.enemy, Game.selectedHandUid, null);
        }
      });

      const logDrawer = document.getElementById('battle-log-drawer');
      const toggleLogDrawer = () => {
        const visible = window.getComputedStyle(logDrawer).display !== 'none';
        if (visible) {
          logDrawer.className = 'hidden';
        } else {
          logDrawer.className = 'fixed right-0 top-11 bottom-0 flex flex-col w-64 bg-stone-950/95 border-l border-stone-700/70 z-[45] shadow-2xl';
        }
      };

      // 认输：两段式确认（首次点击进入确认态，3 秒内再次点击生效；无进行中对局时不做任何事）
      let concedeArmed = false;
      let concedeTimer = null;
      const concedeBtn = document.getElementById('btn-concede');
      const concedeLabel = concedeBtn ? concedeBtn.querySelector('span:last-child') : null;
      const menuConcedeBtn = document.getElementById('menu-concede-btn');
      const menuConcedeLabel = document.getElementById('menu-concede-label');
      const disarmConcede = () => {
        concedeArmed = false;
        if (concedeTimer) { clearTimeout(concedeTimer); concedeTimer = null; }
        if (concedeLabel) concedeLabel.textContent = t('btn_concede');
        if (menuConcedeLabel) menuConcedeLabel.textContent = t('btn_concede');
        if (concedeBtn) concedeBtn.classList.remove('bg-red-800', 'border-red-400', 'animate-pulse');
        if (menuConcedeBtn) menuConcedeBtn.classList.remove('bg-red-900/80');
      };
      const triggerConcedeClick = () => {
        if (Game.phase === 'gameover' || Game.phase === 'mulligan') return;
        if (Game.phase === 'discover') { showSpeechToast(t('toast_discover_first')); return; }
        if (!concedeArmed) {
          concedeArmed = true;
          if (concedeLabel) concedeLabel.textContent = t('btn_concede_confirm');
          if (menuConcedeLabel) menuConcedeLabel.textContent = t('btn_concede_confirm');
          if (concedeBtn) concedeBtn.classList.add('bg-red-800', 'border-red-400', 'animate-pulse');
          if (menuConcedeBtn) menuConcedeBtn.classList.add('bg-red-900/80');
          concedeTimer = setTimeout(disarmConcede, 3000);
          return;
        }
        disarmConcede();
        closeMoreMenu();
        clearPendingSelection();
        hideCardZoom();
        addLog(logT('concede'), 'bad', '🏳️');
        Game.player.hp = 0;
        checkGameOver();
      };

      // 统一 Esc 分层返回：仅关闭最上层可取消层，保留局面与未提交状态，不跳过强制换牌/发现
      window.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;

        // 1. 音效调节浮层
        if (closeAudioPopover()) return;

        // 2. 顶栏更多菜单
        if (closeMoreMenu()) return;

        // 2. 卡牌详情预览弹窗
        const detailEl = document.getElementById('card-detail-modal');
        if (detailEl && !detailEl.classList.contains('hidden')) {
          closeCardDetailModal();
          return;
        }

        // 3. 最上层可取消弹窗（反馈 / 组牌工坊 / 图鉴 / 换职新局）
        const cancelableModals = ['feedback-modal', 'deckbuilder-modal', 'codex-modal', 'newgame-modal'];
        for (let i = Game.modalStack.length - 1; i >= 0; i--) {
          const mid = Game.modalStack[i];
          if (cancelableModals.includes(mid)) {
            const el = document.getElementById(mid);
            if (el && !el.classList.contains('hidden')) {
              popModal(mid);
              return;
            }
          }
        }
        for (const mid of cancelableModals) {
          const el = document.getElementById(mid);
          if (el && !el.classList.contains('hidden')) {
            popModal(mid);
            return;
          }
        }

        // 4. 窄屏浮层战报抽屉
        if (logDrawer && logDrawer.classList.contains('fixed') && window.getComputedStyle(logDrawer).display !== 'none') {
          logDrawer.className = 'hidden';
          return;
        }

        // 5. 瞄准/已选手牌取消（若非强制弹窗阻挡）
        const mandatoryOpen = !document.getElementById('mulligan-modal').classList.contains('hidden')
          || !document.getElementById('discover-modal').classList.contains('hidden');
        if (!mandatoryOpen && (Game.pendingAction || Game.selectedHandUid)) {
          clearPendingSelection();
          hideCardZoom();
          renderAll();
          return;
        }

        // 6. 新手引导浮层
        if (window.TutorialGuide && typeof window.TutorialGuide.isOpen === 'function' && window.TutorialGuide.isOpen()) {
          window.TutorialGuide.close();
          return;
        }

        // 7. 解除待确认认输态
        if (concedeArmed) {
          disarmConcede();
          return;
        }

        hideCardZoom();
      });

      document.getElementById('enemy-hero-el').addEventListener('click', (ev) => {
        ev.stopPropagation();
        onEntityInteract('enemy-hero');
      });

      const pHeroEl = document.getElementById('player-hero-el');
      pHeroEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onEntityInteract('player-hero');
      });
      pHeroEl.addEventListener('pointerdown', (ev) => {
        if (Game.phase !== 'player' || !canHeroAttack(Game.player)) return;
        initiateAttackFrom('player-hero');
        Game.isDragging = true;
        const c = getEntityCenter('player-hero');
        FXEngine.setAimLine({ x1: c.x, y1: c.y, x2: ev.clientX, y2: ev.clientY, color: '#ef4444' });
      });

      document.getElementById('btn-hero-power').addEventListener('click', (ev) => {
        ev.stopPropagation();
        onHeroPowerClick();
      });
      document.getElementById('btn-end-turn').addEventListener('click', (ev) => {
        ev.stopPropagation();
        endPlayerTurn();
      });
      document.getElementById('btn-cancel-target').addEventListener('click', (ev) => {
        ev.stopPropagation();
        clearPendingSelection();
        renderAll();
      });

      document.getElementById('board-arena').addEventListener('click', () => {
        if (Game.phase === 'player' && Game.selectedHandUid && !Game.pendingAction) {
          executePlayCard(Game.player, Game.enemy, Game.selectedHandUid, null);
        } else if (Game.pendingAction) {
          clearPendingSelection();
          renderAll();
        }
      });
      document.getElementById('play-drop-hint').addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (Game.selectedHandUid) executePlayCard(Game.player, Game.enemy, Game.selectedHandUid, null);
      });

      document.getElementById('prop-brazier').addEventListener('click', (ev) => {
        ev.stopPropagation();
        SoundFX.spellFire();
        const r = ev.currentTarget.getBoundingClientRect();
        FXEngine.spawnBurst(r.left + 14, r.top + 14, '#fb923c', 18, 4.5);
      });
      document.getElementById('prop-gem').addEventListener('click', (ev) => {
        ev.stopPropagation();
        SoundFX.manaGem();
        const r = ev.currentTarget.getBoundingClientRect();
        FXEngine.spawnBurst(r.left + 14, r.top + 14, '#38bdf8', 18, 4.5);
      });
      document.getElementById('prop-mug').addEventListener('click', (ev) => {
        ev.stopPropagation();
        SoundFX.heal();
        const r = ev.currentTarget.getBoundingClientRect();
        FXEngine.spawnBurst(r.left + 14, r.top + 14, '#fde047', 16, 4);
        showSpeechToast(t('toast_cheers'));
      });

      document.getElementById('btn-confirm-mulligan').addEventListener('click', confirmMulligan);
      const clearMulliganBtn = document.getElementById('btn-clear-mulligan');
      if (clearMulliganBtn) {
        clearMulliganBtn.addEventListener('click', () => {
          if (Game.phase !== 'mulligan' || Game.mulliganChoices.length === 0) return;
          SoundFX.cardDraw();
          Game.mulliganChoices = [];
          renderMulliganModal();
        });
      }

      // 职业/模式/先后手弹窗（使用暂存草稿，取消或 Esc 不改动当前对局状态）
      document.getElementById('btn-new-game').addEventListener('click', () => {
        closeMoreMenu();
        openNewGameModal();
      });
      if (concedeBtn) concedeBtn.addEventListener('click', triggerConcedeClick);
      document.getElementById('btn-close-newgame').addEventListener('click', () => {
        popModal('newgame-modal');
      });

      document.querySelectorAll('.hero-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!Game.pendingNewGame) Game.pendingNewGame = { heroClass: Game.heroClass, difficulty: Game.difficulty, turnOrder: Game.turnOrder };
          Game.pendingNewGame.heroClass = btn.dataset.hero;
          syncNewGameSelectionUI();
        });
      });
      document.querySelectorAll('.diff-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!Game.pendingNewGame) Game.pendingNewGame = { heroClass: Game.heroClass, difficulty: Game.difficulty, turnOrder: Game.turnOrder };
          Game.pendingNewGame.difficulty = btn.dataset.diff;
          syncNewGameSelectionUI();
        });
      });
      document.querySelectorAll('.order-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!Game.pendingNewGame) Game.pendingNewGame = { heroClass: Game.heroClass, difficulty: Game.difficulty, turnOrder: Game.turnOrder };
          Game.pendingNewGame.turnOrder = btn.dataset.order;
          syncNewGameSelectionUI();
        });
      });

      document.getElementById('btn-start-match').addEventListener('click', () => {
        if (Game.pendingNewGame) {
          Game.heroClass = Game.pendingNewGame.heroClass;
          Game.difficulty = Game.pendingNewGame.difficulty;
          Game.turnOrder = Game.pendingNewGame.turnOrder;
          Game.pendingNewGame = null;
        }
        initNewMatch();
      });

      // 组牌工坊绑定
      document.getElementById('btn-deck-builder').addEventListener('click', () => {
        closeMoreMenu();
        openDeckBuilder();
      });
      document.getElementById('btn-close-deckbuilder').addEventListener('click', () => {
        popModal('deckbuilder-modal');
      });
      document.querySelectorAll('[data-builder-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          setDeckBuilderTab(btn.dataset.builderTab);
        });
      });
      const toggleCurveBtn = document.getElementById('btn-toggle-curve');
      if (toggleCurveBtn) {
        toggleCurveBtn.addEventListener('click', () => {
          const wrap = document.getElementById('builder-curve-wrap');
          const currentlyOpen = wrap && !wrap.classList.contains('hidden');
          Game.builderCurveOpen = !currentlyOpen;
          syncDeckBuilderCurveVisibility();
        });
      }
      document.getElementById('btn-auto-deck').addEventListener('click', () => {
        SoundFX.manaGem();
        Game.builderDraft = getRecommendedCardIds(Game.heroClass);
        renderDeckBuilder();
      });
      document.getElementById('btn-clear-deck').addEventListener('click', () => {
        SoundFX.cardDraw();
        Game.builderDraft = [];
        renderDeckBuilder();
      });
      document.getElementById('btn-save-deck').addEventListener('click', () => {
        if (Game.builderDraft.length !== 22) {
          SoundFX.errorWarn();
          showSpeechToast(t('deck_need_22', { n: Game.builderDraft.length }));
          return;
        }
        Game.customDecks[Game.heroClass] = [...Game.builderDraft];
        savePersistentData();
        SoundFX.victory();
        showSpeechToast(t('deck_saved'));
        initNewMatch();
      });
      document.querySelectorAll('.mana-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          Game.builderFilter = btn.dataset.manaFilter;
          document.querySelectorAll('.mana-filter-btn').forEach(b => {
            const active = b.dataset.manaFilter === Game.builderFilter;
            b.className = `mana-filter-btn px-2.5 py-1 rounded-full shrink-0 ${active ? 'bg-amber-600 text-white font-bold' : 'bg-stone-800 text-stone-300'}`;
          });
          renderDeckBuilder();
        });
      });

      // 图鉴与战报抽屉
      document.getElementById('btn-codex').addEventListener('click', () => {
        closeMoreMenu();
        pushModal('codex-modal');
      });
      document.getElementById('btn-close-codex').addEventListener('click', () => {
        popModal('codex-modal');
      });

      document.getElementById('btn-log-toggle').addEventListener('click', () => {
        closeMoreMenu();
        toggleLogDrawer();
      });

      // 用户反馈弹窗（支持分类切换、自动采集环境与对局诊断、复制报告与预填 GitHub Issue）
      const FEEDBACK_REPO_URL = 'https://github.com/NiuCoder/tavern-cards-web/issues/new';
      let feedbackType = 'bug';
      const collectFeedbackEnv = () => {
        const mode = window.location.protocol === 'file:' ? 'standalone-file' : (window.location.host || 'web');
        const dpr = typeof window.devicePixelRatio === 'number' ? Number(window.devicePixelRatio.toFixed(2)) : 1;
        const pHand = Game.player ? Game.player.hand.length : 0;
        const pBoard = Game.player ? Game.player.board.length : 0;
        const eBoard = Game.enemy ? Game.enemy.board.length : 0;
        const diffLabel = Game.difficulty === 'dungeon' ? `dungeon (floor ${Game.dungeonStage + 1}/3)` : Game.difficulty;
        return [
          `Host: ${mode}`,
          `Hero: ${Game.heroClass} | Mode: ${diffLabel} | Turn: ${Game.turnNumber} | Phase: ${Game.phase}`,
          `State: hand=${pHand}, playerBoard=${pBoard}, enemyBoard=${eBoard} | Lang: ${currentLang}`,
          `Viewport: ${window.innerWidth}x${window.innerHeight} (DPR ${dpr})`,
          `UA: ${(navigator.userAgent || '').slice(0, 140)}`
        ].join('\n');
      };
      const syncFeedbackEnvPreview = () => {
        const box = document.getElementById('feedback-env-preview');
        const chk = document.getElementById('feedback-include-env');
        if (!box) return;
        const include = !chk || chk.checked;
        box.textContent = collectFeedbackEnv();
        box.classList.toggle('opacity-45', !include);
      };
      const buildFeedbackPayload = () => {
        const titleInput = document.getElementById('feedback-title-input');
        const descInput = document.getElementById('feedback-desc-input');
        const includeChk = document.getElementById('feedback-include-env');
        const rawTitle = (titleInput ? titleInput.value : '').trim();
        const rawDesc = (descInput ? descInput.value : '').trim();
        const typeMeta = {
          bug: { tag: '[Bug]', label: 'bug', fallbackZh: '游戏问题反馈', fallbackEn: 'Bug report' },
          feature: { tag: '[Suggestion]', label: 'enhancement', fallbackZh: '玩法/功能建议', fallbackEn: 'Feature suggestion' },
          ui: { tag: '[UI/Audio]', label: 'enhancement', fallbackZh: '界面与音效建议', fallbackEn: 'UI / Audio feedback' }
        }[feedbackType] || { tag: '[Feedback]', label: '', fallbackZh: '用户反馈', fallbackEn: 'Feedback' };
        const fallbackTitle = currentLang === 'en' ? typeMeta.fallbackEn : typeMeta.fallbackZh;
        const summary = rawTitle || (rawDesc ? rawDesc.split(/\r?\n/)[0].slice(0, 50) : fallbackTitle);
        const fullTitle = `${typeMeta.tag} ${summary}`;
        const sections = [
          `### ${currentLang === 'en' ? 'Description' : '详细描述'}`,
          rawDesc || (currentLang === 'en' ? '(No description provided)' : '（未填写详细描述）')
        ];
        if (!includeChk || includeChk.checked) {
          sections.push('', `### ${currentLang === 'en' ? 'Diagnostics' : '环境与对局信息'}`, '```text', collectFeedbackEnv(), '```');
        }
        return {
          hasContent: Boolean(rawTitle || rawDesc),
          title: fullTitle,
          label: typeMeta.label,
          body: sections.join('\n')
        };
      };
      const openFeedbackModal = () => {
        closeAudioPopover();
        closeMoreMenu();
        syncFeedbackEnvPreview();
        pushModal('feedback-modal');
      };
      const feedbackBtn = document.getElementById('btn-feedback');
      if (feedbackBtn) feedbackBtn.addEventListener('click', openFeedbackModal);
      const closeFeedbackBtn = document.getElementById('btn-close-feedback');
      if (closeFeedbackBtn) closeFeedbackBtn.addEventListener('click', () => popModal('feedback-modal'));
      const includeEnvChk = document.getElementById('feedback-include-env');
      if (includeEnvChk) includeEnvChk.addEventListener('change', syncFeedbackEnvPreview);
      document.querySelectorAll('[data-fb-type]').forEach(btn => {
        btn.addEventListener('click', () => {
          feedbackType = btn.dataset.fbType || 'bug';
          document.querySelectorAll('[data-fb-type]').forEach(b => {
            b.classList.toggle('is-active', b.dataset.fbType === feedbackType);
          });
        });
      });
      const copyFeedbackBtn = document.getElementById('btn-feedback-copy');
      if (copyFeedbackBtn) {
        copyFeedbackBtn.addEventListener('click', async () => {
          const payload = buildFeedbackPayload();
          const text = `${payload.title}\n\n${payload.body}`;
          try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              await navigator.clipboard.writeText(text);
            } else {
              const ta = document.createElement('textarea');
              ta.value = text;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              ta.remove();
            }
            SoundFX.manaGem();
            showSpeechToast(t('feedback_copied'));
          } catch (err) {
            SoundFX.errorWarn();
            showSpeechToast(t('feedback_copy_fail'));
          }
        });
      }
      const githubFeedbackBtn = document.getElementById('btn-feedback-github');
      if (githubFeedbackBtn) {
        githubFeedbackBtn.addEventListener('click', () => {
          const payload = buildFeedbackPayload();
          if (!payload.hasContent) {
            SoundFX.errorWarn();
            showSpeechToast(t('feedback_empty_warn'));
            const descEl = document.getElementById('feedback-desc-input');
            if (descEl) descEl.focus();
            return;
          }
          const params = new URLSearchParams();
          params.set('title', payload.title);
          if (payload.label) params.set('labels', payload.label);
          params.set('body', payload.body.slice(0, 3500));
          window.open(`${FEEDBACK_REPO_URL}?${params.toString()}`, '_blank', 'noopener,noreferrer');
          SoundFX.cardDraw();
          showSpeechToast(t('feedback_opened_gh'));
        });
      }
      document.getElementById('btn-close-log').addEventListener('click', () => {
        logDrawer.className = 'hidden';
      });

      if (soundBtn) {
        soundBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          toggleAudioPopover();
        });
      }

      const bgmSlider = document.getElementById('audio-bgm-slider');
      if (bgmSlider) {
        bgmSlider.addEventListener('input', () => {
          if (window.TavernAudio && typeof window.TavernAudio.setBgmVolume === 'function') {
            window.TavernAudio.setBgmVolume(Number(bgmSlider.value) / 100);
          }
          syncAudioPopoverUI();
        });
      }

      const sfxSlider = document.getElementById('audio-sfx-slider');
      if (sfxSlider) {
        sfxSlider.addEventListener('input', () => {
          if (window.TavernAudio && typeof window.TavernAudio.setSfxVolume === 'function') {
            window.TavernAudio.setSfxVolume(Number(sfxSlider.value) / 100);
          }
          syncAudioPopoverUI();
        });
      }

      document.getElementById('audio-voice-slider').addEventListener('input', event => {
        window.TavernAudio?.setVoiceVolume(Number(event.target.value) / 100);
        syncAudioPopoverUI();
      });

      const hearthToggle = document.getElementById('audio-hearth-toggle');
      if (hearthToggle) {
        hearthToggle.addEventListener('click', () => {
          if (window.TavernAudio && typeof window.TavernAudio.getSettings === 'function' && typeof window.TavernAudio.setHearthEnabled === 'function') {
            const cur = window.TavernAudio.getSettings();
            window.TavernAudio.setHearthEnabled(!cur.hearth);
          }
          syncAudioPopoverUI();
        });
      }

      const muteBtn = document.getElementById('audio-mute-btn');
      if (muteBtn) {
        muteBtn.addEventListener('click', () => {
          SoundFX.toggleMute();
          syncAudioPopoverUI();
        });
      }

      document.getElementById('btn-lang-toggle').addEventListener('click', () => {
        setLanguage(currentLang === 'en' ? 'zh' : 'en');
      });

      // 顶栏窄屏收纳菜单动作
      if (moreMenu) {
        moreMenu.querySelectorAll('[data-menu-action]').forEach(item => {
          item.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const act = item.dataset.menuAction;
            if (act === 'deck') { closeMoreMenu(); openDeckBuilder(); }
            else if (act === 'codex') { closeMoreMenu(); pushModal('codex-modal'); }
            else if (act === 'log') { closeMoreMenu(); toggleLogDrawer(); }
            else if (act === 'feedback') { openFeedbackModal(); }
            else if (act === 'sound') { toggleAudioPopover(); }
            else if (act === 'lang') { setLanguage(currentLang === 'en' ? 'zh' : 'en'); closeMoreMenu(); }
            else if (act === 'concede') { triggerConcedeClick(); }
          });
        });
      }

      document.getElementById('btn-play-again').addEventListener('click', initNewMatch);
      document.getElementById('btn-change-hero-end').addEventListener('click', () => {
        document.getElementById('gameover-modal').classList.add('hidden');
        openNewGameModal();
      });
    }

    window.onload = () => {
      loadSavedData();
      FXEngine.start();
      bindEvents();
      syncAudioPopoverUI();
      initNewMatch();
      setLanguage(currentLang);
      if (window.TutorialGuide) TutorialGuide.init({ skipFocus: true });
    };
