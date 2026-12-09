// Token Launch Radar — the dashboard. Reads window.RADAR (written by main.ts
// from the sealed snapshot) and renders the board, the detail view, the
// already-trading table and the model notes. No network: every byte is local.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) { document.body.innerHTML = '<p class="empty">No radar data loaded.</p>'; return; }
  var rows = D.rows, live = D.live;
  var watchSet = {};
  (D.watchlist || []).forEach(function (s) { watchSet[s] = true; });

  function $(id) { return document.getElementById(id); }
  function money(n) {
    if (n === null || n === undefined) return '—';
    var a = Math.abs(n);
    if (a >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var c = n > 0 ? 'up' : n < 0 ? 'down' : '';
    return '<span class="' + c + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function ageText(d) {
    if (d === null || d === undefined) return 'unknown';
    if (d < 30) return d + 'd';
    if (d < 365) return (d / 30).toFixed(1) + 'mo';
    return (d / 365).toFixed(1) + 'y';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function chainsHtml(chains) {
    return chains.slice(0, 3).map(function (c) { return '<span class="tag">' + esc(c) + '</span>'; }).join('') +
      (chains.length > 3 ? '<span class="tag">+' + (chains.length - 3) + '</span>' : '');
  }

  // Header, model note and source line.
  var top = rows[0];
  $('meta').innerHTML =
    '<b>' + D.board_size + '</b> protocols ranked<br>' +
    '<b>' + D.watchlist_size + '</b> on the watchlist &middot; <b>' + D.early_size + '</b> early finds<br>' +
    'Snapshot ' + esc(D.as_of) + ' &middot; model <b>' + esc(D.model_version) + '</b>';
  $('formula').innerHTML =
    'Implied value = TVL &times; <b>' + D.model.base_multiple + '</b>, adjusted by 7-day growth ' +
    '(rises gain ' + (D.model.growth_up_weight * 100).toFixed(1) + '% per point, falls cost ' +
    (D.model.growth_down_weight * 100).toFixed(1) + '% per point, clamped to ' +
    D.model.growth_floor + '% … +' + D.model.growth_cap + '%), by age ' +
    '(' + D.model.maturity_floor + ' + up to ' + D.model.maturity_range + ' over ' +
    (D.model.maturity_days / 365).toFixed(0) + ' years), by chain breadth ' +
    '(+' + (D.model.breadth_per_chain * 100).toFixed(0) + '% per extra chain, up to ' +
    D.model.breadth_max_chains + '), and damped &times;' + D.model.volatility_damp +
    ' when a week moves more than ' + D.model.volatility_threshold + '%. ' +
    'Rank 1 is the most valuable: <b>' + esc(top ? top.name : '') + '</b> at ' +
    money(top ? top.implied_value_usd : 0) + '.';
  $('source').textContent = 'Source: ' + D.source + '. ' +
    'TVL floor for the watchlist: ' + money(D.floor_usd) + '. ' +
    'Figures are the snapshot\'s own; implied values are this radar\'s claim, never make.fun\'s.';

  // Filter controls.
  var cats = {}, chs = {};
  rows.forEach(function (r) {
    if (r.category) cats[r.category] = 1;
    r.chains.forEach(function (c) { chs[c] = 1; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; $('category').appendChild(o);
  });
  Object.keys(chs).sort().forEach(function (c) {
    var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o);
  });

  var params = new URLSearchParams(location.search);
  var state = {
    q: params.get('q') || '',
    category: params.get('category') || '',
    chain: params.get('chain') || '',
    sort: params.get('sort') || 'rank',
    watchlist: params.get('watchlist') === '1',
    slug: params.get('slug') || '',
  };
  $('q').value = state.q; $('category').value = state.category; $('chain').value = state.chain;
  $('sort').value = state.sort; $('watchlist').checked = state.watchlist;

  var maxImplied = rows.length ? rows[0].implied_value_usd : 1;

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var out = rows.filter(function (r) {
      if (state.watchlist && !watchSet[r.slug]) return false;
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      rank: function (a, b) { return a.rank - b.rank; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); },
      age: function (a, b) { return (b.age_days || 0) - (a.age_days || 0); },
      name: function (a, b) { return a.name.localeCompare(b.name); },
    }[state.sort] || function (a, b) { return a.rank - b.rank; };
    return out.sort(by);
  }

  var selected = null;
  function render() {
    var list = filtered();
    $('count').innerHTML = 'Showing <b>' + list.length + '</b> of <b>' + rows.length + '</b> ranked protocols' +
      (state.watchlist ? ' (watchlist only)' : '') + '. Click a row for its detail and farm plan.';
    var html = '';
    if (!list.length) html = '<tr><td colspan="9" class="empty">Nothing matches these filters.</td></tr>';
    list.slice(0, 200).forEach(function (r) {
      var w = Math.max(2, Math.round((r.implied_value_usd / maxImplied) * 100));
      html += '<tr data-slug="' + esc(r.slug) + '"' + (selected === r.slug ? ' class="sel"' : '') + '>' +
        '<td class="num">' + r.rank + '</td>' +
        '<td><span class="nm">' + esc(r.name) + '</span>' +
          (watchSet[r.slug] ? '<span class="badge">WATCHLIST</span>' : '') +
          '<br><span class="sl">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + chainsHtml(r.chains) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageText(r.age_days) + '</td>' +
        '<td class="num">' + money(r.implied_value_usd) + '<div class="bar"><i style="width:' + w + '%"></i></div></td>' +
        '<td>' + (watchSet[r.slug] ? '' : '<span class="tag">early</span>') + '</td></tr>';
    });
    if (list.length > 200) {
      html += '<tr><td colspan="9" class="empty">…and ' + (list.length - 200) + ' more — narrow the filters to see them.</td></tr>';
    }
    $('rows').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('#rows tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () { select(tr.getAttribute('data-slug')); });
    });
    renderDetail();
  }

  function rowBySlug(slug) {
    for (var i = 0; i < rows.length; i++) if (rows[i].slug === slug) return rows[i];
    return null;
  }

  function select(slug) {
    selected = slug;
    render();
    var el = $('detail');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderDetail() {
    var box = $('detail');
    var r = selected ? rowBySlug(selected) : null;
    if (!r) { box.hidden = true; box.innerHTML = ''; return; }
    var m = r.model;
    var base = Math.round(r.tvl_usd * D.model.base_multiple);
    var mbar = function (v, max) {
      return '<div class="mbar"><i style="width:' + Math.max(2, Math.min(100, Math.round((v / max) * 100))) + '%"></i></div>';
    };
    box.hidden = false;
    box.innerHTML =
      '<h2>#' + r.rank + ' — ' + esc(r.name) + (watchSet[r.slug] ? '<span class="badge">WATCHLIST</span>' : '') + '</h2>' +
      '<p class="lede">' + esc(r.category || 'Uncategorised') + ' &middot; ' + esc(r.chains.join(', ') || 'no chain listed') +
      ' &middot; TVL ' + money(r.tvl_usd) + ' &middot; 7-day ' + (r.change_7d === null ? 'unreported' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') +
      ' &middot; listed ' + esc(r.listed_at || 'unknown') + ' (' + ageText(r.age_days) + '). ' +
      'Its record carries no token — no market cap, no CoinGecko id, no symbol.</p>' +
      '<div class="grid"><div><h2>Why it is worth ' + money(r.implied_value_usd) + '</h2>' +
      '<dl class="kv">' +
      '<dt>TVL &times; ' + D.model.base_multiple + '</dt><dd>' + money(base) + '</dd><dd class="wide">' + mbar(base, maxImplied) + '</dd>' +
      '<dt>Growth ' + (m.growth_pct > 0 ? '+' : '') + m.growth_pct.toFixed(1) + '%</dt><dd>&times;' + m.growth_multiplier.toFixed(2) + '</dd><dd class="wide">' + mbar(m.growth_multiplier, 1.7) + '</dd>' +
      '<dt>Maturity (' + ageText(r.age_days) + ')</dt><dd>&times;' + m.maturity_multiplier.toFixed(2) + '</dd><dd class="wide">' + mbar(m.maturity_multiplier, 1) + '</dd>' +
      '<dt>Chain breadth (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</dt><dd>&times;' + m.breadth_multiplier.toFixed(2) + '</dd><dd class="wide">' + mbar(m.breadth_multiplier, 1.15) + '</dd>' +
      '<dt>Volatility damp</dt><dd>&times;' + m.volatility_damp.toFixed(2) + '</dd>' +
      '<dt>Implied value</dt><dd><b>' + money(r.implied_value_usd) + '</b></dd>' +
      '</dl></div>' +
      '<div><h2>How to farm it</h2><ol class="steps">' +
      r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
      '</ol></div></div>';
  }

  // Already-trading table.
  $('live-rows').innerHTML = live.map(function (p) {
    return '<tr><td><span class="nm">' + esc(p.name) + '</span><br><span class="sl">' + esc(p.slug) + '</span></td>' +
      '<td>' + esc(p.category || '—') + '</td>' +
      '<td class="num">' + money(p.tvl_usd) + '</td>' +
      '<td class="num">' + money(p.mcap_usd) + '</td>' +
      '<td class="num">' + pct(p.change_7d) + '</td></tr>';
  }).join('');

  // Events.
  function sync() {
    state.q = $('q').value; state.category = $('category').value; state.chain = $('chain').value;
    state.sort = $('sort').value; state.watchlist = $('watchlist').checked;
    render();
  }
  ['q', 'category', 'chain', 'sort', 'watchlist'].forEach(function (id) {
    $(id).addEventListener(id === 'q' ? 'input' : 'change', sync);
  });
  $('reset').addEventListener('click', function () {
    $('q').value = ''; $('category').value = ''; $('chain').value = '';
    $('sort').value = 'rank'; $('watchlist').checked = false; selected = null; sync();
  });
  document.querySelectorAll('#board th[data-k]').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-k');
      var map = { rank: 'rank', tvl: 'tvl', growth: 'growth', age: 'age', name: 'name' };
      if (map[k]) { state.sort = map[k]; $('sort').value = map[k]; render(); }
    });
  });

  if (state.slug && rowBySlug(state.slug)) selected = state.slug;
  render();
})();
