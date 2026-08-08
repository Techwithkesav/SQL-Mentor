// Thin wrapper around CodeMirror 5 (loaded from CDN in index.html) so the
// rest of the app just deals with plain get/set/onChange, not CodeMirror APIs.
export function createSqlEditor(container, { value = '', onRun, theme = 'idea' } = {}) {
  const cm = CodeMirror(container, {
    value,
    mode: 'text/x-sql',
    theme,
    lineNumbers: true,
    indentUnit: 2,
    tabSize: 2,
    lineWrapping: true,
    extraKeys: {
      'Ctrl-Enter': () => onRun && onRun(),
      'Cmd-Enter': () => onRun && onRun(),
    },
  });

  return {
    getValue: () => cm.getValue(),
    setValue: (v) => cm.setValue(v),
    focus: () => cm.focus(),
    refresh: () => cm.refresh(),
    setTheme: (t) => cm.setOption('theme', t),
  };
}
