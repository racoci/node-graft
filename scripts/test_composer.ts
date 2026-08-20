import { composeWGSL, resolveRelativePath } from '../src/utils/composer';
import { VFSNode } from '../src/utils/vfs';

// Mock nodes database to simulate VFS environment
const mockNodes: VFSNode[] = [
  {
    path: 'src',
    type: 'folder',
    updatedAt: Date.now()
  },
  {
    path: 'src/libs',
    type: 'folder',
    updatedAt: Date.now()
  },
  {
    path: 'src/libs/math.wgsl',
    type: 'file',
    content: `fn add(a: f32, b: f32) -> f32 { return a + b; }`,
    updatedAt: Date.now()
  },
  {
    path: 'src/libs/noise.wgsl',
    type: 'file',
    content: `@import "./math.wgsl";\nfn noise(p: vec3f) -> f32 { return add(p.x, p.y); }`,
    updatedAt: Date.now()
  },
  {
    path: 'src/main.wgsl',
    type: 'file',
    content: `/**\n * @trait Size [0.0, 1.0, 0.5]\n */\n@import "./libs/noise.wgsl";\nfn main() { let val = noise(vec3f(1.0)); }`,
    updatedAt: Date.now()
  },
  // Circular import mock pair
  {
    path: 'src/circA.wgsl',
    type: 'file',
    content: `@import "./circB.wgsl";\nfn circA() {}`,
    updatedAt: Date.now()
  },
  {
    path: 'src/circB.wgsl',
    type: 'file',
    content: `@import "./circA.wgsl";\nfn circB() {}`,
    updatedAt: Date.now()
  }
];

let failed = false;

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ [FAIL] ${message}`);
    failed = true;
  } else {
    console.log(`✅ [PASS] ${message}`);
  }
}

console.log('🚀 Running WGSL Module Composition Resolver Test Suite...\n');

// 1. Test relative path resolution
console.log('--- Test 1: Relative Path Resolution ---');
assert(
  resolveRelativePath('src/main.wgsl', './libs/noise.wgsl') === 'src/libs/noise.wgsl',
  'Resolve same-level child directory'
);
assert(
  resolveRelativePath('src/libs/noise.wgsl', './math.wgsl') === 'src/libs/math.wgsl',
  'Resolve same-level sibling file'
);
assert(
  resolveRelativePath('src/libs/noise.wgsl', '../main.wgsl') === 'src/main.wgsl',
  'Resolve parent folder level file'
);

// 2. Test successful composition and topological sorting
console.log('\n--- Test 2: Topological Sorting & Composition ---');
const composeResult = composeWGSL('src/main.wgsl', mockNodes);
assert(composeResult.success === true, 'Composition should succeed');
if (composeResult.success) {
  assert(composeResult.importedPaths.includes('src/libs/noise.wgsl'), 'Imports noise library');
  assert(composeResult.importedPaths.includes('src/libs/math.wgsl'), 'Imports math library (transitive dependency)');
  assert(composeResult.traits.some(t => t.name === 'Size'), 'Parses trait Size from entry file');

  // Verify that math library is positioned BEFORE noise library, which is BEFORE main.wgsl
  const mathIndex = composeResult.combinedCode.indexOf('fn add(');
  const noiseIndex = composeResult.combinedCode.indexOf('fn noise(');
  const mainIndex = composeResult.combinedCode.indexOf('fn main(');

  assert(mathIndex !== -1 && noiseIndex !== -1 && mainIndex !== -1, 'All codes exist in combined stream');
  assert(mathIndex < noiseIndex, 'Math library is compiled BEFORE Noise library');
  assert(noiseIndex < mainIndex, 'Noise library is compiled BEFORE entry script');
}

// 3. Test Circular Dependency Safeguard
console.log('\n--- Test 3: Circular Dependency Safeguard ---');
const circResult = composeWGSL('src/circA.wgsl', mockNodes);
assert(circResult.success === false, 'Circular import composition should fail');
assert(
  circResult.error !== undefined && circResult.error.includes('Circular dependency detected'),
  'Returns descriptive circular reference error'
);

// 4. Test Missing File Handling
console.log('\n--- Test 4: Missing File Handling ---');
const missingNode: VFSNode = {
  path: 'src/broken.wgsl',
  type: 'file',
  content: `@import "./ghost.wgsl";`,
  updatedAt: Date.now()
};
const brokenNodes = [...mockNodes, missingNode];
const brokenResult = composeWGSL('src/broken.wgsl', brokenNodes);
assert(brokenResult.success === false, 'Broken import composition should fail');
assert(
  brokenResult.error !== undefined && brokenResult.error.includes('Imported file not found or empty'),
  'Returns missing file reference error'
);

console.log('\n--- Test Finished ---');
if (failed) {
  console.error('\n❌ Some tests failed.');
  process.exit(1);
} else {
  console.log('\n🎉 All tests passed successfully with 100% compliance!');
  process.exit(0);
}
