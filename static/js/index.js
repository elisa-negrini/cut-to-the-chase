// "Coming soon" popup for buttons that do not have a link yet
(function () {
  var toast = document.getElementById('toast');
  var hideTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      toast.classList.remove('visible');
    }, 2000);
  }

  document.querySelectorAll('[data-coming-soon]').forEach(function (el) {
    el.addEventListener('click', function (event) {
      event.preventDefault();
      showToast('Coming soon');
    });
  });
})();

// Scissors next to the title: snip twice on load, once on hover
(function () {
  var scissors = document.querySelector('.scissors');
  if (!scissors) return;

  function snip(times) {
    if (scissors.classList.contains('is-snipping')) return;
    scissors.style.setProperty('--snips', times);
    scissors.classList.add('is-snipping');
  }

  scissors.querySelector('.blade-a').addEventListener('animationend', function () {
    scissors.classList.remove('is-snipping');
  });

  setTimeout(function () { snip(2); }, 300);
  document.querySelector('.publication-title').addEventListener('mouseenter', function () { snip(1); });
})();

// Qualitative results: examples with videos, dialogue and scores
(function () {
  var root = document.getElementById('qual');
  if (!root) return;

  var els = {
    prev: document.getElementById('qualPrev'),
    next: document.getElementById('qualNext'),
    counter: document.getElementById('qualCounter'),
    meta: document.getElementById('qualMeta'),
    videoQ: document.getElementById('qualVideoQ'),
    videoA: document.getElementById('qualVideoA'),
    chat: document.getElementById('qualChat'),
    viewNote: document.getElementById('qualViewNote'),
    scores: document.getElementById('qualScores'),
    scoresHead: document.getElementById('qualScoresHead'),
    reasoning: document.getElementById('qualReasoning'),
    tabs: root.querySelectorAll('.segmented button')
  };

  var examples = [];
  var current = 0;
  var view = 'original';

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Escape, then render the little markdown the models use (**bold**, *italic*)
  function formatText(text) {
    return escapeHtml(text)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function formatScore(value) {
    return String(Math.round(value * 100) / 100);
  }

  // Pair each question with the answer that follows it: one row per turn
  function toTurns(messages) {
    var turns = [];
    messages.forEach(function (m) {
      var last = turns[turns.length - 1];
      if (m.speaker === 'answerer' && last && !last.a) {
        last.a = m;
      } else if (m.speaker === 'answerer') {
        turns.push({ q: null, a: m });
      } else {
        turns.push({ q: m, a: null });
      }
    });
    return turns;
  }

  function msgCell(m, role) {
    if (!m) return '<div class="msg msg-empty" aria-hidden="true"></div>';
    return '<div class="msg msg-' + role + '">' +
      '<div class="msg-who">' + (role === 'questioner' ? 'Questioner' : 'Answerer') + '</div>' +
      '<div class="msg-text">' + formatText(m.text) + '</div>' +
      '</div>';
  }

  function renderChat() {
    var ex = examples[current];
    var rows = toTurns(ex[view]).map(function (t, i) {
      return '<div class="turn">' +
        '<span class="turn-n">' + (i + 1) + '</span>' +
        msgCell(t.q, 'questioner') +
        msgCell(t.a, 'answerer') +
        '</div>';
    }).join('');
    els.chat.innerHTML =
      '<div class="chat-head" aria-hidden="true">' +
        '<span class="head-n">#</span>' +
        '<span class="head-q">Questioner</span>' +
        '<span class="head-a">Answerer</span>' +
      '</div>' +
      '<div class="turns">' + rows + '</div>';
    els.chat.scrollTop = 0;

    els.viewNote.innerHTML = view === 'original'
      ? 'Full conversation between the two agents.'
      : 'Conversation history as seen by the Questioner, compressed with LLMLingua-2 at <i>&alpha;</i> = ' + ex.alpha + '.';
  }

  function render() {
    var ex = examples[current];

    els.counter.textContent = 'Example ' + (current + 1) + ' / ' + examples.length;
    els.meta.innerHTML = escapeHtml(ex.model) + ' &middot; <i>&alpha;</i> = ' + ex.alpha;

    els.videoQ.src = ex.questionerVideo;
    els.videoA.src = ex.answererVideo;

    renderChat();

    // Compact table: one column per concept ("Main Action" shown as "Action")
    els.scoresHead.innerHTML = '<tr><th></th>' + ex.scores.map(function (s) {
      return '<th title="' + escapeHtml(s.concept) + '">' +
        escapeHtml(s.concept.replace(/^Main\s+/, '')) + '</th>';
    }).join('') + '</tr>';
    els.scores.innerHTML =
      '<tr class="row-pred"><th>Questioner</th>' + ex.scores.map(function (s) {
        return '<td>' + formatScore(s.predicted) + '</td>';
      }).join('') + '</tr>' +
      '<tr class="row-gt"><th>Ground truth</th>' + ex.scores.map(function (s) {
        return '<td>' + formatScore(s.gt) + '</td>';
      }).join('') + '</tr>';

    els.reasoning.innerHTML = ex.reasoning
      .split(/\n\s*\n/)
      .map(function (p) { return '<p>' + formatText(p.trim()) + '</p>'; })
      .join('');
  }

  function go(step) {
    current = (current + step + examples.length) % examples.length;
    render();
  }

  els.prev.addEventListener('click', function () { go(-1); });
  els.next.addEventListener('click', function () { go(1); });

  els.tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      view = tab.getAttribute('data-view');
      els.tabs.forEach(function (t) {
        var active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderChat();
    });
  });

  fetch('static/data/qualitative.json', { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      examples = data.examples;
      render();
    })
    .catch(function (err) {
      console.error('Qualitative examples:', err);
      els.chat.innerHTML = '<p class="qual-error">Could not load the examples.' +
        (location.protocol === 'file:' ? ' Open the page through a web server, not as a local file.' : '') +
        '</p>';
    });
})();

// Scroll-to-top button
(function () {
  var button = document.querySelector('.scroll-to-top');

  button.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('scroll', function () {
    button.classList.toggle('visible', window.pageYOffset > 300);
  });
})();
