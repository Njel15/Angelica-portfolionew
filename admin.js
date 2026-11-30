(function () {
  'use strict';
  var repo = 'Njel15/Angelica-portfolionew';
  var branch = 'main';
  var dataPath = 'data/portfolio.json';
  var tokenKey = 'otflw_admin_token';
  var projects = [];
  var token = sessionStorage.getItem(tokenKey) || '';
  var login = document.getElementById('login');
  var workspace = document.getElementById('workspace');
  var connectStatus = document.getElementById('connect-status');
  var saveStatus = document.getElementById('save-status');
  var formStatus = document.getElementById('form-status');
  function el(id) { return document.getElementById(id); }
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function apiHeaders() {
    return {Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'};
  }
  function status(node, message, bad) {
    node.textContent = message;
    node.style.color = bad ? '#a72820' : '';
  }
  async function readData() {
    var response = await fetch('https://api.github.com/repos/' + repo + '/contents/' + dataPath + '?ref=' + branch, {headers: apiHeaders(), cache: 'no-store'});
    if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Token ditolak. Cek token dan izin Contents: Read and write.' : 'Gagal membaca data portfolio dari GitHub (' + response.status + ').');
    var file = await response.json();
    var binary = atob(file.content.replace(/\s/g, ''));
    var bytes = Uint8Array.from(binary, function (ch) { return ch.charCodeAt(0); });
    return {sha: file.sha, data: JSON.parse(new TextDecoder().decode(bytes))};
  }
  async function connect() {
    var result = await readData();
    projects = result.data.projects || [];
    login.hidden = true;
    workspace.hidden = false;
    render();
  }
  function render() {
    var list = el('project-list');
    var sorted = projects.slice().sort(function (a, b) { return String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')); });
    el('project-total').textContent = projects.length + ' total · ' + projects.filter(function (p) { return p.visible !== false; }).length + ' visible';
    list.innerHTML = sorted.map(function (p) {
      var category = el('category').querySelector('option[value="' + p.category + '"]');
      var label = category ? category.textContent : p.category;
      return '<article class="admin-project ' + (p.visible === false ? 'hidden-item' : '') + '"><div><h3>' +
        escapeHtml(p.title) + '</h3><p>' + escapeHtml(p.client || 'No client') + ' · ' + escapeHtml(label) +
        ' · ' + (p.visible === false ? 'Hidden' : 'Online') + '</p></div><div class="admin-project-actions">' +
        '<button type="button" data-edit="' + escapeHtml(p.id) + '">Edit</button><button type="button" data-toggle="' +
        escapeHtml(p.id) + '">' + (p.visible === false ? 'Show' : 'Hide') + '</button><button type="button" data-delete="' +
        escapeHtml(p.id) + '">Delete</button></div></article>';
    }).join('');
  }
  function resetForm() {
    el('project-form').reset();
    el('project-id').value = '';
    el('visible').checked = true;
    el('form-title').textContent = 'Add a project';
    el('save-project').textContent = 'Save project online';
    el('cancel-edit').hidden = true;
  }
  function editProject(id) {
    var p = projects.find(function (item) { return item.id === id; });
    if (!p) return;
    el('project-id').value = p.id;
    el('title').value = p.title || '';
    el('client').value = p.client || '';
    el('category').value = p.category || 'events';
    el('url').value = p.sourceUrl || '';
    el('orientation').value = p.orientation || 'portrait';
    el('description').value = p.description || '';
    el('visible').checked = p.visible !== false;
    el('form-title').textContent = 'Edit project';
    el('save-project').textContent = 'Update project online';
    el('cancel-edit').hidden = false;
    window.scrollTo({top: el('project-form').getBoundingClientRect().top + window.scrollY - 30, behavior: 'smooth'});
  }
  function makeId() { return 'work-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7); }
  function embedFor(url, platform) {
    if (platform === 'youtube') {
      try {
        var parsed = new URL(url);
        var id = parsed.hostname.indexOf('youtu.be') >= 0 ? parsed.pathname.split('/').filter(Boolean)[0] : parsed.searchParams.get('v');
        if (!id) {
          var path = parsed.pathname.split('/').filter(Boolean);
          var index = path.findIndex(function (part) { return part === 'shorts' || part === 'embed' || part === 'live'; });
          if (index >= 0) id = path[index + 1];
        }
        return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
      } catch (e) { return ''; }
    }
    var match = url.match(/instagram\.com\/(p|reel|tv)\/([^/?]+)/i);
    return match ? 'https://www.instagram.com/' + match[1] + '/' + match[2] + '/embed/' : '';
  }
  function asBase64Utf8(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = '';
    for (var i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }
  async function saveToGitHub() {
    status(saveStatus, 'Saving to GitHub…');
    var current = await readData();
    current.data.projects = projects;
    var response = await fetch('https://api.github.com/repos/' + repo + '/contents/' + dataPath, {
      method: 'PUT',
      headers: Object.assign(apiHeaders(), {'Content-Type': 'application/json'}),
      body: JSON.stringify({
        message: 'Update portfolio projects from admin',
        content: asBase64Utf8(JSON.stringify(current.data, null, 2) + '\n'),
        sha: current.sha,
        branch: branch
      })
    });
    if (!response.ok) {
      var error = await response.json().catch(function () { return {}; });
      throw new Error(error.message || 'GitHub tidak bisa menyimpan perubahan (' + response.status + ').');
    }
    status(saveStatus, 'Saved. Website biasanya ter-update dalam 1–2 menit.');
  }
  el('connect-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    token = el('token-input').value.trim();
    status(connectStatus, 'Connecting…');
    try {
      await connect();
      sessionStorage.setItem(tokenKey, token);
      status(connectStatus, '');
    } catch (error) { status(connectStatus, error.message, true); }
  });
  el('logout').addEventListener('click', function () {
    sessionStorage.removeItem(tokenKey);
    token = '';
    workspace.hidden = true;
    login.hidden = false;
    el('token-input').value = '';
  });
  el('project-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    var url = el('url').value.trim();
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Gunakan URL http atau https.');
      var platform = /youtube\.com|youtu\.be/i.test(parsed.hostname) ? 'youtube' : 'instagram';
      var id = el('project-id').value;
      var old = projects.find(function (p) { return p.id === id; });
      var record = {
        id: id || makeId(),
        title: el('title').value.trim(),
        client: el('client').value.trim(),
        category: el('category').value,
        sourceUrl: url,
        embedUrl: embedFor(url, platform),
        description: el('description').value.trim(),
        platform: platform,
        orientation: el('orientation').value,
        visible: el('visible').checked,
        publishedAt: old ? (old.publishedAt || new Date().toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10)
      };
      if (old) projects = projects.map(function (p) { return p.id === id ? record : p; });
      else projects.unshift(record);
      status(formStatus, 'Saving…');
      await saveToGitHub();
      resetForm();
      render();
      status(formStatus, '');
    } catch (error) { status(formStatus, error.message, true); }
  });
  el('cancel-edit').addEventListener('click', resetForm);
  el('project-list').addEventListener('click', async function (event) {
    var id = event.target.getAttribute('data-edit') || event.target.getAttribute('data-toggle') || event.target.getAttribute('data-delete');
    if (!id) return;
    if (event.target.hasAttribute('data-edit')) { editProject(id); return; }
    var project = projects.find(function (p) { return p.id === id; });
    if (!project) return;
    if (event.target.hasAttribute('data-toggle')) project.visible = project.visible === false;
    else if (event.target.hasAttribute('data-delete')) {
      if (!window.confirm('Hapus project “' + project.title + '” dari portfolio?')) return;
      projects = projects.filter(function (p) { return p.id !== id; });
    }
    try { await saveToGitHub(); render(); }
    catch (error) { status(saveStatus, error.message, true); }
  });
  if (token) {
    el('token-input').value = token;
    connect().catch(function (error) {
      sessionStorage.removeItem(tokenKey);
      token = '';
      status(connectStatus, error.message, true);
    });
  }
})();
