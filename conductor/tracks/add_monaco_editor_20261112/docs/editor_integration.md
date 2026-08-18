# Documentation - Editor Integration

## Monaco Editor Integration Details
We integrate the `@monaco-editor/react` package into `src/components/NodeGraftViewer.tsx`.

### Code Replacement Scheme
We replace the old textarea component in the `editor` case of `renderWidget(type)` with:
```tsx
import Editor from "@monaco-editor/react";

// ... Inside renderWidget ...
<Editor
  height="100%"
  language="wgsl"
  theme="vs-dark"
  value={code}
  onChange={(val) => {
    if (val !== undefined) {
      setCode(val);
      setIsFlattened(false);
    }
  }}
  options={editorOptions}
/>
```

This binds our state `code` and sets up immediate change notifications.
