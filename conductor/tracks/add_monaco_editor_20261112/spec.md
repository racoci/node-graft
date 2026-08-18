# Specification - Add Monaco WGSL Source Editor

## Overview
This specification defines the migration of the plain HTML `<textarea>` based WGSL source code editor to a high-fidelity visual editor using the Monaco Editor via the `@monaco-editor/react` library. This change will provide full syntax highlighting, automatic indentation, brace/bracket matching, code folding, and auto-suggestions/completions for WebGPU Shading Language (WGSL).

## Functional Requirements
1. **Interactive WGSL Code Editing:** The user should be able to edit WGSL source code with standard IDE features (syntax highlighting, brace matching, auto-suggestions, and auto-closing brackets).
2. **Dynamic Frontmatter Extraction:** When the user types or modifies traits in the frontmatter (`@trait ...` block), the main state engine must continue to parse and update the traits in real-time.
3. **Smooth Reconnect / Avoid React 19 Crash:** The component must handle React 19's remounting of panels (such as when dragging FlexLayout splitters or switching tabs) gracefully, without triggering the `InstantiationService has been disposed` error.
4. **Theme Integration:** The Monaco editor theme must be configured to `vs-dark` and blend seamlessly with the workspace's dark theme (`#09090b` / `zinc-950`).
5. **Flexible Resizing:** The editor must auto-resize (re-layout) whenever its parent pane's width or height changes. This is critical because users drag FlexLayout panel splitters dynamically.

## Non-Functional Requirements
- **No Build Warnings or Errors:** The project must build cleanly with `npm run build` (TypeScript compilation + Vite bundler).
- **Responsive Layout:** The editor should fill 100% of the vertical space inside the "editor" pane layout.

## Acceptance Criteria
- [ ] Replacing raw `<textarea>` with Monaco `<Editor>` component in `NodeGraftViewer.tsx`.
- [ ] Monaco option `automaticLayout: true` is configured to enable auto-resizing.
- [ ] Editor is styled with the appropriate background colors to match the dark canvas style.
- [ ] Modifying code in Monaco updates the `code` and `traits` states identically to the original textarea, triggering the hot-reload / raymarching SDF viewport rebuild.
- [ ] Clean build via `npm run build`.
