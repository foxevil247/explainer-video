// Fight choreography and body mechanics. Everything is baked once at load on a
// fixed 240 Hz clock from constants, so any time can be sampled in any order.
//
// Units: a fighter stands about 318 tall. x runs right, y runs UP from the
// floor, z comes towards the viewer. "Story time" s is the time of the action;
// hit-stop and slow motion bend it against the time of the film (see buildClock).
import { clamp, lerp, smoothstep, createRng } from "/core/runtime/motion.js";

const { sin, cos, PI, hypot, sqrt, exp, min, max, abs } = Math;
const RAD = PI / 180, HZ = 240;
const UPPER_ARM = 60, FOREARM = 58, THIGH = 79, SHIN = 77, SPINE = 47, NECK = 43;
const LEG = THIGH + SHIN, SHOULDER = 15, HIP = 9, ANKLE = 9;
export const HEAD_R = 30, WALL = -762;
export const KO = 7.62;                      // story time of the final kick
const END = 11;

// ---------------------------------------------------------------- key poses
// lean/curl/nod: lower spine, extra upper spine, head (absolute, + = forward)
// tw: shoulder twist, + brings the lead shoulder forward
// f*/r*: lead and rear limb. U/T = upper bone angle from straight down
// (+ forward), E/K = flexion of elbow / knee.
const CH = ["x","h","yaw","lean","curl","nod","tw","fU","fE","rU","rE","fT","fK","rT","rK"];
const GUARD = {h:131,lean:11,curl:9,nod:13,tw:22,fU:48,fE:88,rU:20,rE:122,fT:32,fK:32,rT:-14,rK:34};
const CROUCH = {...GUARD,h:92,lean:34,curl:16,nod:22,fT:62,fK:84,rT:12,rK:92};
const JAB = {...GUARD,h:126,lean:19,curl:6,nod:16,tw:46,fU:94,fE:2,rU:18,rE:128};
const CROSS = {...GUARD,h:122,lean:25,curl:8,nod:18,tw:-48,fU:34,fE:112,rU:96,rE:3};
const COCK_R = {...GUARD,h:122,lean:6,curl:8,nod:14,tw:44,fU:60,fE:80,rU:-34,rE:118};
const BLOCK = {...GUARD,h:122,lean:-3,curl:18,nod:24,tw:4,fU:70,fE:92,rU:62,rE:98};
const FOLD = {...GUARD,h:112,lean:36,curl:34,nod:62,tw:-8,fU:52,fE:60,rU:34,rE:84};

const lagOf = {yaw:-.012,tw:-.006,lean:0,fU:.004,rU:.004,fE:.014,rE:.014,fK:.01,rK:.01,nod:.012,curl:.006};
const K = (t,pose,o={}) => [t,{...pose,...o}];

// room: extra distance kept from the opponent, so that every blow lands near
// full extension. It only changes while the fighter is already on the move.
const A = { room:[[0,0],[5.4,0],[5.95,56],[6.17,50],[6.41,26],[6.64,54],[6.87,16],[7.05,18],[7.4,50],[END,54]], keys:[
  K(0,GUARD,{x:-190,yaw:0}),
  K(.22,GUARD,{x:-184,yaw:0,h:138,fU:51}),
  K(.44,GUARD,{x:-168,yaw:0,h:126,lean:14}),
  K(.64,GUARD,{x:-134,yaw:0,h:135}),
  K(.8,COCK_R,{x:-108,yaw:0,h:121,lean:9,tw:4,fU:24,fE:118,rU:18,rE:124}),
  K(.95,JAB,{x:-72,yaw:0}),
  K(1.07,COCK_R,{x:-68,yaw:0}),
  K(1.21,CROSS,{x:-48,yaw:0}),
  K(1.37,GUARD,{x:-56,yaw:0,lean:7,tw:6}),
  K(1.5,GUARD,{x:-60,yaw:0,lean:2,fU:62,fE:58}),
  K(1.6,FOLD,{x:-84,yaw:0}),
  K(1.74,FOLD,{x:-92,yaw:0,h:104,lean:42,nod:46,fE:94,rE:112}),
  K(1.9,CROUCH,{x:-74,yaw:0,h:80,lean:46,curl:22,nod:34,tw:34,fU:46,fE:104,rU:-10,rE:106}),
  K(2.04,CROUCH,{x:-50,yaw:0,h:84,lean:30,curl:10,nod:14,tw:40,fU:50,fE:100,rU:-30,rE:78}),
  K(2.17,GUARD,{x:-24,yaw:0,h:146,lean:-3,curl:-8,nod:-12,tw:-44,fU:20,fE:112,rU:128,rE:42}),
  K(2.36,GUARD,{x:-16,yaw:0,h:140,lean:2,curl:0,nod:4,tw:-20,fU:34,fE:100,rU:104,rE:70}),
  K(2.56,GUARD,{x:8,yaw:0,h:122,lean:14,tw:34}),
  K(2.72,GUARD,{x:44,yaw:-38,h:134,lean:-6,curl:0,nod:8,tw:20,fU:60,fE:86,rU:-20,rE:84,rT:62,rK:104,fT:6,fK:14}),
  K(2.86,GUARD,{x:58,yaw:-52,h:143,lean:-26,curl:-4,nod:-4,tw:-20,fU:40,fE:80,rU:-48,rE:36,rT:112,rK:20,fT:6,fK:10}),
  K(2.97,GUARD,{x:62,yaw:-4,h:145,lean:-32,curl:0,nod:-8,tw:-40,fU:48,fE:80,rU:-56,rE:30,rT:114,rK:3,fT:4,fK:8}),
  K(3.06,GUARD,{x:60,yaw:42,h:138,lean:-14,curl:4,nod:4,tw:-20,fU:52,fE:92,rU:-20,rE:70,rT:76,rK:66,fT:8,fK:18}),
  K(3.17,CROUCH,{x:54,yaw:12,h:112,lean:22,curl:8,nod:20,tw:12,fU:-18,fE:60,rU:-26,rE:70,rT:30,rK:60,fT:40,fK:64}),
  K(3.31,GUARD,{x:50,yaw:0,h:132,lean:20,curl:18,nod:24,tw:0,fU:86,fE:50,rU:74,rE:62,fT:92,fK:124,rT:66,rK:128}),
  K(3.42,GUARD,{x:46,yaw:0,h:132,lean:24,curl:20,nod:24,fU:92,fE:40,rU:80,rE:54,fT:84,fK:116,rT:58,rK:120}),
  K(3.62,CROUCH,{x:42,yaw:0,h:102,lean:26,fU:54,fE:70,rU:30,rE:100,fT:46,fK:58,rT:0,rK:52}),
  K(3.78,BLOCK,{x:34,yaw:0,lean:-6,h:118}),
  K(3.9,FOLD,{x:0,yaw:0,h:128,lean:34,curl:34,nod:58,fU:84,fE:12,rU:78,rE:16,fT:62,fK:22,rT:50,rK:24}),
  K(4.06,FOLD,{x:-150,yaw:0,h:108,lean:48,curl:24,nod:40,fU:80,fE:16,rU:40,rE:40,fT:60,fK:60,rT:0,rK:50}),
  K(4.26,CROUCH,{x:-262,yaw:0,h:74,lean:62,curl:14,nod:12,tw:30,fU:22,fE:8,rU:-86,rE:34}),
  K(4.5,CROUCH,{x:-316,yaw:0,h:72,lean:60,curl:12,nod:4,tw:32,fU:16,fE:10,rU:-78,rE:42}),
  K(4.72,CROUCH,{x:-318,yaw:0,h:86,lean:48,curl:8,nod:6,tw:20,fU:-20,fE:70,rU:-50,rE:70}),
  K(4.88,GUARD,{x:-274,yaw:0,h:110,lean:36,curl:6,nod:12,tw:-34,fU:-44,fE:80,rU:62,rE:84}),
  K(5.02,GUARD,{x:-206,yaw:0,h:86,lean:-14,curl:8,nod:14,tw:20,fU:52,fE:80,rU:-34,rE:70,fT:70,fK:30,rT:10,rK:80}),
  K(5.13,GUARD,{x:-140,yaw:0,h:52,lean:-52,curl:12,nod:-14,tw:4,fU:60,fE:36,rU:-62,rE:14,fT:80,fK:6,rT:62,rK:92}),
  K(5.36,GUARD,{x:10,yaw:0,h:42,lean:-60,curl:16,nod:-18,tw:0,fU:64,fE:30,rU:-58,rE:10,fT:83,fK:4,rT:66,rK:102}),
  K(5.54,GUARD,{x:74,yaw:24,h:52,lean:-34,curl:18,nod:-4,fU:44,fE:60,rU:-40,rE:30,fT:80,fK:50,rT:44,rK:100}),
  K(5.7,CROUCH,{x:92,yaw:104,h:86,lean:26,tw:30,fU:40,fE:80,rU:0,rE:90,fT:56,fK:80,rT:16,rK:84}),
  K(5.86,CROUCH,{x:76,yaw:180,h:98,lean:38,tw:26,fU:34,fE:96,rU:-20,rE:90}),
  K(6.02,GUARD,{x:-10,yaw:180,h:118,lean:30,tw:-20,fU:-10,fE:90,rU:50,rE:90}),
  K(6.17,BLOCK,{x:-96,yaw:180,h:118,lean:10,tw:26,fU:100,fE:76,rU:0,rE:118}),
  K(6.29,COCK_R,{x:-118,yaw:180,h:108,lean:20,tw:46,fU:84,fE:80,rU:-36,rE:96}),
  K(6.41,CROSS,{x:-144,yaw:180,h:104,lean:32,rU:78,rE:14}),
  K(6.53,GUARD,{x:-154,yaw:180,h:118,lean:16,tw:8,fU:-4,fE:122,rU:40,rE:112}),
  K(6.64,JAB,{x:-172,yaw:180,h:124}),
  K(6.75,COCK_R,{x:-184,yaw:180,h:118,lean:8}),
  K(6.87,CROSS,{x:-206,yaw:180,h:122}),
  K(7.02,GUARD,{x:-214,yaw:180,h:124,tw:0}),
  K(7.2,CROUCH,{x:-222,yaw:160,h:82,lean:38,tw:44,fU:-20,fE:60,rU:-54,rE:46}),
  K(7.33,GUARD,{x:-238,yaw:215,h:150,lean:6,curl:0,nod:10,tw:30,fU:70,fE:70,rU:60,rE:80,fT:20,fK:34,rT:-10,rK:40}),
  K(7.48,GUARD,{x:-268,yaw:395,h:150,lean:-8,curl:-2,nod:6,tw:20,fU:34,fE:96,rU:30,rE:90,fT:30,fK:86,rT:58,rK:104}),
  K(7.62,GUARD,{x:-296,yaw:540,h:150,lean:-38,curl:-4,nod:-12,tw:-34,fU:50,fE:62,rU:-66,rE:22,fT:34,fK:98,rT:98,rK:3}),
  K(7.76,GUARD,{x:-316,yaw:574,h:148,lean:-26,curl:4,nod:-2,tw:-20,fU:52,fE:70,rU:-52,rE:36,fT:18,fK:60,rT:80,rK:40}),
  K(7.95,CROUCH,{x:-330,yaw:548,h:104,lean:30,fU:30,fE:60,rU:-40,rE:40,fT:44,fK:60,rT:4,rK:60}),
  K(8.1,CROUCH,{x:-336,yaw:540,h:70,lean:52,curl:14,nod:14,tw:26,fU:20,fE:20,rU:-70,rE:40}),
  K(8.4,CROUCH,{x:-338,yaw:540,h:80,lean:46,curl:12,nod:10,tw:22,fU:20,fE:44,rU:-46,rE:56}),
  K(8.8,GUARD,{x:-334,yaw:540,h:128,lean:14,curl:10,nod:12,tw:12,fU:26,fE:70,rU:0,rE:62}),
  K(9.2,GUARD,{x:-330,yaw:540,h:149,lean:3,curl:4,nod:4,tw:6,fU:12,fE:24,rU:-6,rE:22}),
  K(9.7,GUARD,{x:-330,yaw:540,h:152,lean:2,curl:3,nod:2,tw:5,fU:10,fE:18,rU:-8,rE:18}),
  K(END,GUARD,{x:-330,yaw:540,h:152,lean:2,curl:3,nod:2,tw:5,fU:10,fE:18,rU:-8,rE:18})
], jumps:[[3.18,3.56,64],[7.31,7.93,104]],
// Foot contacts [from, to, x, slideTo]. Gaps are stepped along an arc; "fk"
// hands the foot to the pose (kicks, jumps) until the next contact.
feet:{ f:[
  [0,.5,-136],[.68,.84,-82],[.95,1.6,-4],[1.74,1.92,-34],[2.02,2.46,30],[2.6,3.18,56,46],"fk",
  [3.56,3.86,86,84],"fk",[4.0,4.62,-76,-262],[4.78,4.9,-236],"fk",[5.62,5.76,130,126],[5.9,5.98,10],
  [6.1,6.32,-160],[6.4,6.56,-196],[6.62,6.8,-228],[6.86,7.31,-262],"fk",[7.92,8.84,-388],[9.02,END,-362]
], r:[
  [0,.34,-248],[.5,.72,-206],[.88,1.1,-142],[1.24,1.56,-112],[1.68,1.98,-160],[2.14,2.4,-84],[2.5,2.62,-32],"fk",
  [3.14,3.2,-6],"fk",[3.58,3.84,-14],"fk",[4.06,4.74,-262,-386],[4.9,5.0,-172],"fk",[5.6,5.84,44,42],[6.0,6.1,-78],
  [6.22,6.6,-60],[6.72,7.0,-116],[7.12,7.31,-172],"fk",[7.94,8.6,-284],[8.78,END,-302]
]},
};

const B = { room:[[0,40],[.8,40],[1.21,72],[1.55,54],[1.9,50],[2.17,36],[2.6,44],[3.1,34],[3.4,34],[3.85,64],[4.3,64],[4.8,0],[END,0]], keys:[
  K(0,GUARD,{x:190,yaw:180}),
  K(.2,GUARD,{x:188,yaw:180,h:126}),
  K(.42,GUARD,{x:176,yaw:180,h:137,fU:44}),
  K(.64,GUARD,{x:150,yaw:180,h:126,lean:13}),
  K(.82,GUARD,{x:138,yaw:180,h:128}),
  K(.96,GUARD,{x:142,yaw:180,h:120,lean:-20,curl:-8,nod:-16,tw:-10,fU:56,fE:92,rU:40,rE:112}),
  K(1.08,GUARD,{x:138,yaw:180,h:120,lean:-4}),
  K(1.2,BLOCK,{x:132,yaw:180}),
  K(1.3,BLOCK,{x:148,yaw:180,h:114,lean:-14,nod:20,fU:58,fE:112,rU:50,rE:118}),
  K(1.42,COCK_R,{x:134,yaw:180,h:104,lean:20,tw:48,rU:-30,rE:84}),
  K(1.55,CROSS,{x:92,yaw:180,h:100,lean:32,curl:12,nod:14,rU:70,rE:34}),
  K(1.7,GUARD,{x:86,yaw:180,h:122,lean:8,tw:-30,fU:-30,fE:96,rU:36,rE:110}),
  K(1.86,GUARD,{x:70,yaw:180,h:124,lean:20,tw:54,fU:104,fE:46,rU:20,rE:120}),
  K(1.98,GUARD,{x:66,yaw:180,h:120,lean:26,curl:10,nod:24,tw:66,fU:84,fE:104,rU:18,rE:112}),
  K(2.1,GUARD,{x:74,yaw:180,h:126,lean:14,tw:30,fU:58,fE:96}),
  K(2.17,GUARD,{x:82,yaw:180,h:134,lean:2,curl:-4,nod:0,tw:14}),
  K(2.27,GUARD,{x:108,yaw:180,h:152,lean:-26,curl:-24,nod:-74,tw:-6,fU:72,fE:28,rU:52,rE:30,fT:26,fK:18,rT:-8,rK:26}),
  K(2.44,GUARD,{x:156,yaw:180,h:128,lean:-24,curl:-6,nod:-34,tw:8,fU:66,fE:34,rU:-50,rE:20}),
  K(2.62,GUARD,{x:200,yaw:180,h:118,lean:4,curl:14,nod:16,tw:0,fU:30,fE:70,rU:-16,rE:52}),
  K(2.8,GUARD,{x:212,yaw:180,h:114,lean:16,nod:12}),
  K(2.96,CROUCH,{x:206,yaw:176,h:76,lean:54,curl:20,nod:42,fU:52,fE:88,rU:20,rE:100}),
  K(3.08,CROUCH,{x:200,yaw:220,h:74,lean:44,curl:12,nod:30,tw:30,fU:20,fE:40,rU:-20,rE:60,rT:50,rK:70}),
  K(3.2,CROUCH,{x:192,yaw:330,h:72,lean:22,curl:10,nod:24,tw:10,fU:16,fE:20,rU:-50,rE:40,rT:72,rK:12}),
  K(3.33,CROUCH,{x:186,yaw:530,h:70,lean:-8,curl:14,nod:14,tw:-20,fU:-34,fE:20,rU:50,rE:60,rT:74,rK:4}),
  K(3.44,CROUCH,{x:184,yaw:600,h:66,lean:10,curl:12,nod:18,tw:0,fU:10,fE:60,rU:30,rE:80,rT:58,rK:40}),
  K(3.6,CROUCH,{x:178,yaw:546,h:92,lean:26,tw:24}),
  K(3.72,GUARD,{x:166,yaw:540,h:128,lean:0,curl:12,nod:16,tw:10,fU:40,fE:90,rU:-10,rE:100,rT:92,rK:118,fT:6,fK:20}),
  K(3.85,GUARD,{x:150,yaw:540,h:140,lean:-34,curl:8,nod:-4,tw:-22,fU:34,fE:80,rU:-54,rE:34,rT:94,rK:4,fT:-4,fK:8}),
  K(3.98,GUARD,{x:142,yaw:540,h:136,lean:-20,curl:8,nod:4,tw:-20,fU:40,fE:86,rU:-30,rE:56,rT:86,rK:50,fT:4,fK:16}),
  K(4.16,GUARD,{x:120,yaw:540,h:122,lean:14}),
  K(4.4,GUARD,{x:116,yaw:540,h:130}),
  K(4.58,CROUCH,{x:110,yaw:540,h:104,lean:40,tw:-20,fU:-30,fE:70,rU:20,rE:90}),
  K(4.74,GUARD,{x:62,yaw:540,h:122,lean:32,tw:36,fU:60,fE:84,rU:-48,rE:76}),
  K(4.9,CROUCH,{x:-6,yaw:540,h:100,lean:28,tw:-30,fU:-50,fE:50,rU:-40,rE:50}),
  K(5.02,GUARD,{x:-54,yaw:540,h:150,lean:4,curl:6,nod:12,tw:0,fU:84,fE:60,rU:70,rE:70,fT:92,fK:100,rT:-20,rK:50}),
  K(5.18,GUARD,{x:-142,yaw:540,h:150,lean:-28,curl:12,nod:4,tw:26,fU:44,fE:70,rU:-70,rE:40,fT:90,fK:4,rT:74,rK:126}),
  K(5.38,GUARD,{x:-252,yaw:540,h:146,lean:-14,curl:12,nod:10,tw:14,fU:56,fE:56,rU:-40,rE:50,fT:72,fK:14,rT:40,rK:104}),
  K(5.56,CROUCH,{x:-326,yaw:540,h:104,lean:30,fU:20,fE:50,rU:-44,rE:30,fT:50,fK:66,rT:-10,rK:50}),
  K(5.7,CROUCH,{x:-352,yaw:548,h:78,lean:46,fU:16,fE:40,rU:-50,rE:40}),
  K(5.9,GUARD,{x:-352,yaw:626,h:112,lean:20,nod:6,tw:-10,fU:30,fE:80,rU:50,rE:104}),
  K(6.04,GUARD,{x:-338,yaw:690,h:122,lean:12,tw:-34,fU:44,fE:112,rU:20,rE:110}),
  K(6.17,GUARD,{x:-316,yaw:720,h:122,lean:20,tw:58,fU:98,fE:6,rU:10,rE:118}),
  K(6.3,GUARD,{x:-318,yaw:720,h:120,lean:2,tw:26,fU:80,fE:34,rU:22,rE:112}),
  K(6.4,GUARD,{x:-318,yaw:720,h:124,lean:-2,tw:16,fU:60,fE:58}),
  K(6.5,FOLD,{x:-338,yaw:720,h:118}),
  K(6.62,FOLD,{x:-352,yaw:720,h:116,lean:18,curl:18,nod:20,fE:86}),
  K(6.73,GUARD,{x:-362,yaw:720,h:124,lean:-14,curl:-14,nod:-48,tw:-26,fU:46,fE:50,rU:24,rE:62}),
  K(6.85,GUARD,{x:-374,yaw:720,h:120,lean:-2,curl:6,nod:4,tw:4,fU:34,fE:60,rU:16,rE:70}),
  K(6.97,GUARD,{x:-398,yaw:720,h:122,lean:-26,curl:-16,nod:-62,tw:30,fU:60,fE:24,rU:-36,rE:24}),
  K(7.16,GUARD,{x:-432,yaw:720,h:114,lean:-6,curl:12,nod:8,tw:-6,fU:18,fE:32,rU:-14,rE:26}),
  K(7.38,GUARD,{x:-446,yaw:720,h:122,lean:14,curl:20,nod:34,tw:8,fU:12,fE:34,rU:-4,rE:30}),
  K(7.62,GUARD,{x:-446,yaw:720,h:128,lean:2,curl:8,nod:0,tw:0,fU:46,fE:60,rU:26,rE:64}),
  K(END,GUARD,{x:-446,yaw:720})
], jumps:[[4.93,5.55,98]],
feet:{ f:[
  [0,.46,136],[.62,1.24,90,96],[1.36,1.42,80],[1.52,1.98,34],[2.1,2.2,30],"fk",[2.4,2.5,96],[2.66,3.62,158,146],
  [3.7,4.5,132,86],[4.64,4.74,14],[4.88,4.95,-56],"fk",[5.52,5.84,-384],[5.98,6.44,-262],[6.56,6.68,-292],[6.8,6.92,-320],
  [7.06,END,-394]
], r:[
  [0,.52,248],[.68,1.26,202,210],[1.4,1.62,196],[1.78,2.16,150],"fk",[2.32,2.42,222],[2.56,3.06,262],"fk",
  [3.5,3.66,238],"fk",[4.12,4.58,176],[4.74,4.84,-24],"fk",[5.56,5.78,-268],[5.92,6.42,-392],[6.54,6.9,-412],[7.04,7.16,-478],
  [7.26,END,-496]
]},
};

// limb: ff/rr = lead/rear fist, fk/rk = lead/rear foot. "miss" leaves the pose alone.
export const HITS = [
  {t:1.21,by:0,limb:"rh",on:"guard",power:.45,stop:.035},
  {t:1.55,by:1,limb:"rh",on:"belly",power:.65,stop:.05},
  {t:2.17,by:0,limb:"rh",on:"chin",power:.9,stop:.075},
  {t:3.85,by:1,limb:"rf",on:"chest",power:.95,stop:.075},
  {t:6.17,by:1,limb:"fh",on:"guard",power:.4,stop:.03},
  {t:6.41,by:0,limb:"rh",on:"belly",power:.6,stop:.035},
  {t:6.64,by:0,limb:"fh",on:"face",power:.6,stop:.035},
  {t:6.87,by:0,limb:"rh",on:"face",power:.8,stop:.055},
  {t:KO,by:0,limb:"rf",on:"face",power:1.35,stop:.13}
];
export const SWINGS = [.95,1.92,2.95,3.3,5.12,7.5]; // near misses, for the sound of air

// ---------------------------------------------------------------- sampling
// Monotone cubic (Fritsch-Carlson): velocity is continuous through every key
// and a held value stays perfectly still, so nothing pops and nothing drifts.
function monotone(ts,vs) {
  const n=ts.length, d=[], m=[];
  for(let i=0;i<n-1;i++)d.push((vs[i+1]-vs[i])/(ts[i+1]-ts[i]));
  m[0]=0;m[n-1]=0;
  for(let i=1;i<n-1;i++){
    if(d[i-1]*d[i]<=0){m[i]=0;continue;}
    const a=ts[i]-ts[i-1], b=ts[i+1]-ts[i], w1=2*b+a, w2=b+2*a;
    m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i]);
  }
  return t=>{
    if(t<=ts[0])return vs[0];
    if(t>=ts[n-1])return vs[n-1];
    let i=0;while(ts[i+1]<=t)i++;
    const h=ts[i+1]-ts[i], u=(t-ts[i])/h, v=u*u, w=v*u;
    return (2*w-3*v+1)*vs[i]+(w-2*v+u)*h*m[i]+(3*v-2*w)*vs[i+1]+(w-v)*h*m[i+1];
  };
}
const add=(p,q,k=1)=>[p[0]+q[0]*k,p[1]+q[1]*k,p[2]+q[2]*k];
const sub=(p,q)=>add(p,q,-1), mix=(p,q,u)=>p.map((v,i)=>lerp(v,q[i],u));
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2], len=p=>hypot(...p);

// Two bones from a to a target. F is where the fighter faces: a knee (side 1)
// always bends a quarter turn ahead of the leg, an elbow (side -1) behind it.
function bend(a,F,side,target,l1,l2) {
  let ax=sub(target,a), d=max(1e-3,len(ax));
  const u=ax.map(v=>v/d);
  d=clamp(d,abs(l1-l2)+6,l1+l2-.5);
  const along=(l1*l1-l2*l2+d*d)/(2*d), off=sqrt(max(0,l1*l1-along*along));
  let p=[-u[1]*F[0]*side,dot(u,F)*side,-u[1]*F[2]*side];p=add(p,u,-dot(p,u));
  const k=len(p);
  p=k>1e-3?p.map(v=>v/k):[0,0,0];
  return [add(add(a,u,along),p,off), add(a,u,d)];
}
function footing(list,s) {
  // -> {w: weight of ground contact, p:[x,y]}
  const rows=list.filter(r=>r!=="fk");
  const i=rows.findIndex(r=>s<=r[1]);
  const r=rows[i]??rows.at(-1);
  if(s>=r[0]){
    const u=(s-r[0])/(r[1]-r[0]);
    return {w:1,x:r[3]===undefined?r[2]:lerp(r[2],r[3],1-(1-u)**2.6),y:0};
  }
  const q=rows[i-1], from=q[3]??q[2], gap=r[0]-q[1], u=(s-q[1])/gap;
  if(list[list.indexOf(q)+1]==="fk"){
    const e=min(.1,gap*.42), out=1-smoothstep(0,e,s-q[1]), back=smoothstep(-e,0,s-r[0]);
    return out>back?{w:out,x:from,y:0}:{w:back,x:r[2],y:0};
  }
  return {w:1,x:lerp(from,r[2],smoothstep(0,1,u)),y:sin(PI*u)**1.2*(9+.13*abs(r[2]-from))};
}

function makeFighter(def) {
  const ts=def.keys.map(k=>k[0]);
  const tracks=CH.map(ch=>monotone(ts,def.keys.map(k=>k[1][ch])));
  const room=monotone(def.room.map(k=>k[0]),def.room.map(k=>k[1]));
  for(const list of Object.values(def.feet))list.forEach(r=>{if(r!=="fk"){r[2]+=room(r[0]);if(r[3]!==undefined)r[3]+=room(r[1]);}});
  const at=(ch,s)=>tracks[CH.indexOf(ch)](s-(lagOf[ch]||0));
  return s=>{
    const p={};CH.forEach(ch=>p[ch]=at(ch,s));
    p.x+=room(s);
    // Weight never fully stops: breathing and a small shift between the feet.
    p.curl+=1.5*sin(s*5.1+def.phase);p.h+=1.2*sin(s*5.1+def.phase+.6);
    p.fU+=2*sin(s*4.3+def.phase);p.rU+=2*sin(s*4.7+1+def.phase);
    let air=0;
    for(const [a,b,rise] of def.jumps)if(s>a&&s<b){
      const u=(s-a)/(b-a), g=4*u*(1-u);
      p.h=lerp(at("h",a),at("h",b),u)+rise*g;air=1;
    }
    // Shock through the body: a damped oscillation after each blow taken.
    for(const q of def.shocks){
      const d=s-q.t;if(d<=0||d>1)continue;
      const v=q.power*exp(-d*9)*sin(d*34);
      p.nod+=q.nod*v;p.curl+=q.curl*v;p.lean+=q.lean*v;p.fE+=22*v;p.rE-=18*v;
    }
    const f=footing(def.feet.f,s), r=footing(def.feet.r,s);
    // Sink the hips rather than let a planted foot lift or a leg over-stretch.
    if(!air)for(const q of [f,r])if(q.w>.5){
      const top=ANKLE+q.y+sqrt(max(0,(LEG*.992)**2-(p.x-q.x)**2));
      if(p.h>top)p.h=lerp(p.h,top,smoothstep(.5,1,q.w));
    }
    return solve(p,f,r);
  };
}
function solve(p,f,r) {
  const yaw=p.yaw*RAD, F=[cos(yaw),0,sin(yaw)], S=[-sin(yaw),0,cos(yaw)];
  const dir=(a,l)=>[F[0]*sin(a*RAD)*l,-cos(a*RAD)*l,F[2]*sin(a*RAD)*l];
  const up=(a,l)=>dir(180-a,l);
  const hip=[p.x,p.h,0], mid=add(hip,up(p.lean,SPINE)), neck=add(mid,up(p.lean+p.curl,SPINE));
  const head=add(neck,up(p.nod,NECK));
  const tw=p.tw*RAD, line=[S[0]*cos(tw)+F[0]*sin(tw),0,S[2]*cos(tw)+F[2]*sin(tw)];
  const J={hip,mid,neck,head,face:F};
  for(const [k,s] of [["f",1],["r",-1]]){
    const sh=add(add(neck,line,s*SHOULDER),up(p.lean+p.curl,-5));
    const el=add(sh,dir(p[k+"U"],UPPER_ARM)), ha=add(el,dir(p[k+"U"]+p[k+"E"],FOREARM));
    const hp=add(hip,line,s*HIP*.8);
    let kn=add(hp,dir(p[k+"T"],THIGH)), ft=add(kn,dir(p[k+"T"]-p[k+"K"],SHIN));
    const q=k==="f"?f:r;
    const goal=mix(ft,[q.x,ANKLE+q.y,hp[2]*1.2],q.w);
    goal[1]=max(goal[1],ANKLE);
    [kn,ft]=bend(hp,F,1,goal,THIGH,SHIN);
    kn[1]=max(kn[1],ANKLE);
    Object.assign(J,{[k+"s"]:sh,[k+"e"]:el,[k+"h"]:ha,[k+"p"]:hp,[k+"k"]:kn,[k+"f"]:ft});
  }
  for(const k of "fr")if(J[k+"h"][1]<8)[J[k+"e"],J[k+"h"]]=bend(J[k+"s"],F,-1,[J[k+"h"][0],8,J[k+"h"][2]],UPPER_ARM,FOREARM);
  return J;
}
// The exact point where a blow lands on the opponent's body.
function landing(J,on) {
  const back=J.face[0]<0?-1:1;
  if(on==="face")return add(J.head,[back*(HEAD_R+2),-3,0]);
  if(on==="chin")return add(J.head,[back*17,-HEAD_R+1,0]);
  if(on==="belly")return add(mix(J.mid,J.neck,.1),[back*15,0,0]);
  if(on==="chest")return add(mix(J.mid,J.neck,.55),[back*15,0,0]);
  return add(mix(J.fe,J.fh,.6),[back*13,0,0]);
}

// ---------------------------------------------------------------- the fall
// After the final kick the loser is a real 2D Verlet body: bones, joint
// limits, floor friction and the edge of the window.
const RP=["head","neck","mid","hip","fe","fh","re","rh","fk","ff","rk","rf"];
function ragdoll(before,now,from) {
  const P=RP.map(k=>[...now[k]]), Q=RP.map((k,i)=>{
    const v=[(now[k][0]-before[k][0])*.4,(now[k][1]-before[k][1])*.4];
    // The boot drives the head first; the rest of the body is dragged after it.
    const hit={head:[-1420,150],neck:[-1330,210],mid:[-1230,300],hip:[-1120,390],
      fk:[-930,520],rk:[-960,500],ff:[-700,560],rf:[-760,500]}[k]||[-960,300];
    return [P[i][0]-v[0]-hit[0]/HZ,P[i][1]-v[1]-hit[1]/HZ,P[i][2]];
  });
  const R=[HEAD_R,9,9,9,8,8,8,8,8,8,8,8], M=[1.1,1,1,.7,2,2.6,2,2.6,1.4,2,1.4,2];
  const ix=k=>RP.indexOf(k);
  const bones=[["head","neck",NECK],["neck","mid",SPINE],["mid","hip",SPINE],["neck","fe",UPPER_ARM],["fe","fh",FOREARM],
    ["neck","re",UPPER_ARM],["re","rh",FOREARM],["hip","fk",THIGH],["fk","ff",SHIN],["hip","rk",THIGH],["rk","rf",SHIN]]
    .map(([a,b,l])=>[ix(a),ix(b),l,l]);
  // Ranges stand in for joint limits: spine, neck, knees and elbows never fold shut.
  const limits=[["head","mid",74,NECK+SPINE],["neck","hip",90,2*SPINE],["head","hip",116,999],["hip","ff",62,LEG-3],["hip","rf",74,LEG-3],
    ["neck","fh",42,UPPER_ARM+FOREARM-2],["neck","rh",50,UPPER_ARM+FOREARM-2],["neck","fk",70,999],["neck","rk",64,999],
    ["head","fh",44,999],["head","rh",40,999]].map(([a,b,l,h])=>[ix(a),ix(b),l,h]);
  const frames=[];let wall=0;
  for(let n=0;n<=(END-from)*HZ;n++){
    frames.push(P.map(p=>[...p]));
    P.forEach((p,i)=>{
      const vx=(p[0]-Q[i][0])*.9992, vy=(p[1]-Q[i][1])*.9992;
      Q[i][0]=p[0];Q[i][1]=p[1];p[0]+=vx;p[1]+=vy-1650/HZ/HZ;p[2]*=.99;
    });
    for(let it=0;it<14;it++){
      for(const [a,b,lo,hi] of [...bones,...limits]){
        const dx=P[b][0]-P[a][0], dy=P[b][1]-P[a][1], d=hypot(dx,dy)||1;
        const want=clamp(d,lo,hi);if(want===d)continue;
        const k=(d-want)/d/(M[a]+M[b]);
        P[a][0]+=dx*k*M[a];P[a][1]+=dy*k*M[a];P[b][0]-=dx*k*M[b];P[b][1]-=dy*k*M[b];
      }
      // Knees may only bend forwards (the fighter faces right).
      for(const [h,k,f] of [["hip","fk","ff"],["hip","rk","rf"]].map(v=>v.map(ix))){
        const ax=P[f][0]-P[h][0], ay=P[f][1]-P[h][1], d=hypot(ax,ay)||1;
        const side=((P[k][0]-P[h][0])*-ay+(P[k][1]-P[h][1])*ax)/d;
        if(side<3){const e=(3-side)*.5;P[k][0]+=-ay/d*e;P[k][1]+=ax/d*e;}
      }
      P.forEach((p,i)=>{
        if(p[1]<R[i]){
          p[1]=R[i];
          const v=p[0]-Q[i][0];Q[i][0]=p[0]-v*.985;        // friction
          if(Q[i][1]>p[1])Q[i][1]=p[1]-(Q[i][1]-p[1])*.02;  // hardly any bounce
        }
        if(p[0]<WALL+R[i]){
          if(!wall)wall=from+n/HZ;
          p[0]=WALL+R[i];
          if(Q[i][0]>p[0])Q[i][0]=p[0]-(Q[i][0]-p[0])*.16;
        }
      });
    }
  }
  const rest=["fs","rs","fp","rp"].map(k=>sub(now[k],now[k[1]==="s"?"neck":"hip"]));
  return {wall,pose(s){
    const n=min(frames.length-1,(s-from)*HZ), i=n|0, j=min(i+1,frames.length-1), J={face:[1,0,0]};
    RP.forEach((k,m)=>J[k]=mix(frames[i][m],frames[j][m],n-i));
    const w=exp(-(s-from)*9);
    J.fs=add(J.neck,rest[0],w);J.rs=add(J.neck,rest[1],w);J.fp=add(J.hip,rest[2],w);J.rp=add(J.hip,rest[3],w);
    return J;
  }};
}

// ---------------------------------------------------------------- cloth
function ribbon(anchor,count,seg,seed) {
  const pts=Array.from({length:count},(_,i)=>{const a=anchor(0);return [a.p[0]-a.f*i*seg*.8,a.p[1]-i*seg*.5];});
  const old=pts.map(p=>[...p]), out=[];
  for(let n=-HZ;n<=END*HZ;n++){
    const s=max(0,n/HZ), a=anchor(s);
    if(n>=0)out.push(pts.map(p=>[...p]));
    for(let i=1;i<count;i++){
      const p=pts[i], q=old[i], vx=(p[0]-q[0])*.978, vy=(p[1]-q[1])*.978;
      q[0]=p[0];q[1]=p[1];
      const gust=sin(s*6.3-i*.55+seed)+.6*sin(s*11.7-i*.9+seed*2);
      p[0]+=vx-a.f*(360+90*gust)/HZ/HZ;p[1]+=vy+(-620+430*gust)/HZ/HZ;
    }
    pts[0]=[...a.p];
    for(let it=0;it<18;it++)for(let i=1;i<count;i++){
      const p=pts[i-1], q=pts[i], dx=q[0]-p[0], dy=q[1]-p[1], d=hypot(dx,dy)||1, k=(d-seg)/d;
      if(i===1){q[0]-=dx*k;q[1]-=dy*k;}
      else{p[0]+=dx*k/2;p[1]+=dy*k/2;q[0]-=dx*k/2;q[1]-=dy*k/2;}
      if(q[1]<5)q[1]=5;
    }
  }
  return s=>{
    const n=clamp(s*HZ,0,out.length-1), i=n|0, j=min(i+1,out.length-1);
    return out[i].map((p,k)=>[lerp(p[0],out[j][k][0],n-i),lerp(p[1],out[j][k][1],n-i)]);
  };
}

// ---------------------------------------------------------------- film clock
function buildClock(duration,wall) {
  const N=960, table=new Float64Array(duration*N+2);
  const stops=[...HITS,{t:wall,stop:.045}].sort((a,b)=>a.t-b.t);
  let s=.2, next=0, held=9, hold=0;
  for(let n=0;n<table.length;n++){
    table[n]=s;
    if(next<stops.length&&s>=stops[next].t){held=0;hold=stops[next++].stop;}
    // The body freezes for a moment, then time eases back in.
    const freeze=held<hold?.05:lerp(.05,1,smoothstep(0,.05,held-hold));
    const slow=1-.62*smoothstep(7.36,7.46,s)*(1-smoothstep(KO+.02,KO+.13,s));
    s+=1.07*min(freeze,slow)/N;held+=1/N;
  }
  return {
    story:t=>{const n=clamp(t*N,0,table.length-2), i=n|0;return lerp(table[i],table[i+1],n-i);},
    film:s=>{let lo=0,hi=table.length-1;while(hi-lo>1){const m=(lo+hi)>>1;table[m]<s?lo=m:hi=m;}return hi/N;}
  };
}

export function buildFight(duration) {
  A.phase=0;B.phase=2.1;
  const shock=(who,on)=>({
    face:{nod:-46,curl:-14,lean:-6},chin:{nod:-40,curl:-16,lean:-8},belly:{nod:26,curl:16,lean:6},
    chest:{nod:30,curl:18,lean:4},guard:{nod:10,curl:8,lean:-5}
  })[on];
  for(const d of [A,B])d.shocks=HITS.filter(h=>[A,B][1-h.by]===d&&h.t<KO).map(h=>({t:h.t,power:h.power,...shock(d,h.on)}));
  const raw=[makeFighter(A),makeFighter(B)];
  const hits=HITS.map(h=>({...h,point:landing(raw[1-h.by](h.t),h.on),dir:h.by===0?(raw[0](h.t).face[0]<0?-1:1):(raw[1](h.t).face[0]<0?-1:1)}));
  // Steer the striking limb so that it truly touches the opponent, following
  // the body for a moment as the blow drives through.
  const struck=raw.map((fn,i)=>s=>{
    const J=fn(s);
    for(const h of hits){
      if(h.by!==i)continue;
      const d=s-h.t;if(d<-.085||d>.13)continue;
      const w=d<0?smoothstep(-.085,-.004,d):1-smoothstep(.025,.13,d);
      const side=h.limb[0], kick=h.limb[1]==="f";
      const [root,hinge,end]=kick?["p","k","f"]:["s","e","h"];
      const goal=d>0&&h.t<KO?landing(raw[1-i](s),h.on):h.point;
      const target=mix(J[side+end],[goal[0]-h.dir*6,goal[1],J[side+root][2]*.4],w);
      const [m,e]=bend(J[side+root],J.face,kick?1:-1,target,kick?THIGH:UPPER_ARM,kick?SHIN:FOREARM);
      J[side+hinge]=m;J[side+end]=e;
    }
    return J;
  });
  const doll=ragdoll(struck[1](KO-1/HZ),struck[1](KO),KO);
  const pose=[struck[0],s=>s<KO?struck[1](s):doll.pose(s)];
  const cache=[new Map(),new Map()];
  const sample=(i,s)=>{
    const key=Math.round(s*1e5);
    if(!cache[i].has(key)){if(cache[i].size>400)cache[i].clear();cache[i].set(key,pose[i](s));}
    return cache[i].get(key);
  };
  const scarf=[0,1].map(k=>ribbon(s=>{const J=pose[0](s);return {p:J.neck,f:J.face[0]};},k?13:15,k?9.5:11,k*1.7));
  const band=[0,1].map(k=>ribbon(s=>{
    const J=pose[1](s), f=J.face[0], u=sub(J.head,J.neck).map(v=>v/NECK);
    return {p:[J.head[0]-u[1]*f*(HEAD_R-2)+u[0]*8,J.head[1]+u[0]*f*(HEAD_R-2)+u[1]*8],f};
  },k?9:10,k?8:9.5,3+k*2.1));
  const clock=buildClock(duration,doll.wall);
  // Dust wherever a foot lands or skids.
  const dust=[];
  [A,B].forEach((d,who)=>["f","r"].forEach(k=>d.feet[k].forEach((r,i)=>{
    if(r==="fk"||r[0]<=0||(who===1&&r[0]>KO))return;
    const landed=d.feet[k][i-1]==="fk", slide=r[3]===undefined?0:abs(r[3]-r[2]);
    dust.push({t:r[0],x:r[2],n:landed?7:2,size:landed?1:.5});
    if(slide>60)for(let j=1;j<16;j++){const u=j/22;dust.push({t:r[0]+u*(r[1]-r[0]),x:lerp(r[2],r[3],1-(1-u)**2.6),n:3,size:1.1*(1-u)+.3});}
  })));
  for(let j=0;j<9;j++)dust.push({t:5.16+j*.045,x:-60+j*17,n:3,size:.9});
  dust.push({t:doll.wall+.42,x:WALL+70,n:12,size:1.5});
  return {hits,sample,scarf,band,clock,dust,wall:doll.wall};
}
