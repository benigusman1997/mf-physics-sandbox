// CRUMBLEWORKS — configuration: world size, physics constants, the parts
// catalogue and the visual palette. One job: constants only, no logic.
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 640;
export const STEP = 1 / 60;
export const GRAVITY = 980; // px per second squared
export const AIR_DRAG = 0.999;
export const SOLVER_ITERATIONS = 10;
export const MAX_PARTS = 90;

// A part the player can place. cost is charged against the contract budget.
// kind: 'beam' | 'box' | 'ball' | 'wheel' | 'motor' | 'spring' | 'rope'
//       | 'barrel' | 'balloon' | 'anchor'
export const PARTS = [
  { id: 'beam-wood', name: 'Wood Beam', key: '1', cost: 20, kind: 'beam', material: 'wood', desc: 'Drag to set length + angle' },
  { id: 'beam-steel', name: 'Steel Beam', key: '2', cost: 45, kind: 'beam', material: 'steel', desc: 'Drag to set length + angle' },
  { id: 'box', name: 'Stone Box', key: '3', cost: 30, kind: 'box', material: 'stone', desc: 'Click to drop a crate' },
  { id: 'ball', name: 'Iron Ball', key: '4', cost: 15, kind: 'ball', material: 'iron', desc: 'Click to drop a heavy ball' },
  { id: 'wheel', name: 'Wheel', key: '5', cost: 35, kind: 'wheel', material: 'rubber', desc: 'Click to drop a rolling wheel' },
  { id: 'motor', name: 'Motor Wheel', key: '6', cost: 60, kind: 'motor', material: 'motor', desc: 'Drives itself to the right' },
  { id: 'spring', name: 'Spring', key: '7', cost: 25, kind: 'spring', material: 'spring', desc: 'Drag between two points' },
  { id: 'rope', name: 'Rope', key: '8', cost: 15, kind: 'rope', material: 'rope', desc: 'Drag to hang things' },
  { id: 'barrel', name: 'Powder Barrel', key: '9', cost: 50, kind: 'barrel', material: 'powder', desc: 'Click to place, click again to boom' },
  { id: 'balloon', name: 'Balloon', key: '0', cost: 20, kind: 'balloon', material: 'balloon', desc: 'Lifts what it is tied to' },
  { id: 'anchor', name: 'Anchor Pin', key: 'A', cost: 10, kind: 'anchor', material: 'anchor', desc: 'A fixed point in the sky' },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

// Warm dusk palette: the whole game is lit like a late afternoon build yard.
export const PALETTE = {
  skyTop: '#241a4d',
  skyMid: '#7a3b6e',
  skyLow: '#ff9a5c',
  sun: '#ffd9a0',
  hillFar: '#4a2f5e',
  hillNear: '#33244a',
  groundTop: '#7d9b4a',
  groundDirt: '#5d4126',
  groundDeep: '#3e2a17',
  wood: '#a9713d',
  woodDark: '#7d4f27',
  steel: '#9aa7b5',
  steelDark: '#5d6b7a',
  stone: '#8d8578',
  stoneDark: '#5f584d',
  iron: '#3c4654',
  rubber: '#22242a',
  powder: '#c0392b',
  balloon: '#e74c3c',
  rope: '#c9a86a',
  spring: '#e8c33c',
  cream: '#fff3d6',
  ink: '#1c1426',
};
