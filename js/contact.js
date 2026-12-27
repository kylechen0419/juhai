// When each blow truly arrives: measured by playing every one of them against a standing body and noting the moment the blade, fist or foot is on it.
// Used for whatever has to know beforehand (the warning ring, parries read by the machine, the lessons). The blow itself lands when it touches.
import { MOVES } from './rig.js';
const AT = {
  sun1: 0.463, sun2: 0.388, sun3: 0.389, sun4: 0.745, sunH: 0.585, sunG: 0.389, sunD: 0.494, sunL: 0.394, sunJ: 0.348, bone1: 0.548, bone2: 0.509, bone3: 0.421,
  bone4: 0.881, boneH: 0.989, boneG: 0.514, boneD: 0.568, boneL: 0.602, boneJ: 0.408, dragon1: 0.302, dragon2: 0.302, dragon3: 0.364, dragon4: 0.284, dragon5: 0.574, dragonH: 0.629,
  dragonG: 0.457, dragonD: 0.308, dragonL: 0.241, dragonJ: 0.178, king1: 0.374, king2: 0.467, king3: 0.462, king4: 0.792, kingH: 0.803, kingG: 0.44, kingD: 0.412, kingL: 0.391,
  kingJ: 0.337, flame1: 0.38, flame2: 0.196, flame3: 0.233, flame4: 0.748, flameH: 0.504, flameG: 0.423, flameD: 0.521, flameL: 0.467, flameJ: 0.453, lion1: 0.146, lion2: 0.267,
  lion3: 0.17, lion4: 0.52, lion5: 0.376, lionH: 0.734, lionG: 0.473, lionD: 0.352, lionL: 0.17, lionJ: 0.344, moth1: 0.316, moth2: 0.52, moth3: 0.443, moth4: 0.54,
  mothH: 0.569, mothG: 0.408, mothD: 0.379, mothL: 0.334, mothJ: 0.147, mount1: 0.669, mount2: 0.623, mount3: 0.997, mountH: 0.89, mountG: 0.674, mountD: 0.599, mountL: 0.66,
  mountJ: 0.441, abyss1: 0.48, abyss2: 0.46, abyss3: 0.779, abyss4: 0.64, abyssH: 0.893, abyssG: 0.532, abyssD: 0.619, abyssL: 0.47, abyssJ: 0.409, sakura1: 0.411, sakura2: 0.395,
  sakura3: 0.575, sakuraH: 0.711, sakuraG: 0.366, sakuraD: 0.35, sakuraL: 0.344, sakuraJ: 0.338, phoenix1: 0.27, phoenix2: 0.298, phoenix3: 0.298, phoenix4: 0.433, phoenixH: 0.655, phoenixG: 0.351,
  phoenixD: 0.415, phoenixL: 0.298, phoenixJ: 0.138, asura1: 0.338, asura2: 0.31, asura3: 0.481, asura4: 0.42, asuraH: 0.907, asuraG: 0.52, asuraD: 0.471, asuraL: 0.414, asuraJ: 0.45,
};
for (const k in AT) if (MOVES[k]) MOVES[k].at = AT[k];
