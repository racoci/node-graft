# Documentation - Editor Options

## Configured Monaco Editor Options
To ensure optimal performance, layout adaptability, and alignment with the dark aesthetic, we pass the following customized options to the Monaco Editor instance:

```typescript
const editorOptions = {
  minimap: { enabled: false },
  fontSize: 12,
  fontFamily: "monospace",
  lineNumbers: "on" as const,
  automaticLayout: true, // Crucial for auto-resizing with FlexLayout panel splitters
  scrollBeyondLastLine: false,
  cursorBlinking: "smooth" as const,
  tabSize: 2,
  wordWrap: "on" as const,
  background: "#09090b", // Match zinc-950 dark aesthetic
  padding: { top: 10, bottom: 10 },
};
```

Using `automaticLayout: true` allows Monaco's internal canvas resizer to watch parent element resize events, ensuring it adapts gracefully when a user drags the dividing lines in FlexLayout.
