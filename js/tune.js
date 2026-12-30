// 戰鬥手感設定檔：所有可以調的數值都放在這裡。改完重新整理網頁就生效。
// 有三個數字的陣列依序是［簡單, 普通, 困難］。時間單位是秒，除非另外註明。
export const TUNE = {
  // 受擊後仰：身體被打歪的力道（彈簧初速）。struck 被打的人、striker 出手的人被反震
  flinch: { struck: 4.3, striker: .8 },
  /** 開場：card「開戰」字卡停幾秒, gap 字卡消失後再等多久才能動 */
  start: { card: .8, gap: .05 },
  /** 節奏與重量感 */
  /** 每台機甲的目標: combo 要連幾下 */
  goal: { combo: 10 },
  /** 連戰岔路上的強敵: 血量與傷害幾倍 */
  elite: { hp: 1.25, dmg: 1.15 },
  /** 搖桿（底座永遠不動）。以下都是「推到幾成」：dead 推超過才開始走, full 推到這裡就是全速, up 往上跳、往下蹲要推多深,
      reach 推滿是底座寬度的幾倍；flick 快推兩下閃避: out 推過算一下, back 回到這裡算放開, gap 兩下最多隔幾毫秒 */
  stick: { dead: .2, full: .55, up: .6, reach: .31, flick: { out: .62, back: .34, gap: 260 } },
  /** 被打中的那一格：pose 凍結時身體已經被打歪幾成（light 普攻、heavy 重擊、air 打飛；1 = 整個到位）, kick 推開的衝勁幾倍, grip 腳底抓地多快把它煞住,
      lean 凍結時整個身體沿著力道錯開幾公尺, give 凍結放開那一刻的第二拍（退步聲、腳下揚塵）多重 */
  struck: { light: .84, heavy: .92, air: .66, kick: 1.5, grip: 5.6, lean: 5, give: 1 },
  /** 腳步反應：walk 起步與煞車多快（越大越跟手，原本 15）, crouch 起跳前蹲多久（秒，原本 .085） */
  foot: { walk: 27, crouch: .055 },
  tempo: {
    beat: .50,       // 普攻間隔的基準；每台自己的節拍在最下面的 WHO
    wind: .075,      // 出手前多加的蓄勢（原本 .12，按下去覺得慢）
    shape: [.34, .40, .26], // 蓄勢怎麼分配：拉開、停住、甩出去（加起來是 1）
    speed: 1.12,     // 普攻與重擊整套動作的速度（原本 1.36）
    buffer: .34,     // 輸入緩衝：早按這麼多秒以內都算數
    clash: .06,      // 拼刀：對方的刀離打中不到這麼久才算兩刀相碰（原本 .2，剛抬手也算）
    /** 命中停頓：chip 碎小多段, light 普攻, heavy 重擊與技能, great 破招與最重的一下 */
    stop: { chip: .033, light: .067, heavy: .117, great: .15 },
  },
  /** 畫面震動：只有重擊、破招、奧義、K.O. 會震。T 幾秒內停, gap 兩次之間至少隔幾秒（不疊加）, amp 最大角度（弧度） */
  shake: { T: .15, gap: .30, amp: .010 },
  /** 看得清楚：plain 普攻的火花與光剩幾成, flash 普攻命中時機體閃白多亮（1 = 全亮）, rattle 受擊機體左右抖多大（公尺） */
  look: { plain: .45, flash: .4, rattle: 1.6 },
  /** 站位（公尺）：body 兩台身體最近能靠多近, near 貼身招停在多遠。太近會疊在一起，看不到打中哪裡 */
  space: { body: 78, near: 79 },
  /** 普攻連段 */
  string: {
    lag: .40,        // 最後一段打完（不管有沒有打中）的收招硬直
    push: 200,       // 最後一段把對手推開的力道（越重的機體推得越近）
    finStun: .50,    // 最後一段的受擊硬直：略長於收招，所以只有接技能才追得上
  },
  /** 重擊（重）：慢、痛、被擋住或揮空就會挨打。
      start 按下到打中比輕擊多幾格, dmg 沒蓄力時的傷害幾倍, lag 被防禦後自己多久不能動（對手 block.stun 之後就能打你） */
  heavy: { start: 10, dmg: .56, lag: .78, open: .64, stun: .42 }, // open 打完（打中或揮空）自己多久不能動, stun 對手中招僵直；open 比較長，所以不能一直連按重
  /** 絕招直接砍在防禦上：自己多久不能動 */
  special: { lag: .62 },
  /** 反擊加成：破招（打斷對手出招）與確反（對手收招時打中）的傷害、硬直幾倍 */
  counter: { ctr: 1.25, pun: 1.22, stun: 1.25 },
  /** 普攻被防禦之後：防禦方先行動 */
  block: {
    lag: .33,        // 攻擊方多久不能動（還是可以花資源接技能、閃避、衝撞）
    stun: .20,       // 防禦方多久不能動。lag 減 stun 就是防禦方先動的時間
    answer: .50,     // 擋住後這段時間內按攻擊，是最快的反擊第一段
    push: 24,        // 攻擊方被彈開的力道
  },
  /** 受擊硬直：連得越長，每一下能定住對手的時間越短 */
  stun: {
    light: .66,      // 普攻第一下
    heavy: .85,      // 重擊、破防、技能、破招
    decay: .88,      // 連段中每多一下，硬直乘上這個數
    min: .14,        // 最短不低於這個數（這時對手一定脫得了身）
  },
  /** 連段上限 */
  combo: {
    air: 2,          // 普攻最多把空中的對手頂幾次，再要就得用技能
    scale: .085,     // 「力道」：第二下起每下少多少傷害
    plain: { mount: .8, bone: .72, king: .8, abyss: .72 }, // 個別機體的普攻傷害再乘幾成（這幾台只按普攻勝率過高）
    floor: .25,      // 傷害最低剩幾成
    cap: 9,          // 打到第幾下強制倒地，倒地後普攻打不到
  },
  /** 架勢條（滿了會跪下、可以處決）：普攻一下加多少、重的一下加多少 */
  stag: { light: 4, heavy: 17 },
  /** 難度：血量和傷害的倍率差距刻意很小，差別主要在下面的 ai */
  level: { hp: [1.2, 1.25, 1.3], dmg: [.80, .88, .95], stag: [105, 115, 125] },
  /** 電腦對手。它只看得到你機體的動作，而且要過了 see 秒才「看懂」，不會讀你的按鍵 */
  ai: {
    see: [.32, .23, .16],       // 反應延遲（出手的蓄勢縮短 .045 秒，這裡也跟著減，才公平）
    guard: [.30, .42, .62],     // 看到普通攻擊時舉起防禦的機率
    step: [.06, .13, .22],      // 看到攻擊時閃開的機率
    red: [.14, .34, .55],       // 看到擋不住的招（投技、破防）時躲開的機率
    jab: [.34, .44, .58],       // 看到慢的重擊時用快速普攻打斷的機率
    counter: [.84, .84, .92],   // 擋住普攻後馬上反擊的機率
    whiff: [.42, .50, .75],     // 你揮空時追打的機率
    /** 記招：同一招連續看到 from 次之後，每多一次加 more 的應對機率，最多加到 top */
    from: 2, more: [.34, .26, .30], top: [.80, .66, .74],
    /** 記住之後，主動先防一手再反擊的機率（這是預判，不是讀按鍵） */
    read: [.86, .72, .82],
    forget: 5,                  // 幾秒沒看到就忘掉
    rest: [1.25, .90, .60],     // 一輪攻勢後露出破綻多久
  },
};
/** 覺醒：機體特性發動時的一小段時間。t 幾秒, atk 出招速度, run 移動速度, dmg 傷害, word 畫面上的字 */
export const WAKE = {
  sun:     { t: 5,  atk: 1.10, run: 1.15, dmg: 1.05, word: '限界解除' },
  flame:   { t: 99, atk: 1.10, run: 1.18, dmg: 1,    word: '暴走', at: .3 },   // at 血剩幾成時失控，一回合一次，到回合結束
  lion:    { t: 4,  atk: 1.05, run: 1.12, dmg: 1.05, word: '獸化', rest: 6 },  // rest 結束後幾秒內不會再獸化
  mount:   { t: 7,  atk: 1.16, run: 1.55, dmg: 1.10, word: '裝甲剝離' },
  phoenix: { t: 6,  atk: 1.08, run: 1.12, dmg: 1,    word: '再起動' },
};
/** 十二台各自的節奏與打擊手感。
 *  beat  普攻每一下到下一下隔幾秒（快慢交錯就是它的節拍；傷害會照平均間隔自動換算，慢的一下就比較痛）
 *  start 按下到打中幾格（60 格 = 1 秒，再加上 tempo.wind）
 *  stop  普攻命中停頓幾秒；heavy 是重擊與技能停頓的倍率；late 命中後先劃過去、過幾秒才停（只有八重櫻）
 *  push  把人推開幾倍, sink 把人往下砸（公尺/秒）, how 對手怎麼挨：fold 折腰 / twist 擰身 / snap 後仰 / turn 照刀的方向
 *  swing 揮擊聲音高低（小 = 低沉）, hit 命中聲音高低 */
export const WHO = {
  sun:     { beat: [.44, .44, .62],      start: 7,  stop: .067, heavy: 1,   push: 1.5, sink: 0,  how: 'fold',  swing: 1.05, hit: 1.02 },
  bone:    { beat: [.74, .84],           start: 10, stop: .12,  heavy: 1.2, push: .8,  sink: 26, how: 'fold',  swing: .62,  hit: .8 },
  dragon:  { beat: [.30, .30, .30, .46], start: 5,  stop: .04,  heavy: .85, push: .6,  sink: 0,  how: 'twist', swing: 1.4,  hit: 1.22 },
  king:    { beat: [.62, .62, .80],      start: 8,  stop: .10,  heavy: 1.1, push: 1.3, sink: 8,  how: 'turn',  swing: .74,  hit: .9 },
  flame:   { beat: [.58, .42, .28],      start: 7,  stop: .083, heavy: 1,   push: .7,  sink: 6,  how: 'fold',  swing: .84,  hit: .92 },
  lion:    { beat: [.24, .24, .24, .42], start: 4,  stop: .034, heavy: .8,  push: .5,  sink: 0,  how: 'twist', swing: 1.5,  hit: 1.28 },
  moth:    { beat: [.32, .60, .34],      start: 5,  stop: .04,  heavy: .9,  push: .35, sink: -10, how: 'snap', swing: 1.6,  hit: 1.3 },
  mount:   { beat: [.92, 1.0],           start: 13, stop: .15,  heavy: 1.3, push: 1.1, sink: 40, how: 'fold',  swing: .5,   hit: .7 },
  abyss:   { beat: [.56, .56, .74],      start: 9,  stop: .075, heavy: 1.05, push: 1.9, sink: 0, how: 'snap',  swing: .8,   hit: .94 },
  sakura:  { beat: [.36, .90],           start: 7,  stop: .12,  heavy: 1,   push: .4,  sink: 0,  how: 'turn',  swing: 1.75, hit: 1.36, late: .07 },
  phoenix: { beat: [.22, .60, .22],      start: 4,  stop: .034, heavy: .9,  push: .8,  sink: 0,  how: 'twist', swing: 1.3,  hit: 1.12 },
  asura:   { beat: [.28, .28, .70],      start: 6,  stop: .05,  heavy: 1.1, push: 1,   sink: 0,  how: 'snap',  swing: .95,  hit: 1 },
};
for (const k in WHO) { const b = WHO[k].beat; WHO[k].avg = b.reduce((x, y) => x + y, 0) / b.length; }
/** 連段第 n 下的受擊硬直 */
export const stunOf = (base, n) => Math.max(TUNE.stun.min, base * TUNE.stun.decay ** Math.max(0, n - 1));
