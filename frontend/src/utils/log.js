// ChartSee src/utils/log.js RW1-2026-12-12
// Owner: log. Single log helper. Every line includes file name + version. Null-safe, never throws.
console.log('ChartSee src/utils/log.js RW1-2026-12-12 LOADED');

import { getById } from './dom.js';

export const LOG_VERSION = 'RW1-2026-12-12';

function mytTimeString() {
  try {
    const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  } catch (_) {
    return '';
  }
}

// Factory: createLogger('src/state/store.js') -> { log, warn, error }
export function createLogger(fileName) {
  const name = typeof fileName === 'string' && fileName ? fileName : 'unknown';
  const prefix = `ChartSee ${name} ${LOG_VERSION}`;
  const writeToPanel = (line) => {
    try {
      const body = getById('logBody');
      if (body) body.textContent = line + '\n' + body.textContent;
    } catch (_) {}
  };
  const log = (message) => {
    try {
      const line = `${mytTimeString()} ${prefix} ${String(message ?? '')}`;
      console.log(line);
      writeToPanel(line);
      return line;
    } catch (_) {
      return '';
    }
  };
  const warn = (message) => {
    try {
      const line = `${mytTimeString()} ${prefix} WARN ${String(message ?? '')}`;
      console.warn(line);
      writeToPanel(line);
      return line;
    } catch (_) {
      return '';
    }
  };
  const error = (message) => {
    try {
      const line = `${mytTimeString()} ${prefix} ERROR ${String(message ?? '')}`;
      console.error(line);
      writeToPanel(line);
      return line;
    } catch (_) {
      return '';
    }
  };
  return { log, warn, error, fileName: name, version: LOG_VERSION };
}

// Default logger for quick use. Prefer createLogger(fileName) in real modules.
export const logger = createLogger('src/utils/log.js');

export default createLogger;
