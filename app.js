'use strict';

const STORAGE_KEY = 'hanhKiem.v1';
const SCORE_KEYS = [
  'chuyenCan',
  'kyLuat',
  'yThucHocTap',
  'veSinh',
  'hoatDong',
];
const SCORE_INPUT_IDS = {
  chuyenCan: 'score-chuyen-can',
  kyLuat: 'score-ky-luat',
  yThucHocTap: 'score-y-thuc-hoc-tap',
  veSinh: 'score-ve-sinh',
  hoatDong: 'score-hoat-dong',
};

let state = { version: 1, selectedId: null, students: [] };
let editingId = null;

const studentForm = document.getElementById('student-form');
const studentName = document.getElementById('student-name');
const addStudentButton = document.getElementById('add-student');
const studentList = document.getElementById('student-list');
const formError = document.getElementById('form-error');
const scoreFieldset = document.getElementById('score-fieldset');
const scoreEmpty = document.getElementById('score-empty');
const scoreTotal = document.getElementById('score-total');
const scoreClass = document.getElementById('score-class');
const noteInput = document.getElementById('student-note');
const saveNoteButton = document.getElementById('save-note');
const summaryBody = document.getElementById('summary-body');
const exportCsvButton = document.getElementById('export-csv');
const searchInput = document.getElementById('search-input');

function emptyState() {
  return { version: 1, selectedId: null, students: [] };
}

function defaultScores() {
  return {
    chuyenCan: 0,
    kyLuat: 0,
    yThucHocTap: 0,
    veSinh: 0,
    hoatDong: 0,
  };
}

function isValidStudent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.id !== 'string' || value.id === '') return false;
  if (typeof value.name !== 'string' || value.name.trim() === '') return false;
  if (typeof value.note !== 'string') return false;
  if (typeof value.updatedAt !== 'number' || !Number.isFinite(value.updatedAt)) return false;

  const scores = value.scores;
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return false;

  return SCORE_KEYS.every((key) => typeof scores[key] === 'number' && Number.isFinite(scores[key]));
}

function showBanner(id) {
  const banner = document.getElementById(id);
  if (banner) banner.hidden = false;
}

function hideBanner(id) {
  const banner = document.getElementById(id);
  if (banner) banner.hidden = true;
}

function showDataError() {
  showBanner('data-error');
}

function showStorageError() {
  showBanner('storage-error');
}

function hideFormError() {
  if (formError) {
    formError.hidden = true;
    formError.textContent = '';
  }
}

function showFormError(message) {
  if (formError) {
    formError.hidden = false;
    formError.textContent = message;
  }
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    showDataError();
    return emptyState();
  }

  let parsed = null;
  try {
    parsed = raw === null ? null : JSON.parse(raw);
  } catch (error) {
    showDataError();
    return emptyState();
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return emptyState();
  }

  const students = [];
  if (Array.isArray(parsed.students)) {
    for (const item of parsed.students) {
      if (!isValidStudent(item)) continue;

      const scores = defaultScores();
      const sourceScores = item.scores && typeof item.scores === 'object' && !Array.isArray(item.scores)
        ? item.scores
        : {};

      for (const key of SCORE_KEYS) {
        scores[key] = Math.min(20, Math.max(0, Math.round(sourceScores[key])));
      }

      students.push({
        id: item.id,
        name: item.name.trim(),
        scores,
        note: item.note,
        updatedAt: item.updatedAt,
      });
    }
  }

  let selectedId = typeof parsed.selectedId === 'string' ? parsed.selectedId : null;
  if (selectedId && !students.some((student) => student.id === selectedId)) {
    selectedId = null;
  }

  return { version: 1, selectedId, students };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    hideBanner('storage-error');
    hideBanner('data-error');
  } catch (error) {
    showStorageError();
  }
}

function computeResult(scores) {
  const total = SCORE_KEYS.reduce((sum, key) => sum + (Number(scores[key]) || 0), 0);
  const classification = total >= 90 ? 'Tốt' : total >= 70 ? 'Khá' : total >= 50 ? 'Trung bình' : 'Yếu';
  return { total, classification };
}

function normalizeName(value) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function getSelectedStudent() {
  return state.students.find((student) => student.id === state.selectedId) || null;
}

function getSortedStudents() {
  return [...state.students].sort((a, b) => {
    const resultA = computeResult(a.scores);
    const resultB = computeResult(b.scores);
    if (resultB.total !== resultA.total) return resultB.total - resultA.total;
    return a.name.localeCompare(b.name, 'vi');
  });
}

function formatDateForFilename(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function csvEscape(value) {
  const valueString = String(value === null || value === undefined ? '' : value);
  const sanitized = /^[=+\-@\t\r]/.test(valueString) ? "'" + valueString : valueString;
  return /[",\r\n]/.test(sanitized) ? '"' + sanitized.replace(/"/g, '""') + '"' : sanitized;
}

function getFilteredStudents() {
  const query = normalizeName(searchInput ? searchInput.value : '');
  if (query === '') return state.students;
  return state.students.filter((student) => normalizeName(student.name).includes(query));
}

function renderStudents() {
  const list = studentList;
  list.textContent = '';

  const students = getFilteredStudents();
  if (students.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = state.students.length === 0 ? 'Chưa có học sinh' : 'Không tìm thấy học sinh';
    list.appendChild(empty);
    return;
  }

  for (const student of students) {
    const item = document.createElement('li');
    item.className = state.selectedId === student.id ? 'student-item is-selected' : 'student-item';

    if (state.editingId === student.id) {
      item.classList.add('editing');

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'student-edit-input';
      input.value = student.name;
      input.dataset.editId = student.id;

      const saveButton = document.createElement('button');
      saveButton.type = 'button';
      saveButton.className = 'btn btn-small';
      saveButton.textContent = 'Lưu';
      saveButton.dataset.action = 'save';
      saveButton.dataset.id = student.id;
      saveButton.addEventListener('mousedown', (event) => event.preventDefault());

      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'btn btn-small';
      cancelButton.textContent = 'Hủy';
      cancelButton.dataset.action = 'cancel';
      cancelButton.dataset.id = student.id;
      cancelButton.addEventListener('mousedown', (event) => event.preventDefault());

      item.appendChild(input);
      item.appendChild(saveButton);
      item.appendChild(cancelButton);
    } else {
      item.dataset.id = student.id;

      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'student-name';
      name.textContent = student.name;
      name.dataset.action = 'select';
      name.dataset.id = student.id;

      const meta = document.createElement('span');
      meta.className = 'student-meta';
      const result = computeResult(student.scores);
      meta.textContent = result.total + ' / ' + result.classification;

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn btn-small';
      editButton.textContent = 'Sửa';
      editButton.dataset.action = 'edit';
      editButton.dataset.id = student.id;

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'btn btn-small';
      deleteButton.textContent = 'Xóa';
      deleteButton.dataset.action = 'delete';
      deleteButton.dataset.id = student.id;

      item.appendChild(name);
      item.appendChild(meta);
      item.appendChild(editButton);
      item.appendChild(deleteButton);
    }

    list.appendChild(item);
  }
}

function renderSummary() {
  summaryBody.textContent = '';

  const sortedStudents = getSortedStudents();
  sortedStudents.forEach((student, index) => {
    const row = summaryBody.insertRow();
    const sttCell = row.insertCell();
    const nameCell = row.insertCell();
    const totalCell = row.insertCell();
    const classCell = row.insertCell();
    const noteCell = row.insertCell();

    const result = computeResult(student.scores);
    sttCell.textContent = String(index + 1);
    nameCell.textContent = student.name;
    totalCell.textContent = String(result.total);
    classCell.textContent = result.classification;
    noteCell.textContent = String(student.note || '').slice(0, 60);
  });
}

function updateScoreResult() {
  const selected = getSelectedStudent();
  const result = selected ? computeResult(selected.scores) : computeResult(defaultScores());
  scoreTotal.textContent = String(result.total);
  scoreClass.textContent = result.classification;
}

function clearScoreForm() {
  for (const key of SCORE_KEYS) {
    const input = document.getElementById(SCORE_INPUT_IDS[key]);
    if (input) input.value = '0';
  }
  updateScoreResult();
  saveNoteButton.disabled = true;
}

function updateScorePanel() {
  const selected = getSelectedStudent();
  const hasSelected = Boolean(selected);

  scoreFieldset.disabled = !hasSelected;
  scoreEmpty.hidden = hasSelected;
  saveNoteButton.disabled = !hasSelected;

  if (!hasSelected) {
    clearScoreForm();
    noteInput.value = '';
    return;
  }

  for (const key of SCORE_KEYS) {
    const input = document.getElementById(SCORE_INPUT_IDS[key]);
    if (input) input.value = String(selected.scores[key]);
  }
  noteInput.value = selected.note || '';
  updateScoreResult();
}

function updateAddButton() {
  addStudentButton.disabled = studentName.value.trim().length === 0;
}

function updateExportButton() {
  exportCsvButton.disabled = state.students.length === 0;
}

function selectStudent(id) {
  if (state.editingId) {
    state.editingId = null;
  }
  state.selectedId = id;
  saveState();
  renderStudents();
  updateScorePanel();
}

function addStudent() {
  const name = studentName.value.trim();
  if (!name) {
    showFormError('Tên không được để trống');
    return;
  }
  if (addStudentButton.disabled) return;

  const normalizedName = normalizeName(name);
  const duplicate = state.students.find((student) => normalizeName(student.name) === normalizedName);
  if (duplicate) {
    showFormError('Tên này đã có trong danh sách');
    return;
  }

  const student = {
    id: generateId(),
    name,
    scores: defaultScores(),
    note: '',
    updatedAt: Date.now(),
  };

  state.students.push(student);
  state.selectedId = student.id;
  saveState();
  renderStudents();
  renderSummary();
  selectStudent(student.id);
  studentName.value = '';
  updateAddButton();
  updateExportButton();
  hideFormError();
}

function deleteStudent(id) {
  const student = state.students.find((item) => item.id === id);
  if (!student) return;

  if (!window.confirm('Xóa học sinh ' + student.name + '?')) return;

  state.students = state.students.filter((item) => item.id !== id);
  if (state.selectedId === id) {
    state.selectedId = null;
  }

  saveState();
  renderStudents();
  renderSummary();
  updateScorePanel();
  updateExportButton();
}

function saveEdit(id) {
  const student = state.students.find((item) => item.id === id);
  if (!student) {
    state.editingId = null;
    renderStudents();
    return;
  }

  const input = studentList.querySelector('[data-edit-id]');
  const nextName = (input ? input.value : '').trim();

  if (!nextName) {
    if (input) input.value = student.name;
    state.editingId = null;
    renderStudents();
    showFormError('Tên không được để trống');
    return;
  }

  const duplicate = state.students.find((item) => item.id !== student.id && normalizeName(item.name) === normalizeName(nextName));
  if (duplicate) {
    if (input) input.value = student.name;
    state.editingId = null;
    renderStudents();
    showFormError('Tên này đã có trong danh sách');
    return;
  }

  student.name = nextName;
  state.editingId = null;
  hideFormError();
  saveState();
  renderStudents();
  renderSummary();

  if (state.selectedId === id) {
    updateScorePanel();
  }
}

function cancelEdit() {
  state.editingId = null;
  hideFormError();
  renderStudents();
}

function handleScoreInput(input) {
  const key = input.dataset.score;
  if (!key) return;

  const parsedValue = Number(input.value);
  const score = Number.isFinite(parsedValue) ? Math.min(20, Math.max(0, Math.round(parsedValue))) : 0;
  input.value = String(score);

  const selected = getSelectedStudent();
  if (selected) {
    selected.scores[key] = score;
    selected.updatedAt = Date.now();
    saveState();
    renderSummary();
    renderStudents();
  }

  updateScoreResult();
}

function saveNote() {
  const selected = getSelectedStudent();
  if (!selected) {
    saveNoteButton.disabled = true;
    return;
  }

  selected.note = noteInput.value.trim();
  selected.updatedAt = Date.now();
  saveState();
  renderSummary();
}

function exportCsv() {
  if (state.students.length === 0) return;

  const sortedStudents = getSortedStudents();
  const rows = [
    ['Tên', 'Tổng điểm', 'Xếp loại', 'Nhận xét'],
  ];

  for (const student of sortedStudents) {
    const result = computeResult(student.scores);
    rows.push([
      student.name,
      String(result.total),
      result.classification,
      String(student.note || ''),
    ]);
  }

  const csv = rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hanh-kiem-' + formatDateForFilename(new Date()) + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  studentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    addStudent();
  });

  studentName.addEventListener('input', updateAddButton);
  searchInput.addEventListener('input', () => renderStudents());
  studentName.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addStudent();
    }
  });

  addStudentButton.addEventListener('click', () => addStudent());

  studentList.addEventListener('click', (event) => {
    const actionButton = event.target.closest('button');
    const action = actionButton ? actionButton.dataset.action : null;

    if (action === 'edit') {
      state.editingId = actionButton.dataset.id;
      hideFormError();
      renderStudents();
      const editInput = studentList.querySelector('[data-edit-id]');
      if (editInput) editInput.focus();
      return;
    }

    if (action === 'save') {
      saveEdit(actionButton.dataset.id);
      return;
    }

    if (action === 'cancel') {
      cancelEdit();
      return;
    }

    if (action === 'delete') {
      deleteStudent(actionButton.dataset.id);
      return;
    }

    const row = event.target.closest('[data-id]');
    if (row) {
      selectStudent(row.dataset.id);
    }
  });

  scoreFieldset.addEventListener('input', (event) => {
    if (event.target && event.target.dataset && event.target.dataset.score) {
      handleScoreInput(event.target);
    }
  });

  saveNoteButton.addEventListener('click', () => saveNote());
  exportCsvButton.addEventListener('click', () => exportCsv());

  studentList.addEventListener('keydown', (event) => {
    const input = event.target;
    if (input && input.dataset && input.dataset.editId) {
      if (event.key === 'Enter') {
        event.preventDefault();
        saveEdit(input.dataset.editId);
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelEdit();
      }
    }
  });

  studentList.addEventListener('focusout', (event) => {
    const input = event.target;
    if (input && input.dataset && input.dataset.editId) {
      const item = input.closest('li');
      const relatedTarget = event.relatedTarget;
      if (relatedTarget && item && item.contains(relatedTarget)) {
        return;
      }
      saveEdit(input.dataset.editId);
    }
  });
}

function init() {
  state = loadState();
  renderStudents();
  renderSummary();
  updateScorePanel();
  updateAddButton();
  updateExportButton();
  bindEvents();
}

init();
