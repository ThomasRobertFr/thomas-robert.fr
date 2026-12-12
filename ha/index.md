---
title: Home Assistant integrations
nav-title: Home Assistant
head-title: Home Assistant integrations
permalink: /ha/
layout: page
no-navlink: false
render_with_liquid: true
order: 60
intro: Open-source integrations I build for my own home, and their documentation.
description: Open-source Home Assistant integrations by Thomas Robert and their documentation.
---

{% for entry in site.data.ha_docs %}{% assign doc = entry[1] %}
<div class="ha-hub-item">
  <h2><a href="{{ doc.pages[0].url | prepend: site.baseurl }}">{{ doc.name }}</a></h2>
  <p>{{ doc.tagline }}</p>
  <p><a href="{{ doc.pages[0].url | prepend: site.baseurl }}">Documentation</a> · <a href="{{ doc.github }}">GitHub</a></p>
</div>
{% endfor %}
