'use strict';

// Home Assistant integration docs (layout ha-doc): mermaid, table of contents, search, mobile menu.
(function () {
  var MERMAID = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js'; // the version the docs are written for
  var content = document.querySelector('.ha-doc-content');
  if (!content) return;

  // --- mermaid: kramdown outputs ```mermaid as <pre><code class="language-mermaid">; swap it for <pre class="mermaid">
  var blocks = Array.prototype.slice.call(content.querySelectorAll('code.language-mermaid')).map(function (code) {
    return code.closest('div.language-mermaid') || code.parentNode;
  });
  if (blocks.length) {
    var diagrams = blocks.map(function (block) {
      var pre = document.createElement('pre');
      pre.className = 'mermaid';
      pre.textContent = block.textContent;
      pre.setAttribute('data-source', block.textContent); // to draw it again when the theme changes
      block.parentNode.replaceChild(pre, block);
      return pre;
    });
    var LIGHT = {
      primaryColor: '#e3f6f6', primaryBorderColor: '#00a3a3', primaryTextColor: '#333',
      lineColor: '#2b5b95', secondaryColor: '#e8eef6', tertiaryColor: '#f6f6f6',
    };
    var DARK = {
      darkMode: true, background: '#1d2025', textColor: '#d9dde3',
      primaryColor: '#1d4a4d', primaryBorderColor: '#00c3c3', primaryTextColor: '#e8eaed',
      lineColor: '#8fb0d8', secondaryColor: '#25354f', tertiaryColor: '#262a30',
      edgeLabelBackground: '#1d2025', noteBkgColor: '#3a3520', noteTextColor: '#e8eaed',
      actorBkg: '#1d4a4d', actorBorder: '#00c3c3', actorTextColor: '#e8eaed', signalColor: '#8fb0d8', signalTextColor: '#d9dde3',
    };
    var drawn = false;
    var draw = function () {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        fontFamily: "'Chakra Petch', 'Helvetica Neue', sans-serif",
        themeVariables: document.documentElement.dataset.theme === 'dark' ? DARK : LIGHT,
      });
      if (drawn) diagrams.forEach(function (pre) { pre.removeAttribute('data-processed'); pre.textContent = pre.getAttribute('data-source'); });
      drawn = true;
      // a diagram in a closed <details> has no size: open it while drawing, then close it again
      var closed = Array.prototype.slice.call(content.querySelectorAll('details:not([open])'));
      closed.forEach(function (d) { d.open = true; });
      window.mermaid.run({ nodes: diagrams }).finally(function () {
        closed.forEach(function (d) { d.open = false; });
      });
    };
    var script = document.createElement('script');
    script.src = MERMAID;
    script.onload = function () {
      draw();
      document.addEventListener('themechange', draw);
    };
    document.head.appendChild(script);
  }

  // --- table of contents of the page's h2 / h3, with the current section highlighted
  var toc = document.querySelector('.ha-doc-toc ul');
  var headings = Array.prototype.slice.call(content.querySelectorAll('h2[id], h3[id]')).filter(function (h) {
    return !h.closest('details');
  });
  if (!headings.length) document.querySelector('.ha-doc-toc').classList.add('empty');
  var links = headings.map(function (h) {
    var li = document.createElement('li');
    li.className = 'toc-' + h.tagName.toLowerCase();
    var a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent;
    li.appendChild(a);
    toc.appendChild(li);
    return a;
  });
  if (headings.length) {
    var offset = document.querySelector('.ha-doc-bar').getBoundingClientRect().bottom + 24;
    var spy = function () {
      var current = headings.filter(function (h) { return h.getBoundingClientRect().top < offset; }).pop() || headings[0];
      links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + current.id); });
    };
    var pending = false;
    window.addEventListener('scroll', function () {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(function () { pending = false; spy(); });
    }, { passive: true });
    spy();
  }

  // --- a link to an anchor inside a closed <details> opens it
  function openTarget() {
    var target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    var d = target && target.closest('details');
    if (d) { d.open = true; target.scrollIntoView(); }
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();

  // --- mobile: the page list is a drop-down
  var toggle = document.querySelector('.ha-doc-menu-toggle');
  var sidebar = document.getElementById('ha-doc-sidebar');
  toggle.addEventListener('click', function () {
    var open = sidebar.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // --- search (Pagefind, indexed after the Jekyll build)
  window.addEventListener('DOMContentLoaded', function () {
    if (window.PagefindUI) {
      new window.PagefindUI({ element: '#ha-doc-search', showSubResults: true, showImages: false, resetStyles: false });
    }
  });
})();
