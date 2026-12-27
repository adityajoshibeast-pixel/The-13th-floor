import { doorHole, winHole, type Hole, type Kit, type Mat } from './Kit';
import * as P from './Props';
import { deadDoor, liftFront, LIFT_HOLE, wainscot } from './shared';
interface Skin { carpet: Mat; upper: Mat; dado: Mat; rail: Mat; ceil: Mat; door: Mat; frame: Mat; lamp: string; li: number; old: boolean }
const SK: Record<string, Skin> = {
  present: { carpet: 'carpet_blue', upper: 'wallpaper_stripe|#dcd9cf', dado: 'paint|#d8d2c4', rail: 'paint|#d8d2c4', ceil: 'plaster|#f0ede6', door: 'paint|#3f5a63', frame: 'paint|#d8d2c4', lamp: '#ffdcb0', li: 3.9, old: false },
  altered: { carpet: 'carpet_blue|#c3cdd0', upper: 'wallpaper_stripe|#d5dccd', dado: 'paint|#bfc2b4', rail: 'paint|#bfc2b4', ceil: 'plaster_old|#e6e6da', door: 'paint|#43574f', frame: 'paint|#bfc2b4', lamp: '#dcebcf', li: 2.9, old: false },
  open: { carpet: 'carpet_blue', upper: 'wallpaper_stripe|#dcd9cf', dado: 'paint|#d8d2c4', rail: 'paint|#d8d2c4', ceil: 'plaster|#f0ede6', door: 'paint|#3f5a63', frame: 'paint|#d8d2c4', lamp: '#ffdcb0', li: 3.9, old: false },
  y1983: { carpet: 'carpet_brown', upper: 'wallpaper_geo', dado: 'wood|#c79a6c', rail: 'wood_dark', ceil: 'plaster|#eadfc4', door: 'wood_dark', frame: 'wood_dark', lamp: '#ffbf78', li: 4.0, old: true },
  unstable: { carpet: 'carpet_blue|#9fb0ba', upper: 'wallpaper_damask|#d5dbcf', dado: 'paint|#aeb4aa', rail: 'paint|#aeb4aa', ceil: 'plaster_old|#d9d8cc', door: 'paint|#4d4f58', frame: 'paint|#aeb4aa', lamp: '#d8e4ff', li: 3.4, old: false },
};
/** residential corridor used for Floor 12 and for every version of Floor 13. Lift landing z 0..3, corridor z 3..5.2, x -16..16 */
export function residentialCorridor(k: Kit, floor: '12' | '13'): void {
  const v = k.v, s = SK[v] ?? SK.present, H = 2.7, X = 16; k.bp.surface = 'carpet'; k.bp.texels = 17;
  const hidden = floor === '12' && v !== 'open'; const nums = v === 'altered' ? { a: '1301', b: '1302', c: '1204', d: '1304', e: '1350', g: '1240', h: '1207' } : v === 'y1983' ? { a: '1301', b: '1302', c: '1303', d: '1304', e: '1305', g: '1307', h: '1308' } : { a: '1201', b: '1202', c: '1203', d: '1204', e: '1205', g: '1207', h: '1208' };
  const S: Hole[] = [-9.5, -6.5, 6.5, 9.5].map(x => doorHole(x)), Nw: Hole[] = [doorHole(-9.5), ...(hidden ? [] : [doorHole(-6.5)])], Ne: Hole[] = [6.5, 9.5].map(x => doorHole(x));
  // shell
  k.slabY(s.carpet, 0, -X, X, 3, 5.2, 1); k.slabY(s.carpet, 0, -2.2, 2.2, 0, 3, 1); k.slabY(s.ceil, H, -X, X, 3, 5.2, -1); k.slabY(s.ceil, H, -2.2, 2.2, 0, 3, -1);
  k.wallX(s.upper, 5.2, -X, X, 0, H, -1, S); k.wallX(s.upper, 3, -X, -2.2, 0, H, 1, Nw); k.wallX(s.upper, 3, 2.2, X, 0, H, 1, Ne); k.wallZ(s.upper, -2.2, 0, 3, 0, H, 1); k.wallZ(s.upper, 2.2, 0, 3, 0, H, -1); k.wallX(s.upper, 0, -2.2, 2.2, 0, H, 1, [LIFT_HOLE]);
  k.wallZ(s.upper, -X, 3, 5.2, 0, H, 1, [winHole(4.1, 1.1, 0.8, 2.2)]); k.wallZ(s.upper, X, 3, 5.2, 0, H, -1, [doorHole(4.1)]); k.bounds(-X, X, 3, 5.2, 0, H); k.bounds(-2.2, 2.2, 0, 3, 0, H);
  const dh = s.old ? 0.95 : 0.9; wainscot(k, 'x', 5.2, -X, X, -1, dh, s.dado, S); wainscot(k, 'x', 3, -X, -2.2, 1, dh, s.dado, Nw); wainscot(k, 'x', 3, 2.2, X, 1, dh, s.dado, Ne); wainscot(k, 'z', -2.2, 0, 3, 1, dh, s.dado); wainscot(k, 'z', 2.2, 0, 3, -1, dh, s.dado); wainscot(k, 'x', 0, -2.2, 2.2, 1, dh, s.dado, [LIFT_HOLE]); wainscot(k, 'z', X, 3, 5.2, -1, dh, s.dado, [doorHole(4.1)]);
  const cor = (w: number, d: number, x: number, z: number): void => { k.box(s.rail, w, 0.06, d, x, H - 0.06, z, { r: 0.012, t: 0.35 }); }; cor(X * 2, 0.09, 0, 5.155); cor(X - 2.2, 0.09, -(X + 2.2) / 2, 3.045); cor(X - 2.2, 0.09, (X + 2.2) / 2, 3.045); cor(0.09, 3, -2.155, 1.5); cor(0.09, 3, 2.155, 1.5); cor(4.4, 0.09, 0, 0.045);
  liftFront(k, s.old ? 'old' : 'floor', floor); k.sign('floorplate', 0.42, 0.42, 1.52, 1.62, 0.006, 0, { text: floor, sub: 'FLOOR', ppm: 520 });
  if (v === 'altered') k.sign('stain', 0.5, 0.7, -1.4, 1.7, 0.005, 0, { ppm: 200, alpha: true });
  // doors
  const dead = (id: string, x: number, z: number, f: 1 | -1, n: string): void => deadDoor(k, id, x, z + (f > 0 ? -0.05 : 0.05), f, n, s.door, s.frame);
  dead('1201', -9.5, 5.2, -1, nums.a); if (floor === '12') { k.door({ id: 'd1202', x: -6.5, z: 5.3, axis: 'x', a: k.bp.id, b: 'link', lock: 'sealed', number: nums.b, tint: s.door, swing: 1 }); } else dead('1202', -6.5, 5.2, -1, nums.b);
  dead('1205', -9.5, 3, 1, nums.e); dead('1208', 9.5, 3, 1, nums.h);
  if (floor === '12') { k.door({ id: 'd1203', x: 6.5, z: 5.3, axis: 'x', a: 'corridor12', b: 'apt1203', number: nums.c, tint: s.door, lock: 'story' }); k.door({ id: 'd1204', x: 9.5, z: 5.3, axis: 'x', a: 'corridor12', b: 'apt1204', number: nums.d, tint: s.door, lock: 'key' }); dead('1207', 6.5, 3, 1, nums.g); if (!hidden) k.door({ id: 'd1206', x: -6.5, z: 2.9, axis: 'x', a: 'corridor12', b: 'apt1206', number: '1206', tint: 'wood_dark', swing: -1 }); }
  else { dead('1203', 6.5, 5.2, -1, nums.c); k.door({ id: 'd1304', x: 9.5, z: 5.3, axis: 'x', a: 'corridor13', b: 'alt1204', number: nums.d, tint: s.door, lock: v === 'altered' ? '' : 'sealed' }); if (v === 'y1983') k.door({ id: 'd1307', x: 6.5, z: 2.9, axis: 'x', a: 'corridor13', b: 'apt1207', number: nums.g, tint: s.door, swing: -1 }); else dead('1207', 6.5, 3, 1, nums.g); }
  k.door({ id: floor === '12' ? 'dStairs12' : 'dStairs13', x: X + 0.1, z: 4.1, axis: 'z', a: k.bp.id, b: 'stairs', style: 'metal', tint: 'metal|#5b6f72', lock: 'story', label: 'STAIRS', swing: -1, fixed: true /* into the corridor; the landing behind it is narrow */ }); P.doorFrame(k, X + 0.1, 4.1, 'z', 0.88, 2.05, s.frame); for (const [x, z] of floor === '12' ? [[-6.5, 5.3], [6.5, 5.3], [9.5, 5.3], ...(hidden ? [] : [[-6.5, 2.9]])] : [[9.5, 5.3], ...(v === 'y1983' ? [[6.5, 2.9]] : [])]) P.doorFrame(k, x, z, 'x', 0.88, 2.05, s.frame);
  k.at(X - 0.04, 2.5, 4.1, -Math.PI / 2, () => P.exitSign(k)); k.sign('stairs', 0.2, 0.2, X - 0.012, 1.6, 3.4, -Math.PI / 2, { ppm: 500 });
  // lights
  const Ls = [-14, -10.5, -7, -3.5, 3.5, 7, 10.5, 14]; for (const x of Ls) k.at(x, H, 4.1, 0, () => P.domeLight(k, s.lamp, s.li, 0, s.old ? 0.15 : 0.17, 1.9)); k.at(0, H, 1.6, 0, () => P.domeLight(k, s.lamp, s.li * 1.15, 0, 0.21, 1.9)); k.at(0, H, 4.1, 0, () => P.domeLight(k, s.lamp, s.li, 0, 0.17, 1.9));
  for (const x of [-12.4, -8, -3.6, 3.6, 8, 12.4]) k.at(x, 1.78, 5.2, Math.PI, () => P.sconce(k, s.lamp, 1.5, 0, s.old ? 'old' : 'modern'));
  // dressing
  const art = v === 'altered' ? 'harbour_b' : v === 'y1983' ? 'building83' : v === 'unstable' ? 'harbour_c' : 'harbour_a'; k.at(0, 1.62, 5.194, Math.PI, () => P.painting(k, art, 1.5, 0.9, s.old ? 'wood_dark' : 'brass', 0.07)); k.use('painting12', 'Look at', 'the painting', 0, 1.62, 5.16, 1.6, 1.0, 0.08);
  k.at(0, 0, 4.98, Math.PI, () => { P.table(k, 1.25, 0.34, 0.8, s.old ? 'wood_dark' : 'wood', { leg: 0.04 }); k.at(v === 'altered' ? 0.42 : -0.38, 0.8, 0, 0, () => P.vase(k, s.old ? '#a8672f' : '#7d8f8a')); k.at(0.3, 0.8, 0.02, 0.2, () => { if (v !== 'altered') P.bookStack(k, 2); }); });
  k.at(-2.02, 0, 1.6, Math.PI / 2, () => P.radiator(k, 1.1)); k.at(2.03, 0.12, 2.5, -Math.PI / 2, () => P.extinguisher(k)); if (!s.old) k.at(2.19, 1.62, 1.35, -Math.PI / 2, () => P.noticeBoard(k, 0.8, 0.55, 4)); k.use('notice12', 'Read', 'the notices', 2.14, 1.35, 1.35, 0.1, 0.6, 0.85);
  P.windowUnit(k, -X, 4.1, Math.PI / 2, 1.1, 0.8, 2.2, { curtain: s.old ? 'fabric|#8d5a2e' : 'fabric|#6b7a86', bars: 2 }); k.at(-14.6, 0, 4.9, Math.PI, () => P.plant(k, 1.15, s.old ? '#a7672f' : '#8a8f8c', 24)); k.light('rect', -X + 0.12, 1.5, 4.1, '#5f7fae', 0.5, { n: [1, 0, 0], w: 1, h: 1.2 });
  if (v === 'altered') { k.dyn('odd_chair', -4.2, 0, 4.7, 2.5, () => P.chair(k, 'wood_dark', 'fabric|#6b6f62', false)); k.solid(-4.2, 4.7, 0.42, 0.42, 0, 0.9); }
  if (v === 'y1983') { k.at(-13.2, 0, 3.25, 0, () => { P.stool(k, 'wood_dark'); }); k.at(12.9, 0, 3.25, 0, () => P.table(k, 0.5, 0.36, 0.7, 'wood_dark')); k.at(12.9, 0.7, 3.25, 0, () => P.telephone(k, true, '#6d2f22')); k.use('phone13', 'Lift', 'the receiver', 12.9, 0.78, 3.25, 0.3, 0.2, 0.3); }
  if (floor === '12') { for (const [i, x] of [-2.6, -9.6, -15.7].entries()) { k.cyl('brass', 0.022, 0.022, 0.006, x, 0.0, 3.35, { seg: 14 }); k.use('stud' + i, 'Measure from', 'the survey stud', x, 0.06, 3.35, 0.3, 0.2, 0.3, { when: 'has.laser && !puzzle.P09', hold: 0.8 }); } if (hidden) k.use('wall1206', 'Press on', 'the wallpaper', -6.5, 1.2, 3.04, 1.1, 1.9, 0.1, { when: 'p09.located && !puzzle.P09', hold: 1.4 }); }
  k.mark(floor === '12' ? 'floor12' : 'floor13', 0, 1.3, 0, 5); k.mark(floor === '12' ? 'corridor12_east' : 'corridor13_east', 1.5, 4.1, 12, 4.1); k.mark(floor === '12' ? 'corridor12_west' : 'corridor13_west', -2.5, 4.1, -12, 4.1);
  k.bp.env = [0, 1.5, 4.1]; k.bp.dust.push({ x0: -12, x1: 12, z0: 3.2, z1: 5, y0: 0.4, y1: 2.4 });
}
export { SK };
