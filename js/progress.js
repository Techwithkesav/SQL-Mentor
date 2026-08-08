// Local-only progress tracking (no accounts/backend — lives in this browser).
const STORAGE_KEY = 'sql-mentor-progress-v1';

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function save(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = load();

export function markQuestionCorrect(topicId, questionId) {
  if (!state[topicId]) state[topicId] = {};
  state[topicId][questionId] = true;
  save(state);
}

export function isQuestionCorrect(topicId, questionId) {
  return !!(state[topicId] && state[topicId][questionId]);
}

export function getTopicProgress(topicId, totalQuestions) {
  const done = state[topicId] ? Object.keys(state[topicId]).length : 0;
  return { done, total: totalQuestions, complete: done >= totalQuestions && totalQuestions > 0 };
}

export function resetProgress() {
  state = {};
  save(state);
}

export function getOverallProgress(topics) {
  let done = 0;
  let total = 0;
  topics.forEach((topic) => {
    const p = getTopicProgress(topic.id, topic.questions.length);
    done += p.done;
    total += p.total;
  });
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
}
