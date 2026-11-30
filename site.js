(function () {
  'use strict';
  var labels = {
    events: 'Live & events', architecture: 'Brand & spaces', beauty: 'Beauty & campaigns',
    director: 'Live direction', wedding: 'Weddings', showreel: 'Showreel',
    culinary: 'Food & hospitality', social: 'Social content', longform: 'Long form'
  };
  var files = {
    events: 'work-events.html', architecture: 'work-architecture.html', beauty: 'work-beauty.html',
    director: 'work-director.html', wedding: 'work-wedding.html', showreel: 'work-showreel.html',
    culinary: 'work-culinary.html', social: 'work-social.html', longform: 'work-longform.html'
  };
  var order = ['events', 'beauty', 'culinary', 'architecture', 'social', 'longform', 'wedding', 'director', 'showreel'];
  function esc(value) {
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function platform(project) {
    if (project.platform) return String(project.platform).toLowerCase();
    return /youtube\.com|youtu\.be/i.test(project.sourceUrl || '') ? 'youtube' : 'instagram';
  }
  function videoId(url) {
    try {
      var parsed = new URL(url);
      if (parsed.hostname.indexOf('youtu.be') >= 0) return parsed.pathname.split('/').filter(Boolean)[0] || '';
      if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
      var bits = parsed.pathname.split('/').filter(Boolean);
      var marker = bits.findIndex(function (part) { return part === 'shorts' || part === 'embed' || part === 'live'; });
      return marker >= 0 ? (bits[marker + 1] || '') : '';
    } catch (e) { return ''; }
  }
  function embedUrl(project) {
    if (project.embedUrl) return project.embedUrl;
    if (platform(project) === 'youtube') {
      var id = videoId(project.sourceUrl || '');
      return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
    }
    var url = String(project.sourceUrl || '');
    var match = url.match(/instagram\.com\/(?:p|reel|tv)\/([^/?]+)/i);
    return match ? 'https://www.instagram.com/p/' + match[1] + '/embed/' : '';
  }
  function card(project, index) {
    var title = esc(project.title || 'Untitled project');
    var client = esc(project.client || 'Selected project');
    var category = esc(labels[project.category] || project.category || 'Selected work');
    var url = esc(project.sourceUrl || project.embedUrl || '#');
    var shape = String(project.orientation || 'portrait').toLowerCase() === 'landscape' ? 'landscape' : 'portrait';
    var p = platform(project);
    var art;
    if (p === 'youtube' && videoId(project.sourceUrl || '')) {
      art = '<div class="project-preview ' + shape + ' youtube"><img src="https://i.ytimg.com/vi/' +
        esc(videoId(project.sourceUrl || '')) + '/hqdefault.jpg" alt="Preview of ' + title +
        '" loading="lazy"><span class="preview-play" aria-hidden="true">▶</span></div>';
    } else if (p === 'instagram' && embedUrl(project)) {
      art = '<div class="project-preview ' + shape + ' instagram"><iframe src="' +
        esc(embedUrl(project)) + '" title="' + title +
        '" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe></div>';
    } else {
      art = '<div class="project-art project-art-pending art-' + (index % 9 + 1) +
        '"><span class="poster-type">' + category + '</span><span class="poster-title">' + client +
        '</span><span class="preview-note">Preview coming soon</span></div>';
    }
    var detail = project.description ? '<p class="project-description">' + esc(project.description) + '</p>' : '';
    var body = art + '<div class="project-meta"><span>' + category + '</span><span>' + client +
      '</span></div><h3>' + title + '</h3>' + detail;
    return '<a class="project-card" href="' + url + '" target="_blank" rel="noreferrer">' + body + '</a>';
  }
  function refresh(data) {
    var projects = (data.projects || []).filter(function (item) { return item.visible !== false; });
    var counts = {};
    order.forEach(function (key) {
      counts[key] = projects.filter(function (item) { return item.category === key; }).length;
    });
    document.querySelectorAll('[data-category-index]').forEach(function (grid) {
      grid.innerHTML = order.filter(function (key) { return counts[key] > 0; }).map(function (key, index) {
        return '<a class="category-card" href="' + files[key] + '"><span class="category-card-top">' +
          String(index + 1).padStart(2, '0') + ' / OTFLW</span><strong>' + esc(labels[key]) +
          '</strong><span class="category-card-bottom">' + String(counts[key]).padStart(2, '0') +
          ' projects <b aria-hidden="true">↗</b></span></a>';
      }).join('');
    });
    document.querySelectorAll('[data-work-grid]').forEach(function (grid) {
      var category = grid.getAttribute('data-work-grid');
      var group = projects.filter(function (item) { return item.category === category; });
      grid.innerHTML = group.map(card).join('') || '<p class="project-description">New projects will appear here soon.</p>';
      var count = document.querySelector('[data-work-count="' + category + '"]');
      if (count) count.textContent = String(group.length).padStart(2, '0') + ' projects';
      var intro = document.querySelector('[data-work-intro="' + category + '"]');
      if (intro) intro.textContent = String(group.length).padStart(2, '0') + ' projects in ' + (labels[category] || category) + '.';
      document.querySelectorAll('.category-nav a[href="' + files[category] + '"] span').forEach(function (span) {
        span.textContent = String(counts[category] || 0).padStart(2, '0');
      });
    });
  }
  fetch('data/portfolio.json?v=' + Date.now(), {cache: 'no-store'})
    .then(function (response) { if (!response.ok) throw new Error('Portfolio data unavailable'); return response.json(); })
    .then(refresh).catch(function () { /* Keep the saved HTML available if data cannot load. */ });
})();
