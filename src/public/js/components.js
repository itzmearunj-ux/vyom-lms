export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initials(first, last) {
  return `${(first || '?')[0] || ''}${(last || '')[0] || ''}`.toUpperCase();
}

export function formatDate(ms) {
  if (!ms) return '—';
  return new Date(Number(ms)).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatDateTime(ms) {
  if (!ms) return '—';
  return new Date(Number(ms)).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function modIconGlyph(modname) {
  const map = {
    page: '📄',
    resource: '📁',
    forum: '💬',
    assign: '📝',
    quiz: '✅',
    interactive: '⚡',
    video: '🎬',
    liveclass: '📡'
  };
  return map[modname] || '📌';
}

export function toast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

export function openModal(title, bodyHtml, onMount) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop">
      <div class="modal-box" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h2 style="margin:0;font-size:1.2rem;">${esc(title)}</h2>
          <button class="btn btn-secondary btn-sm" id="modal-close-btn">✕</button>
        </div>
        <div id="modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  const close = () => { root.innerHTML = ''; };
  root.querySelector('#modal-close-btn').onclick = close;
  root.querySelector('#active-modal-backdrop').onclick = (e) => {
    if (e.target.id === 'active-modal-backdrop') close();
  };
  if (onMount) onMount(root.querySelector('#modal-body'), close);
}

/**
 * Lightweight safe markdown renderer for lesson pages (headings, code blocks, tables, lists, bold, inline code).
 */
export function renderMarkdown(md) {
  const text = String(md || '');
  const codeBlocks = [];
  let safe = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${esc(code.trimEnd())}</code></pre>`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  const lines = safe.split('\n');
  const out = [];
  let inList = false;
  let inTable = false;

  const inlineFmt = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('@@CODEBLOCK_')) {
      if (inList) { out.push('</ul>'); inList = false; }
      if (inTable) { out.push('</tbody></table>'); inTable = false; }
      const idx = Number(line.match(/@@CODEBLOCK_(\d+)@@/)[1]);
      out.push(codeBlocks[idx]);
      continue;
    }

    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      if (inList) { out.push('</ul>'); inList = false; }
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^[-:]+$/.test(c))) continue;
      if (!inTable) {
        inTable = true;
        out.push('<table><thead><tr>' + cells.map((c) => `<th>${inlineFmt(c)}</th>`).join('') + '</tr></thead><tbody>');
      } else {
        out.push('<tr>' + cells.map((c) => `<td>${inlineFmt(c)}</td>`).join('') + '</tr>');
      }
      continue;
    } else if (inTable) {
      out.push('</tbody></table>');
      inTable = false;
    }

    if (line.startsWith('#### ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h4>${inlineFmt(line.slice(5))}</h4>`);
    } else if (line.startsWith('### ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3>${inlineFmt(line.slice(4))}</h3>`);
    } else if (line.trim().startsWith('- ') || /^\d+\.\s/.test(line.trim())) {
      if (!inList) { out.push('<ul>'); inList = true; }
      const itemText = line.trim().replace(/^(-|\d+\.)\s+/, '');
      out.push(`<li>${inlineFmt(itemText)}</li>`);
    } else if (!line.trim()) {
      if (inList) { out.push('</ul>'); inList = false; }
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${inlineFmt(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  if (inTable) out.push('</tbody></table>');
  return `<div class="lesson-prose">${out.join('\n')}</div>`;
}
