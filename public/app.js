

const API = '/api';

const state = {
  projects: [],
  techs: [],
  filters: { q: '', tech: '', sort: 'date_desc' },
  view: 'grid',
  editingId: null,
  deleteId: null
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
  container: $('#projects-container'),
  empty: $('#empty-state'),
  resultsInfo: $('#results-info'),
  search: $('#search-input'),
  techFilter: $('#tech-filter'),
  sortSelect: $('#sort-select'),
  btnAdd: $('#btn-add'),
  modal: $('#modal'),
  modalTitle: $('#modal-title'),
  form: $('#project-form'),
  projectId: $('#project-id'),
  confirmModal: $('#confirm-modal'),
  confirmText: $('#confirm-text'),
  btnConfirmDelete: $('#btn-confirm-delete'),
  toastContainer: $('#toast-container'),
  viewGrid: $('#view-grid'),
  viewList: $('#view-list')
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function clearFormErrors() {
  $$('.form-error').forEach((el) => (el.textContent = ''));
}

function setFormError(field, msg) {
  const el = $(`#error-${field}`);
  if (el) el.textContent = msg;
}

async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API}${path}`, opts);
  const json = await res.json();

  if (!res.ok) {
    const err = new Error(json.error || 'Ошибка сервера');
    err.status = res.status;
    throw err;
  }
  return json;
}

async function loadProjects() {
  const params = new URLSearchParams();
  if (state.filters.q) params.set('q', state.filters.q);
  if (state.filters.tech) params.set('tech', state.filters.tech);
  if (state.filters.sort) params.set('sort', state.filters.sort);

  const { data } = await api('GET', `/projects?${params}`);
  state.projects = data;
  renderProjects();
}

async function loadTechs() {
  const { data } = await api('GET', '/techs');
  state.techs = data;
  renderTechFilter();
}

function renderTechFilter() {
  const current = els.techFilter.value;
  els.techFilter.innerHTML = '<option value="">Все</option>';
  state.techs.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    if (t === current) opt.selected = true;
    els.techFilter.appendChild(opt);
  });
}

function renderProjects() {
  const { projects, view } = state;

  els.container.className = `projects projects--${view}`;
  els.resultsInfo.textContent =
    projects.length === 0
      ? ''
      : `Найдено: ${projects.length} ${pluralize(projects.length, 'проект', 'проекта', 'проектов')}`;

  if (projects.length === 0) {
    els.container.innerHTML = '';
    els.empty.hidden = false;
    return;
  }

  els.empty.hidden = true;

  els.container.innerHTML = projects
    .map(
      (p) => `
    <article class="card" data-id="${p.id}">
      <div class="card__header">
        <h3 class="card__title">${escapeHtml(p.title)}</h3>
        <time class="card__date" datetime="${escapeHtml(p.date)}">${formatDate(p.date)}</time>
      </div>
      ${p.description ? `<p class="card__desc">${escapeHtml(p.description)}</p>` : ''}
      <div class="card__tags">
        ${p.tech_stack
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
          .join('')}
      </div>
      <div class="card__footer">
        ${
          p.link
            ? `<a class="card__link" href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer">Открыть →</a>`
            : '<span></span>'
        }
        <div class="card__actions">
          <button type="button" class="btn btn--sm btn--ghost btn-edit" data-id="${p.id}" aria-label="Редактировать ${escapeHtml(p.title)}">✎</button>
          <button type="button" class="btn btn--sm btn--danger btn-delete" data-id="${p.id}" aria-label="Удалить ${escapeHtml(p.title)}">✕</button>
        </div>
      </div>
    </article>
  `
    )
    .join('');
}

function pluralize(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

function openModal(project = null) {
  clearFormErrors();
  els.form.reset();

  if (project) {
    state.editingId = project.id;
    els.modalTitle.textContent = 'Редактировать проект';
    els.projectId.value = project.id;
    $('#title').value = project.title;
    $('#description').value = project.description || '';
    $('#tech_stack').value = project.tech_stack;
    $('#link').value = project.link || '';
    $('#date').value = project.date;
  } else {
    state.editingId = null;
    els.modalTitle.textContent = 'Новый проект';
    els.projectId.value = '';
    $('#date').value = new Date().toISOString().slice(0, 10);
  }

  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
  $('#title').focus();
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = '';
  state.editingId = null;
}

function openConfirm(id, title) {
  state.deleteId = id;
  els.confirmText.textContent = `Удалить «${title}»? Это действие нельзя отменить.`;
  els.confirmModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeConfirm() {
  els.confirmModal.hidden = true;
  document.body.style.overflow = '';
  state.deleteId = null;
}

function validateForm() {
  clearFormErrors();
  let valid = true;

  const title = $('#title').value.trim();
  const tech = $('#tech_stack').value.trim();
  const date = $('#date').value;
  const link = $('#link').value.trim();

  if (!title) {
    setFormError('title', 'Название обязательно');
    valid = false;
  } else if (title.length > 200) {
    setFormError('title', 'Не более 200 символов');
    valid = false;
  }

  if (!tech) {
    setFormError('tech_stack', 'Укажите хотя бы одну технологию');
    valid = false;
  }

  if (!date) {
    setFormError('date', 'Дата обязательна');
    valid = false;
  }

  if (link) {
    try {
      new URL(link);
    } catch {
      setFormError('link', 'Некорректный URL');
      valid = false;
    }
  }

  return valid;
}

function bindEvents() {
  let searchTimer;
  els.search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.filters.q = els.search.value.trim();
      loadProjects().catch(handleError);
    }, 300);
  });

  els.techFilter.addEventListener('change', () => {
    state.filters.tech = els.techFilter.value;
    loadProjects().catch(handleError);
  });

  els.sortSelect.addEventListener('change', () => {
    state.filters.sort = els.sortSelect.value;
    loadProjects().catch(handleError);
  });

  els.viewGrid.addEventListener('click', () => setView('grid'));
  els.viewList.addEventListener('click', () => setView('list'));

  els.btnAdd.addEventListener('click', () => openModal());

  els.modal.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.modal.hidden) closeModal();
      if (!els.confirmModal.hidden) closeConfirm();
    }
  });

  els.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload = {
      title: $('#title').value.trim(),
      description: $('#description').value.trim(),
      tech_stack: $('#tech_stack').value.trim(),
      link: $('#link').value.trim(),
      date: $('#date').value
    };

    try {
      if (state.editingId) {
        await api('PUT', `/projects/${state.editingId}`, payload);
        showToast('Проект обновлён');
      } else {
        await api('POST', '/projects', payload);
        showToast('Проект добавлен');
      }
      closeModal();
      await Promise.all([loadProjects(), loadTechs()]);
    } catch (err) {
      handleError(err);
    }
  });

  els.container.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.btn-edit');
    const delBtn = e.target.closest('.btn-delete');

    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      const project = state.projects.find((p) => p.id === id);
      if (project) openModal(project);
    }

    if (delBtn) {
      const id = Number(delBtn.dataset.id);
      const project = state.projects.find((p) => p.id === id);
      if (project) openConfirm(id, project.title);
    }
  });

  els.confirmModal.querySelectorAll('[data-close-confirm]').forEach((el) => {
    el.addEventListener('click', closeConfirm);
  });

  els.btnConfirmDelete.addEventListener('click', async () => {
    if (!state.deleteId) return;
    try {
      await api('DELETE', `/projects/${state.deleteId}`);
      showToast('Проект удалён');
      closeConfirm();
      await Promise.all([loadProjects(), loadTechs()]);
    } catch (err) {
      handleError(err);
    }
  });
}

function setView(view) {
  state.view = view;
  els.viewGrid.classList.toggle('is-active', view === 'grid');
  els.viewList.classList.toggle('is-active', view === 'list');
  els.viewGrid.setAttribute('aria-pressed', view === 'grid');
  els.viewList.setAttribute('aria-pressed', view === 'list');
  renderProjects();
}

function handleError(err) {
  console.error(err);
  showToast(err.message || 'Произошла ошибка', 'error');
}

async function init() {
  bindEvents();
  try {
    await Promise.all([loadProjects(), loadTechs()]);
  } catch (err) {
    handleError(err);
  }
}

init();