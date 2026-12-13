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

{% comment %}vigie first, the others in alphabetical order{% endcomment %}{% assign ordered = "" | split: "" | push: site.data.ha_docs.vigie %}{% for entry in site.data.ha_docs %}{% unless entry[0] == "vigie" %}{% assign ordered = ordered | push: entry[1] %}{% endunless %}{% endfor %}
{% for doc in ordered %}{% assign url = doc.pages[0].url | prepend: site.baseurl %}
<div class="ha-hub-item">
  <div class="ha-hub-head">
    <h2><a href="{{ url }}">{{ doc.name }}</a></h2>
    {% if doc.demo %}<a class="btn btn-primary btn-sm" href="{{ '/ha/demo/' | prepend: site.baseurl }}#{{ doc.demo }}"><i class="fa fa-play-circle"></i> Live demo</a>{% endif %}
  </div>
  <p class="ha-hub-tagline">{{ doc.tagline }}</p>
  {% if doc.hero %}<a href="{{ url }}"><img class="ha-hub-hero" src="{{ doc.hero | prepend: site.baseurl }}" alt="{{ doc.hero-alt }}" loading="lazy"></a>{% endif %}
  {% if doc.summary != "" %}<div class="ha-hub-summary">{{ doc.summary | markdownify }}</div>{% endif %}
  <p class="ha-hub-links"><a href="{{ url }}">Documentation</a>{% for p in doc.pages offset: 1 %} · <a href="{{ p.url | prepend: site.baseurl }}">{{ p.title }}</a>{% endfor %} · <a href="{{ doc.github }}">GitHub</a></p>
</div>
{% endfor %}
