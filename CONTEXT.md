# Project Context & Developer Handover: NodeGraft (Standalone Workspace)

This document serves as an exhaustive technical handbook and architectural context registry for any AI developer or engineer inheriting this codebase. It provides 100% of the required context to understand, debug, maintain, and extend this application without prior orientation.

---

## 1. Project Overview & Nodal Architecture

**NodeGraft** is an interactive visual programming interface and Directed Acyclic Graph (DAG) router designed for compiling and parameterizing procedural 3D geometries (SDFs - Signed Distance Fields).

The application combines a visual node-routing canvas (built on HTML5 and SVG) with a simulated WebGL/WGSL 3D raymarching viewport, letting users stitch together independent generator grafts (e.g. Mechanical, Organic, Joint, or Energetics modules) and fine-tune their numerical parameters (traits) dynamically.

### Standalone Portfolio Integration
This repository is compiled into static production assets served via **GitHub Pages** (deployed to the `gh-pages` branch on the `main` branch). It is designed to run in complete isolation and is optimized to be embedded in external portfolios or blogs using a sandboxed `<iframe>`:

```html
<iframe src="https://racoci.github.io/node-graft/?lang=pt" />
```

---

## 2. Core Logical Architecture & State Engine

The entire application state is unified within `src/components/NodeGraftViewer.tsx`. The key mathematical and logical structures driving the workspace include:

### A. Node & Connection Representation
Nodes and connection graphs are modeled inside React states using strict TypeScript interfaces:

*   **Node Object:**
    ```typescript
    interface GraftNode {
      id: string;          // Unique identifier
      name: string;        // Readable display name
      x: number;           // Absolute X coordinate on the zoomable canvas
      y: number;           // Absolute Y coordinate on the zoomable canvas
      type: "generator" | "modifier" | "composite";
      inputs: string[];    // Inlet trait sockets
      outputs: string[];   // Outlet trait sockets
      traits: Record<string, number>; // Dynamic numeric configurations
    }
    ```
*   **Connection Edge:**
    ```typescript
    interface Connection {
      id: string;
      fromId: string;      // Source node ID
      fromPort: string;    // Source outlet port name
      toId: string;        // Destination node ID
      toPort: string;      // Destination inlet port name
    }
    ```

### B. Interactive Cubic Bezier Connector Engine
Connections between ports are drawn dynamically using SVG paths. To achieve a smooth, natural curve, the system calculates the coordinates of the source and target ports in canvas space and renders a **Cubic Bezier curve** (`d="M x1 y1 C ..."`):

```
(fromX, fromY)
     o-------------------------------------+  <- Start Anchor
                                           |
                                           | (Control Point 1: fromX + offset, fromY)
                                           |
                                           | (Control Point 2: toX - offset, toY)
                                           v
                                           o (toX, toY) <- Target Socket
```

The Bezier path equation is evaluated inline during render:
$$\text{Path} = \text{`M } x_1 \text{ } y_1 \text{ C } (x_1 + \delta) \text{ } y_1 \text{, } (x_2 - \delta) \text{ } y_2 \text{, } x_2 \text{ } y_2\text{`}$$
Where $\delta$ represents the horizontal curvature offset (computed as $\max(\text{abs}(x_2 - x_1) \cdot 0.5, 50)$) to prevent clipping or extreme angles.

### C. 3D Raymarching SDF Viewport Simulation
When a node is selected, the **Viewport Panel** compiles and runs a CPU-side 3D raymarching renderer. It evaluates the selected node's `wgsl` SDF (Signed Distance Field) function mathematically on the CPU, generating a live 3D visual preview of the geometry (complete with shading, wireframe options, and material depth) using high-fidelity vector calculations!

---

## 3. Handover Guide: How to Maintain & Extend

### Standard Development Workflow
1.  **Run Dev Server:** `npm run dev` to start the local Vite development loop.
2.  **Add a New Module Template to the Library:**
    *   Locate `PROPS_LIBRARY` at the top of `src/components/NodeGraftViewer.tsx`.
    *   Append a new `PropItem` object specifying the `id`, `name`, `tags`, `defaultTraits`, localized descriptions, and the corresponding `wgsl` SDF shader code.
    *   The node library panel and the compiler will automatically pick up the new module and make it graftable!
3.  **Run Build Verification:** `npm run build`. This compiles TypeScript and runs Vite production optimizations.

### Common Debugging Traps
*   **Port Coordinate Alignment:** Port coordinates are estimated based on relative positions of nodes inside the DOM wrapper. If node widths or port layouts are changed in CSS, the connection lines might drift. Ensure absolute padding alignments are preserved.
*   **Touch Gesture Conflict:** Panning and dragging require active event interception (`e.stopPropagation()` and `e.preventDefault()`). When adding clickable controls inside nodes, ensure they set `onTouchStart` and `onMouseDown` to intercept bubbling, preventing the canvas from dragging instead.

---

## 4. CI/CD Deployment Pipeline

The automated GitHub Actions pipeline is configured in `.github/workflows/deploy.yml`.
On every push to the **`main`** branch:
1.  Sets up a secure, sandboxed Linux workspace.
2.  Installs dependencies cleanly (`npm ci`).
3.  Runs strict type-checking and builds static web assets (`npm run build`).
4.  Deploys the static webpage from the `/dist` directory to the **`gh-pages`** branch, hosting the node-routing workspace immediately on your GitHub Pages!

---
*Created with love and node systems. Ready for future iterations. No further context required.*
