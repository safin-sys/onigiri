export const POPUP_STYLES = `
  :host {
    all: initial;
  }

  .onigiri-popup {
    position: fixed;
    z-index: 2147483647;
    width: max-content;
    max-width: 360px;
    min-width: 200px;
    max-height: 320px;
    overflow-y: auto;
    box-sizing: border-box;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid rgba(15, 23, 42, 0.14);
    background: #ffffff;
    color: #0f172a;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Noto Sans JP", sans-serif;
    font-size: 13px;
    line-height: 1.5;
    display: none;
  }

  .onigiri-popup.is-visible {
    display: block;
  }

  .onigiri-entry + .onigiri-entry {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid rgba(15, 23, 42, 0.08);
  }

  .onigiri-header {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 4px;
  }

  .onigiri-word {
    font-size: 19px;
    font-weight: 600;
    color: #0f172a;
    line-height: 1.6;
  }

  .onigiri-word ruby {
    ruby-position: over;
  }

  .onigiri-word rt {
    font-size: 10px;
    font-weight: 500;
    color: #475569;
  }

  .onigiri-meanings {
    margin: 4px 0 0;
    padding-left: 18px;
    color: #1e293b;
  }

  .onigiri-meanings li + li {
    margin-top: 2px;
  }

  .onigiri-empty {
    margin: 2px 0 0;
    font-size: 12px;
    color: #64748b;
  }

  .onigiri-error {
    margin: 0;
    font-size: 12px;
    color: #b91c1c;
  }
`;
