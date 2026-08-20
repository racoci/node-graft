import { VFSNode } from './vfs';

export interface ComposerResult {
  success: boolean;
  combinedCode: string;
  error?: string;
  importedPaths: string[];
  traits: { name: string; min: number; max: number; value: number; type: 'slider' | 'toggle' }[];
}

/**
 * Resolves relative path like "../libs/math.wgsl" based on a base path "src/gyroid_core.wgsl".
 */
export function resolveRelativePath(basePath: string, relativePath: string): string {
  // Normalize the relative path (remove leading './' or clean up)
  const baseDirParts = basePath.split('/');
  baseDirParts.pop(); // remove file name, keeping directories

  const relParts = relativePath.split('/');
  for (const part of relParts) {
    if (part === '.' || part === '') {
      continue;
    } else if (part === '..') {
      baseDirParts.pop();
    } else {
      baseDirParts.push(part);
    }
  }
  return baseDirParts.join('/');
}

/**
 * Recursively parses imports and performs topological sorting.
 * Excludes already included files (header-guard behavior).
 * Raises descriptive errors on circular dependency or missing files.
 */
export function composeWGSL(
  entryPath: string,
  allNodes: VFSNode[]
): ComposerResult {
  const nodeMap = new Map<string, VFSNode>();
  allNodes.forEach((node) => {
    nodeMap.set(node.path, node);
  });

  const entryNode = nodeMap.get(entryPath);
  if (!entryNode || entryNode.type !== 'file') {
    return {
      success: false,
      combinedCode: '',
      error: `Entry file not found: "${entryPath}"`,
      importedPaths: [],
      traits: [],
    };
  }

  const importedPaths: string[] = [];
  const emittedPaths: string[] = []; // for topological ordering

  // Track active recursion stack for cycle detection
  const recursionStack = new Set<string>();

  // Store parsed traits to prevent duplicates and merge logically
  const traitsMap = new Map<string, { name: string; min: number; max: number; value: number; type: 'slider' | 'toggle' }>();

  // Regular expression to catch: @import "./path.wgsl"; or #import "../libs/math.wgsl"
  const importRegex = /(?:@import|#import)\s+["']([^"']+)["']\s*;?/g;

  function traverse(currentPath: string): { code: string; error?: string } {
    if (recursionStack.has(currentPath)) {
      const pathChain = Array.from(recursionStack).concat(currentPath).join(' -> ');
      return { code: '', error: `Circular dependency detected: ${pathChain}` };
    }

    if (emittedPaths.includes(currentPath)) {
      // Already processed and emitted
      return { code: '' };
    }

    const node = nodeMap.get(currentPath);
    if (!node || node.type !== 'file' || !node.content) {
      return { code: '', error: `Imported file not found or empty: "${currentPath}"` };
    }

    recursionStack.add(currentPath);

    // Parse imports in the current file
    const content = node.content;
    const localImports: string[] = [];
    let match;
    importRegex.lastIndex = 0; // reset regex state
    while ((match = importRegex.exec(content)) !== null) {
      const relPath = match[1];
      const resolvedPath = resolveRelativePath(currentPath, relPath);
      localImports.push(resolvedPath);
    }

    // Traverse dependencies first (Topological order)
    const dependencyBuffer: string[] = [];
    for (const depPath of localImports) {
      if (!importedPaths.includes(depPath)) {
        importedPaths.push(depPath);
      }
      const depResult = traverse(depPath);
      if (depResult.error) {
        return { code: '', error: depResult.error };
      }
      if (depResult.code) {
        dependencyBuffer.push(depResult.code);
      }
    }

    // Parse traits from current file frontmatter to merge them logically
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.includes('@trait')) {
        const matchTrait = trimmed.match(
          /@trait\s+(\w+)\s+\[([\d.-]+),\s*([\d.-]+),\s*([\d.-]+)\]/
        );
        if (matchTrait) {
          const [_, name, minStr, maxStr, defStr] = matchTrait;
          const min = parseFloat(minStr);
          const max = parseFloat(maxStr);
          const value = parseFloat(defStr);
          const type = min === 0 && max === 1 && (value === 0 || value === 1) ? 'toggle' : 'slider';
          
          // Overwrite/merge: standard trait definitions inside libraries or the main file
          traitsMap.set(name, { name, min, max, value, type });
        }
      }
    }

    recursionStack.delete(currentPath);
    emittedPaths.push(currentPath);

    // Strip out the raw @import lines from the emitted code so WebGPU compiles successfully
    const strippedContent = content.replace(importRegex, `// import was expanded from "${currentPath}"`);

    const finalFileSection = `
// ==========================================
// FILE: ${currentPath}
// ==========================================
${strippedContent}
`;

    const combinedFileCode = dependencyBuffer.join('\n') + finalFileSection;
    return { code: combinedFileCode };
  }

  const result = traverse(entryPath);
  if (result.error) {
    return {
      success: false,
      combinedCode: '',
      error: result.error,
      importedPaths: [],
      traits: [],
    };
  }

  return {
    success: true,
    combinedCode: result.code,
    importedPaths,
    traits: Array.from(traitsMap.values()),
  };
}
