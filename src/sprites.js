// Small hand-drawn pictures: road shields, flags and people.
import { hex } from './screen.js';

export const OUTLINE = hex('#1a1426');

// '.' clear, 'o' outline, others index the colours passed when drawing
export const ART = {
  interstate: ['.ooo.ooo.', 'orrrorrro', 'orrrrrrro', 'owwwwwwwo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', '.obbbbbo.', '..obbbo..', '...ooo...'],
  flag: ['og...', 'oggg.', 'oGGGG', 'oGG..', 'o....', 'o....'],
};

// Waiting and walking passengers. h hair, s skin, c coat, p trousers, k shoes, b bag
export const PERSON = {
  wave: [['..hhh..s.', '..sss..s.', '..sss.cc.', '.cccccc..', 'c.ccc....', 's.ccc....', '..ppp.bbb', '..p.p.bbb', '..k.k.bbb'],
    ['..hhh....', '..sss...s', '..sss..cs', '.ccccccc.', 'c.ccc....', 's.ccc....', '..ppp.bbb', '..p.p.bbb', '..k.k.bbb']],
  walk: [['..hhh..', '..sss..', '..sss..', '.ccccc.', '.ccccc.', '.sccc.s', '..ppp..', '.pp.pp.', '.k...k.'],
    ['..hhh..', '..sss..', '..sss..', '.ccccc.', '.ccccc.', '.sccc.s', '..ppp..', '..ppp..', '..k.k..']],
};
export const PEOPLE = [['#5a3420', '#f2c49a', '#e8503c', '#2c3870'], ['#1c1820', '#8a5a3c', '#f8d438', '#4a3a6a'], ['#d8a848', '#f6d2b0', '#48b0e8', '#5a4a40'],
  ['#b8b4b0', '#e8b890', '#4cb05c', '#3a3a48'], ['#2a1a18', '#c08858', '#e878b0', '#e8e4dc'], ['#a03c20', '#f4cca8', '#f2efdc', '#a8202c']]
  .map(([h, s, c, p]) => ({ h: hex(h), s: hex(s), c: hex(c), p: hex(p), k: hex('#1a1426'), b: hex('#96603a') }));
