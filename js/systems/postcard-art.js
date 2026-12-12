// Original illustrated scenes. The little campus, ferries and trams echo the
// world models. Geometry is assembled only for a requested card, never per frame.
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const move = (x, y, art, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const ring = (x, y, r, colour) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#${colour}"/>`;
const box = (x, y, w, h, fill, radius = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="#${fill}"/>`;
const row = (n, dx, item) => repeat(n, i => move(i * dx, 0, item));
const tree = '<path d="M-6 0l2-65h8L7 0" fill="#885240"/>' + ring(0,-77,40,'178570') +
  ring(-16,-78,32,'38a668') + ring(5,-99,25,'73c76b') + ring(-16,-100,13,'b0da61');
const palm = '<path d="M0 2Q-16-61 0-146" fill="none" stroke="#875b42" stroke-width="9"/>' +
  repeat(6, i => `<path transform="translate(0 -140) rotate(${i * 58})" fill="#${i % 2 ? '098268' : '3bab66'}" d="M0 0Q36-32 66 3Q31-8 0 8Z"/>`);
const cloud = '<path fill="#fff" opacity=".74" d="M0 0q4-20 31-16q23-46 62-8q37-5 41 24Z"/>';
const city = repeat(13, i => {
  const h = 45 + i * 53 % 89;
  return move(i * 39 - 8, 235 - h,
    box(0,0,38,h, i % 2 ? '5897ac' : '86b4bf') + box(29,0,9,h,'4b829c') +
    repeat(Math.floor(h / 15), j => move(5, 5 + j * 14, row(3, 8, box(0,0,5,7, j % 3 ? 'b5dce5' : 'ffe6a8')))));
});
const water = box(0,224,480,96,'108ba4') + '<path fill="#3ac6c3" d="M0 241l480-12v13L0 286ZM0 320l480-72v17L270 320Z"/>' +
  repeat(27, i => box(i * 67 % 466, 227 + i * 37 % 90, 10 + i % 4 * 7, 2.5, 'b1efdf', 2));
const ground = box(0,238,480,82,'e6c79f') + '<path d="M0 245h480M0 283h480M123 238L37 320m160-82-39 82m124-82 45 82m50-82 78 82" stroke="#cbad8b" stroke-width="3" fill="none"/>';
const campus = () => {
  const bell = '<path d="M0 0v-38" stroke="#34375a" stroke-linecap="round" stroke-width="12"/><path d="M-27 27C-12 12-21-8 0-8S13 13 27 27Z" fill="#ed9b1b"/><path d="M-17 24L-5-5L4-6L0 24Z" fill="#ffe883"/><ellipse cy="27" rx="27" ry="6" fill="#8f4921"/>' + ring(0,29,5,'ffcc39');
  return ground + box(37,65,406,183,'fff6d7') +
    repeat(4, i => move(48, 76 + i * 40, row(14,28,box(0,0,23,28,'5198be')+box(0,0,23,5,'266790')))) +
    '<path d="M169 42q71-21 142 0v134q-71 24-142 0Z" fill="#3276a7"/><path d="M181 40h43v147h-43zm54 0h29v147h-29z" fill="#6cb9d6"/>' +
    repeat(4, i => `<path d="M169 ${44+i*40}q71 20 142 0" stroke="#dbf4fc" fill="none" stroke-width="5"/>`) +
    box(0,198,480,54,'be674c') + box(0,195,480,8,'fff6d7') +
    move(57,234,tree,1.3) + move(422,226,tree,1.25) +
    box(174,174,132,81,'173855') + move(180,182,row(15,8,box(0,0,3,71,'87a2b1'))) +
    '<path fill="#2653a1" d="M0 272h193l35 48H0Z"/>' + move(47,262,bell) + move(109,276,bell,.87) + move(154,266,bell,.68);
};
const fruit = () => {
  const crate = (x,y,skin,light) => move(x,y,box(0,0,144,80,'89483b') +
    repeat(8, i => move(19 + i%4*35, Math.floor(i/4)*29,
      ring(0,0,19,skin) + ring(-4,-5,13,light) + '<path d="M0-15Q-20-13-17-26Q-4-27 0-15" fill="#268761"/>')) +
    move(0,40,box(0,0,144,14,'e59c54')+box(0,17,144,17,'c8763e')+box(5,0,10,38,'ffcc7b')+box(125,0,10,38,'ffcc7b')));
  return ground + box(25,55,430,187,'613833') + box(46,64,376,137,'965838') +
    row(12,40, '<path d="M0 0h40v60q-20 24-40 0Z" fill="#ed4a3c"/><path d="M20 0h20v60q-10 14-20 8Z" fill="#fff3c9"/>') +
    move(85,70,row(3,155,'<path d="M0 0v30" stroke="#513325" stroke-width="4"/><circle cy="49" r="18" fill="#ffdf73"/><path d="M-35 48Q0-17 35 48Z" fill="#dc3f30"/>')) +
    crate(88,163,'d94747','ff7861') + crate(238,163,'9bb944','dfe272') +
    crate(4,236,'fa7a23','ffbd32') + crate(166,236,'b1c837','e1ea63') + crate(326,236,'cc2c63','fd6082');
};
const park = () => {
  const bird = '<path d="M-9 10v60m17-58L-9 35l23 11" fill="none" stroke="#b94955" stroke-width="5"/><ellipse rx="34" ry="19" fill="#fc8680"/><path d="M-32 0Q-3-32 18 3Q-3 22-32 0" fill="#ffac99"/><path d="M24 0C49-29-13-45 24-66" fill="none" stroke="#ff9e95" stroke-width="11" stroke-linecap="round"/>' +
    ring(25,-66,11,'ffafa0') + ring(26,-68,2.5,'442d3f') + '<path d="M33-67q18 3 9 17l-12-10Z" fill="#402743"/>';
  return repeat(7, i => move(i*79,226,tree,.9 + i%3*.23)) + water +
    move(103,202,bird,1.12) + move(233,177,bird,.93) + move(335,199,bird,1.27) +
    repeat(10,i=>ring(i*53,328,17+i%4*5,i%2?'198678':'66bf6c'));
};
const clock = () => water + ground + move(100,280,palm,1.16) + move(387,267,palm,.92) +
  box(186,251,108,25,'ffedd0') + box(201,86,78,171,'c25539') + box(260,86,19,171,'943f35') +
  box(194,82,92,10,'ffe0b1') + box(210,49,60,34,'b75b3e') + move(218,52,row(3,17,box(0,0,10,30,'fff1ce',3))) +
  '<path d="M207 51Q240 0 273 51Z" fill="#fff3cb"/><path d="M240 34V7" stroke="#694c35" stroke-width="3"/>' +
  box(195,172,90,9,'f9dfa8') + box(226,197,27,50,'ffe1b7',10) + box(232,203,15,44,'294959',7) +
  ring(240,132,32,'fff4d2') + ring(240,132,28,'193450') +
  repeat(12, i=>`<path d="M240 107v5" stroke="#fff" stroke-width="2" transform="rotate(${30*i} 240 132)"/>`) +
  '<path d="M224 121l16 11 15-16" stroke="#ffeab5" stroke-width="4" fill="none"/>';
const ferry = () => water + box(211,68,44,60,'ffc434') + box(209,64,48,13,'162e44') +
  '<path d="M54 203h372l-36 49H87Z" fill="#123e44"/><path d="M54 203h372l-20 25H69Z" fill="#08704e"/>' +
  box(73,111,337,97,'ffeed2',9) + repeat(2,i=>move(81,120+i*45,row(13,25,box(0,0,21,30,'1d6271',2)+box(0,0,21,7,'123e56')))) +
  box(60,106,361,9,'fafbf2',4) + box(67,152,348,9,'0c765b') + move(110,178,row(3,130,ring(0,0,12,'ff613b')+ring(0,0,7,'ffecc9'))) +
  '<path d="M42 244q50 17 119 10t96-4q122 9 180-9" stroke="#d9fff2" stroke-width="7" fill="none"/>';
const junk = () => {
  const sail = '<path d="M0 0V-184" stroke="#662e2e" stroke-width="6"/><path d="M0-173Q69-136 85-39L-39-35Q-27-122 0-173" fill="#dd3627"/><path d="M0-173Q19-118 22-36L-39-35Q-27-122 0-173" fill="#ff633b"/><path d="M-12-141l51 7m-65 26 86 8m-92 22 106 6m-112 19 120 1" stroke="#8d2825" stroke-width="4"/>';
  return water + move(120,217,sail,.75) + move(224,222,sail,1.15) + move(341,216,sail,.68) +
    box(106,191,243,33,'9f4f30') + move(124,196,row(9,25,box(0,0,16,18,'ffca64'))) +
    '<path d="M44 199Q226 240 432 185L366 254H115Z" fill="#542e30"/><path d="M60 210Q251 249 417 198" stroke="#f29b48" stroke-width="8" fill="none"/>';
};
const tram = () => box(0,219,480,101,'66707d') +
  '<path d="M142 320L212 216M343 320L273 216" stroke="#ddd2b5" stroke-width="9"/><path d="M0 13l480 9M228 93l104-75" stroke="#293b4f" stroke-width="5"/>' +
  move(58,244,tree,1.4) + move(419,238,tree,1.21) +
  box(168,248,147,30,'213445',9) + box(153,54,177,213,'06624d',14) +
  box(153,62,177,91,'108767',9) + box(143,50,197,12,'fff4d4',6) +
  box(154,148,175,7,'ffe59c') + box(153,229,177,5,'fce19b') +
  move(166,85,row(3,51,box(0,0,45,49,'aadcef',4)+box(0,0,45,10,'5292a8'))) +
  move(167,164,row(2,77,box(0,0,71,51,'b3dae8',3)+box(0,0,71,11,'347a88'))) +
  box(212,63,56,15,'17333e',5) + ring(240,244,17,'194651') + ring(240,244,11,'ffe781');
const wheel = () => water + ground + '<path d="M165 283l75-145 75 145" stroke="#fff5db" stroke-width="14" fill="none"/>' +
  '<circle cx="240" cy="143" r="120" stroke="#fff9da" stroke-width="8" fill="none"/>' +
  repeat(20,i=>`<g transform="rotate(${18*i} 240 143)"><path d="M240 143L221 26M240 143L259 26" stroke="#fffbea" stroke-width="2"/><g transform="rotate(${-18*i} 240 23)">${box(228,16,24,20,'e54042',7)+box(231,20,18,8,'592e4b',3)}</g></g>`) +
  ring(240,143,20,'fff6da') + ring(240,143,13,'ffd48d');
const bank = () => ground +
  '<path d="M206 61V7m25 56V10" stroke="#f4f8ff" stroke-width="5"/><path d="M162 261V80l70-53v68l50 33v46l42 24v63Z" fill="#154d81"/><path d="M162 261V80l70-53v234Z" fill="#4d97c4"/><path d="M232 95l50 33v46l-50 26Z" fill="#3573a8"/><path d="M162 261V80l70-53v68l50 33v46l42 24v63M162 80l70 46-70 49 70 52 50-53-50-48 50 2m-120 133 70-85 92 85M232 62v199" stroke="#fff7df" stroke-width="6" fill="none"/>' +
  move(94,275,tree,.89) + move(374,274,tree,1.2);

const scenes = { dgjs: campus, fruit, park, clock, ferry, junk, tram, wheel, bank };
export function postcardArt(id) {
  const dusk = ['junk', 'wheel', 'bank'].includes(id);
  const sky = dusk ? ['584fad', 'fc8b73', 'ffd787'] : ['319ddf', '92dbfa', 'fff3cc'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320">
    <defs><linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#${sky[0]}"/><stop offset=".5" stop-color="#${sky[1]}"/>
      <stop offset="1" stop-color="#${sky[2]}"/></linearGradient></defs>
    <rect width="480" height="320" fill="url(#sky)"/>
    ${ring(388,76,39,'ffea9c') + move(-21,83,cloud) + move(316,61,cloud,.7)}
    <path d="M0 151L92 112 170 156 283 96 351 139 480 90V247H0Z" fill="#388592"/>
    <g opacity=".82">${city}</g>${scenes[id]()}
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
