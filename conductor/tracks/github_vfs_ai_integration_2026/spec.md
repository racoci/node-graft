# Specification - GitHub Sync, VFS, WGSL Composition, and AI Assistant

## 1. Overview
This specification defines the architecture, features, and implementation rules for the NodeGraft Collaborative Epic. Since NodeGraft is a **100% static, client-side React application** deployed on GitHub Pages with no backend database, all capabilities—including virtual file system (VFS) state, bi-directional GitHub repository synchronization, modular WGSL file composition, version history, and interactive AI assistance—must run entirely in the browser. 

The epic will replace the single-file active prop model with a flexible client-side project model, enabling developers to build sophisticated, multi-file procedural shaders, track revisions, collaborate via GitHub, and accelerate shader design using AI assistants.

---

## 2. Functional Requirements

### 2.1 Virtual File System (VFS)
- **VFS State Representation:** Represent files and directories in a structured JSON schema in memory and persist them in the browser's IndexedDB.
- **File Hierarchy UI:** Provide a "Projects & Files" panel in FlexLayout containing an interactive folder/file tree view.
- **VFS Operations:** Users must be able to:
  - Create, delete, rename, and move files (with `.wgsl` or `.json` extensions).
  - Create, delete, and rename directories.
  - Multi-select files for batch deletion or movement.
- **Local Cache & Autosave:** Auto-save active file edits to IndexedDB immediately, preventing data loss on accidental tab closure or browser crash.

### 2.2 WGSL File Composition (Module System)
- **Import Syntax:** Support standard WGSL file imports using the `@import` or `#import` directive (e.g., `@import "./noise.wgsl";` or `@import "../common/math.wgsl";`).
- **Path Resolution:** Implement a client-side recursive path resolver to parse relative paths inside files relative to their VFS parent folders.
- **Topological Dependency Sorter:** Analyze import graphs, perform topological sorting, and build a single unified WGSL output buffer for the compilation engine.
- **Circular Reference Safeguard:** Detect and report circular dependencies (e.g., `A.wgsl` imports `B.wgsl` and `B.wgsl` imports `A.wgsl`) immediately as a compiler validation error, rather than hanging or entering infinite loops.
- **Dynamic Frontmatter Symmetrization:** Parse frontmatter (`@name`, `@trait`, `@scion`) across all imported files. If a trait is defined multiple times, merge or namespace them logically to prevent collisions.

### 2.3 Static GitHub Authentication & Sync
- **"Bring Your Own PAT" (Personal Access Token):** Implement an Authenticator panel where users input:
  - A GitHub Personal Access Token (PAT) with `repo` scope.
  - A target repository owner and name (e.g., `username/my-grafts`).
  - An optional branch name (defaults to `main`).
- **Bi-directional Sync (Fetch, Pull, Push):**
  - **Pull (Fetch & Merge):** Fetch the target branch's repository tree, download blobs, and reconstruct/overwrite the local VFS. Detect conflicts if local changes exist.
  - **Push (Atomic Multi-File Commits):** Implement a multi-file commit engine using the low-level GitHub Git Data API. Group VFS creations, modifications, and deletions into a single, atomic Git commit (creating blobs, constructing a tree based on the previous commit, writing a new commit, and updating the ref) rather than making repetitive single-file API calls.
- **Conflict Management:** If the repository has diverged (the remote head contains commits not present locally), prompt the user with a Merge Conflict UI showing side-by-side file diffs and allowing three actions:
  - **Overwrite Remote (Force Push):** Set remote head directly to local VFS state.
  - **Overwrite Local (Pull Force):** Discard local changes and reload from remote.
  - **Merge Conflict Resolution:** Individually choose local or remote versions for conflicting files.

### 2.4 File History & Version Control UI
- **Commit History Viewer:** Retrieve and render the commit history log from the GitHub API using `octokit`.
- **Side-by-Side Diff Engine:** Integrate Monaco Editor's native `<DiffEditor>` in a dedicated FlexLayout panel to show visual comparisons between the active VFS file and any historical commit version.
- **Restore / Checkout:** Allow users to restore an individual file or the entire VFS state to a chosen historical commit.

### 2.5 "Bring Your Own Key" AI Shader Assistant
- **AI Chat & Prompt Panel:** Create an interactive sidebar panel where users enter their own API Keys for OpenAI or Anthropic.
- **Key Storage:** Store keys in a volatile state or in local, user-acknowledged browser storage.
- **Modular Code Context Injection:** When chatting, the AI Assistant must automatically include the contents of the currently active file, its resolved import tree, and the traits configuration as system context.
- **Shader Code Actions:** Provide quick, non-destructive context operations:
  - **"Refactor Code":** Send a request to optimize the selected WGSL function.
  - **"Generate SDF Shape":** Generate signed distance functions based on natural language.
  - **"Fix Shader Errors":** If the raymarching compiler raises a WGSL syntax error, pass the error log and active code to the AI to obtain a corrected snippet.
- **Streaming UI:** Stream LLM responses dynamically to provide a highly interactive editing experience.

---

## 3. Architecture & Data Flow

### 3.1 VFS and Sync System Flow
The following diagram illustrates how the client-side VFS integrates with the React state engine, IndexedDB cache, and the remote GitHub repository via the GitHub Git Data API.

```text
+------------------------------------------------------------------------------------------------+
|                                      CLIENT-SIDE BROWSER                                       |
|                                                                                                |
|  +--------------------+      +--------------------+      +----------------------------------+  |
|  |                    |      |                    |      |                                  |  |
|  |     REACT UI       | <==> |     VFS STATE      | ===> |     WGSL COMPOSE ENGINE          |  |
|  |   (Folder Tree,    |      | (In-Memory Map of  |      | - Parse relative imports         |  |
|  |   Monaco, Diff)    |      | File Nodes & SHAs) |      | - Topological Sorting            |  |
|  +--------------------+      +--------------------+      | - Circular import protection     |  |
|          ^                            ^                  +-----------------+----------------+  |
|          |                            |                                    |                   |
|          v                            v                                    v                   |
|  +--------------------+      +--------------------+              +--------------------+        |
|  |                    |      |                    |              |                    |        |
|  |    AUTH STORE      |      |     INDEXEDDB      |              |   RAYMARCH SDF     |        |
|  | (Encrypted local/  |      |   (Persistent      |              |   COMPILER VIEW    |        |
|  |  session storage)  |      |   Offline Cache)   |              +--------------------+        |
|  +--------------------+      +--------------------+                                            |
|          ^                            ^                                                        |
+----------|----------------------------|--------------------------------------------------------+
           |                            |
     Static BYO PAT               Octokit API Requests
           |                            |
           v                            v
+------------------+           +------------------+
|                  |           |                  |
|   GITHUB API     | <=======> |   GITHUB REPO    |
| (Static Auth to  |           | (Source of Truth |
|  octokit client) |           |  & Versioning)   |
|                  |           |                  |
+------------------+           +------------------+
```

```mermaid
graph TD
    subgraph Browser [Client-Side Browser]
        UI[React UI: Folder Tree, Monaco, Diff] <--> VFS[VFS State: In-Memory Map & SHAs]
        Auth[Auth Store: Encrypted Local/Session Storage] -->|BYO PAT| UI
        VFS <--> IDB[(IndexedDB: Persistent Offline Cache)]
        VFS -->|Raw Files| Compose[WGSL Compose Engine: Import Resolver & Topological Sorter]
        Compose -->|Compiled Shader & Frontmatter| Viewport[Raymarching SDF Compiler View]
    end

    subgraph GitHub [GitHub Platform]
        GH_API[GitHub API / Octokit Client] <--> GH_Repo[(GitHub Repo: Source of Truth)]
    end

    UI <-->|Octokit Actions| GH_API
```

---

## 4. Non-Functional Requirements

- **Security & Sandboxing:**
  - Strict input validation and sanitation before rendering HTML payloads.
  - Absolutely no storage of unencrypted raw Personal Access Tokens (PATs) or AI keys unless explicit, strong user warning consent is given. Keep keys in transient `sessionStorage` or securely prompt on every session startup.
- **Client-Side Size & Performance Constraints:**
  - Lazy load `@octokit/rest` and Monaco dependencies to keep initial bundle size minimal.
  - The WGSL Composition preprocessor must compile projects under 15ms to prevent input delay in Monaco.
- **Error Resilience:**
  - If GitHub rate limits are reached (60/hr unauthenticated or 5000/hr authenticated), degrade gracefully by displaying an explicit, polite rate-limit notification and fall back entirely to local VFS mode.
  - If IndexedDB is corrupted or unavailable, degrade safely to a memory-only VFS with regular localStorage fallback and display an alerts bar.

---

## 5. Interface & Layout Integration
The new capabilities will map into the existing dockable window layout (`FlexLayout-React` model). We will add:
1. **`vfs-tree` Pane:** Replaces or complements the category presets panel. Displays the interactive folder tree and file controls.
2. **`github-sync` Pane:** Houses authentication forms, sync action buttons (Pull, Commit & Push, Status), and branch configuration.
3. **`diff-viewer` Pane:** Dynamically opens when checking a file's history, showing Monaco Diff view.
4. **`ai-assistant` Pane:** Dedicated prompt input, message stream, and code actions panel.

---

## 6. Acceptance Criteria

### 6.1 VFS & Composition
- [ ] Users can create folders, sub-folders, and `.wgsl` files, renaming and deleting them without error.
- [ ] Writing `@import "./common/noise.wgsl";` inside a shader successfully fetches and appends the content of that file during raymarching execution.
- [ ] Circular dependency checks correctly raise a compiler error overlay instead of locking up the tab.

### 6.2 GitHub Sync & Auth
- [ ] Entering a valid GitHub PAT and target repo downloads the repo file tree and instantiates the local VFS correctly.
- [ ] Making edits to multiple files and clicking "Push" triggers a single atomic Git Data commit on GitHub and returns the new SHA.
- [ ] Diverged remote states are detected, and a conflict selection modal appears, successfully resolving file choices.

### 6.3 Version History & Diff
- [ ] List of past commits on the current branch is displayed chronologically.
- [ ] Selecting a commit opens a Monaco DiffEditor comparing the local file against the selected commit's blob.

### 6.4 AI Assistant
- [ ] Prompt chat interface connects successfully to OpenAI / Anthropic APIs using a user-provided API token.
- [ ] Requesting shader modifications feeds the model the local context and updates Monaco code successfully on approval.
- [ ] Build passes with `npm run build` with 0 warnings or errors.
