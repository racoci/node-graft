# Implementation Plan - Add Monaco WGSL Source Editor

## Introduction & Architectural Risk Assessment
*   **Costs:** Using Monaco Editor increases bundle size by approximately 1.5MB - 3.0MB (lazy-loaded dynamically from CDN via `@monaco-editor/react`, which mitigates initial load time but relies on external CDN availability).
*   **Architectural Risks:**
    1.  *CDN Dependency:* `@monaco-editor/react` uses unpkg or cdnjs by default. In air-gapped or network-restricted environments, the editor may fail to load.
    2.  *React 19 Remount Bug:* FlexLayout panels unmount/remount components during layout structural shifts, causing potential `InstantiationService has been disposed` errors if the underlying editor references are not disposed properly.
    3.  *Typing Performance:* Re-rendering the parent React tree on every single keystroke in Monaco could cause input lag.
*   **Future Mitigation Strategy (Task 3.1):** We will implement robust error boundary handling and configure Monaco with an option to fallback to a standard textarea if CDN load fails. We will also utilize debounce techniques if performance issues arise in downstream SDF re-evaluations.

---

## Phase 1: Planning and Risk Analysis
- [x] Task: Conduct planning-phase recursive risk and mitigation analysis.
  - *Verification:* Execute recursive risk analyzer skill or document the risk analysis trees 6 levels deep.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/risk_analysis.md`

## Phase 2: Implementation of Monaco Editor
- [x] Task: Integrate `@monaco-editor/react` component into `NodeGraftViewer.tsx`.
  - *Verification:* Replace the old textarea with `<Editor>` in the `editor` case of `renderWidget`. Ensure standard properties: `language="wgsl"`, `theme="vs-dark"`, `value={code}`, and `onChange={(val) => { if (val !== undefined) { setCode(val); setIsFlattened(false); } }}`.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/editor_integration.md`
- [x] Task: Configure Monaco options for layout flexibility, accessibility, and visual aesthetic.
  - *Verification:* Set options: `minimap: { enabled: false }`, `fontSize: 12`, `fontFamily: "monospace"`, `lineNumbers: "on"`, `automaticLayout: true`, `scrollBeyondLastLine: false`, `cursorBlinking: "smooth"`.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/editor_options.md`

## Phase 3: Mitigation & Robustness Tasks (Debt Mitigation)
- [x] Task: Support fallback to native `<textarea>` if Monaco CDN loading fails or times out.
  - *Verification:* Handle Monaco loading state or use an error boundary / `loading` fallback that renders a beautiful loader, ensuring robust recovery.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/fallback_handling.md`

## Phase 4: Verification and Compilation
- [x] Task: Run type checks and build verification.
  - *Verification:* Run `npm run build` and verify that both TSC compilation and Vite bundler complete successfully with 0 errors.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/build_report.md`
- [x] Task: Phase Verification & Checkpoint (Refer to workflow.md)
  - *Verification:* Verify visually and logically that all tests pass and layout changes render as expected.
  - *Documentation:* `conductor/tracks/add_monaco_editor_20261112/docs/checkpoint.md`
