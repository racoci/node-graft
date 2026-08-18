# Documentation - Fallback Handling

## Loader / CDN Fallback Strategy
By default, `@monaco-editor/react` retrieves the monaco-editor files via the unpkg CDN.
If the connection is slow or fails, we provide a clean, user-friendly loading skeleton screen using Tailwind:

```tsx
loading={
  <div className="flex-1 min-h-[220px] bg-zinc-950 border border-zinc-800 rounded-lg flex items-center justify-center text-xs text-zinc-500 font-mono animate-pulse">
    Loading Monaco Editor...
  </div>
}
```

This prevents visual flickering and lets users know that Monaco is loading asynchronously without hanging the application UI.
