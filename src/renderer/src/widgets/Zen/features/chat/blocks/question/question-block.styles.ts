/**
 * ------------------------------------------------------------------
 * Question Block Styles
 * ------------------------------------------------------------------
 * Nạp CSS của khối câu hỏi.
 *
 * Main functions:
 * - (side effect) : Gắn thẻ style vào document.head
 * ------------------------------------------------------------------
 */

document.head.appendChild(
  Object.assign(document.createElement("style"), {
    textContent: `
.question-block-wrapper { display: flex; flex-direction: column; padding-bottom: 12px; width: 100%; }
.question-option-btn { padding: 8px 16px; border: none; border-radius: 0; cursor: pointer; font-size: 13px; text-align: left; transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, font-weight 0.15s ease; width: 100%; }
.question-option-btn[data-selected="true"] { background-color: color-mix(in srgb, rgb(var(--primary)) 20%, transparent); color: rgb(var(--primary)); border-left: 3px solid rgb(var(--primary)); font-weight: 600; }
.question-option-btn[data-selected="false"] { background-color: transparent; color: rgb(var(--text-primary)); border-left: 3px solid rgb(var(--text-secondary)); font-weight: 400; }
.question-option-btn:disabled { cursor: default; opacity: 1; }
.question-option-btn:not([data-selected="true"]):hover:not(:disabled) { border-left-color: rgb(var(--text-secondary)); color: rgb(var(--text-primary)); background: color-mix(in srgb, rgb(var(--text-secondary)) 10%, transparent); }
.question-text-input { width: 100%; min-height: 80px; background-color: rgb(var(--input-background)); color: rgb(var(--text-primary)); border: 1px solid rgb(var(--border)); border-radius: 4px; padding: 8px; font-size: 13px; font-family: inherit; resize: vertical; outline: none; }
.question-checkbox { appearance: none; flex-shrink: 0; display: inline-grid; place-content: center; width: 16px; height: 16px; margin: 0; border: 1.5px solid rgb(var(--text-secondary)); border-radius: 4px; background: transparent; cursor: pointer; transition: background-color 0.15s ease, border-color 0.15s ease; }
.question-checkbox:checked { border-color: rgb(var(--primary)); background: rgb(var(--primary)); }
.question-checkbox:checked::after { content: ""; width: 4px; height: 8px; margin-top: -2px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.question-checkbox:focus-visible { outline: 1px solid rgb(var(--primary)); outline-offset: 2px; }
.question-checkbox:disabled { cursor: default; opacity: 0.5; }
textarea[data-question-input], textarea[data-question-input]:focus { outline: none !important; box-shadow: none !important; }
.question-nav-button { padding: 6px 12px; background-color: rgb(var(--primary)); color: #fff; border: none; border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500; transition: background-color 0.15s ease; }
.question-nav-button:hover:not(:disabled) { background-color: rgb(var(--primary)); }
.question-nav-button:disabled { opacity: 0.5; cursor: not-allowed; }
.question-nav-button.secondary { background-color: rgb(var(--card-background)); color: rgb(var(--text-primary)); }
.question-nav-button.secondary:hover:not(:disabled) { background-color: rgb(var(--card-background-hover)); }
.question-progress { font-size: 11px; color: rgb(var(--text-secondary)); opacity: 0.7; }
.question-summary-item { padding: 8px 0; border-bottom: 1px solid rgb(var(--border)); }
.question-summary-item:last-child { border-bottom: none; }
.question-summary-label { font-size: 12px; font-weight: 600; color: rgb(var(--text-primary)); margin-bottom: 4px; }
.question-summary-value { font-size: 13px; color: rgb(var(--text-secondary)); }
.question-confirm-button { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid transparent; border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500; transition: all 0.15s ease; }
.question-confirm-button.confirm-yes { background-color: color-mix(in srgb, rgb(var(--success)) 15%, transparent); color: rgb(var(--success)); border-color: rgb(var(--success)); }
.question-confirm-button.confirm-no { background-color: color-mix(in srgb, rgb(var(--error)) 15%, transparent); color: rgb(var(--error)); border-color: rgb(var(--error)); }
.question-confirm-button:hover:not(:disabled) { opacity: 0.8; }
.question-confirm-button:disabled { opacity: 0.5; cursor: not-allowed; }
.question-other-input-bar { display: flex; align-items: center; padding: 8px 16px; transition: all 0.15s ease; cursor: pointer; }
.question-other-input { flex: 1; padding: 0; background-color: transparent; color: rgb(var(--text-primary)); border: none; outline: none; font-size: 13px; font-family: inherit; min-width: 0; }
.question-type-label { font-size: 10px; padding: 2px 6px; border-radius: 10px; background-color: rgb(var(--primary)); color: #fff; opacity: 0.8; font-weight: 600; text-transform: uppercase; }
`,
  }),
);
