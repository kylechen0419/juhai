// The twelve ring robots as fighters: what each is good at, the one rule only it plays by, what it is bad at, its three skills and its art, and how it thinks when it is not yours.
// spd walk, dmg weight of its blows, atk speed of its arms, hp, par parry window (0: cannot), dc cost of a dodge, dl length of a dodge, sg damage to the other's footing, eg spirit gained, ls life stolen, gd damage let through a guard
// skills: n name, t one line, c seconds before it comes back, i icon
export const KIT = {
  sun: { n: '天曉丸', sub: '壱式・テンギョウマル', bio: 'dusk', glow: [1, .45, .1], tr: [1.3, .55, .16], spd: 27, dmg: 1, atk: 1, hp: 1000, w: '電漿大身槍', role: '均衡・中距離', hard: 1, d: '白金機身，背上張開一輪日冕刃翼。引擎越打越熱，熱滿就解開限制，整台燒成金色。',
    trait: ['限界解除', '每打中一下，引擎升溫一格。滿五格放技能就解除限制：那一招特別痛，之後幾秒出招、移動都變快。'], weak: '被貼到胸口時長槍施展不開，傷害變低。',
    q: { n: '日輪投', t: '摘下背後的電漿環擲出，去和回各打一次', c: 6, i: 'disc' }, f: { n: '旋風戟', t: '長戟轉成圓盾彈開攻擊，再放出一圈斬', c: 8, i: 'wheel' }, r: { n: '天墜', t: '撐戟躍起，雙腳從天上踹下', c: 7, i: 'vault' }, e: { n: '曉光砲', t: '長戟插地，把整顆引擎的電漿從胸口轟出去' } },
  bone: { n: '骸武者', sub: '弐式・ムクロムシャ', bio: 'snow', glow: [1, .12, .03], tr: [1.4, .2, .08], spd: 21, dmg: 1.12, atk: .92, hp: 1180, sg: 1.25, dl: .7, w: '斬鋼大太刀', role: '重劍・投技', hard: 2, d: '牛頭骸骨的重甲武者，肋骨裡關著一顆紅爐心。它不快，但沒人推得動它。',
    trait: ['不退轉', '出刀時輕攻擊打不斷它。技能命中會在對手身上釘一根骸釘，最多三根，釘越多「骸落」越痛。'], weak: '走得慢，閃避距離短，怕被拉開。',
    q: { n: '百骸釘', t: '重刃插地，一排鋼釘竄出去把腳釘住', c: 7, i: 'spike' }, f: { n: '骸落', t: '單手掐住舉起，摔進地裡。防禦擋不住', c: 9, i: 'grab' }, r: { n: '地裂斬', t: '拖著重刃衝過去，由下往上掀飛', c: 8, i: 'drag' }, e: { n: '千本釘', t: '一刀貫地，鋼釘從腳下一路打到對手身上' } },
  dragon: { n: '辰風', sub: '参式・タツカゼ', bio: 'storm', glow: [.1, 1, .6], tr: [.2, 1.3, .8], spd: 34, dmg: .92, atk: 1.16, hp: 880, dc: .75, w: '高頻雙刃', role: '連段・飛劍', hard: 2, d: '墨綠龍鱗甲、一對金角、一條會甩人的尾巴。它砍一刀，背後的飛刃會自己再補一刀。',
    trait: ['遠隔飛刃', '背後四把飛刃由機體遙控，會跟著命中追刺一下，用掉後會慢慢飛回來。'], weak: '血薄。四把刃都用完時傷害變低。',
    q: { n: '四方刃', t: '四把浮游刃圍住對手，依序刺穿', c: 7, i: 'swords' }, f: { n: '龍尾旋', t: '伏低轉身，鋼尾掃地把對手絆倒', c: 6, i: 'tail' }, r: { n: '乘龍斬', t: '踏上自己的刃，飛到對手背後斬下', c: 7, i: 'ride' }, e: { n: '合刃天落', t: '四把刃合成一口巨劍，從天上落下' } },
  king: { n: '黑御影', sub: '四式・クロミカゲ', bio: 'storm', glow: [1, .05, .02], tr: [1.5, .1, .1], spd: 29, dmg: 1.02, atk: 1.02, hp: 1060, w: '黑鋼大刀', role: '控場・歸刀', hard: 3, d: '沒有臉的機體，銀面具上只有一道燒紅的縫。背後刀輪掛著八把刀，每一把都是從輸家手上拿來的。',
    trait: ['八刀輪', '刀丟出去會插在場上。收回來時，每一把都會再砍穿路上的人；一次收四把以上，直接把人打飛。'], weak: '擋住飛刀，刀就插不到你背後。刀不在輪上時，它會更痛。',
    q: { n: '放刀', t: '拔三把刀丟出去，打穿對手，插在他背後', c: 4.5, i: 'swords' }, f: { n: '歸刀', t: '插在場上的刀全部飛回來，一路砍過去', c: 5, i: 'recall' }, r: { n: '影渡', t: '閃到最遠的那把刀旁邊，出現就是一斬', c: 5, i: 'blink' }, e: { n: '八刀處刑', t: '八把刀圍住對手，一把接一把落下。插著的刀還能再收一次' } },
  flame: { n: '焰童子', sub: '五式・ホムラドウジ', bio: 'dusk', glow: [1, .35, .04], tr: [1.6, .5, .08], spd: 28, dmg: .98, atk: 1.02, hp: 1080, par: 0, gd: 1.7, w: '雙鏈鋸斧', role: '狂攻・不守', hard: 1, d: '用鍋爐打成的赤鬼，肩上的煙囪一直在噴火。它不會防守，傷得越重越瘋。',
    trait: ['暴走', '血越少，傷害越高，最多多六成。血剩三成時爐心失控「暴走」，出招和移動都變快，停不下來。'], weak: '不會完美防禦，擋著也很痛。只能一直攻。',
    q: { n: '鎖斧', t: '左斧連著鎖鏈飛出去，把對手拖到面前', c: 6, i: 'chain' }, f: { n: '業火', t: '燒自己的血炸開火環，之後雙斧帶火', c: 9, i: 'burst' }, r: { n: '兜割', t: '高高跳起，雙斧交叉劈落', c: 7, i: 'leap' }, e: { n: '火車輪', t: '整台轉成火輪，最後雙斧砸地' } },
  lion: { n: '雪獅子', sub: '六式・ユキジシ', bio: 'snow', glow: [.25, .7, 1], tr: [.4, .9, 1.5], spd: 37, dmg: .87, atk: 1.14, hp: 930, w: '液壓冰爪', role: '高速・貼身', hard: 2, d: '冰藍鬃刃炸開像一頭獅子，還拖著一條長尾。它不走過來，它撲過來。',
    trait: ['獸化', '連續打中六下就「獸化」，幾秒內像野獸一樣又快又兇。爪痕會結霜，疊滿八層就把對手整台凍住。'], weak: '手最短，完全沒有遠攻。',
    q: { n: '雙牙', t: '伏低衝過對手身邊，左右各撕一爪', c: 5, i: 'claw' }, f: { n: '伏咬', t: '撲倒在地上撕咬。防禦擋不住', c: 8, i: 'fang' }, r: { n: '月輪蹴', t: '後空翻踢下巴，把對手挑上天', c: 6, i: 'flip' }, e: { n: '吹雪咆', t: '一聲吼，前方整條街連同對手一起結冰' } },
  moth: { n: '朧月', sub: '七式・オボロヅキ', bio: 'snow', glow: [.3, .8, 1], tr: [.35, 1, 1.6], spd: 35, dmg: .9, atk: 1.08, hp: 820, dc: .6, dl: 1.15, kbk: 1.35, w: '電弧雙頭鐮', role: '空中・設陷阱', hard: 3, d: '銀白四翼、細長得像一把刀。全場最輕最會閃，你砍到的多半是它留下的影子。',
    trait: ['殘像', '每次閃避都在原地留下一具電漿殘像，對手踏進去就爆開。'], weak: '血最少，被打中會飛得特別遠。',
    q: { n: '弧月', t: '甩出電弧鐮停在對手身上轉，再飛回來', c: 6, i: 'moon' }, f: { n: '霞隱', t: '散成一群無人機，從對手側面重新組合斬下', c: 7, i: 'moth' }, r: { n: '落月', t: '升到空中倒掛，然後筆直落下', c: 7, i: 'dive' }, e: { n: '千蝶亂舞', t: '機翼張開，整群無人機撲向對手' } },
  mount: { n: '不動山', sub: '八式・フドウザン', bio: 'dusk', glow: [1, .7, .2], tr: [1.3, .95, .4], spd: 17, dmg: 1.02, atk: .88, hp: 1200, gd: .5, sg: 1.15, dl: .4, w: '液壓大槌', role: '重裝・震地', hard: 1, d: '會走路的山，黃黑重甲、肩上兩門粗管。穿著甲時沒人推得動；把甲打掉，它才開始跑。',
    trait: ['裝甲剝離', '身上三層外裝，每層吃下一次攻擊不會被打退。三層都打掉就「剝離」：變輕、變快、打得更痛，過一會兒外裝才裝回來。'], weak: '穿著外裝時走得最慢，幾乎不會閃。',
    q: { n: '岩投', t: '從地裡挖出一塊巨石，砸過去', c: 6, i: 'rock' }, f: { n: '地突柱', t: '鋼柱從對手腳下頂出來，把它頂上天', c: 7, i: 'pillar' }, r: { n: '山落', t: '整台跳起來，壓下去', c: 9, i: 'press' }, e: { n: '三連大槌', t: '三錘，一錘比一錘重，最後一錘震垮全場' } },
  abyss: { n: '渦潮', sub: '九式・ウズシオ', bio: 'storm', glow: [.05, .9, .85], tr: [.1, 1.3, 1.2], spd: 26, dmg: .86, atk: .97, hp: 1100, gd: .75, w: '高壓三叉戟', role: '牽制・看潮汐', hard: 2, d: '潛水鐘一樣的深海重機，胸口一顆大潛望眼。低壓時它等你，壓力滿了它淹你。',
    trait: ['壓力爐', '體內的壓力爐自己升降。臨界時傷害多四成，揮戟還會射出水刀；低壓時就普通。'], weak: '起手慢，低壓時又被貼身就很難受。',
    q: { n: '潮柱', t: '戟柄點地，水柱從對手腳下沖上來', c: 6, i: 'spout' }, f: { n: '縛索', t: '高壓軟管從地裡鑽出，捆住對手拖過來', c: 8, i: 'tentacle' }, r: { n: '水鏡', t: '繞身一圈水牆，吃掉飛來的東西再推出去', c: 8, i: 'tide' }, e: { n: '大海嘯', t: '把整片水舉起來，倒在對手身上' } },
  sakura: { n: '八重櫻', sub: '拾式・ヤエザクラ', bio: 'dusk', glow: [1, .1, .18], tr: [1.7, .26, .38], spd: 30, dmg: .92, atk: 1.06, hp: 900, par: .42, w: '熱能太刀', role: '居合・後發', hard: 3, d: '白甲紅袖，一片片編起來的武者鎧，腰間一把長太刀。它在等，等到了就只要一刀。',
    trait: ['居合', '不出手時，鞘裡的刀會慢慢加熱。燒紅後的下一刀是「一閃」，傷害兩倍多。'], weak: '連段最短。剛出完刀那一陣子最弱。',
    q: { n: '瞬步拔刀', t: '一步，一刀，人已經在對手身後', c: 6, i: 'iai' }, f: { n: '燕返', t: '收刀不動。這段時間誰碰它，誰就先中刀', c: 6, i: 'eye' }, r: { n: '花時雨', t: '邊退邊斬，留下的火花過一會兒全部變成刀', c: 7, i: 'petal' }, e: { n: '一閃', t: '很久沒有動。然後你只看見一條紅線' } },
  phoenix: { n: '緋鳳', sub: '拾壱式・ヒオウ', bio: 'dusk', glow: [1, .5, .08], tr: [1.6, .6, .12], spd: 33, dmg: .94, atk: 1.1, hp: 900, gd: 1.35, dl: 1.1, w: '熱熔雙彎刀', role: '俯衝・不死', hard: 2, d: '紅金機身、兩扇會張開的羽翼。打倒它一次，不算打倒。',
    trait: ['再起動', '每場第一次倒下時，機體會「再起動」站起來，燒開旁邊的對手，接著幾秒出招、移動都變快。'], weak: '防禦薄，被壓著打很危險。',
    q: { n: '羽手裏劍', t: '雙翼一展，七枚翼刃成扇射出', c: 5, i: 'feather' }, f: { n: '熱風', t: '引擎噴兩下，兩道火風把對手推開', c: 7, i: 'gust' }, r: { n: '火鳥蹴', t: '飛上去，斜著一腳燒下來', c: 6, i: 'swoop' }, e: { n: '天火柱', t: '懸在半空，火柱從對手腳下通到天上' } },
  asura: { n: '六道', sub: '拾弐式・リクドウ', bio: 'storm', glow: [.75, .2, 1], tr: [1, .35, 1.6], spd: 28, dmg: 1, atk: 1.04, hp: 1040, sg: 1.15, w: '電磁伸縮棍', role: '換相・多變', hard: 3, d: '紫金甲、六隻手，胸前一串念珠。它換一面，就換一種打法。',
    trait: ['三面', '修羅面傷害高，菩薩面挨打少又會回血，夜叉面出手快。一次只能用一面。'], weak: '只有一種長處，換錯面就吃虧。',
    q: { n: '千手拳', t: '八隻手輪流打，最後一掌推飛', c: 8, i: 'fists' }, f: { n: '換面', t: '換到下一面。任何時候都能按，還能接招', c: 2.5, i: 'faces' }, r: { n: '六手投', t: '六隻手一起抓住，轉半圈摔到身後', c: 9, i: 'hands' }, e: { n: '天掌', t: '十二件兵器落下，最後是一隻從天上來的機械巨掌' } },
};
/** the string on a tapped button; the others are <name>H <name>D <name>G <name>Q <name>F <name>R <name>E */
export const STR = Object.fromEntries(Object.entries({ sun: '1234', bone: '124', dragon: '12345', king: '1234', flame: '1234', lion: '12345', moth: '1234', mount: '123', abyss: '1234', sakura: '123', phoenix: '1234', asura: '1234' }).map(([n, s]) => [n, [...s].map(c => n + c)])); /* 最後一段是收招 */
/** how each ends somebody on its knees */
export const EXEC = { sun: ['impale'], bone: ['bone3', 'boneG', 'boneH'], dragon: ['dragon3', 'dragon4', 'dragon5'], king: ['impale'], flame: ['flame1', 'flame2', 'flame1', 'flame4'], lion: ['lion1', 'lion2', 'lion1', 'lion2', 'lion5'], moth: ['moth1', 'moth2', 'mothH'], mount: ['mount1', 'mountG', 'mount3'], abyss: ['impale'], sakura: ['impale'], phoenix: ['phoenix1', 'phoenix3', 'phoenixH'], asura: ['asuraG', 'asuraQ', 'asuraH'] };
// how each fights when it is not yours. s its strings: digits the string, H D G Q F R as on the buttons, + quicker, - slower, . a held breath, * waits to see the last one land
// r rest after one, g how readily it guards, v how readily it steps aside, far what it does from afar, near what it does up close, w [far, near] how often; keep the distance it likes, in reaches
export const HABIT = {
  sun: { s: ['12', '1234', '3*R', 'H', '12*F'], r: 1, g: 1, v: 1, far: 'QQRD', near: 'FG', w: [.55, .2], keep: 1 },
  bone: { s: ['1-2-', '3*4', '14-', 'H', '1*R'], r: 1.1, g: .8, v: .2, far: 'QRQ', near: 'FFG', w: [.5, .4], keep: .8 },
  dragon: { s: ['1+2+3', '1+2+3+5', '12*R', '4*5', '12*F'], r: .85, g: .7, v: 1.6, far: 'QRD', near: 'FR', w: [.5, .25], keep: .95 },
  king: { s: ['.12', '123', '.H', '4-', '12*F', 'D+'], r: .85, g: 1.2, v: 1.1, far: 'QRFD', near: 'RFG', w: [.6, .3], keep: 1.1 },
  flame: { s: ['12', '123', '1234', '4', 'H'], r: .6, g: 0, v: .15, far: 'QRQD', near: 'FG', w: [.75, .2], keep: .5 },
  lion: { s: ['1+2+', '1+2+3+', '1235', '12*R', '3*4'], r: .65, g: .3, v: 1.6, far: 'QFDD', near: 'RG', w: [.85, .25], keep: .7 },
  moth: { s: ['1+2+', '12*3', '3*4', '1*R', 'H'], r: .8, g: .15, v: 2.6, far: 'QFRD', near: 'FRG', w: [.6, .4], keep: 1.25 },
  mount: { s: ['1-', '1-2-', '12-3', '3-', '.H'], r: 1.2, g: 2, v: 0, far: 'QQF', near: 'RG', w: [.6, .3], keep: .9 },
  abyss: { s: ['1-', '12', '1-23', '4', '12*F'], r: 1, g: 1.2, v: .6, far: 'QFQD', near: 'RG', w: [.65, .35], keep: 1.3 },
  sakura: { s: ['.1+', '.H', '1*Q', '.2+', '.13'], r: 1.35, g: 1.5, v: 1.3, far: 'QD', near: 'FRF', w: [.4, .45], keep: 1.15 },
  phoenix: { s: ['1+2+', '12+3', '3*R', '4', '1+2+*F'], r: .85, g: .4, v: 1.3, far: 'RQRD', near: 'FG', w: [.7, .25], keep: 1.1 },
  asura: { s: ['12', '123', '12*Q', '4', 'H', '1*R'], r: 1, g: 1, v: .5, far: 'DF', near: 'QRG', w: [.45, .4], keep: .85 },
};
/** what a hero-sized voice is for each hull */
const VO = { sun: 1, bone: .72, dragon: 1.35, king: .6, flame: .85, lion: 1.7, moth: 2.1, mount: .5, abyss: .66, sakura: 1.5, phoenix: 1.9, asura: 1.1 }; export const voice = n => VO[n];
export const ORDER = ['sun', 'flame', 'mount', 'lion', 'bone', 'phoenix', 'dragon', 'abyss', 'moth', 'sakura', 'asura', 'king'];
for (const k in KIT) KIT[k].hot = KIT[k].glow.map(x => x * 8);
