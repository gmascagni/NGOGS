(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});

  AEGIS.escapeHtml = function (str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const SAFE_ELEMENTS = [
    'p', 'br', 'b', 'strong', 'i', 'em', 'code', 'pre', 'blockquote',
    'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'table', 'thead',
    'tbody', 'tr', 'th', 'td', 'hr', 'span', 'div', 'mark', 'small'
  ];
  const SAFE_ATTRIBUTES = ['href', 'target', 'rel'];

  // Modern Web Guidance (sanitize-untrusted-html): prefer native Sanitizer API setHTML()
  // and fall back to locally bundled DOMPurify when native setHTML is unavailable.
  AEGIS.safeSetHTML = function (el, html, opts) {
    if (!el) return;
    const raw = String(html || '');
    const attrs = opts && opts.allowClass ? [...SAFE_ATTRIBUTES, 'class'] : SAFE_ATTRIBUTES;
    if ('setHTML' in Element.prototype) {
      try {
        el.setHTML(raw, {
          sanitizer: {
            elements: SAFE_ELEMENTS,
            attributes: attrs
          }
        });
        return;
      } catch (e) {
        // Fallback if custom sanitizer dictionary rejected
      }
    }
    if (global.DOMPurify && typeof global.DOMPurify.sanitize === 'function') {
      el.innerHTML = global.DOMPurify.sanitize(raw, {
        ALLOWED_TAGS: [...SAFE_ELEMENTS, '#text'],
        ALLOWED_ATTR: attrs,
        ALLOW_ARIA_ATTR: false,
        ALLOW_DATA_ATTR: false,
        KEEP_CONTENT: true
      });
    } else {
      el.textContent = raw;
    }
  };

  AEGIS.renderMarkdown = function (el, markdownText) {
    if (!el) return;
    let html;
    if (global.marked && typeof global.marked.parse === 'function') {
      html = global.marked.parse(String(markdownText || ''), {
        gfm: true,
        breaks: true
      });
    } else {
      html = '<pre>' + AEGIS.escapeHtml(markdownText) + '</pre>';
    }
    AEGIS.safeSetHTML(el, html);
    el.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (/^https?:/i.test(href) || href.startsWith('./')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      } else if (!href.startsWith('#')) {
        a.removeAttribute('href');
      }
    });
  };

  AEGIS.announce = function (message) {
    const region = document.getElementById('aegisLiveRegion');
    if (region) {
      region.textContent = '';
      setTimeout(() => {
        region.textContent = String(message || '');
      }, 20);
    }
  };

  // Modern Web Guidance (light-dismiss-a-dialog): progressive fallback for closedby="any"
  AEGIS.initDialogFallbacks = function () {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = outside(e, dialog);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e, dialog)) dialog.close();
          pressedOutside = false;
        });
      }
    }
  };
})(window);
