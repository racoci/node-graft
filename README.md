# NodeGraft (Standalone Graph Canvas) <img src="public/favicon.ico" width=32 alt="App Icon">

An advanced, responsive, and highly interactive **Visual Node Grafting Workspace** and DAG (Directed Acyclic Graph) router optimized to be embedded in external applications, blogs, or portfolios (such as the main portfolio site at `https://racoci.github.io/`) using a sandboxed `<iframe>`.

---

## 🚀 Live Demo & Embedding

The widget is automatically built and served live at:
**[https://racoci.github.io/node-graft/](https://racoci.github.io/node-graft/)**

### How to Embed in Your Page

Simply copy and paste the following HTML snippet to embed the node-editor canvas dynamically in your application:

```html
<iframe
  src="https://racoci.github.io/node-graft/?lang=pt"
  style="width: 100%; height: 680px; border: none; border-radius: 12px;"
  title="NodeGraft Interactive Graph Editor"
  sandbox="allow-scripts allow-same-origin allow-downloads allow-forms"
  loading="lazy"
/>
```

### Multilingual Support (Parâmetro de Idioma)
Pass the `lang` search parameter in the URL query string to select the default language:
- `?lang=pt`: Idioma em Português (Brasil)
- `?lang=en` (Default): English language

---

## ✨ Features & Nodal Machine

This visual grafting workspace features:
1. **Procedural Library:** Integrates high-fidelity mechanical, organic, and energetics modules (`ReactorGraft`, `JointGraft`, `PropGraft`).
2. **Interactive SVG Connectors:** Renders real-time cubic bezier connection paths (`M x y C ...`) connecting outlet/inlet traits of active nodes.
3. **Responsive Drag-and-Drop:** Canvas supports panning, pinch-to-zoom, and smooth dragging of independent modules with instant connection-wire recalibration.
4. **Clean Cyber Aesthetics:** Adopts high-contrast neon styling and panel organization matching top-tier sci-fi developer environments.
5. **Modern Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4.

---

## 🛠️ Local Development & Scripts

To run the project locally on your machine:

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Start Development Server:**
   ```bash
   npm run dev
   ```

3. **Build Production Assets:**
   ```bash
   npm run build
   ```

4. **Deploy to GitHub Pages Manually:**
   ```bash
   npm run deploy
   ```

---

## 🔄 Automated Deployment Pipeline

A high-fidelity **GitHub Actions Workflow** (`.github/workflows/deploy.yml`) is active. Every push to the `main` branch triggers:
1. Automated dependency validation and type-checking (`tsc`).
2. Production bundle compilation and minification via Vite.
3. Automated deployment of the compiled standalone assets directly to the `gh-pages` branch.
