import { createDatabase, runQuery } from './db.js';
import { gradeAnswer } from './grading.js';
import { markQuestionCorrect, isQuestionCorrect, getTopicProgress, getOverallProgress, resetProgress } from './progress.js';
import { createSqlEditor } from './editor.js';
import { getTheme, toggleTheme, cmThemeName } from './theme.js';
import { TOPICS } from './topics/index.js';

const state = {
  db: null,
  selectedTopicId: TOPICS[0].id,
  tab: 'lesson', // 'lesson' | 'practice'
  questionIndex: 0,
  draftSql: {}, // questionId -> in-progress SQL text
  feedbackCache: {}, // questionId -> { result, feedback }
  activeEditor: null,
};

const sidebarEl = document.getElementById('sidebar');
const mainEl = document.getElementById('main-content');

function currentTopic() {
  return TOPICS.find((t) => t.id === state.selectedTopicId);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderResultTable(result) {
  if (!result.ok) {
    return `<div class="result-error">⚠ ${escapeHtml(result.error)}</div>`;
  }
  if (result.rows.length === 0) {
    return `<div class="result-empty">Query ran successfully — 0 rows returned.</div>`;
  }
  const head = result.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const rows = result.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${cell === null ? '<span class="null">NULL</span>' : escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="result-table-wrap"><table class="result-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
    <div class="result-meta">${result.rows.length} row(s)</div>`;
}

function renderTablesPanel(containerEl, tableNames) {
  if (!containerEl || !tableNames || tableNames.length === 0) return;
  let active = tableNames[0];

  function paint() {
    const tabs = tableNames
      .map((t) => `<button class="table-tab ${t === active ? 'active' : ''}" data-table="${t}">${escapeHtml(t)}</button>`)
      .join('');
    const result = runQuery(state.db, `SELECT * FROM ${active};`);
    containerEl.innerHTML = `
      <div class="table-tabs">${tabs}</div>
      <div class="table-panel-body">${renderResultTable(result)}</div>
    `;
    containerEl.querySelectorAll('.table-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        active = btn.dataset.table;
        paint();
      });
    });
  }

  paint();
}

// ---------- Sidebar ----------

function levelTier(levelStr) {
  if (levelStr.includes('Advanced')) return 'advanced';
  if (levelStr.includes('Intermediate')) return 'intermediate';
  return 'beginner';
}

function renderSidebar() {
  const items = TOPICS.map((topic, i) => {
    const progress = getTopicProgress(topic.id, topic.questions.length);
    const active = topic.id === state.selectedTopicId ? 'active' : '';
    const tier = levelTier(topic.level);
    const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
    const statusMark = progress.complete
      ? '<span class="topic-check">✓</span>'
      : `<span class="topic-count">${progress.done}/${progress.total}</span>`;
    return `
      <button class="topic-item ${active} ${progress.complete ? 'is-complete' : ''}" data-topic-id="${topic.id}">
        <span class="topic-index">${i + 1}</span>
        <div class="topic-item-body">
          <div class="topic-item-top">
            <span class="topic-title">${escapeHtml(topic.title)}</span>
            ${statusMark}
          </div>
          <div class="topic-item-meta">
            <span class="level-chip level-${tier}">${escapeHtml(topic.level)}</span>
          </div>
          <div class="topic-progress-track"><div class="topic-progress-fill" style="width:${pct}%"></div></div>
        </div>
      </button>`;
  }).join('');

  sidebarEl.innerHTML = `
    <div class="sidebar-heading">Curriculum</div>
    <div class="topic-list">${items}</div>
    <button id="reset-progress-btn" class="link-btn">Reset progress</button>
  `;

  sidebarEl.querySelectorAll('.topic-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedTopicId = btn.dataset.topicId;
      state.tab = 'lesson';
      state.questionIndex = 0;
      render();
    });
  });

  document.getElementById('reset-progress-btn').addEventListener('click', () => {
    if (confirm('Reset all progress? This clears every question you\'ve completed.')) {
      resetProgress();
      render();
    }
  });
}

function renderHeaderProgress() {
  const el = document.getElementById('header-progress');
  if (!el) return;
  const { done, total, percent } = getOverallProgress(TOPICS);
  el.innerHTML = `
    <div class="header-progress-label">${done} / ${total} questions mastered</div>
    <div class="header-progress-track"><div class="header-progress-fill" style="width:${percent}%"></div></div>
  `;
}

function renderScenarioBlock(scenario) {
  return `
    <section class="scenario-block">
      <div class="scenario-header">
        <span class="scenario-icon">💼</span>
        <h3>${escapeHtml(scenario.title)}</h3>
      </div>
      <p class="scenario-narrative">${scenario.narrative}</p>
      ${scenario.steps
        .map(
          (step, i) => `
        <div class="scenario-step">
          <div class="scenario-step-label">${escapeHtml(step.label)}</div>
          <pre class="example-sql">${escapeHtml(step.sql)}</pre>
          <p class="example-explanation">${step.explanation}</p>
          <div class="example-output" id="scenario-output-${i}">
            <div class="example-label">Live result</div>
            <div class="example-output-body">Running...</div>
          </div>
        </div>`
        )
        .join('')}
      <div class="scenario-takeaway"><strong>Takeaway:</strong> ${scenario.takeaway}</div>
    </section>
  `;
}

// ---------- Lesson tab ----------

function renderLesson(topic) {
  mainEl.innerHTML = `
    ${renderTabBar(topic)}
    <div class="lesson">
      <p class="lesson-intro">${topic.lesson.intro}</p>
      <section class="tables-panel-section">
        <h3>📊 The tables you'll use in this topic</h3>
        <p class="tables-panel-hint">This is the real data, exactly as it sits in the database — every example and practice question below pulls from these rows.</p>
        <div class="tables-panel" id="lesson-tables-panel"></div>
      </section>
      ${topic.lesson.sections
        .map(
          (s, i) => `
        <section class="lesson-section">
          <h3>${escapeHtml(s.heading)}</h3>
          <p>${s.body}</p>
          <div class="example-block">
            <div class="example-sql-wrap">
              <div class="example-label">SQL</div>
              <pre class="example-sql">${escapeHtml(s.example.sql)}</pre>
            </div>
            <p class="example-explanation">${s.example.explanation}</p>
            <div class="example-output" id="example-output-${i}">
              <div class="example-label">Live result</div>
              <div class="example-output-body">Running...</div>
            </div>
          </div>
        </section>`
        )
        .join('')}
      ${topic.lesson.scenario ? renderScenarioBlock(topic.lesson.scenario) : ''}
      <section class="lesson-tips">
        <h3>Tips to remember</h3>
        <ul>${topic.lesson.tips.map((t) => `<li>${t}</li>`).join('')}</ul>
      </section>
      <div class="lesson-cta">
        <button id="go-practice-btn" class="btn btn-primary">Practice this topic →</button>
      </div>
    </div>
  `;

  bindTabBar();
  renderTablesPanel(document.getElementById('lesson-tables-panel'), topic.tables);

  document.getElementById('go-practice-btn').addEventListener('click', () => {
    state.tab = 'practice';
    state.questionIndex = 0;
    render();
  });

  topic.lesson.sections.forEach((s, i) => {
    const result = runQuery(state.db, s.example.sql);
    const outEl = document.querySelector(`#example-output-${i} .example-output-body`);
    if (outEl) outEl.innerHTML = renderResultTable(result);
  });

  if (topic.lesson.scenario) {
    topic.lesson.scenario.steps.forEach((step, i) => {
      const result = runQuery(state.db, step.sql);
      const outEl = document.querySelector(`#scenario-output-${i} .example-output-body`);
      if (outEl) outEl.innerHTML = renderResultTable(result);
    });
  }
}

// ---------- Practice tab ----------

function renderTabBar(topic) {
  const progress = getTopicProgress(topic.id, topic.questions.length);
  return `
    <div class="tab-bar">
      <button class="tab-btn ${state.tab === 'lesson' ? 'active' : ''}" data-tab="lesson">📘 Lesson</button>
      <button class="tab-btn ${state.tab === 'practice' ? 'active' : ''}" data-tab="practice">✏️ Practice (${progress.done}/${progress.total})</button>
    </div>
  `;
}

function bindTabBar() {
  mainEl.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      state.questionIndex = 0;
      render();
    });
  });
}

function renderPractice(topic) {
  const questions = topic.questions;
  const q = questions[state.questionIndex];

  const pills = questions
    .map((qq, i) => {
      const correct = isQuestionCorrect(topic.id, qq.id);
      const cls = ['q-pill'];
      if (i === state.questionIndex) cls.push('active');
      if (correct) cls.push('correct');
      if (qq.difficulty) cls.push(`difficulty-dot-${qq.difficulty}`);
      return `<button class="${cls.join(' ')}" data-q-index="${i}" title="${escapeHtml(qq.difficulty || '')}">${correct ? '✓' : i + 1}</button>`;
    })
    .join('');

  const cached = state.feedbackCache[q.id];

  mainEl.innerHTML = `
    ${renderTabBar(topic)}
    <div class="practice">
      <div class="q-pills">${pills}</div>
      <div class="q-panel">
        <div class="q-prompt">
          <span class="q-number">Question ${state.questionIndex + 1} of ${questions.length}</span>
          ${q.difficulty ? `<span class="difficulty-badge difficulty-${q.difficulty}">${escapeHtml(q.difficulty)}</span>` : ''}
          <p>${escapeHtml(q.prompt)}</p>
          <details class="q-hint"><summary>Need a hint?</summary><p>${escapeHtml(q.hint)}</p></details>
        </div>
        <details class="tables-panel-details" open>
          <summary>📊 Reference table${q.tables.length > 1 ? 's' : ''}: ${q.tables.map(escapeHtml).join(', ')}</summary>
          <div class="tables-panel" id="practice-tables-panel"></div>
        </details>
        <div class="editor-wrap">
          <div class="editor-toolbar">
            <span>SQL Editor</span>
            <span class="editor-toolbar-hint">Ctrl+Enter to run</span>
          </div>
          <div id="editor-container"></div>
        </div>
        <div class="q-actions">
          <button id="run-btn" class="btn btn-primary">▶ Run &amp; Check (Ctrl+Enter)</button>
          <button id="solution-btn" class="btn btn-ghost">Show solution</button>
        </div>
        <div id="results-area">${cached ? renderResultTable(cached.result) : ''}</div>
        <div id="feedback-area">${cached ? renderFeedback(cached.feedback) : ''}</div>
        <div id="solution-area" class="hidden"></div>
      </div>
    </div>
  `;

  bindTabBar();
  renderTablesPanel(document.getElementById('practice-tables-panel'), q.tables);

  mainEl.querySelectorAll('.q-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.questionIndex = Number(btn.dataset.qIndex);
      render();
    });
  });

  const editorContainer = document.getElementById('editor-container');
  const initialSql = state.draftSql[q.id] ?? 'SELECT\n';
  const editor = createSqlEditor(editorContainer, {
    value: initialSql,
    onRun: () => runAndCheck(topic, q),
    theme: cmThemeName(getTheme()),
  });
  editor.setValue(initialSql);
  state.activeEditor = editor;
  editor.refresh();

  document.getElementById('run-btn').addEventListener('click', () => runAndCheck(topic, q));

  document.getElementById('solution-btn').addEventListener('click', () => {
    const area = document.getElementById('solution-area');
    const showing = !area.classList.contains('hidden');
    if (showing) {
      area.classList.add('hidden');
      area.innerHTML = '';
    } else {
      area.classList.remove('hidden');
      area.innerHTML = `
        <div class="solution-box">
          <div class="example-label">Reference solution</div>
          <pre class="example-sql">${escapeHtml(q.referenceQuery.trim())}</pre>
          <p>${q.explanation}</p>
        </div>`;
    }
  });
}

function renderFeedback(feedback) {
  const cls = feedback.correct ? 'feedback correct' : 'feedback incorrect';
  const icon = feedback.correct ? '🎉' : '🧭';
  return `
    <div class="${cls}">
      <div class="feedback-title">${icon} ${escapeHtml(feedback.title)}</div>
      <p>${escapeHtml(feedback.message)}</p>
    </div>
  `;
}

function runAndCheck(topic, question) {
  const sql = state.activeEditor.getValue();
  state.draftSql[question.id] = sql;

  const result = runQuery(state.db, sql);
  const feedback = gradeAnswer(state.db, question, sql);

  state.feedbackCache[question.id] = { result, feedback };

  document.getElementById('results-area').innerHTML = renderResultTable(result);
  document.getElementById('feedback-area').innerHTML = renderFeedback(feedback);

  if (feedback.correct) {
    markQuestionCorrect(topic.id, question.id);
    renderSidebar(); // update progress badges without touching the editor
    renderHeaderProgress();
    // Refresh just the tab bar + pills counts/marks without losing editor state.
    const tabBar = mainEl.querySelector('.tab-bar');
    if (tabBar) tabBar.outerHTML = renderTabBar(topic);
    bindTabBar();
    const pill = mainEl.querySelector(`.q-pill[data-q-index="${state.questionIndex}"]`);
    if (pill) {
      pill.classList.add('correct');
      pill.textContent = '✓';
    }
  }
}

// ---------- Schema modal ----------

function renderSchemaModal() {
  const tablesResult = runQuery(state.db, "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;");
  const tableNames = tablesResult.ok ? tablesResult.rows.map((r) => r[0]) : [];

  const content = tableNames
    .map((name) => {
      const cols = runQuery(state.db, `PRAGMA table_info(${name});`);
      const rows = cols.ok
        ? cols.rows.map((r) => `<tr><td>${escapeHtml(r[1])}</td><td>${escapeHtml(r[2])}</td></tr>`).join('')
        : '';
      return `
        <div class="schema-table">
          <div class="schema-table-name">${escapeHtml(name)}</div>
          <table class="schema-col-table"><tbody>${rows}</tbody></table>
        </div>`;
    })
    .join('');

  document.getElementById('schema-content').innerHTML = content;
}

// ---------- Root render ----------

function render() {
  renderSidebar();
  renderHeaderProgress();
  const topic = currentTopic();
  if (state.tab === 'lesson') {
    renderLesson(topic);
  } else {
    renderPractice(topic);
  }
}

function updateThemeToggleIcon() {
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = getTheme() === 'dark' ? '☀️' : '🌙';
}

async function main() {
  state.db = await createDatabase();
  document.getElementById('loading-overlay').classList.add('hidden');

  renderSchemaModal();
  const schemaBtn = document.getElementById('schema-btn');
  const schemaModal = document.getElementById('schema-modal');
  schemaBtn.addEventListener('click', () => schemaModal.classList.remove('hidden'));
  document.getElementById('schema-close').addEventListener('click', () => schemaModal.classList.add('hidden'));
  schemaModal.addEventListener('click', (e) => {
    if (e.target === schemaModal) schemaModal.classList.add('hidden');
  });

  updateThemeToggleIcon();
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const next = toggleTheme();
    updateThemeToggleIcon();
    if (state.activeEditor) state.activeEditor.setTheme(cmThemeName(next));
  });

  render();
}

main().catch((err) => {
  console.error(err);
  document.getElementById('loading-overlay').innerHTML = `<p class="load-error">Failed to load: ${escapeHtml(err.message || String(err))}</p>`;
});
