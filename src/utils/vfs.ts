import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'NodeGraftVFS_v1';
const STORE_NAME = 'nodes';

export interface VFSNode {
  path: string; // unique, e.g. "src/main.wgsl" or "src/libs/noise.wgsl"
  type: 'file' | 'folder';
  content?: string;
  sha?: string;
  isDirty?: boolean;
  updatedAt: number;
}

export async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'path' });
      }
    },
  });
}

export async function loadAllNodesFromDB(): Promise<VFSNode[]> {
  try {
    const db = await getDB();
    const nodes = await db.getAll(STORE_NAME);
    if (nodes && nodes.length > 0) {
      return nodes as VFSNode[];
    }
  } catch (err) {
    console.error('Failed to load nodes from IndexedDB, falling back to memory', err);
  }
  return [];
}

export async function saveNodeToDB(node: VFSNode): Promise<void> {
  try {
    const db = await getDB();
    await db.put(STORE_NAME, node);
  } catch (err) {
    console.error(`Failed to save node ${node.path} to IndexedDB`, err);
  }
}

export async function deleteNodeFromDB(path: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(STORE_NAME, path);
  } catch (err) {
    console.error(`Failed to delete node ${path} from IndexedDB`, err);
  }
}

export async function saveAllNodesToDB(nodes: VFSNode[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    await store.clear();
    for (const node of nodes) {
      await store.put(node);
    }
    await tx.done;
  } catch (err) {
    console.error('Failed to batch save nodes to IndexedDB', err);
  }
}

export async function clearDB(): Promise<void> {
  try {
    const db = await getDB();
    await db.clear(STORE_NAME);
  } catch (err) {
    console.error('Failed to clear IndexedDB', err);
  }
}

// Prepopulate default files for modular shader exploration
export const DEFAULT_VFS_NODES: VFSNode[] = [
  {
    path: 'src',
    type: 'folder',
    updatedAt: Date.now(),
  },
  {
    path: 'src/libs',
    type: 'folder',
    updatedAt: Date.now(),
  },
  {
    path: 'src/libs/math.wgsl',
    type: 'file',
    content: `/**
 * @name Math Library
 * @description Standard matrix transformations, rotation modifiers, and helper utilities for procedural Raymarching.
 */

fn rotateX(p: vec3f, angle: f32) -> vec3f {
  let s = sin(angle);
  let c = cos(angle);
  return vec3f(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

fn rotateY(p: vec3f, angle: f32) -> vec3f {
  let s = sin(angle);
  let c = cos(angle);
  return vec3f(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}

fn rotateZ(p: vec3f, angle: f32) -> vec3f {
  let s = sin(angle);
  let c = cos(angle);
  return vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
}

fn opUnion(d1: f32, d2: f32) -> f32 {
  return min(d1, d2);
}

fn opIntersection(d1: f32, d2: f32) -> f32 {
  return max(d1, d2);
}

fn opDifference(d1: f32, d2: f32) -> f32 {
  return max(d1, -d2);
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/libs/noise.wgsl',
    type: 'file',
    content: `/**
 * @name Noise Library
 * @description High frequency noise generators, sine-modulated noise fields, and fractals.
 */

fn gyroidNoise(p: vec3f, complexity: f32) -> f32 {
  let q = p * complexity;
  return sin(q.x) * sin(q.y) * sin(q.z) * 0.12;
}

fn sineNoiseField(p: vec3f, scale: f32) -> f32 {
  return sin(p.x * scale) * cos(p.y * scale) * sin(p.z * scale);
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/gyroid_core.wgsl',
    type: 'file',
    content: `/**
 * @name Gyroid Reactor Core
 * @version 1.0.4
 * @scion ReactorGraft
 * @trait Size [0.3, 1.2, 0.75]
 * @trait Complexity [1.0, 10.0, 4.0]
 * @trait Twist [-5.0, 5.0, 1.5]
 * @trait Hollow [0.0, 1.0, 0.0]
 * @trait Texture [0.0, 3.0, 3.0]
 * @trait Wireframe [0.0, 1.0, 0.0]
 */

@import "./libs/math.wgsl";
@import "./libs/noise.wgsl";

struct Trait {
  size: f32,
  complexity: f32,
  twist: f32,
  hollow: f32,
  texture: f32,
  wireframe: f32,
}

fn sdf(p: vec3f, t: Trait) -> f32 {
  // Rotate using modular math library
  let q = rotateY(p, t.twist * 0.8);
  
  var d = length(q) - t.size;
  
  // High-frequency noise using imported noise library
  let noise = gyroidNoise(q, t.complexity);
  d += noise;
  
  if (t.hollow > 0.5) {
    d = abs(d) - 0.04;
  }
  return d;
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/threaded_bolt.wgsl',
    type: 'file',
    content: `/**
 * @name Threaded Mechanical Bolt
 * @version 1.1.0
 * @scion JointGraft
 * @trait Size [0.3, 1.2, 0.8]
 * @trait Complexity [1.0, 20.0, 8.0]
 * @trait Twist [-5.0, 5.0, 2.0]
 * @trait Hollow [0.0, 1.0, 0.0]
 * @trait Texture [0.0, 3.0, 1.0]
 * @trait Wireframe [0.0, 1.0, 0.0]
 */

@import "./libs/math.wgsl";

struct Trait {
  size: f32,
  complexity: f32,
  twist: f32,
  hollow: f32,
  texture: f32,
  wireframe: f32,
}

fn sdf(p: vec3f, t: Trait) -> f32 {
  let radius = t.size * 0.4;
  let d_cyl = length(p.xz) - radius;
  let thread = sin(p.y * t.complexity + atan2(p.z, p.x) * t.twist) * 0.04;
  var d = d_cyl + thread;
  
  let head = max(max(abs(p.x) - t.size*0.6, abs(p.z) - t.size*0.6), abs(p.y - 0.75) - 0.15);
  if (t.hollow > 0.5) {
    return min(d, head);
  }
  return d;
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/industrial_gear.wgsl',
    type: 'file',
    content: `/**
 * @name Industrial Spur Gear
 * @version 1.2.0
 * @scion GearGraft
 * @trait Size [0.3, 1.2, 0.85]
 * @trait Complexity [4.0, 16.0, 10.0]
 * @trait Twist [-5.0, 5.0, 1.5]
 * @trait Hollow [0.0, 1.0, 1.0]
 * @trait Texture [0.0, 3.0, 0.0]
 * @trait Wireframe [0.0, 1.0, 0.0]
 */

@import "./libs/math.wgsl";

struct Trait {
  size: f32,
  complexity: f32,
  twist: f32,
  hollow: f32,
  texture: f32,
  wireframe: f32,
}

fn sdf(p: vec3f, t: Trait) -> f32 {
  let theta = atan2(p.z, p.x);
  let tooth = sin(theta * t.complexity) * 0.08 * t.twist;
  let radius = t.size * 0.65 + tooth;
  let d_cyl = length(p.xz) - radius;
  
  let d_gear = max(d_cyl, abs(p.y) - 0.18);
  if (t.hollow > 0.5) {
    let d_hole = length(p.xz) - t.size * 0.22;
    return max(d_gear, -d_hole);
  }
  return d_gear;
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/organic_root.wgsl',
    type: 'file',
    content: `/**
 * @name Organic Root Knot
 * @version 2.0.1
 * @scion RootGraft
 * @trait Size [0.3, 1.2, 0.7]
 * @trait Complexity [1.0, 12.0, 6.0]
 * @trait Twist [-5.0, 5.0, 3.0]
 * @trait Hollow [0.0, 1.0, 0.0]
 * @trait Texture [0.0, 3.0, 3.0]
 * @trait Wireframe [0.0, 1.0, 0.0]
 */

@import "./libs/math.wgsl";

struct Trait {
  size: f32,
  complexity: f32,
  twist: f32,
  hollow: f32,
  texture: f32,
  wireframe: f32,
}

fn sdf(p: vec3f, t: Trait) -> f32 {
  let theta = atan2(p.z, p.x);
  let wave = sin(theta * t.complexity + p.y * t.twist) * 0.07;
  let r_maj = t.size * 0.55;
  
  var d = length(vec2f(length(p.xz) - r_maj, p.y)) - (t.size * 0.22 + wave);
  if (t.hollow > 0.5) {
    d = abs(d) - 0.03;
  }
  return d;
}
`,
    updatedAt: Date.now(),
  },
  {
    path: 'src/scifi_crate.wgsl',
    type: 'file',
    content: `/**
 * @name Modular Sci-Fi Crate
 * @version 1.0.1
 * @scion StructureGraft
 * @trait Size [0.3, 1.2, 0.8]
 * @trait Complexity [2.0, 10.0, 5.0]
 * @trait Twist [-5.0, 5.0, 1.0]
 * @trait Hollow [0.0, 1.0, 0.0]
 * @trait Texture [0.0, 3.0, 2.0]
 * @trait Wireframe [0.0, 1.0, 0.0]
 */

@import "./libs/math.wgsl";

struct Trait {
  size: f32,
  complexity: f32,
  twist: f32,
  hollow: f32,
  texture: f32,
  wireframe: f32,
}

fn sdf(p: vec3f, t: Trait) -> f32 {
  let d_box = max(max(abs(p.x) - t.size * 0.55, abs(p.y) - t.size * 0.55), abs(p.z) - t.size * 0.55) - (0.05 * t.twist);
  let groove = sin(p.x * t.complexity) * sin(p.y * t.complexity) * sin(p.z * t.complexity);
  
  var d = d_box + max(0.0, groove) * 0.015;
  if (t.hollow > 0.5) {
    d = abs(d) - 0.03;
  }
  return d;
}
`,
    updatedAt: Date.now(),
  }
];
