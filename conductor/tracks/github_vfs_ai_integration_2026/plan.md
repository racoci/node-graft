# Implementation Plan - GitHub Sync, VFS, WGSL Composition, and AI Assistant

## Introduction & Architectural Risk Assessment
*   **Costs:** 
    1.  *Bundle Size:* Adding Octokit (`@octokit/rest`) and LLM SDKs (or standard fetch-based REST clients) increases the app bundle size by ~150KB. This will be mitigated by dynamically lazy-loading these libraries only when needed.
    2.  *API Rates:* High volumes of GitHub API queries during tree generation/file fetching could trigger rate-limiting, and LLM requests carry direct financial token usage costs for the user.
*   **Architectural Risks:**
    1.  *Client-Side Security (XSS):* If an attacker injects a malicious script (XSS) into the static page, they could steal the user's GitHub Personal Access Token (PAT) and AI API keys stored in local browser state.
    2.  *Divergent Repository State (Merge Conflicts):* Users editing files on the GitHub web interface or another machine can cause local VFS state to diverge from the remote head, requiring a clean merge conflict UI.
    3.  *VFS Scale & Performance:* Translating a nested tree of virtual files into Git Data blobs and a unified commit tree via the low-level Git Data API is non-trivial and could cause React UI lag or browser crashes on large repos.
*   **Future Mitigation Strategy (Task 5.3):** Ensure keys are optionally kept in transient memory only, configure CSP headers where possible, implement strict sanitization for all markdown and chat nodes, and utilize an atomic low-level Git Commit workflow to minimize API request overhead.

---

## Phase 1: Planning, Architecture and Security Analysis
- [x] Task: Conduct planning-phase recursive risk and mitigation analysis.
  - *Verification:* Execute the recursive risk analyzer to generate detailed risk mitigation trees 6 levels deep.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/risk_analysis.md` (or inline in `risk_analysis.md`)

## Phase 2: Core Virtual File System (VFS) & Local Storage
- [x] Task: Design the core VFS data models, schemas, and IndexedDB persistence engine.
  - *Verification:* Write vitest/jest unit tests verifying that creating, deleting, and renaming folders and files updates the in-memory state and successfully writes/reads back from IndexedDB.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/vfs_architecture.md`
- [x] Task: Implement the File Tree Sidebar Navigation component.
  - *Verification:* Verify visually that nested folder paths render correctly as collapsible folders, double-clicking files opens them in Monaco Editor, and right-clicking displays a menu of file operations (create, delete, rename).
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/file_tree_ui.md`

## Phase 3: WGSL Composition & Module Resolution Preprocessor
- [x] Task: Build the topological dependency sorter and relative path resolver.
  - *Verification:* Run a dedicated test script `npm run test:composer` with mock files containing `@import` statements to verify recursive path resolution, circular import detection, and correct output ordering.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/wgsl_composition_resolver.md`
- [ ] Task: Integrate Composer into the Raymarching Engine.
  - *Verification:* Verify that editing an imported library file automatically triggers the composer preprocessor, bundles the source, parses merged traits, and hot-reloads the 3D raymarching canvas.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/composer_integration.md`

## Phase 4: Static GitHub Authenticator & Bi-directional Sync
- [ ] Task: Implement the Static Authenticator with secure token input and persistence.
  - *Verification:* Verify that entering a GitHub PAT and target repo attempts a credentials test (calling `octokit.rest.users.getAuthenticated()`), sets an active session, and hides the token inputs cleanly with appropriate XSS disclaimers.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/github_auth_sec.md`
- [ ] Task: Build the Git Data Multi-File Atomic Commit engine (Push).
  - *Verification:* Make modifications across multiple files in the local VFS, click "Commit & Push", and verify on GitHub that a single new commit is created with correct paths, contents, and commit message.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/atomic_git_commit.md`
- [ ] Task: Create the Fetch, Pull, and Merge Conflict Resolution UI.
  - *Verification:* Simulate a diverged state (different remote and local head commits). Click "Sync", verify that the conflict modal displays, showing side-by-side Monaco Diff, and select "Keep Local" vs. "Take Remote" to successfully merge.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/conflict_management.md`

## Phase 5: Version History Logs & History Diff UI
- [ ] Task: Integrate Commit History Viewer panel.
  - *Verification:* Fetch and display the list of commits for the configured repository branch. Clicking a commit item lists modified files.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/version_history_log.md`
- [ ] Task: Implement side-by-side historical Monaco Diff pane.
  - *Verification:* Verify that selecting a file in the commit view renders a comparison against the local active state inside `<DiffEditor>` correctly, and clicking "Checkout File" restores the file to that history.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/diff_viewer_integration.md`

## Phase 6: "Bring Your Own Token" AI Shader Assistant
- [ ] Task: Establish LLM client connections for OpenAI and Anthropic with system contexts.
  - *Verification:* Execute sample prompt requests using user-supplied keys and verify streaming works with proper error catching and AbortController timeout execution.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/ai_client_setup.md`
- [ ] Task: Build the interactive Shader Assistant chat UI and Code Actions.
  - *Verification:* Select a code block in Monaco, trigger "Refactor", and verify that the AI streams the suggested modifications, highlights the differences, and inserts/merges on user approval.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/ai_assistant_interactions.md`

## Phase 7: Verification and Compliance Gates (Verification & Checkpoint)
- [ ] Task: Execute Symmetrical Cross-Validation and full codebase compliance checks.
  - *Verification:* Run Code Guard validation checks to audit the codebase for loop bounds, connection timeouts, and leak prevention.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/code_guard_compliance.md`
- [ ] Task: Run Vite production compilation and build validation.
  - *Verification:* Execute `npm run build` to guarantee 100% successful compilation of all newly integrated TypeScript modules with no type warnings or errors.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/final_build_report.md`
- [ ] Task: Phase Verification & Checkpoint (Refer to workflow.md)
  - *Verification:* Perform an exhaustive visual layout scan and operational test run of the complete VFS, Git Sync, and AI workflow.
  - *Documentation:* `conductor/tracks/github_vfs_ai_integration_2026/docs/checkpoint.md`
