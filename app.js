// Simple vanilla JS port of the React TodoApp
const lists = [
  { id: "today", name: "Ngày của Tôi", icon: "☀️" },
  { id: "important", name: "Quan trọng", icon: "★" },
  { id: "planned", name: "Đã lập kế hoạch", icon: "🗓️" },
];

let state = {
  activeList: "today",
  tasks: {},
  newTask: "",
  dueDate: "",
  reminder: "",
  view: "list",
  search: "",
  darkMode: false,
  editingTaskId: null,
};

// Elements
const listsNode = document.getElementById('lists');
const currentListName = document.getElementById('current-list-name');
const tasksNode = document.getElementById('tasks');
const noTasks = document.getElementById('no-tasks');
const newTaskInput = document.getElementById('new-task');
const dueInput = document.getElementById('due-date');
const reminderInput = document.getElementById('reminder');
const addBtn = document.getElementById('add-btn');
const toggleViewBtn = document.getElementById('toggle-view');
const searchInput = document.getElementById('search');
const toggleDarkBtn = document.getElementById('toggle-dark');
const editModal = document.getElementById('edit-modal');
const editText = document.getElementById('edit-text');
const editDue = document.getElementById('edit-due');
const editReminder = document.getElementById('edit-reminder');
const closeEdit = document.getElementById('close-edit');
const cancelEdit = document.getElementById('cancel-edit');
const saveEdit = document.getElementById('save-edit');
const currentDateNode = document.getElementById('current-date');

// Language handling
const userLang = navigator.language.split('-')[0] || 'en';
const currentLang = translations[userLang] ? userLang : 'en';

function translateUI() {
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.getAttribute('data-i18n');
    element.textContent = translations[currentLang][key];
  });
  
  document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
    const key = element.getAttribute('data-i18n-placeholder');
    element.placeholder = translations[currentLang][key];
  });
}

// Call translation on page load
document.addEventListener('DOMContentLoaded', translateUI);

function formatVNDate(date) {
  const days = ['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
  const dayName = days[date.getDay()];
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2,'0');
  const minutes = String(date.getMinutes()).padStart(2,'0');
  return `${dayName}, ${day} tháng ${month} - ${hours}:${minutes}`;
}

function updateDateTime() {
  const now = new Date();
  currentDateNode.textContent = formatVNDate(now);
}

// Cập nhật mỗi phút để tiết kiệm tài nguyên, lần đầu chạy ngay
updateDateTime();
setInterval(updateDateTime, 1000 * 60);

function renderLists() {
  listsNode.innerHTML = '';
  lists.forEach(l => {
    const btn = document.createElement('button');
    btn.className = 'list-btn' + (state.activeList === l.id ? ' active' : '');
    btn.innerHTML = `<span style="font-size:18px">${l.icon}</span> ${l.name}`;

    // thêm badge số lượng
    const count = (state.tasks[l.id] || []).length;
    const badge = document.createElement('span');
    badge.className = 'count-badge';
    badge.textContent = count;
    btn.appendChild(badge);

    btn.addEventListener('click', () => { state.activeList = l.id; render(); });
    listsNode.appendChild(btn);
  });
}

// Helpers để đồng bộ task giữa các list
function updateTaskInAllLists(id, updater) {
  Object.keys(state.tasks).forEach(listId => {
    state.tasks[listId] = (state.tasks[listId] || []).map(t =>
      t.id === id ? updater({ ...t }) : t
    );
  });
}

function ensureTaskInList(task, listId) {
  state.tasks[listId] = state.tasks[listId] || [];
  if (!state.tasks[listId].some(t => t.id === task.id)) {
    state.tasks[listId].push({ ...task });
  }
}

function removeTaskFromList(id, listId) {
  state.tasks[listId] = (state.tasks[listId] || []).filter(t => t.id !== id);
}

function findTaskById(id) {
  for (const listId of Object.keys(state.tasks)) {
    const t = (state.tasks[listId] || []).find(x => x.id === id);
    if (t) return { task: t, listId };
  }
  return null;
}

// Thay thế add/toggle/delete/edit để đồng bộ
function addTask() {
  const text = newTaskInput.value.trim();
  if(!text) return;
  const obj = { id: Date.now(), text, done:false, important:false, dueDate: dueInput.value || null, reminder: reminderInput.value || null };

  // đảm bảo tồn tại mảng cho các list
  state.tasks[state.activeList] = state.tasks[state.activeList] || [];
  state.tasks[state.activeList].push({ ...obj });

  // nếu có dueDate -> thêm vào planned
  if (obj.dueDate) {
    ensureTaskInList(obj, 'planned');
  }

  // nếu quan trọng -> thêm vào important
  if (obj.important) {
    ensureTaskInList(obj, 'important');
  }

  newTaskInput.value = '';
  dueInput.value = '';
  reminderInput.value = '';
  render();
}

function toggleTask(id, field='done') {
  // Toggle trên mọi danh sách nơi task xuất hiện
  updateTaskInAllLists(id, t => ({ ...t, [field]: !t[field] }));

  if (field === 'important') {
    // Lấy trạng thái sau khi toggle
    const found = findTaskById(id);
    if (found) {
      if (found.task.important) {
        ensureTaskInList(found.task, 'important');
      } else {
        removeTaskFromList(id, 'important');
      }
    }
  }

  render();
}

function deleteTask(id) {
  // Xóa khỏi mọi danh sách
  Object.keys(state.tasks).forEach(listId => {
    state.tasks[listId] = (state.tasks[listId] || []).filter(t => t.id !== id);
  });
  render();
}

function startEditTask(task) {
  // Lấy phiên bản chính của task (nếu có trên danh sách khác)
  const found = findTaskById(task.id) || { task };
  state.editingTaskId = found.task.id;
  editText.value = found.task.text;
  editDue.value = found.task.dueDate || '';
  editReminder.value = found.task.reminder || '';
  editModal.classList.remove('hidden');
}

function saveEditTask() {
  // Cập nhật nội dung trên mọi danh sách
  updateTaskInAllLists(state.editingTaskId, t => ({ ...t, text: editText.value, dueDate: editDue.value || null, reminder: editReminder.value || null }));

  // Đồng bộ planned theo dueDate
  const any = findTaskById(state.editingTaskId);
  if (any) {
    if (any.task.dueDate) {
      ensureTaskInList(any.task, 'planned');
    } else {
      removeTaskFromList(state.editingTaskId, 'planned');
    }
  }

  state.editingTaskId = null;
  editModal.classList.add('hidden');
  editText.value = '';
  editDue.value = '';
  editReminder.value = '';
  render();
}

function renderTasks() {
  const query = state.search.trim().toLowerCase();

  // Nếu có truy vấn tìm kiếm thì tìm trong tất cả các danh sách
  if (query) {
    const matches = [];
    Object.keys(state.tasks).forEach(listId => {
      (state.tasks[listId] || []).forEach(t => {
        if (t.text.toLowerCase().includes(query)) {
          matches.push({ task: t, listId });
        }
      });
    });

    tasksNode.innerHTML = '';
    if (matches.length === 0) {
      noTasks.style.display = 'block';
      tasksNode.style.display = 'none';
      return;
    }

    noTasks.style.display = 'none';
    tasksNode.style.display = 'block';

    matches.forEach(({ task, listId }) => {
      const li = document.createElement('li');
      li.className = 'task';
      const left = document.createElement('div'); left.className = 'left';
      const row = document.createElement('div'); row.className = 'row';
      const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = task.done; chk.addEventListener('change', ()=> toggleTask(task.id,'done'));
      const span = document.createElement('span'); span.textContent = task.text; if(task.done) span.style.textDecoration='line-through', span.style.color='#9ca3af';

      // nhỏ hiển thị tên list nguồn
      const badge = document.createElement('span');
      const listObj = lists.find(l => l.id === listId);
      badge.textContent = listObj ? ` — ${listObj.name}` : '';
      badge.style.fontSize = '0.85rem'; badge.style.color = 'var(--muted)'; badge.style.marginLeft = '0.5rem';

      row.appendChild(chk); row.appendChild(span); row.appendChild(badge);
      left.appendChild(row);
      if(task.dueDate || task.reminder){
        const meta = document.createElement('div'); meta.className='meta';
        if(task.dueDate) { const s=document.createElement('span'); s.textContent='📅 '+task.dueDate; meta.appendChild(s); }
        if(task.reminder) { const s=document.createElement('span'); s.textContent='⏰ '+task.reminder; meta.appendChild(s); }
        left.appendChild(meta);
      }

      const actions = document.createElement('div'); actions.className='row';
      const editBtn = document.createElement('button'); editBtn.className='icon-btn'; editBtn.textContent='✎'; editBtn.addEventListener('click', ()=> startEditTask(task));
      const impBtn = document.createElement('button'); impBtn.className='icon-btn'; impBtn.textContent='★'; impBtn.style.color = task.important ? '#f59e0b' : '#9ca3af'; impBtn.addEventListener('click', ()=> toggleTask(task.id,'important'));
      const delBtn = document.createElement('button'); delBtn.className='icon-btn'; delBtn.textContent='🗑'; delBtn.style.color='#ef4444'; delBtn.addEventListener('click', ()=> deleteTask(task.id));
      actions.appendChild(editBtn); actions.appendChild(impBtn); actions.appendChild(delBtn);

      li.appendChild(left); li.appendChild(actions);
      tasksNode.appendChild(li);
    });

    return;
  }

  // Nếu không tìm kiếm — hành vi mặc định (hiển thị list hiện tại)
  const all = (state.tasks[state.activeList] || []).filter(t => t.text.toLowerCase().includes(state.search.toLowerCase()));
  tasksNode.innerHTML = '';
  if(all.length === 0) {
    noTasks.style.display = 'block';
    tasksNode.style.display = 'none';
    return;
  }
  noTasks.style.display = 'none';
  tasksNode.style.display = 'block';
  all.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task';
    const left = document.createElement('div'); left.className = 'left';
    const row = document.createElement('div'); row.className = 'row';
    const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = task.done; chk.addEventListener('change', ()=> toggleTask(task.id,'done'));
    const span = document.createElement('span'); span.textContent = task.text; if(task.done) span.style.textDecoration='line-through', span.style.color='#9ca3af';
    row.appendChild(chk); row.appendChild(span);
    left.appendChild(row);
    if(task.dueDate || task.reminder){
      const meta = document.createElement('div'); meta.className='meta';
      if(task.dueDate) { const s=document.createElement('span'); s.textContent='📅 '+task.dueDate; meta.appendChild(s); }
      if(task.reminder) { const s=document.createElement('span'); s.textContent='⏰ '+task.reminder; meta.appendChild(s); }
      left.appendChild(meta);
    }

    const actions = document.createElement('div'); actions.className='row';
    const editBtn = document.createElement('button'); editBtn.className='icon-btn'; editBtn.textContent='✎'; editBtn.addEventListener('click', ()=> startEditTask(task));
    const impBtn = document.createElement('button'); impBtn.className='icon-btn'; impBtn.textContent='★'; impBtn.style.color = task.important ? '#f59e0b' : '#9ca3af'; impBtn.addEventListener('click', ()=> toggleTask(task.id,'important'));
    const delBtn = document.createElement('button'); delBtn.className='icon-btn'; delBtn.textContent='🗑'; delBtn.style.color='#ef4444'; delBtn.addEventListener('click', ()=> deleteTask(task.id));
    actions.appendChild(editBtn); actions.appendChild(impBtn); actions.appendChild(delBtn);

    li.appendChild(left); li.appendChild(actions);
    tasksNode.appendChild(li);
  });
}

function render() {
  renderLists();
  currentListName.textContent = lists.find(l=>l.id===state.activeList).name;
  renderTasks();
  document.body.classList.toggle('dark', state.darkMode);
  toggleViewBtn.textContent = state.view === 'list' ? 'Lưới' : 'Danh sách';

  // Bật class grid trên ul#tasks khi đang ở chế độ grid
  if (state.view === 'grid') {
    tasksNode.classList.add('grid');
  } else {
    tasksNode.classList.remove('grid');
  }
}

// Events
addBtn.addEventListener('click', addTask);
newTaskInput.addEventListener('keydown', (e)=>{ if(e.key==='Enter') addTask(); });
searchInput.addEventListener('input', (e)=>{ state.search = e.target.value; renderTasks(); });
toggleViewBtn.addEventListener('click', ()=>{ state.view = state.view === 'list' ? 'grid' : 'list'; render(); });
toggleDarkBtn.addEventListener('click', ()=>{ state.darkMode = !state.darkMode; render(); });
closeEdit.addEventListener('click', ()=> editModal.classList.add('hidden'));
cancelEdit.addEventListener('click', ()=> { state.editingTaskId=null; editModal.classList.add('hidden'); });
saveEdit.addEventListener('click', saveEditTask);

render();
