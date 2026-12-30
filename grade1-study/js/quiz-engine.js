(function (global) {
  'use strict';

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Allows only safe inline formatting tags (<u>, <b>, <strong>, <br>, <sup>, <sub>)
  function safeRichHtml(str) {
    var escaped = escapeHtml(str);
    return escaped
      .replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/gi, '<u>$1</u>')
      .replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/gi, '<b>$1</b>')
      .replace(/&lt;strong&gt;([\s\S]*?)&lt;\/strong&gt;/gi, '<strong>$1</strong>')
      .replace(/&lt;sup&gt;([\s\S]*?)&lt;\/sup&gt;/gi, '<sup>$1</sup>')
      .replace(/&lt;sub&gt;([\s\S]*?)&lt;\/sub&gt;/gi, '<sub>$1</sub>')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  }

  function normalizeText(val) {
    return String(val || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  // Active quiz attempts in memory, mirrored to localStorage so a submitted
  // result (e.g. 33 / 33) survives refresh, offline restart, or PWA relaunch.
  var quizStates = {};

  function freshState() {
    return {
      tf: {},
      matching: {},
      mcq: {},
      sa: {},
      saParentCheck: {},
      saRevealed: {},
      translationsOpen: {},
      collapsedSections: {},
      submitted: false,
      submittedAt: null
    };
  }

  function loadPersistedState(storageKey) {
    if (!storageKey) return null;
    try {
      var raw = global.localStorage.getItem(storageKey);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function savePersistedState(storageKey, state) {
    if (!storageKey) return;
    try {
      global.localStorage.setItem(storageKey, JSON.stringify({
        tf: state.tf,
        matching: state.matching,
        mcq: state.mcq,
        sa: state.sa,
        saParentCheck: state.saParentCheck,
        saRevealed: state.saRevealed,
        translationsOpen: state.translationsOpen,
        collapsedSections: state.collapsedSections,
        submitted: state.submitted,
        submittedAt: state.submittedAt,
        savedAt: new Date().toISOString()
      }));
    } catch (e) {
      // Storage may be full or blocked; grading still works in memory.
    }
  }

  function clearPersistedState(storageKey) {
    if (!storageKey) return;
    try { global.localStorage.removeItem(storageKey); } catch (e) {}
  }

  function getOrCreateState(cacheKey, storageKey) {
    if (!quizStates[cacheKey]) {
      var state = freshState();
      var saved = loadPersistedState(storageKey);
      if (saved) {
        ['tf', 'matching', 'mcq', 'sa', 'saParentCheck', 'saRevealed', 'translationsOpen', 'collapsedSections'].forEach(function (field) {
          if (saved[field] && typeof saved[field] === 'object') state[field] = saved[field];
        });
        state.submitted = !!saved.submitted;
        state.submittedAt = saved.submittedAt || null;
      }
      quizStates[cacheKey] = state;
    }
    return quizStates[cacheKey];
  }

  function renderSectionToggle(sectionId, title, state) {
    var isOpen = !state.collapsedSections[sectionId];
    return (
      '<button type="button" class="section-collapse-btn" data-section-toggle="' + escapeHtml(sectionId) + '"' +
        ' aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="exam-sec-' + escapeHtml(sectionId) + '">' +
        '<h3 class="exam-section-title" style="margin:0;">' + escapeHtml(title) + '</h3>' +
        '<span class="section-collapse-chevron" aria-hidden="true">▶</span>' +
      '</button>'
    );
  }

  function sectionBodyStart(sectionId, state) {
    return '<div class="collapsible-body" id="exam-sec-' + escapeHtml(sectionId) + '"' + (state.collapsedSections[sectionId] ? ' hidden' : '') + '>';
  }

  function renderMistakeReview(mistakes) {
    if (!mistakes || !mistakes.length) {
      return (
        '<section class="mistake-review-card" aria-labelledby="mistake-review-heading">' +
          '<h3 id="mistake-review-heading">🎉 የስህተት ትንተና (Mistake Review)</h3>' +
          '<p style="margin-bottom:0;">ምንም ስህተት የለም — ሁሉንም ጥያቄዎች በትክክል ሠርተዋል! በጣም ጎበዝ።</p>' +
        '</section>'
      );
    }
    var items = mistakes.map(function (m) {
      return (
        '<li class="mistake-review-item">' +
          '<div class="mistake-review-section">' + escapeHtml(m.section) + '</div>' +
          '<div class="mistake-review-question">' + safeRichHtml(m.question) + '</div>' +
          '<div class="mistake-review-detail">❌ <strong>የተማሪው ምርጫ፡</strong> ' + escapeHtml(m.userAnswer) + '</div>' +
          '<div class="mistake-review-detail">✅ <strong>ትክክለኛው መልስ፡</strong> ' + safeRichHtml(m.correctAnswer) + '</div>' +
          '<div class="mistake-review-why">💡 <strong>ለምን፦</strong> ' + safeRichHtml(m.why) + '</div>' +
        '</li>'
      );
    }).join('');
    return (
      '<section class="mistake-review-card" aria-labelledby="mistake-review-heading">' +
        '<h3 id="mistake-review-heading">❌ የስህተት ትንተና (Mistake Review) — ' + mistakes.length + ' ጥያቄዎች</h3>' +
        '<ul class="mistake-review-list">' + items + '</ul>' +
      '</section>'
    );
  }

  function collectMistakes(part3, state) {
    var list = [];
    if (!part3) return list;
    var unanswered = 'አልተመለሰም';

    function makeWhy(userAnswer, correctAnswer, explanation) {
      var base = 'የተሰጠው መልስ «' + userAnswer + '» ሲሆን ትክክለኛው «' + correctAnswer + '» ነው።';
      if (explanation) return base + ' ' + explanation;
      return base + ' በሙሉ ማብራሪያው ውስጥ ይህንን ነጥብ እንደገና ይመልከቱ።';
    }

    (part3.trueFalse || []).forEach(function (q, i) {
      var userAns = state.tf[q.id];
      if (userAns === q.answer) return;
      var uTxt = userAns === true ? 'እውነት' : (userAns === false ? 'ሐሰት' : unanswered);
      var cTxt = q.answer ? 'እውነት' : 'ሐሰት';
      list.push({
        section: 'ክፍል 1፡ እውነት ወይም ሐሰት — ጥያቄ ' + (i + 1),
        question: q.statement || q.text || '',
        userAnswer: uTxt,
        correctAnswer: cTxt,
        explanation: q.explanation || '',
        why: makeWhy(uTxt, cTxt, q.explanation || '')
      });
    });

    if (part3.matching && part3.matching.columnA) {
      var colB = part3.matching.columnB || [];
      function bText(letter) {
        for (var j = 0; j < colB.length; j++) {
          if (colB[j].letter === letter) return colB[j].text || '';
        }
        return '';
      }
      part3.matching.columnA.forEach(function (item, i) {
        var chosen = state.matching[item.id] || '';
        if (chosen === item.correctMatch) return;
        var uTxt = chosen ? (chosen + '. ' + bText(chosen)) : unanswered;
        var cTxt = item.correctMatch + '. ' + bText(item.correctMatch);
        var exp = (part3.matching.explanation || '');
        list.push({
          section: 'ክፍል 2፡ ማዛመድ — ጥያቄ ' + (i + 1),
          question: item.text || '',
          userAnswer: uTxt,
          correctAnswer: cTxt,
          explanation: exp,
          why: makeWhy(uTxt, cTxt, exp)
        });
      });
    }

    (part3.multipleChoice || []).forEach(function (q, i) {
      var chosen = state.mcq[q.id] || '';
      if (chosen === q.answer) return;
      var uOpt = (q.options || []).filter(function (o) { return o.letter === chosen; })[0];
      var cOpt = (q.options || []).filter(function (o) { return o.letter === q.answer; })[0];
      var uTxt = uOpt ? (chosen + '. ' + uOpt.text) : unanswered;
      var cTxt = cOpt ? (q.answer + '. ' + cOpt.text) : String(q.answer || '');
      list.push({
        section: 'ክፍል 3፡ ምርጫ — ጥያቄ ' + (i + 1),
        question: q.question || '',
        userAnswer: uTxt,
        correctAnswer: cTxt,
        explanation: q.explanation || '',
        why: makeWhy(uTxt, cTxt, q.explanation || '')
      });
    });

    (part3.shortAnswer || []).forEach(function (item, i) {
      var val = String(state.sa[item.id] || '').trim();
      var res = checkShortAnswer(item, val, state);
      if (res === true) return;
      var uTxt = val || unanswered;
      var cTxt = String(item.modelAnswer || '');
      var exp = item.explanation || ((item.steps && item.steps.length) ? item.steps.join(' ') : '');
      list.push({
        section: 'ክፍል 4፡ ባዶ ቦታና አጭር መልስ — ጥያቄ ' + (i + 1),
        question: item.prompt || item.question || '',
        userAnswer: uTxt,
        correctAnswer: cTxt,
        explanation: exp,
        why: makeWhy(uTxt, cTxt, exp)
      });
    });

    return list;
  }

  function renderTranslationToggle(itemId, amText, state) {
    if (!amText) return '';
    var isOpen = !!state.translationsOpen[itemId];
    return (
      '<div>' +
        '<button type="button" class="bilingual-toggle-btn" data-toggle-tr="' + escapeHtml(itemId) + '">' +
          (isOpen ? '🌐 የአማርኛ ትርጉም ደብቅ' : '🌐 የአማርኛ ትርጉም አሳይ') +
        '</button>' +
        '<div class="am-translation-box' + (isOpen ? ' open' : '') + '">' +
          '<strong>የአማርኛ ትርጉም፡</strong> ' + safeRichHtml(amText) +
        '</div>' +
      '</div>'
    );
  }

  function checkShortAnswer(item, userVal, state) {
    if (state.saParentCheck[item.id] === true) return true;
    if (state.saParentCheck[item.id] === false) return false;
    var normalized = normalizeText(userVal);
    if (!normalized || !item.acceptableAnswers || !item.acceptableAnswers.length) return null;
    for (var i = 0; i < item.acceptableAnswers.length; i++) {
      var target = normalizeText(item.acceptableAnswers[i]);
      if (!target) continue;
      // Whole-word match only: "1" must not accept "10", but "3 ሺህ" still accepts "3".
      if (normalized === target) return true;
      var idx = normalized.indexOf(target);
      while (idx !== -1) {
        var before = idx === 0 ? '' : normalized.charAt(idx - 1);
        var after = normalized.charAt(idx + target.length);
        var isWordChar = function (ch) { return /[0-9A-Za-z\u1200-\u137F]/.test(ch); };
        if ((!before || !isWordChar(before)) && (!after || !isWordChar(after))) return true;
        idx = normalized.indexOf(target, idx + 1);
      }
    }
    return false;
  }

  function computeScore(part3, state) {
    var total = 0;
    var earned = 0;

    (part3.trueFalse || []).forEach(function (q) {
      total += 1;
      if (state.tf[q.id] === q.answer) earned += 1;
    });

    if (part3.matching && part3.matching.columnA) {
      part3.matching.columnA.forEach(function (item) {
        total += 1;
        if (state.matching[item.id] === item.correctMatch) earned += 1;
      });
    }

    (part3.multipleChoice || []).forEach(function (q) {
      total += 1;
      if (state.mcq[q.id] === q.answer) earned += 1;
    });

    (part3.shortAnswer || []).forEach(function (item) {
      total += 1;
      var res = checkShortAnswer(item, state.sa[item.id], state);
      if (res === true) earned += 1;
    });

    var pct = total > 0 ? Math.round((earned / total) * 100) : 0;
    return { earned: earned, total: total, pct: pct };
  }

  function renderExam(container, chapter, options) {
    var opts = options || {};
    var answersHidden = !!opts.answersHidden;
    var isBilingual = !!opts.isBilingual;
    var storageKey = opts.storageKey || '';
    var cacheKey = storageKey || (chapter && chapter.id);
    var part3 = chapter && chapter.part3 ? chapter.part3 : null;

    if (!part3) {
      container.innerHTML = '<div class="study-card"><p>ለዚህ ምዕራፍ ፈተና ገና አልተዘጋጀም።</p></div>';
      return;
    }

    var state = getOrCreateState(cacheKey, storageKey);
    var html = [];

    // Header & Instructions
    html.push(
      '<div class="study-card">' +
        '<div class="exam-toolbar">' +
          '<div>' +
            '<h2 style="margin-bottom:4px;">' + escapeHtml(part3.title || 'የምዕራፉ ሙሉ ፈተና') + '</h2>' +
            '<p style="margin-bottom:0;color:var(--ink-secondary);">' +
              safeRichHtml(part3.instructions || 'ሁሉንም ክፍሎች ከሠሩ በኋላ «ፈተናውን አርም እና ውጤት አሳይ» የሚለውን ይጫኑ።') +
            '</p>' +
          '</div>' +
          '<button type="button" class="tool-btn" data-exam-reset="1">🔄 ፈተናውን እንደገና ጀምር</button>' +
        '</div>' +
      '</div>'
    );

    // Score Banner when submitted
    if (state.submitted) {
      var score = computeScore(part3, state);
      var bannerClass = score.pct >= 75 ? 'excellent' : 'needs-review';
      var praise = score.pct >= 80
        ? 'በጣም ጎበዝ! ሁሉንም ማለት ይቻላል በትክክል ሠርተዋል።'
        : score.pct >= 50
          ? 'ጥሩ ሙከራ ነው! በቀይ የተመለከቱትን ጥያቄዎች ማብራሪያ ከልጁ ጋር ይከልሱ።'
          : 'ክለሳ ያስፈልጋል! ከሙሉ ማብራሪያው እንደገና አንብባችሁ ሞክሩ።';

      html.push(
        '<div class="score-banner ' + bannerClass + '" role="status" aria-live="polite">' +
          '<div>' +
            '<div class="score-number">ውጤት፡ ' + score.earned + ' / ' + score.total + ' (' + score.pct + '%)</div>' +
            '<div>' + escapeHtml(praise) + '</div>' +
            '<div class="exam-saved-note">✓ ውጤቱ በመሣሪያዎ ላይ ተቀምጧል (ሲዘጋም አይጠፋም)።</div>' +
          '</div>' +
          '<button type="button" class="tool-btn" data-exam-reset="1">🔄 ድጋሚ ሞክር</button>' +
        '</div>'
      );
      html.push(renderMistakeReview(collectMistakes(part3, state)));
    }

    // Optional Reading Passages
    if (part3.passages && part3.passages.length) {
      part3.passages.forEach(function (p) {
        html.push(
          '<div class="block-story">' +
            '<h3 style="margin-bottom:6px;">📖 ' + escapeHtml(p.title || 'ምንባብ') + '</h3>' +
            '<p style="margin-bottom:8px;">' + safeRichHtml(p.text) + '</p>' +
            renderTranslationToggle('passage-' + p.id, p.amTranslation, state) +
          '</div>'
        );
      });
    }

    // Section 1: True / False
    if (part3.trueFalse && part3.trueFalse.length) {
      html.push('<div class="exam-section">');
      html.push(renderSectionToggle('tf', 'ክፍል 1፡ እውነት ወይም ሐሰት (' + part3.trueFalse.length + ' ጥያቄዎች)', state));
      html.push(sectionBodyStart('tf', state));

      var trueLabel = isBilingual ? 'True (እውነት)' : 'እውነት';
      var falseLabel = isBilingual ? 'False (ሐሰት)' : 'ሐሰት';

      part3.trueFalse.forEach(function (q) {
        var userAns = state.tf[q.id];
        var isAnswered = userAns === true || userAns === false;
        var isCorrect = state.submitted && userAns === q.answer;
        var isWrong = state.submitted && userAns !== q.answer;
        var cardCls = 'question-card' + (isCorrect ? ' graded-correct' : (isWrong ? ' graded-wrong' : ''));

        var trueCls = 'tf-btn';
        var falseCls = 'tf-btn';
        if (state.submitted) {
          if (q.answer === true) trueCls += ' correct-choice';
          else if (userAns === true) trueCls += ' wrong-choice';
          if (q.answer === false) falseCls += ' correct-choice';
          else if (userAns === false) falseCls += ' wrong-choice';
        } else {
          if (userAns === true) trueCls += ' selected';
          if (userAns === false) falseCls += ' selected';
        }

        html.push('<div class="' + cardCls + '">');
        html.push('<div class="question-stem">' + safeRichHtml(q.statement || q.text || '') + '</div>');
        html.push(renderTranslationToggle(q.id, q.amTranslation, state));
        html.push(
          '<div class="tf-options">' +
            '<button type="button" class="' + trueCls + '" data-tf-id="' + escapeHtml(q.id) + '" data-tf-val="true">' + escapeHtml(trueLabel) + '</button>' +
            '<button type="button" class="' + falseCls + '" data-tf-id="' + escapeHtml(q.id) + '" data-tf-val="false">' + escapeHtml(falseLabel) + '</button>' +
          '</div>'
        );

        if (state.submitted || !answersHidden) {
          var badge = state.submitted
            ? (isCorrect ? '✅ ትክክል' : (isAnswered ? '❌ ስህተት' : '⚠️ አልተመለሰም'))
            : '🔑 የወላጅ መልስ';
          html.push(
            '<div class="explanation-box">' +
              '<strong>' + badge + ' — ትክክለኛው መልስ፡ ' + escapeHtml(q.answer ? trueLabel : falseLabel) + '</strong>' +
              (q.explanation ? '<div><em>ለምን ትክክል ሆነ?</em> ' + safeRichHtml(q.explanation) + '</div>' : '') +
            '</div>'
          );
        }
        html.push('</div>');
      });
      html.push('</div>');
      html.push('</div>');
    }

    // Section 2: Matching
    if (part3.matching && part3.matching.columnA && part3.matching.columnA.length) {
      var m = part3.matching;
      html.push('<div class="exam-section">');
      html.push(renderSectionToggle('matching', 'ክፍል 2፡ አምድ «ሀ» ከአምድ «ለ» ማዛመድ (' + m.columnA.length + ' ጥያቄዎች)', state));
      html.push(sectionBodyStart('matching', state));
      if (m.instruction || m.prompt) {
        html.push('<p style="margin-bottom:10px;">' + safeRichHtml(m.instruction || m.prompt) + '</p>');
      }
      html.push(renderTranslationToggle('matching-block', m.amTranslation, state));

      html.push('<div class="matching-grid">');
      html.push('<div class="matching-col"><strong>አምድ «ሀ»</strong><div style="margin-top:8px;">');
      m.columnA.forEach(function (item) {
        var chosen = state.matching[item.id] || '';
        var rowCls = 'matching-row';
        if (state.submitted) {
          rowCls += chosen === item.correctMatch ? ' graded-correct' : ' graded-wrong';
        }
        var selectOpts = '<option value="">ምረጥ</option>';
        (m.columnB || []).forEach(function (b) {
          selectOpts += '<option value="' + escapeHtml(b.letter) + '"' + (chosen === b.letter ? ' selected' : '') + '>' + escapeHtml(b.letter) + '</option>';
        });
        html.push(
          '<div class="' + rowCls + '">' +
            '<span>' + safeRichHtml(item.text) +
              (((state.submitted && chosen !== item.correctMatch) || !answersHidden)
                ? '<br><small style="color:var(--success);font-weight:700;">' + (answersHidden ? 'ትክክለኛው፡ ' : '🔑 መልስ፡ ') + escapeHtml(item.correctMatch) + '</small>'
                : '') +
            '</span>' +
            '<select class="matching-select" data-match-id="' + escapeHtml(item.id) + '" aria-label="መልስ ምረጥ">' + selectOpts + '</select>' +
          '</div>'
        );
      });
      html.push('</div></div>');

      html.push('<div class="matching-col"><strong>አምድ «ለ»</strong><div style="margin-top:8px;">');
      (m.columnB || []).forEach(function (b) {
        html.push(
          '<div class="matching-row">' +
            '<span><strong>' + escapeHtml(b.letter) + '.</strong> ' + safeRichHtml(b.text) + '</span>' +
          '</div>'
        );
      });
      html.push('</div></div>');
      html.push('</div>');

      if ((state.submitted || !answersHidden) && m.explanation) {
        html.push(
          '<div class="explanation-box">' +
            '<strong>የማዛመድ ማብራሪያ፡</strong> ' + safeRichHtml(m.explanation) +
          '</div>'
        );
      }
      html.push('</div>');
      html.push('</div>');
    }

    // Section 3: Multiple Choice
    if (part3.multipleChoice && part3.multipleChoice.length) {
      html.push('<div class="exam-section">');
      html.push(renderSectionToggle('mcq', 'ክፍል 3፡ ምርጫ (' + part3.multipleChoice.length + ' ጥያቄዎች)', state));
      html.push(sectionBodyStart('mcq', state));

      part3.multipleChoice.forEach(function (q) {
        var userChoice = state.mcq[q.id] || '';
        var isCorrect = state.submitted && userChoice === q.answer;
        var isWrong = state.submitted && userChoice !== q.answer;
        var cardCls = 'question-card' + (isCorrect ? ' graded-correct' : (isWrong ? ' graded-wrong' : ''));

        html.push('<div class="' + cardCls + '">');
        html.push('<div class="question-stem">' + safeRichHtml(q.question) + '</div>');
        html.push(renderTranslationToggle(q.id, q.amTranslation, state));
        html.push('<div class="mcq-options">');

        (q.options || []).forEach(function (opt) {
          var isSelected = userChoice === opt.letter;
          var labelCls = 'mcq-option-label';
          if (state.submitted) {
            if (opt.letter === q.answer) labelCls += ' correct-choice';
            else if (isSelected) labelCls += ' wrong-choice';
          } else if (isSelected) {
            labelCls += ' selected';
          }

          html.push(
            '<label class="' + labelCls + '">' +
              '<input type="radio" name="mcq-' + escapeHtml(q.id) + '" value="' + escapeHtml(opt.letter) + '"' + (isSelected ? ' checked' : '') + ' data-mcq-id="' + escapeHtml(q.id) + '">' +
              '<span><strong>' + escapeHtml(opt.letter) + '.</strong> ' + safeRichHtml(opt.text) + '</span>' +
            '</label>'
          );
        });

        html.push('</div>');
        if (state.submitted || !answersHidden) {
          var mcqBadge = state.submitted
            ? (isCorrect ? '✅ ትክክል' : (userChoice ? '❌ ስህተት' : '⚠️ አልተመለሰም'))
            : '🔑 የወላጅ መልስ';
          html.push(
            '<div class="explanation-box">' +
              '<strong>' + mcqBadge + ' — ትክክለኛው መልስ፡ ' + escapeHtml(q.answer) + '</strong>' +
              (q.explanation ? '<div><em>ለምን ትክክል ሆነ?</em> ' + safeRichHtml(q.explanation) + '</div>' : '') +
            '</div>'
          );
        }
        html.push('</div>');
      });
      html.push('</div>');
      html.push('</div>');
    }

    // Section 4: Short Answer / Fill-in / Show-work
    if (part3.shortAnswer && part3.shortAnswer.length) {
      html.push('<div class="exam-section">');
      html.push(renderSectionToggle('sa', 'ክፍል 4፡ ባዶ ቦታ መሙላት፣ አጭር መልስ እና አሠራር ማሳየት (' + part3.shortAnswer.length + ' ጥያቄዎች)', state));
      html.push(sectionBodyStart('sa', state));

      part3.shortAnswer.forEach(function (item) {
        var val = state.sa[item.id] || '';
        var autoRes = checkShortAnswer(item, val, state);
        var cardCls = 'question-card';
        if (state.submitted) {
          if (autoRes === true) cardCls += ' graded-correct';
          else if (autoRes === false || !val.trim()) cardCls += ' graded-wrong';
        }

        var isRevealed = state.submitted || !answersHidden || !!state.saRevealed[item.id];

        html.push('<div class="' + cardCls + '">');
        html.push('<div class="question-stem">' + safeRichHtml(item.prompt || item.question || '') + '</div>');
        html.push(renderTranslationToggle(item.id, item.amTranslation, state));

        if (item.type === 'showWork') {
          html.push(
            '<textarea class="short-answer-input" rows="3" placeholder="መልስዎን እና አሠራሩን እዚህ ይጻፉ..." data-sa-id="' + escapeHtml(item.id) + '">' +
              escapeHtml(val) +
            '</textarea>'
          );
        } else {
          html.push(
            '<input type="text" class="short-answer-input" placeholder="መልስዎን እዚህ ይጻፉ..." value="' + escapeHtml(val) + '" data-sa-id="' + escapeHtml(item.id) + '">'
          );
        }

        if (!answersHidden) {
          html.push(
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;">' +
              '<button type="button" class="tool-btn" data-sa-reveal="' + escapeHtml(item.id) + '">' +
                (state.saRevealed[item.id] ? '🙈 መልሱን ደብቅ' : '💡 መልሱንና ማብራሪያውን አሳይ') +
              '</button>' +
              (state.submitted
                ? '<button type="button" class="tool-btn" data-sa-mark="' + escapeHtml(item.id) + '" data-mark-val="true">✓ ወላጅ፡ ትክክል ሠርቷል</button>' +
                  '<button type="button" class="tool-btn" data-sa-mark="' + escapeHtml(item.id) + '" data-mark-val="false">✗ ወላጅ፡ እንደገና ይሠራ</button>'
                : '') +
            '</div>'
          );
        } else if (state.submitted) {
          html.push(
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;">' +
              '<button type="button" class="tool-btn" data-sa-mark="' + escapeHtml(item.id) + '" data-mark-val="true">✓ ወላጅ፡ ትክክል ሠርቷል</button>' +
              '<button type="button" class="tool-btn" data-sa-mark="' + escapeHtml(item.id) + '" data-mark-val="false">✗ ወላጅ፡ እንደገና ይሠራ</button>' +
            '</div>'
          );
        }

        if (isRevealed) {
          html.push('<div class="explanation-box">');
          html.push('<strong>🔑 ትክክለኛ መልስ፡</strong> ' + safeRichHtml(item.modelAnswer));
          if (item.steps && item.steps.length) {
            html.push('<ol style="margin:6px 0;padding-inline-start:20px;">');
            item.steps.forEach(function (st) {
              html.push('<li>' + safeRichHtml(st) + '</li>');
            });
            html.push('</ol>');
          }
          if (item.explanation) {
            html.push('<div><em>ማብራሪያ፡</em> ' + safeRichHtml(item.explanation) + '</div>');
          }
          html.push('</div>');
        }
        html.push('</div>');
      });
      html.push('</div>');
      html.push('</div>');
    }

    // Bottom Grade / Reset Bar
    html.push(
      '<div class="exam-bottom-actions">' +
        '<button type="button" class="tool-btn primary" data-exam-submit="1" style="min-height:46px;padding:10px 22px;font-size:1rem;">✅ ፈተናውን አርም እና ውጤት አሳይ</button>' +
        '<button type="button" class="tool-btn" data-exam-reset="1" style="min-height:46px;">🔄 ፈተናውን እንደገና ጀምር</button>' +
      '</div>'
    );

    container.innerHTML = html.join('');
    bindEvents(container, chapter, opts);
  }

  function bindEvents(container, chapter, opts) {
    var storageKey = opts.storageKey || '';
    var cacheKey = storageKey || chapter.id;
    var state = getOrCreateState(cacheKey, storageKey);

    container.querySelectorAll('[data-section-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sid = btn.getAttribute('data-section-toggle');
        state.collapsedSections[sid] = !state.collapsedSections[sid];
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-tf-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var qid = btn.getAttribute('data-tf-id');
        var val = btn.getAttribute('data-tf-val') === 'true';
        state.tf[qid] = val;
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-match-id]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var mid = sel.getAttribute('data-match-id');
        state.matching[mid] = sel.value;
        savePersistedState(storageKey, state);
        if (state.submitted) renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-mcq-id]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var qid = inp.getAttribute('data-mcq-id');
        state.mcq[qid] = inp.value;
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-sa-id]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var qid = inp.getAttribute('data-sa-id');
        state.sa[qid] = inp.value;
        savePersistedState(storageKey, state);
      });
    });

    container.querySelectorAll('[data-sa-reveal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var qid = btn.getAttribute('data-sa-reveal');
        state.saRevealed[qid] = !state.saRevealed[qid];
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-sa-mark]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var qid = btn.getAttribute('data-sa-mark');
        var val = btn.getAttribute('data-mark-val') === 'true';
        state.saParentCheck[qid] = val;
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-toggle-tr]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tid = btn.getAttribute('data-toggle-tr');
        state.translationsOpen[tid] = !state.translationsOpen[tid];
        savePersistedState(storageKey, state);
        renderExam(container, chapter, opts);
      });
    });

    container.querySelectorAll('[data-exam-submit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.submitted = true;
        state.submittedAt = new Date().toISOString();
        var score = computeScore(chapter.part3, state);
        var mistakes = collectMistakes(chapter.part3, state);
        savePersistedState(storageKey, state);
        if (typeof opts.onSubmitScore === 'function') {
          try { opts.onSubmitScore(score, chapter, mistakes); } catch (e) {}
        }
        renderExam(container, chapter, opts);
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    container.querySelectorAll('[data-exam-reset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        quizStates[cacheKey] = freshState();
        clearPersistedState(storageKey);
        renderExam(container, chapter, opts);
      });
    });
  }

  global.Grade1Quiz = {
    renderExam: renderExam,
    computeScore: computeScore,
    collectMistakes: collectMistakes,
    escapeHtml: escapeHtml,
    safeRichHtml: safeRichHtml
  };
})(window);
