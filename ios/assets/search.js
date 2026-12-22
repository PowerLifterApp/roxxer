/* Help search. Works offline over the index inside the page. No request, no storage.
   Every word of the query must start a word of the question, the topic or the answer. The question counts most. */
(function (root) {
  'use strict';

  var STOP = {};
  'a an the to do does did i me my you your how what is are can it of in on for with'.split(' ').forEach(function (w) { STOP[w] = 1; });

  function fold(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  }
  function tokens(text) {
    return fold(text).match(/[a-z0-9]+/g) || [];
  }
  function queryWords(text) {
    var all = tokens(text);
    var useful = all.filter(function (w) { return !STOP[w]; });
    return useful.length ? useful : all;
  }
  function starts(word, list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].lastIndexOf(word, 0) === 0) return true;
    }
    return false;
  }
  /* rows: {q: question, t: topic, u: address, x: answer text} */
  function prepare(rows) {
    return rows.map(function (row, order) {
      return { row: row, order: order, q: tokens(row.q), t: tokens(row.t), x: tokens(row.x), phrase: queryWords(row.q).join(' ') };
    });
  }
  function score(words, phrase, item) {
    var total = 0;
    for (var i = 0; i < words.length; i++) {
      if (starts(words[i], item.q)) total += 100;
      else if (starts(words[i], item.t)) total += 30;
      else if (starts(words[i], item.x)) total += 10;
      else return null;
    }
    if (item.phrase.indexOf(phrase) >= 0) total += 200;
    return total;
  }
  /* The rows that hold every word, best first; equal scores keep the page order. */
  function find(query, prepared) {
    var words = queryWords(query);
    if (!words.length) return [];
    var phrase = words.join(' ');
    var hits = [];
    prepared.forEach(function (item) {
      var s = score(words, phrase, item);
      if (s !== null) hits.push({ item: item, s: s });
    });
    hits.sort(function (a, b) { return a.s !== b.s ? b.s - a.s : a.item.order - b.item.order; });
    return hits.map(function (h) { return h.item.row; });
  }

  var api = { tokens: tokens, queryWords: queryWords, prepare: prepare, find: find };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoxxerSearch = api;

  function start() {
    var box = document.getElementById('search-box');
    var data = document.getElementById('search-index');
    if (!box || !data) return;
    var prepared = prepare(JSON.parse(data.textContent));
    var holder = document.getElementById('search');
    var list = document.getElementById('results');
    var status = document.getElementById('search-status');
    var topics = document.getElementById('topics');
    holder.hidden = false;

    function show() {
      var query = box.value.trim();
      list.textContent = '';
      if (!query) {
        status.textContent = '';
        topics.hidden = false;
        return;
      }
      var hits = find(query, prepared);
      topics.hidden = true;
      status.textContent = hits.length === 0
        ? 'No answer matches. Try fewer or different words.'
        : hits.length === 1 ? '1 answer' : hits.length + ' answers';
      hits.slice(0, 30).forEach(function (row) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = row.u;
        a.textContent = row.q;
        var where = document.createElement('span');
        where.className = 'where';
        where.textContent = row.t;
        li.appendChild(a);
        li.appendChild(where);
        list.appendChild(li);
      });
    }
    box.addEventListener('input', show);
    box.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { box.value = ''; show(); }
      var first = list.querySelector('a');
      if (event.key === 'Enter' && first) first.click();
    });
    document.addEventListener('keydown', function (event) {
      var at = document.activeElement;
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || (at && at.tagName === 'INPUT')) return;
      event.preventDefault();
      box.focus();
    });
    holder.addEventListener('click', function (event) {
      var words = event.target.getAttribute('data-try');
      if (!words) return;
      box.value = words;  // no focus: on a phone the keyboard would cover the answers
      show();
    });
    show();
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : this);
