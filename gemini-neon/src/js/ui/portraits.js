// 《文明6》6大领袖精致手绘风格矢量肖像徽章 + 原版风格历史序言

export const LEADER_LORE = {
  china: {
    quote: '“普天之下，莫非王土。愿你如始皇帝一般，筑起万世不朽之基业。”',
    dawn: '秦始皇陛下，在黄河与长江奔涌的沃土之上，无数先民正翘首以盼您的号令。以巧夺天工的建造者铸就奇观，凭深邃智慧触发尤里卡与鼓舞，让华夏文明的光辉照耀千秋万代。',
    uniqueSummary: '特色单位：虎蹲炮 · 奇观加速 · 尤里卡 50%',
  },
  rome: {
    quote: '“条条大路通罗马。以秩序与铁血，将文明的疆界推向世界尽头。”',
    dawn: '英明的图拉真大帝，罗马的鹰旗已然升起。您所建立的每一座城池都将自带纪念碑与通衢大道；率领无畏的罗马军团开疆拓土，兴建宏伟浴场，重现帝国的黄金时代。',
    uniqueSummary: '特色单位：罗马军团 · 特色区域：浴场 · 建城送纪念碑',
  },
  japan: {
    quote: '“疾如风，徐如林，侵掠如火，不动如山。”',
    dawn: '北条时宗殿下，海风正吹拂着群岛的樱林。依托明治维新紧凑精妙的区域规划，凝聚神风海岸的武士之魂，即便身处惊涛骇浪，日本亦将屹立于世界之巅。',
    uniqueSummary: '特色单位：日本武士 · 明治维新区域相邻 +1 · 海岸战力 +5',
  },
  germany: {
    quote: '“铁与火将锻造出坚不可摧的自由帝国。”',
    dawn: '神圣罗马帝国皇帝腓特烈一世，巍峨的丘陵与矿脉正等待您的工匠去唤醒。兴建半价高效的商业行会，突破人口限制规划超级工业集群，让帝国的产能震慑四方。',
    uniqueSummary: '特色区域：商业行会 · 额外区域槽 +1 · 额外军事政策槽',
  },
  greece: {
    quote: '“雅典是全希腊的学校，自由与智慧是我们最锋利的矛。”',
    dawn: '伟大的伯里克利，卫城的大理石柱在爱琴海阳光下熠熠生辉。以柏拉图理想国的通配符政策运筹帷幄，在丘陵之上筑起璀璨的剧场与哲学殿堂，用文化与思想征服世界。',
    uniqueSummary: '特色单位：重装步兵 · 特色区域：卫城 · 额外通配符槽',
  },
  egypt: {
    quote: '“尼罗河滋养着大地，而金字塔将向永恒诉说我们的荣耀。”',
    dawn: '尊贵的克娄巴特拉女王，尼罗河的洪泛平原正散发着丰饶的气息。沿河筑起傲视古今的宏伟奇观，派遣贵族战车射手与四方商队，让埃及成为地中海最璀璨的明珠。',
    uniqueSummary: '特色单位：贵族战车射手 · 沿河建造 +15% · 商路 +4 金币',
  },
};

export function getLeaderPortraitSVG(civKey, size = 64) {
  const s = size;
  const portraits = {
    china: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_cn" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#357a54"/><stop offset="100%" stop-color="#0e291d"/></radialGradient>
          <linearGradient id="g_cn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f7df8b"/><stop offset="100%" stop-color="#b5862e"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_cn)" stroke="url(#g_cn)" stroke-width="3.5"/>
        <!-- 龙袍双肩 -->
        <path d="M16 92 C20 68 32 62 50 62 C68 62 80 68 84 92 Z" fill="#1b4d33"/>
        <path d="M36 63 L50 86 L64 63" fill="none" stroke="url(#g_cn)" stroke-width="4"/>
        <path d="M26 78 Q50 70 74 78" fill="none" stroke="#e5c158" stroke-width="2" opacity="0.7"/>
        <!-- 脸庞与胡须 -->
        <ellipse cx="50" cy="46" rx="14" ry="17" fill="#e6be98"/>
        <path d="M40 53 Q50 62 60 53 Q56 67 50 71 Q44 67 40 53 Z" fill="#1e1b18"/>
        <path d="M42 44 Q46 42 48 44 M52 44 Q54 42 58 44" stroke="#221d1a" stroke-width="2" fill="none"/>
        <!-- 始皇帝冕旒玉冠 -->
        <rect x="33" y="25" width="34" height="10" rx="2" fill="#1f1b18" stroke="url(#g_cn)" stroke-width="1.5"/>
        <rect x="20" y="19" width="60" height="6" rx="2" fill="#161412" stroke="url(#g_cn)" stroke-width="1.8"/>
        <g stroke="#f7df8b" stroke-width="1.4" opacity="0.9">
          <line x1="28" y1="25" x2="28" y2="39"/><line x1="36" y1="25" x2="36" y2="40"/>
          <line x1="44" y1="25" x2="44" y2="41"/><line x1="56" y1="25" x2="56" y2="41"/>
          <line x1="64" y1="25" x2="64" y2="40"/><line x1="72" y1="25" x2="72" y2="39"/>
        </g>
        <circle cx="50" cy="29" r="3" fill="#f7df8b"/>
      </svg>`,
    rome: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_rm" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#7c338d"/><stop offset="100%" stop-color="#270c33"/></radialGradient>
          <linearGradient id="g_rm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fae08c"/><stop offset="100%" stop-color="#b88428"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_rm)" stroke="url(#g_rm)" stroke-width="3.5"/>
        <!-- 罗马铠甲与紫红披风 -->
        <path d="M16 92 C20 68 34 62 50 62 C66 62 80 68 84 92 Z" fill="#c8cfd6"/>
        <path d="M16 92 C22 70 30 62 46 62 L32 92 Z" fill="#8f1d2c"/>
        <circle cx="34" cy="70" r="5" fill="url(#g_rm)"/>
        <path d="M36 68 Q50 74 64 68" stroke="url(#g_rm)" stroke-width="3" fill="none"/>
        <!-- 图拉真刚毅面庞 -->
        <ellipse cx="50" cy="45" rx="14" ry="17" fill="#e5b892"/>
        <path d="M36 39 C36 27 64 27 64 39 C61 32 39 32 36 39 Z" fill="#463529"/>
        <path d="M42 44 L48 44 M52 44 L58 44" stroke="#2d221c" stroke-width="2.2"/>
        <path d="M45 53 Q50 55 55 53" stroke="#996449" stroke-width="1.8" fill="none"/>
        <!-- 金色月桂皇冠 -->
        <path d="M31 37 Q34 23 50 22 Q66 23 69 37" fill="none" stroke="url(#g_rm)" stroke-width="4.2" stroke-dasharray="5 2"/>
        <circle cx="50" cy="22" r="3.5" fill="#fae08c"/>
      </svg>`,
    japan: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_jp" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#c93636"/><stop offset="100%" stop-color="#2c1015"/></radialGradient>
          <linearGradient id="g_jp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f9e396"/><stop offset="100%" stop-color="#b8892c"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_jp)" stroke="url(#g_jp)" stroke-width="3.5"/>
        <circle cx="50" cy="42" r="24" fill="#f7eedc" opacity="0.18"/>
        <!-- 武士大铠 -->
        <path d="M16 92 C20 67 34 62 50 62 C66 62 80 67 84 92 Z" fill="#1e242d"/>
        <path d="M24 72 H76 M22 80 H78 M20 88 H80" stroke="#9e2a2b" stroke-width="2.5"/>
        <path d="M38 62 L50 75 L62 62" fill="#e8e2d5"/>
        <!-- 面庞 -->
        <ellipse cx="50" cy="48" rx="13" ry="15" fill="#ecc7a4"/>
        <path d="M42 47 L47 48 M53 48 L58 47" stroke="#1c1917" stroke-width="2.2"/>
        <path d="M46 56 Q50 58 54 56" stroke="#1c1917" stroke-width="1.8" fill="none"/>
        <!-- 兜 (Kabuto) 与金色新月立物 -->
        <path d="M31 44 C31 27 69 27 69 44 L74 52 L64 50 L62 41 L38 41 L36 50 L26 52 Z" fill="#1a1d24" stroke="url(#g_jp)" stroke-width="1.6"/>
        <path d="M50 32 C34 30 25 20 26 12 C33 20 42 25 50 25 C58 25 67 20 74 12 C75 20 66 30 50 32 Z" fill="url(#g_jp)"/>
      </svg>`,
    germany: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_de" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#4e5d6c"/><stop offset="100%" stop-color="#181e26"/></radialGradient>
          <linearGradient id="g_de" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f9df86"/><stop offset="100%" stop-color="#b48126"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_de)" stroke="url(#g_de)" stroke-width="3.5"/>
        <!-- 锁子甲与皇室金黑战袍 -->
        <path d="M16 92 C20 67 34 61 50 61 C66 61 80 67 84 92 Z" fill="#a8b2bc"/>
        <path d="M34 62 L50 92 L66 62 Z" fill="#d9a72e"/>
        <path d="M46 66 L54 66 L50 84 Z" fill="#1d2229"/>
        <!-- 红胡子腓特烈面庞与标志性火红浓须 -->
        <ellipse cx="50" cy="45" rx="14" ry="16" fill="#ecc09c"/>
        <path d="M36 47 C36 66 44 74 50 76 C56 74 64 66 64 47 C58 53 42 53 36 47 Z" fill="#b4431e"/>
        <path d="M42 43 L48 44 M52 44 L58 43" stroke="#5c210e" stroke-width="2.2"/>
        <!-- 神圣罗马八角皇冠 -->
        <path d="M32 34 L34 20 L42 25 L50 17 L58 25 L66 20 L68 34 Z" fill="url(#g_de)" stroke="#7a5414" stroke-width="1.4"/>
        <rect x="48.5" y="10" width="3" height="9" fill="#fae08c"/><rect x="45.5" y="13" width="9" height="2.8" fill="#fae08c"/>
      </svg>`,
    greece: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_gr" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#2e82bd"/><stop offset="100%" stop-color="#0d2a47"/></radialGradient>
          <linearGradient id="g_gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f7e29a"/><stop offset="100%" stop-color="#b88a32"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_gr)" stroke="url(#g_gr)" stroke-width="3.5"/>
        <!-- 雅典白蓝长袍 -->
        <path d="M16 92 C20 68 34 62 50 62 C66 62 80 68 84 92 Z" fill="#eae5da"/>
        <path d="M26 65 L68 92 L82 92 L38 62 Z" fill="#2d7ab8"/>
        <ellipse cx="50" cy="49" rx="13" ry="15" fill="#e6bc96"/>
        <path d="M38 52 Q50 66 62 52 Q58 67 50 69 Q42 67 38 52 Z" fill="#3a2d25"/>
        <!-- 伯里克利标志性上推科林斯青铜战盔 -->
        <path d="M34 40 C32 23 44 17 50 17 C56 17 68 23 66 40 Z" fill="#c99a42" stroke="#7d5818" stroke-width="1.5"/>
        <ellipse cx="44" cy="29" rx="3.2" ry="4.5" fill="#1d2c3d"/><ellipse cx="56" cy="29" rx="3.2" ry="4.5" fill="#1d2c3d"/>
        <path d="M39 19 Q50 6 61 19" fill="none" stroke="#f2f4f7" stroke-width="5" stroke-linecap="round"/>
      </svg>`,
    egypt: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_eg" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#b88824"/><stop offset="100%" stop-color="#2c1e08"/></radialGradient>
          <linearGradient id="g_eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fce594"/><stop offset="100%" stop-color="#b88424"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_eg)" stroke="url(#g_eg)" stroke-width="3.5"/>
        <!-- 乌赛克黄金蓝宝石宽领 -->
        <path d="M18 92 C22 68 35 63 50 63 C65 63 78 68 82 92 Z" fill="#f3ebd8"/>
        <path d="M28 65 Q50 86 72 65" fill="none" stroke="url(#g_eg)" stroke-width="9"/>
        <path d="M31 67 Q50 83 69 67" fill="none" stroke="#188799" stroke-width="3.5"/>
        <!-- 埃及假发与精致面容 -->
        <path d="M30 40 C30 22 70 22 70 40 L74 68 L62 66 L62 42 L38 42 L38 66 L26 68 Z" fill="#141316"/>
        <ellipse cx="50" cy="47" rx="13" ry="15" fill="#dca97e"/>
        <path d="M40 45 L47 46 M53 46 L60 45" stroke="#111" stroke-width="2.2"/>
        <path d="M46 55 Q50 57 54 55" stroke="#a63c3c" stroke-width="2" fill="none"/>
        <!-- 金色蛇形额冠 (Uraeus) -->
        <rect x="34" y="31" width="32" height="5" rx="2" fill="url(#g_eg)"/>
        <circle cx="50" cy="28" r="4.5" fill="#1898aa" stroke="#fce594" stroke-width="2"/>
      </svg>`,
  };
  return portraits[civKey] || portraits.china;
}
