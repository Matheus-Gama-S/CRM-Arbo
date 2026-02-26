// CONFIGURAÇÃO DA API (Centralizada em config.js)
// API_BASE_URL agora vem de CONFIG.API_BASE_URL
let authToken = null;

// =============================================================================
// FUNÇÕES DE MÁSCARA PARA CAMPOS
// =============================================================================

/**
 * Aplica máscara de telefone brasileiro: (XX) XXXXX-XXXX
 */
function aplicarMascaraTelefone(input) {
    let valor = input.value.replace(/\D/g, ''); // Remove tudo que não é dígito

    if (valor.length > 11) {
        valor = valor.substring(0, 11); // Limita a 11 dígitos
    }

    // Aplica a máscara
    if (valor.length <= 2) {
        valor = valor.replace(/(\d{0,2})/, '($1');
    } else if (valor.length <= 6) {
        valor = valor.replace(/(\d{2})(\d{0,4})/, '($1) $2');
    } else if (valor.length <= 10) {
        valor = valor.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else {
        valor = valor.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
    }

    input.value = valor;
}

/**
 * Aplica máscara de valor em reais: R$ 1.234,56
 */
function aplicarMascaraValor(input) {
    let valor = input.value.replace(/\D/g, ''); // Remove tudo que não é dígito

    if (valor === '') {
        input.value = '';
        return;
    }

    // Converte para número e divide por 100 para ter os centavos
    valor = (parseInt(valor) / 100).toFixed(2);

    // Formata como moeda brasileira
    valor = valor.replace('.', ',');
    valor = valor.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    input.value = 'R$ ' + valor;
}

/**
 * Remove a máscara de valor para obter o número puro
 */
function removerMascaraValor(valor) {
    if (!valor) return 0;
    // Remove R$, pontos e substitui vírgula por ponto
    return parseFloat(valor.replace(/[R$\s.]/g, '').replace(',', '.')) || 0;
}

/**
 * Remove a máscara de telefone para obter apenas os dígitos
 */
function removerMascaraTelefone(valor) {
    if (!valor) return '';
    return valor.replace(/\D/g, '');
}

// =============================================================================
// VALIDACOES DE FORMULARIO (E-MAIL E DATAS)
// =============================================================================
function getFieldKey(input) {
    if (!input) return '';
    if (input.dataset.fieldKey) return input.dataset.fieldKey;
    const base = input.id || input.name || 'field';
    const unique = `${base}_${Math.random().toString(36).slice(2, 8)}`;
    input.dataset.fieldKey = unique;
    return unique;
}

function setFieldError(input, message) {
    if (!input) return;
    const key = getFieldKey(input);
    input.classList.add('input-error');
    let errorEl = null;
    if (input.parentElement) {
        errorEl = input.parentElement.querySelector(`.input-error-message[data-field-key="${key}"]`);
    }
    if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'input-error-message';
        errorEl.dataset.fieldKey = key;
        input.insertAdjacentElement('afterend', errorEl);
    }
    errorEl.textContent = message;
}

function clearFieldError(input) {
    if (!input) return;
    const key = getFieldKey(input);
    input.classList.remove('input-error');
    const errorEl = input.parentElement?.querySelector(`.input-error-message[data-field-key="${key}"]`);
    if (errorEl) errorEl.remove();
}

function normalizeEmailValue(value) {
    return (value || '').toString().trim().replace(/\s+/g, '');
}

function isValidEmailValue(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function setupEmailValidation(container) {
    const root = container || document;
    if (!root.querySelectorAll) return;

    root.querySelectorAll('input[type="email"]').forEach(input => {
        if (input.dataset.emailValidationBound === '1') return;
        input.dataset.emailValidationBound = '1';

        input.addEventListener('input', () => {
            const normalized = normalizeEmailValue(input.value);
            if (input.value !== normalized) input.value = normalized;
            if (!normalized) {
                clearFieldError(input);
                return;
            }
            if (isValidEmailValue(normalized)) {
                clearFieldError(input);
            }
        });

        input.addEventListener('blur', () => {
            validateEmailInput(input);
        });
    });
}

function validateEmailInput(input) {
    if (!input || input.disabled) return true;
    const normalized = normalizeEmailValue(input.value);
    if (input.value !== normalized) input.value = normalized;
    if (!normalized) {
        clearFieldError(input);
        return true;
    }
    if (!isValidEmailValue(normalized)) {
        setFieldError(input, 'E-mail inválido');
        return false;
    }
    clearFieldError(input);
    return true;
}

function validateEmailInputs(container) {
    const root = container || document;
    if (!root.querySelectorAll) return true;
    let firstInvalid = null;
    root.querySelectorAll('input[type="email"]').forEach(input => {
        const valid = validateEmailInput(input);
        if (!valid && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {
        firstInvalid.focus();
        return false;
    }
    return true;
}

function getTodayIsoDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function parseLocalDate(value) {
    if (!value) return null;
    const parts = value.split('-').map(Number);
    if (parts.length !== 3) return null;
    const [y, m, d] = parts;
    if (!y || !m || !d) return null;
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
        return null;
    }
    return date;
}

function isPastDateValue(value) {
    const date = parseLocalDate(value);
    if (!date) return false;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return date < today;
}

function shouldAllowPastDateField(fieldKey) {
    const normalized = String(fieldKey || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    return (
        normalized === 'data_abertura' ||
        normalized === 'dataabertura' ||
        normalized === 'abertura'
    );
}

function applyDateConstraints(container) {
    const root = container || document;
    if (!root.querySelectorAll) return;
    const today = getTodayIsoDate();

    root.querySelectorAll('input[type="date"]').forEach(input => {
        const fieldHint = input.dataset.campoPersonalizado || input.name || input.id || '';
        const allowPast = input.dataset.allowPast === '1' || shouldAllowPastDateField(fieldHint);
        if (allowPast) {
            input.dataset.allowPast = '1';
            input.removeAttribute('min');
        } else {
            input.setAttribute('min', today);
        }
        if (input.dataset.dateValidationBound === '1') return;
        input.dataset.dateValidationBound = '1';

        input.addEventListener('change', () => {
            validateDateInput(input);
        });
        input.addEventListener('blur', () => {
            validateDateInput(input);
        });
    });
}

function validateDateInput(input) {
    if (!input || input.disabled) return true;
    const value = (input.value || '').trim();
    if (!value) {
        clearFieldError(input);
        return true;
    }
    const parsed = parseLocalDate(value);
    if (!parsed) {
        setFieldError(input, 'Data inválida');
        return false;
    }
    if (isPastDateValue(value) && input.dataset.allowPast !== '1') {
        setFieldError(input, 'Data no passado não é permitida');
        return false;
    }
    clearFieldError(input);
    return true;
}

function validateDateInputs(container) {
    const root = container || document;
    if (!root.querySelectorAll) return true;
    let firstInvalid = null;
    root.querySelectorAll('input[type="date"]').forEach(input => {
        const valid = validateDateInput(input);
        if (!valid && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {
        firstInvalid.focus();
        return false;
    }
    return true;
}

/**
 * Formata valores para exibição baseado no tipo do campo
 */
function formatarValorParaExibicao(valor, tipo) {
    if (!valor && valor !== 0) return '—';

    switch (tipo) {
        case 'tel':
            // Formata telefone para exibição: (XX) XXXXX-XXXX
            const digitos = String(valor).replace(/\D/g, '');
            if (digitos.length === 11) {
                return `(${digitos.substring(0, 2)}) ${digitos.substring(2, 7)}-${digitos.substring(7)}`;
            } else if (digitos.length === 10) {
                return `(${digitos.substring(0, 2)}) ${digitos.substring(2, 6)}-${digitos.substring(6)}`;
            }
            return valor;

        case 'currency':
            // Formata valor para exibição: R$ 1.234,56
            const numero = parseFloat(valor);
            if (isNaN(numero)) return valor;
            return numero.toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            });

        default:
            return valor;
    }
}

// =============================================================================
// VARIÁVEIS GLOBAIS
// =============================================================================
const STORAGE_KEY = 'marketingCRM_v10';
const LABELS_KEY = 'marketingCRM_labels_v1';
const COLUMNS_KEY = 'marketingCRM_columns_v1';
let currentTask = null;
let currentTaskId = null;
let activeTaskId = null;
let userTimerIntervals = {};
let userTimerState = {};
let tasks = [];


// Helper: locate a task in the in-memory list by id.
// Some timer/UI code expects this helper to exist.
function getTaskById(taskId) {
    if (taskId == null) return null;
    const idStr = String(taskId);
    if (Array.isArray(tasks)) {
        return tasks.find(t => t && String(t.id) === idStr) || null;
    }
    return null;
}

let labels = [];
let columns = [];
let currentAreaId = null;
let currentAreaName = '';
let currentAreaTheme = null;
let currentViewMode = 'area';
let currentTemplate = null;
try {
    const cached = sessionStorage.getItem(`area_template_${areaId}`);
    if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed) currentTemplate = parsed;
    }
} catch (_) { }

let currentUser = { id: 1, name: 'Marketing', role: 'Usuario' };
let baseTitle = ''; // Para controle do título da página

function isDevOrCoordinator() {
    const nivel = (currentUser?.nivel_acesso || '').toLowerCase();
    return nivel === 'dev' || nivel === 'coordenador';
}

// =============================================================================
// PERMISSOES DE TIMER
// =============================================================================
function getTimerAccessLevel() {
    const nivel = (currentUser?.nivel_acesso || '').toLowerCase();
    const role = (currentUser?.role || '').toLowerCase();

    if (nivel === 'dev') return 'dev';
    if (nivel === 'coordenador') return 'coordinator';

    const isAdminRole = role === 'administrador' || role === 'admin' || role === 'adm';
    if (nivel === 'admin' || isAdminRole || currentUser?.isAdmin === true) return 'admin';

    return 'user';
}

function getTimerScopeAreaId() {
    return currentAreaId || currentUser?.area_id || null;
}

function shouldLimitTimersToArea() {
    return getTimerAccessLevel() !== 'dev';
}

function canManageTimerForUser(timerUserId, timerAreaId) {
    if (!currentUser) return false;

    if (String(timerUserId) === String(currentUser.id)) return true;

    const level = getTimerAccessLevel();
    if (level === 'dev') return true;

    if (level === 'admin' || level === 'coordinator') {
        const scopeArea = getTimerScopeAreaId();
        if (!scopeArea || !timerAreaId) return false;
        return String(timerAreaId) === String(scopeArea);
    }

    return false;
}

// =============================================================================
// USUÁRIOS DISPONÍVEIS (FILTRADO POR ÁREA)
// =============================================================================
// Responsáveis são carregados exclusivamente do backend por área:
// /api/usuarios?area_id=...

const AREA_USERS_CACHE = {}; // { [areaId]: Array<{id,name,email,role,raw}> }
let CURRENT_AREA_USERS = [];

function toFiniteNumberOrNull(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function extractAreaIdsFromUser(user) {
    if (!user || typeof user !== 'object') return [];

    const ids = new Set();
    const add = (v) => {
        const n = toFiniteNumberOrNull(v);
        if (n !== null) ids.add(n);
    };
    const addFromCollection = (col) => {
        if (!col) return;
        if (Array.isArray(col)) {
            col.forEach(item => {
                if (item && typeof item === 'object') {
                    add(item.id);
                    add(item.area_id);
                    add(item.areaId);
                } else {
                    add(item);
                }
            });
            return;
        }
        if (typeof col === 'string') {
            col.split(/[,\s;|]+/).forEach(add);
        }
    };

    add(user.area_id);
    add(user.areaId);
    add(user.area);
    add(user.current_area_id);
    add(user.currentAreaId);
    add(user.area_principal_id);
    add(user.areaPrincipalId);

    addFromCollection(user.area_ids);
    addFromCollection(user.areaIds);
    addFromCollection(user.areas);
    addFromCollection(user.usuario_areas);
    addFromCollection(user.usuarios_areas);
    addFromCollection(user.user_areas);
    addFromCollection(user.vinculos_areas);

    return Array.from(ids);
}

function userBelongsToArea(user, areaId) {
    const target = toFiniteNumberOrNull(areaId);
    if (target === null) return true;
    const areaIds = extractAreaIdsFromUser(user);
    return areaIds.includes(target);
}

function normalizeUser(u) {
    if (!u) return null;
    const areaIds = extractAreaIdsFromUser(u);
    return {
        id: Number(u.id),
        name: (u.nome || u.name || u.username || '').toString(),
        email: (u.email || '').toString(),
        role: (u.role || u.nivel_acesso || '').toString(),
        area_id: toFiniteNumberOrNull(u.area_id ?? u.areaId ?? areaIds[0] ?? null),
        areaIds: areaIds,
        raw: u
    };
}

function extractUsersArray(raw) {
    if (Array.isArray(raw)) return raw;
    if (!raw || typeof raw !== 'object') return [];
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.users)) return raw.users;
    if (Array.isArray(raw.usuarios)) return raw.usuarios;
    if (Array.isArray(raw.items)) return raw.items;
    return [];
}

function getMemberUserId(member) {
    if (!member || typeof member !== 'object') return null;
    const candidates = [
        member.usuario_id,
        member.userId,
        member.user_id,
        member.usuarioId,
        member.responsavel_id,
        member.responsavelId,
        member.id_usuario,
        member.usuario?.id,
        member.user?.id,
        member.id
    ];

    for (const candidate of candidates) {
        const parsed = toFiniteNumberOrNull(candidate);
        if (parsed !== null) return parsed;
    }

    return null;
}

function resolveUserIdByName(name) {
    const normalized = String(name || '').trim().toLowerCase();
    if (!normalized) return null;
    const found = (CURRENT_AREA_USERS || []).find(u =>
        String(u?.name || '').trim().toLowerCase() === normalized
    );
    return toFiniteNumberOrNull(found?.id);
}

function normalizeTaskMember(rawMember) {
    if (!rawMember || typeof rawMember !== 'object') return null;

    const assignmentId = toFiniteNumberOrNull(
        rawMember.id ?? rawMember.vinculo_id ?? rawMember.relacao_id ?? null
    );
    let userId = toFiniteNumberOrNull(
        rawMember.usuario_id ??
        rawMember.user_id ??
        rawMember.userId ??
        rawMember.usuarioId ??
        rawMember.responsavel_id ??
        rawMember.responsavelId ??
        rawMember.id_usuario ??
        rawMember.usuario?.id ??
        rawMember.user?.id ??
        null
    );

    if (userId === null) {
        userId = resolveUserIdByName(
            rawMember.nome_responsavel || rawMember.nome || rawMember.name || ''
        );
    }

    if (userId === null && assignmentId !== null) {
        // Fallback para manter compatibilidade com payloads antigos
        userId = assignmentId;
    }

    return {
        id: assignmentId ?? userId ?? null,
        assignment_id: assignmentId,
        usuario_id: userId,
        userId: userId,
        responsavel_id: userId,
        name: String(
            rawMember.nome_responsavel ||
            rawMember.nome ||
            rawMember.name ||
            (userId !== null ? `Usuário ${userId}` : 'Usuário')
        ),
        email: String(rawMember.email || rawMember.usuario_email || rawMember.user_email || ''),
        raw: rawMember
    };
}

function normalizeUserIdForCompare(value) {
    if (value === null || value === undefined) return null;
    const raw = String(value).trim();
    if (!raw) return null;

    const asNumber = Number(raw);
    if (Number.isFinite(asNumber)) {
        return String(asNumber);
    }

    return raw.toLowerCase();
}

function getCurrentAreaUserIdSet() {
    const ids = (getAvailableUsers() || [])
        .map(u => normalizeUserIdForCompare(u?.id))
        .filter(Boolean);
    return new Set(ids);
}

function recordBelongsToArea(record, areaId = currentAreaId) {
    const target = toFiniteNumberOrNull(areaId);
    if (target === null) return true;
    const ids = extractAreaIdsFromUser(record);
    if (!ids.length) return true;
    return ids.includes(target);
}

function isUserAllowedInCurrentArea(userId) {
    const uid = normalizeUserIdForCompare(userId);
    if (!uid) return false;
    if (!currentAreaId) return true;

    const allowedIds = getCurrentAreaUserIdSet();
    const currentUid = normalizeUserIdForCompare(currentUser?.id);

    if (!allowedIds.size) {
        // Fallback when area users are not loaded yet: at least keep current user visible.
        return currentUid ? currentUid === uid : true;
    }

    if (allowedIds.has(uid)) {
        return true;
    }

    return currentUid ? currentUid === uid : false;
}

async function loadUsersForArea(areaId, force = false) {
    if (!areaId) {
        CURRENT_AREA_USERS = [];
        return CURRENT_AREA_USERS;
    }

    if (!force && Array.isArray(AREA_USERS_CACHE[areaId])) {
        CURRENT_AREA_USERS = AREA_USERS_CACHE[areaId];
        return CURRENT_AREA_USERS;
    }

    try {
        const endpoint = `/api/usuarios?area_id=${encodeURIComponent(areaId)}`;
        const resp = await fetchAPI(endpoint, { method: 'GET' });

        if (!resp.ok) {
            console.warn('⚠️ Não foi possível listar usuários da área:', areaId, 'status:', resp.status);
            AREA_USERS_CACHE[areaId] = [];
            CURRENT_AREA_USERS = [];
            return CURRENT_AREA_USERS;
        }

        const data = await resp.json();
        const list = extractUsersArray(data);
        const normalized = list.map(normalizeUser).filter(Boolean);

        // Fonte única para responsáveis: usuários cadastrados na área selecionada
        AREA_USERS_CACHE[areaId] = normalized;
        CURRENT_AREA_USERS = normalized;
        return CURRENT_AREA_USERS;
    } catch (e) {
        console.error('❌ Erro ao carregar usuários da área:', e);
        AREA_USERS_CACHE[areaId] = [];
        CURRENT_AREA_USERS = [];
        return CURRENT_AREA_USERS;
    }
}

function getAvailableUsers() {
    // Sempre retorna estritamente a lista de usuários da área atual
    return Array.isArray(CURRENT_AREA_USERS) ? CURRENT_AREA_USERS : [];
}

// =============================================================================
// EMPRESAS (MULTI-VALOR)
// =============================================================================
const EMPRESA_OPTIONS = [
    'AD Viagens',
    'AD Feiras',
    'Ahoba',
    'Casa do Agente',
    'Conecta',
    'Diversa',
    'Globalis',
    'Kompleta',
    'Like',
    'Ucan',
    'ViroTrip'
];

function renderEmpresaSelectOptions(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = '<option value="">Selecione uma empresa</option>' +
        EMPRESA_OPTIONS.map(e => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`).join('');
}

function parseEmpresaList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) {
        return raw.map(v => String(v || '').trim()).filter(Boolean);
    }
    if (typeof raw !== 'string') return [];
    const trimmed = raw.trim();
    if (!trimmed) return [];

    try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
            return parsed.map(v => String(v || '').trim()).filter(Boolean);
        }
    } catch (_) {
        // ignore
    }

    return trimmed
        .split(/\r?\n|;/)
        .map(v => v.trim())
        .filter(Boolean);
}

function formatEmpresaListForStorage(list) {
    if (!Array.isArray(list) || list.length === 0) return null;
    const cleaned = list.map(v => String(v || '').trim()).filter(Boolean);
    if (cleaned.length === 0) return null;
    return JSON.stringify(cleaned);
}

function renderEmpresaListHtml(list) {
    if (!Array.isArray(list) || list.length === 0) return '—';
    return list.map(v => escapeHtml(v)).join('<br>');
}

function getEmpresaListFromDom(listId) {
    const container = document.getElementById(listId);
    if (!container) return [];
    return Array.from(container.querySelectorAll('[data-empresa]'))
        .map(el => el.getAttribute('data-empresa'))
        .map(v => (v || '').trim())
        .filter(Boolean);
}

function renderEmpresaListToDom(listId, list) {
    const container = document.getElementById(listId);
    if (!container) return;
    const items = Array.isArray(list) ? list : [];
    if (items.length === 0) {
        container.innerHTML = '<div style="color: var(--text-secondary); font-size: 12px;">Nenhuma empresa adicionada</div>';
        return;
    }
    container.innerHTML = items.map((name, idx) => `
        <div class="empresa-chip" data-empresa="${escapeHtml(name)}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;background:var(--bg-tertiary);border-radius:8px;font-size:12px;margin:6px 0;">
            <span>${escapeHtml(name)}</span>
            <button type="button" onclick="removeEmpresaItem('${listId}', ${idx})" style="border:none;background:transparent;cursor:pointer;font-size:14px;line-height:1;">×</button>
        </div>
    `).join('');
}

function addEmpresaItem(mode) {
    const listId = mode === 'edit' ? 'editEmpresaList' : (mode === 'template' ? 'taskEmpresaList' : 'newCardEmpresaList');
    const selectId = mode === 'edit' ? 'editEmpresaSelect' : (mode === 'template' ? 'taskEmpresaSelect' : 'newCardEmpresaSelect');
    const selectEl = document.getElementById(selectId);
    if (!selectEl) return;
    const value = String(selectEl.value || '').trim();
    if (!value) return;

    const list = getEmpresaListFromDom(listId);
    if (list.some(v => v.toLowerCase() === value.toLowerCase())) {
        selectEl.value = '';
        return;
    }
    list.push(value);
    renderEmpresaListToDom(listId, list);
    selectEl.value = '';
}

function removeEmpresaItem(listId, index) {
    const list = getEmpresaListFromDom(listId);
    if (index < 0 || index >= list.length) return;
    list.splice(index, 1);
    renderEmpresaListToDom(listId, list);
}


function getUserNameById(userId) {
    if (userId == null) return 'Usuario';
    if (currentUser && String(currentUser.id) === String(userId)) {
        return currentUser.name || ('Usuario ' + userId);
    }
    const list = typeof getAvailableUsers === 'function' ? getAvailableUsers() : (CURRENT_AREA_USERS || []);
    const found = Array.isArray(list) ? list.find(u => String(u.id) === String(userId)) : null;
    if (found && found.name) return found.name;
    return 'Usuario ' + userId;
}

if (typeof window !== 'undefined') {
    window.getUserNameById = getUserNameById;
}

function getStorageKey(baseKey) {
    if (currentAreaId) {
        // ✅ Para modo "Minhas", inclui usuário na chave
        if (currentViewMode === 'mine' && currentUser && currentUser.id) {
            return `${baseKey}_area_${currentAreaId}_user_${currentUser.id}`;
        }
        return `${baseKey}_area_${currentAreaId}`;
    }
    return baseKey;
}

// =============================================================================
// CARREGAR TEMPLATE DA ÁREA
// =============================================================================

async function loadAreaTemplate(areaId) {
    try {
        const template = await getAreaTemplate(areaId);
        currentTemplate = template || null;
        try {
            if (currentTemplate) {
                sessionStorage.setItem(`area_template_${areaId}`, JSON.stringify(currentTemplate));
            }
        } catch (_) { }

        updateTemplateIndicator();
        return currentTemplate;
    } catch (error) {
        console.error('❌ Erro ao carregar template da área:', error);
        currentTemplate = null;
        updateTemplateIndicator();
        return null;
    }
}


// =============================================================================
// SELETOR DE MODO DE VISUALIZAÇÃO
// =============================================================================

function createViewModeSelector() {
    const header = document.querySelector('.header-actions');
    if (!header || document.getElementById('viewModeSelector')) return;

    const selectorHTML = `
        <div class="view-mode-selector" id="viewModeSelector">
            <button class="view-mode-btn ${currentViewMode === 'mine' ? 'active' : ''}" 
                    data-mode="mine" title="Ver apenas minhas tarefas">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                </svg>
                <span>Minhas</span>
            </button>
            <button class="view-mode-btn ${currentViewMode === 'area' ? 'active' : ''}" 
                    data-mode="area" title="Ver tarefas da área">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
                <span>Área</span>
            </button>
            <button class="view-mode-btn ${currentViewMode === 'principal' ? 'active' : ''}" 
                    data-mode="principal" title="Ver pipeline principal">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
                <span>Principal</span>
            </button>
        </div>
    `;

    const addTaskBtn = header.querySelector('.btn-add-task');
    if (addTaskBtn) {
        addTaskBtn.insertAdjacentHTML('beforebegin', selectorHTML);

        document.querySelectorAll('.view-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => handleViewModeChange(btn.dataset.mode));
        });
    }
}

async function handleViewModeChange(newMode) {
    if (currentViewMode === newMode) return;

    currentViewMode = newMode;

    document.querySelectorAll('.view-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === newMode);
    });

    const modeNames = {
        'mine': 'Minhas Tarefas',
        'area': 'Tarefas da Área',
        'principal': 'Pipeline Principal'
    };

    showToast({
        icon: '👁️',
        type: 'info',
        title: 'Modo alterado',
        message: `Visualizando: ${modeNames[newMode]}`
    });

    await loadTasks();
}


async function loadAreaInfo(areaId) {
    try {
        const response = await fetchAPI(`/api/areas/${areaId}`, { method: 'GET' });

        if (response.ok) {
            const data = await response.json();
            const area = data?.area || data;
            currentAreaName = area?.nome || area?.name || '';
            const areaColor = area?.cor_tema || area?.corTema || area?.cor || area?.color;
            if (areaColor) {
                document.documentElement.style.setProperty('--area-accent', areaColor);
            }
            const areaTheme = area?.tema || area?.theme || area?.modo_tema || area?.modoTema;
            if (areaTheme !== undefined && areaTheme !== null) {
                currentAreaTheme = normalizeThemeValue(areaTheme);
                applyTheme(currentAreaTheme);
            } else if (!currentAreaTheme) {
                currentAreaTheme = 'light';
                applyTheme(currentAreaTheme);
            }
            if (currentAreaName) {
                console.log(`✅ Área carregada: ${currentAreaName}`);
            }
            updateAreaIndicator();
        }
    } catch (error) {
        console.error('Erro ao carregar área:', error);
        currentAreaName = `Área ${areaId}`;
    }
}

function updateAreaIndicator() {
    const headerTitle = document.querySelector('.header-title h1');
    if (headerTitle && currentAreaName) {
        headerTitle.textContent = `Pipeline - ${currentAreaName}`;
    }
    document.title = currentAreaName ? `${currentAreaName} - CRM` : 'Pipeline - CRM';
}

// =============================================================================
// CONTROLE DE PERMISSÕES PARA TIMERS
// =============================================================================
function hasTimerPermission(task) {
    if (!currentUser) {
        console.error('❌ currentUser não está definido!');
        return false;
    }

    console.log('🔍 Verificando permissão de timer:', {
        user: currentUser.name,
        role: currentUser.role,
        isAdmin: currentUser.isAdmin,
        taskId: task.id,
        taskMembers: task.members
    });

    if (currentUser.isAdmin) {
        console.log('✅ Acesso permitido: Usuário é administrador');
        return true;
    }

    const isAssigned = task.members && task.members.some(m => {
        const memberUserId = getMemberUserId(m);
        const match = m.name === currentUser.name ||
            Number(memberUserId) === Number(currentUser.id) ||
            m.email === currentUser.email;

        if (match) {
            console.log('✅ Usuário encontrado nos membros:', m);
        }

        return match;
    });

    if (isAssigned) {
        console.log('✅ Acesso permitido: Usuário é membro da tarefa');
    } else {
        console.log('🚫 Acesso negado: Usuário não é membro da tarefa');
    }

    return isAssigned;
}

function showPermissionDenied() {
    showToast({
        icon: '🚫',
        type: 'error',
        title: 'Sem Permissão',
        message: 'Você só pode iniciar timers em tarefas atribuídas a você. Peça ao responsável para adicionar você como membro desta tarefa.'
    });
}

// =============================================================================
// VARIÁVEIS DE CONTROLE
// =============================================================================
let isEditMode = false;
let selectedLabelColor = '#61bd4f';
let selectedColumnColor = '#6366f1';
let toastTimeout = null;
let activeFilters = [];
let activePriorityFilters = [];
let activeMemberFilters = [];
let isOnlineMode = false;
let timerIntervals = {};

// Timer handles can be throttled/paused by the browser when the tab is not visible.
// We keep a timeout + interval per task to align ticks to real second boundaries.
let visibilitySnapshots = {}; // { [taskId]: { seconds, hiddenAt, msToNextSecond } }
let lastTimerResumeAt = 0;

function _clearTimerHandle(handle) {
    if (!handle) return;
    // Backwards compatibility: older code stored only an interval id (number)
    if (typeof handle === 'number') {
        clearInterval(handle);
        return;
    }
    if (handle.timeoutId) clearTimeout(handle.timeoutId);
    if (handle.intervalId) clearInterval(handle.intervalId);
}

function _getCurrentUserTimerStartedAt(task) {
    try {
        const userId = currentUser && currentUser.id;
        const activeUsers = task?.timer?.activeUsers;
        if (userId && Array.isArray(activeUsers)) {
            const me = activeUsers.find(u => (u && (u.id === userId || u.user_id === userId)));
            const started = me?.startedAt || me?.started_at;
            if (started) {
                const t = new Date(started).getTime();
                if (Number.isFinite(t)) return t;
            }
        }
        {
            const fallback = task?.timer?.startedAt || task?.timer?.started_at;
            const t = new Date(fallback).getTime();
            return Number.isFinite(t) ? t : Date.now();
        }
    } catch (_) {
        return Date.now();
    }
}

function _computeMsToNextSecond(startedAt, nowMs) {
    const now = nowMs ?? Date.now();
    const elapsed = Math.max(0, now - startedAt);
    const rem = elapsed % 1000;
    // If exactly on boundary, wait a full second to avoid double-rendering the same tick.
    const ms = rem === 0 ? 1000 : (1000 - rem);
    // Small minimum to avoid 0ms timeouts that can cause a "jump" feeling on quick tab switches.
    return Math.max(20, Math.min(1000, ms));
}

let syncInterval = null;
let timerIndicatorInterval = null;
let isPanelOpen = false;
let timerIndicatorRequestInFlight = false;
let lastTimerIndicatorFetchAt = 0;
let cachedIndicatorTimers = [];
const TIMER_INDICATOR_FETCH_THROTTLE = 2500;
let timerPanelRealtimeInterval = null;
let timerPanelLiveTimers = [];

// =============================================================================
// CONSTANTES DO TIMER - PERSISTÊNCIA AVANÇADA
// =============================================================================
const TIMER_STORAGE_KEY = 'marketingCRM_active_timers_v2';
const TIMER_PAUSED_KEY = 'marketingCRM_paused_timers_v1'; // ✅ NOVO: Rastreia timers pausados recentemente
const TIMER_SYNC_INTERVAL = 2000; // ✅ 2 segundos para sincronização rápida multi-usuário
const TIMER_UPDATE_INTERVAL = 1000; // 1 segundo para atualização visual
const TIMER_PAUSE_GRACE_PERIOD = 60000; // ✅ NOVO: 60 segundos de "proteção" após pausar
let timerSyncInterval = null;

const DEFAULT_COLUMNS = [
    { id: 1, name: 'Novo', color: '#0079bf' },
    { id: 2, name: 'Spam', color: '#eb5a46' },
    { id: 3, name: 'Nova Solicitação', color: '#0079bf' },
    { id: 4, name: 'To Do', color: '#ff9f1a' },
    { id: 5, name: 'Doing', color: '#f2d600' },
    { id: 6, name: 'Aprovação', color: '#00c2e0' },
    { id: 7, name: 'Fornecedores', color: '#61bd4f' },
    { id: 8, name: 'Impedimentos', color: '#ff80ce' },
    { id: 9, name: 'Recorrência', color: '#c377e0' },
    { id: 10, name: 'Done', color: '#61bd4f' }
];

const TOAST_MESSAGES = {
    logout: { icon: '\uD83D\uDC4B', type: 'info', title: 'At\u00E9 logo!', message: 'Voc\u00EA foi desconectado com sucesso' },
    cardMoved: (column) => ({ icon: '🚀', type: 'success', title: 'Card movido!', message: `Transferido para ${column} com sucesso` }),
    cardCreated: (title) => ({ icon: '✨', type: 'success', title: 'Novo card criado!', message: `"${title}" foi adicionado ao board` }),
    cardDuplicated: { icon: '📋', type: 'success', title: 'Card duplicado!', message: 'Uma cópia foi criada' },
    cardUpdated: { icon: '💾', type: 'success', title: 'Alterações salvas!', message: 'Todas as mudanças foram aplicadas' },
    cardFinished: (time) => ({ icon: '🎉', type: 'success', title: 'Tarefa concluída!', message: `Movida para Done • Tempo total: ${time}` }),
    timerStarted: (user) => ({ icon: '▶️', type: 'success', title: 'Timer iniciado!', message: `${user} começou a trabalhar nesta tarefa` }),
    timerPaused: (user, duration) => ({ icon: '⏸️', type: 'info', title: 'Timer pausado', message: `${user} trabalhou por ${duration}` }),
    serverOffline: { icon: '⚠️', type: 'warning', title: 'Modo Offline', message: 'Servidor desconectado - usando dados locais' },
    serverOnline: { icon: '✅', type: 'success', title: 'Conectado!', message: 'Sincronizado com o servidor' },
    syncError: { icon: '❌', type: 'error', title: 'Erro de sincronização', message: 'Não foi possível salvar no servidor' }
};

// =============================================================================
// SISTEMA DE TOAST
// =============================================================================
function showToast(messageKey, ...args) {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');

    if (toastTimeout) clearTimeout(toastTimeout);
    toast.className = 'toast';

    let toastData;
    if (typeof messageKey === 'object') {
        toastData = messageKey;
    } else if (typeof TOAST_MESSAGES[messageKey] === 'function') {
        toastData = TOAST_MESSAGES[messageKey](...args);
    } else {
        toastData = TOAST_MESSAGES[messageKey] || {
            icon: 'ℹ️', type: 'info', title: 'Notificação', message: messageKey
        };
    }

    const fallbackIcons = {
        success: '\u2705',
        error: '\u274C',
        warning: '\u26A0\uFE0F',
        info: '\u2139\uFE0F'
    };

    let iconText = toastData.icon;
    if (typeof iconText === 'string') {
        const iconTrim = iconText.trim();
        if (!iconTrim || iconTrim.includes('?') || iconTrim.includes('\uFFFD')) {
            iconText = fallbackIcons[toastData.type] || fallbackIcons.info;
        }
    } else {
        iconText = fallbackIcons[toastData.type] || fallbackIcons.info;
    }

    toastIcon.textContent = iconText;
    toastTitle.textContent = toastData.title || 'Notificação';
    toastMessage.textContent = toastData.message || '';
    toast.classList.add(`toast-${toastData.type}`, 'show');

    const progressBar = toast.querySelector('.toast-progress');
    if (progressBar) {
        progressBar.style.animation = 'none';
        setTimeout(() => progressBar.style.animation = 'progressBar 3s linear forwards', 10);
    }

    toastTimeout = setTimeout(() => hideToast(), 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    toast.classList.add('hide');
    setTimeout(() => toast.classList.remove('show', 'hide'), 300);
}

// =============================================================================
// AUTENTICAÇÃO
// =============================================================================
async function checkAuth() {
    console.log('🔐 Verificando autenticação...');

    const authToken = sessionStorage.getItem('authToken');
    const userDataString = sessionStorage.getItem('marketingCRMUser');

    if (!authToken || !userDataString) {
        console.log('❌ Não autenticado - redirecionando para login');
        sessionStorage.clear();
        window.location.replace('LoginCRM.html');
        return null;
    }

    try {
        const user = JSON.parse(userDataString);
        sessionStorage.setItem('isAuthenticated', 'true');

        const userNameElement = document.getElementById('userName');
        const userAvatarElement = document.getElementById('userAvatar');

        const nome = (user && (user.nome || user.name)) || 'Usuário';

        if (userNameElement) {
            userNameElement.textContent = nome;
        }

        if (userAvatarElement) {
            const initials = String(nome)
                .trim()
                .split(/\s+/)
                .map(w => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'U';
            userAvatarElement.textContent = initials;
        }

        console.log('✅ Usuário autenticado:', nome);

        const userRole = String(user.role || user.perfil || '').toLowerCase().trim();
        const nivelAcesso = String(user.nivel_acesso || '').toLowerCase().trim();

        // ✅ HIERARQUIA CORRETA:
        // 1. dev → tem TUDO
        // 2. coordenador → tem TUDO
        // 3. admin → só admin
        // 4. usuario → nada
        const isAdmin = userRole === 'administrador' || userRole === 'admin' || userRole === 'adm' ||
            nivelAcesso === 'admin' || nivelAcesso === 'dev' || nivelAcesso === 'coordenador';
        const isCoordinator = nivelAcesso === 'coordenador' || nivelAcesso === 'dev';

        console.log('🔑 Role original:', user.role);
        console.log('🔑 Nível de acesso:', user.nivel_acesso);
        console.log('🔑 Role normalizado:', userRole);
        console.log('🔑 Nível normalizado:', nivelAcesso);
        console.log('🔑 É Admin:', isAdmin);
        console.log('🔑 É Coordenador:', isCoordinator);

        window.currentUser = {
            id: user.id,
            name: nome,
            role: user.role || '',
            nivel_acesso: user.nivel_acesso || '',
            email: user.email || '',
            area_id: user.area_id || null,
            isAdmin: isAdmin,
            isCoordinator: isCoordinator
        };

        setTimeout(() => {
            updateUserMenu();
        }, 100);

        return window.currentUser;

    } catch (error) {
        console.error('❌ Erro ao processar dados do usuário:', error);
        sessionStorage.clear();
        window.location.replace('LoginCRM.html');
        return null;
    }
}

function logout() {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) dropdown.classList.remove('show');
    const userMenu = document.querySelector('.user-menu');
    if (userMenu) userMenu.classList.remove('active');

    const overlay = document.createElement('div');
    overlay.className = 'logout-overlay';
    overlay.innerHTML = `
        <div class="logout-box">
            <h2>Deseja realmente sair?</h2>
            <p>Você pode voltar quando quiser. As informações estão salvas com segurança.</p>
            <div class="logout-actions">
                <button class="btn-cancel">Cancelar</button>
                <button class="btn-confirm">Sair</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    setTimeout(() => overlay.classList.add('show'), 50);

    overlay.querySelector('.btn-cancel').onclick = () => {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 300);
    };

    overlay.querySelector('.btn-confirm').onclick = () => {
        stopAllTimerIntervals();
        sessionStorage.clear();
        showToast({
            icon: '👋',
            type: 'success',
            title: 'Até logo!',
            message: 'Você foi desconectado com sucesso.'
        });
        overlay.classList.remove('show');
        setTimeout(() => {
            overlay.remove();
            window.location.href = 'LoginCRM.html';
        }, 1000);
    };
}

function stopAllTimerIntervals() {
    Object.keys(timerIntervals).forEach(taskId => stopTaskTimerInterval(taskId));
    timerIntervals = {};

    if (timerIndicatorInterval) {
        clearInterval(timerIndicatorInterval);
        timerIndicatorInterval = null;
    }
}

// =============================================================================
// REQUISIÇÕES API - COM SUPORTE A AREA_ID
// =============================================================================
// fetchAPI movido para utils.js



// =============================================================================
// ARMAZENAMENTO LOCAL (DESABILITADO)
// =============================================================================
// ⚠️ Requisito do sistema: nada deve ser persistido no navegador (sem localStorage).
// A fonte de verdade é SEMPRE o backend/banco.

// =============================================================================
// ✅ FUNÇÕES DE SALVAMENTO NO BACKEND
// =============================================================================

/**
 * Atualiza tarefa no backend via API
 */
async function updateTaskInBackend(task) {
    if (!isOnlineMode) {
        console.log('⚠️ Modo offline - alterações não serão salvas');
        return;
    }

    if (!task || !task.id) {
        console.warn('⚠️ Tarefa inválida para salvar');
        return;
    }

    try {
        const token = sessionStorage.getItem('authToken');
        if (!token) {
            console.warn('⚠️ Sem token de autenticação');
            return;
        }

        const dadosPersonalizados =
            (task.dados_personalizados && typeof task.dados_personalizados === 'object')
                ? task.dados_personalizados
                : ((task.dadosPersonalizados && typeof task.dadosPersonalizados === 'object') ? task.dadosPersonalizados : null);

        const payload = {
            titulo: task.title,
            descricao: task.description || '',
            prioridade: task.priority || 'media'
        };

        // Campos base adicionais (somente quando existirem no estado local)
        const visibilityScope = task.visibilityScope ?? task.visibility_scope;
        if (visibilityScope !== undefined) {
            payload.visibility_scope = visibilityScope;
        }

        const isPrincipal = task.isPrincipal ?? task.is_principal;
        if (isPrincipal !== undefined) {
            payload.is_principal = !!isPrincipal;
        }

        const dataInicio = task.data_inicio ?? dadosPersonalizados?.data_inicio;
        if (dataInicio !== undefined) {
            payload.data_inicio = dataInicio || null;
        }

        const dataEntrega = task.data_entrega ?? dadosPersonalizados?.data_entrega;
        if (dataEntrega !== undefined) {
            payload.data_entrega = dataEntrega || null;
        }

        const createdAtRaw = task.criado_em ?? task.created_at ?? task.createdAt ?? task.date;
        if (createdAtRaw) {
            const createdAt = new Date(createdAtRaw);
            if (!isNaN(createdAt.getTime())) {
                const createdAtIso = createdAt.toISOString();
                payload.criado_em = createdAtIso;
                payload.created_at = createdAtIso;
            }
        }

        const hasEmpresaInTask =
            Object.prototype.hasOwnProperty.call(task, 'empresa_cliente') ||
            Object.prototype.hasOwnProperty.call(task, 'empresaSolicitante') ||
            (dadosPersonalizados && Object.prototype.hasOwnProperty.call(dadosPersonalizados, 'empresa_cliente'));
        if (hasEmpresaInTask) {
            const empresaRaw =
                task.empresa_cliente ??
                task.empresaSolicitante ??
                dadosPersonalizados?.empresa_cliente ??
                null;
            const empresaStorage = formatEmpresaListForStorage(parseEmpresaList(empresaRaw));
            payload.empresa_cliente = empresaStorage;
        }

        // Campos personalizados (backend atual aceita extras em TarefaUpdate)
        if (dadosPersonalizados && Object.keys(dadosPersonalizados).length > 0) {
            payload.dados_personalizados = dadosPersonalizados;
            Object.assign(payload, dadosPersonalizados);
        }

        console.log(`💾 Salvando tarefa ${task.id} no backend...`, payload);

        const response = await fetch(`${API_BASE_URL}/api/tarefas/${task.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Erro ao salvar tarefa:', response.status, errorText);

            // Não mostrar toast para evitar spam
            console.warn('⚠️ Erro ao salvar tarefa via PUT');
            return;
        }

        const result = await response.json();
        console.log('✅ Tarefa salva com sucesso no backend');

        return result;

    } catch (error) {
        console.error('❌ Erro ao atualizar tarefa no backend:', error);
        // Não mostrar toast para não incomodar o usuário a cada salvamento
        return;
    }
}

/**
 * ✅ NOVA saveTasks() - Salva no backend ao invés de localStorage
 */
async function saveTasks(taskToSave = null) {
    const candidateTask =
        (taskToSave && !Array.isArray(taskToSave) && taskToSave.id)
            ? taskToSave
            : ((currentTask && currentTask.id) ? currentTask : null);

    if (!candidateTask) return;

    try {
        await updateTaskInBackend(candidateTask);
    } catch (error) {
        console.error('Erro ao salvar tarefa:', error);
    }
}

/**
 * ✅ saveLabels() - Gerenciado via API
 */
function saveLabels() {
    // Etiquetas são salvas via API nas operações específicas
    console.log('ℹ️ Etiquetas gerenciadas via API');
}

/**
 * ✅ saveColumns() - Gerenciado via API
 */
function saveColumns() {
    // Colunas são salvas via API nas operações específicas
    console.log('ℹ️ Colunas gerenciadas via API');
}

function loadColumns() { return DEFAULT_COLUMNS; }
function loadTasks() { return []; }
function loadLabels() { return []; }


// ============================================================================
// CARREGAR ETIQUETAS DO BACKEND (COM FILTRO POR ÁREA)
// ============================================================================

async function loadLabelsFromAPI() {
    try {
        // Validar que área está definida
        if (!currentAreaId) {
            console.warn('⚠️ [ETIQUETAS] area_id não definido, usando etiquetas locais');
            return loadLabels();
        }

        console.log(`🏷️ [ETIQUETAS] Carregando etiquetas da área ${currentAreaId}...`);

        // ✅ INCLUIR area_id na requisição
        const response = await fetchAPI(`/api/etiquetas?area_id=${currentAreaId}`);

        if (!response.ok) {
            if (response.status === 404) {
                console.warn('⚠️ [ETIQUETAS] Endpoint não disponível (404). Ignorando etiquetas.');
                labels = [];
                saveLabels(labels);
                return labels;
            }
            throw new Error('Erro ao carregar etiquetas do servidor');
        }

        const data = await response.json();

        // Mapear etiquetas do backend
        const apiLabels = data.etiquetas.map(e => ({
            id: e.id,
            name: e.nome,      // ✅ Backend retorna 'nome', frontend usa 'name'
            color: e.cor,      // ✅ Backend retorna 'cor', frontend usa 'color'
            area_id: e.area_id  // ✅ Incluir area_id
        }));

        // Salvar no storage local
        labels = apiLabels;
        saveLabels(labels);

        console.log(`✅ [ETIQUETAS] ${apiLabels.length} etiqueta(s) carregada(s) da área ${currentAreaId}`);

        return apiLabels;

    } catch (error) {
        console.error('❌ [ETIQUETAS] Erro ao carregar do backend:', error);
        console.warn('⚠️ [ETIQUETAS] Usando etiquetas locais como fallback');
        return loadLabels();
    }
}
// =============================================================================
// CARREGAR DADOS DO BACKEND
// =============================================================================
async function loadColumnsFromAPI() {
    try {
        const response = await fetchAPI('/api/colunas');
        if (!response.ok) throw new Error('Erro ao carregar colunas');

        const data = await response.json();
        isOnlineMode = true;

        const apiColumns = data.colunas.map(col => ({
            id: col.id,
            name: col.titulo,
            color: col.cor || '#0079bf'
        }));

        columns = apiColumns;
        saveColumns();
        return apiColumns;
    } catch (error) {
        console.warn('⚠️ Usando colunas locais:', error);
        isOnlineMode = false;
        return loadColumns();
    }
}

async function loadTasksFromAPI() {
    const localTasks = loadTasks();
    console.log('📂 Dados locais carregados:', localTasks.length, 'tarefas');

    // ✅ NÃO limpar marcações - timers pausados devem ficar pausados
    // cleanupExpiredPauseMarks(); // REMOVIDO

    try {
        // ✅ CORREÇÃO: Verificar se há área selecionada
        if (!currentAreaId) {
            console.warn('⚠️ Nenhuma área selecionada, usando dados locais');
            tasks = localTasks;
            saveTasks(tasks);
            return tasks;
        }

        // ✅ CORREÇÃO: Adicionar parâmetros obrigatórios
        const params = new URLSearchParams({
            area_id: currentAreaId,
            view: currentViewMode || 'area'
        });

        console.log('📡 Carregando tarefas:', {
            area_id: currentAreaId,
            view: currentViewMode || 'area',
            url: `/api/tarefas?${params.toString()}`
        });

        const response = await fetchAPI(`/api/tarefas?${params.toString()}`);

        if (!response.ok) {
            console.error('❌ Erro na resposta:', response.status, response.statusText);
            if (response.status === 404) {
                console.warn('⚠️ Endpoint /api/tarefas não disponível (404). Usando dados locais.');
                tasks = localTasks;
                saveTasks(tasks);
                return tasks;
            }
            throw new Error(`Erro ao carregar tarefas: ${response.status}`);
        }

        const data = await response.json();
        isOnlineMode = true;

        console.log('📥 Dados da API recebidos:', data.tarefas.length, 'tarefas');

        const apiTasks = data.tarefas.map(t => {
            const localTask = localTasks.find(lt => lt.id === t.id);
            const localRosterMap = new Map(
                (Array.isArray(localTask?.timer?.userRoster) ? localTask.timer.userRoster : [])
                    .filter(u => u && u.id != null)
                    .map(u => [String(u.id), Number(u.totalSeconds || 0) || 0])
            );
            const taskAreaId = t.area_id || t.areaId || currentAreaId || null;

            // ✅ CORREÇÃO: Processar usuários ativos, mas verificar se foram pausados recentemente
            const activeTimersFromTask = Array.isArray(t.timers_ativos)
                ? t.timers_ativos
                : (Array.isArray(t.usuarios_ativos) ? t.usuarios_ativos : []);

            let activeUsers = activeTimersFromTask
                .filter(timer => recordBelongsToArea(timer, taskAreaId))
                .map(timer => {
                    const userId = timer.usuario_id || timer.user_id || timer.userId || timer.id;
                    const startedAtRaw = timer.inicio || timer.started_at || timer.startedAt || null;
                    let startedAt = startedAtRaw ? new Date(startedAtRaw).getTime() : null;

                    // Validar timestamp
                    if (!startedAt || !Number.isFinite(startedAt) || startedAt > Date.now() + 60000) {
                        console.warn(`⚠️ Timestamp inválido para usuário ${timer.usuario_nome || timer.user_name || userId}, usando Date.now()`);
                        startedAt = Date.now();
                    }

                    const localRosterSeconds = Number(localRosterMap.get(String(userId)) || 0) || 0;
                    const backendUserSeconds = Number(timer.duracao_segundos || timer.duracao || timer.duration || 0) || 0;

                    return {
                        id: userId,
                        name: timer.usuario_nome || timer.user_name || timer.userName || `Usuário ${userId}`,
                        startedAt: startedAt,
                        baseSeconds: Math.max(localRosterSeconds, backendUserSeconds)
                    };
                })
                .filter(user => user.id != null && isUserAllowedInCurrentArea(user.id));

            // ✅ NOVO: Verificar se algum usuário pausou recentemente
            activeUsers = activeUsers.filter(user => {
                if (wasTimerRecentlyPaused(t.id, user.id)) {
                    console.log(`🛡️ [LOAD API] Ignorando usuário ${user.name} na tarefa ${t.id} - timer pausado recentemente`);
                    return false;
                }
                return true;
            });

            const isRunning = activeUsers.length > 0;

            // Tempo total vindo do backend (segundos)
            const backendSecondsRaw =
                t.tempo_total_segundos ??
                t.tempo_total ??
                t.total_segundos ??
                t.totalSeconds ??
                t.duracao_segundos ??
                t.duration ??
                0;
            const backendSeconds = Number.isFinite(Number(backendSecondsRaw))
                ? Number(backendSecondsRaw)
                : 0;

            // ✅ CRÍTICO: Se o usuário atual pausou, NÃO recalcular elapsedMs
            // Manter o valor local para evitar "pulos" de tempo
            let elapsedMs;

            if (currentUser && wasTimerRecentlyPaused(t.id, currentUser.id)) {
                console.log(`🛡️ [LOAD API] Timer pausado - mantendo elapsedMs local da tarefa ${t.id}`);
                elapsedMs = localTask?.timer?.elapsedMs || (backendSeconds * 1000);
            } else {
                // elapsedMs passa a representar APENAS o tempo já finalizado.
                elapsedMs = computeClosedElapsedMs(backendSeconds, activeUsers);
            }

            // Se estiver offline e existir tempo local, reaproveita quando o backend não mandou nada.
            if (!backendSeconds && localTask && localTask.timer) {
                elapsedMs = localTask.timer.elapsedMs || 0;
            }

            console.log(`📊 [LOAD API] Tarefa ${t.id} (${t.titulo}):
                - Backend total: ${backendSeconds}s
                - elapsedMs (apenas sessões fechadas): ${elapsedMs}ms (${Math.floor(elapsedMs / 1000)}s)
                - Usuários ativos: ${activeUsers.length}
                - Timer rodando: ${isRunning}
                - Pausado: ${currentUser && wasTimerRecentlyPaused(t.id, currentUser.id)}`);

            return {
                id: t.id,
                title: t.titulo,
                description: t.descricao || '',
                status: t.coluna_id,
                priority: t.prioridade || 'media',
                responsible: t.responsaveis?.[0]?.nome_responsavel || currentUser.name,
                date: new Date(t.criado_em || Date.now()),
                createdBy: t.criado_por_nome || 'Sistema',
                // ✅ NOVOS CAMPOS
                visibilityScope: t.visibility_scope || 'area',
                isPrincipal: t.is_principal || false,
                createdById: t.criado_por,
                updatedAt: t.updated_at,
                // Continua...
                nomeSolicitante: t.nome_cliente || '',
                emailSolicitante: t.email_cliente || '',
                empresaSolicitante: t.empresa_cliente || '',
                empresa_cliente: t.empresa_cliente || '',
                data_inicio: t.data_inicio || null,
                data_entrega: t.data_entrega || null,
                dados_personalizados: t.dados_personalizados || t.dadosPersonalizados || localTask?.dados_personalizados || {},
                activity: localTask?.activity || [],
                timer: {
                    elapsedMs: elapsedMs,
                    running: isRunning,
                    startedAt: isRunning && activeUsers.length > 0 ? activeUsers[0].startedAt : null,
                    userStartTimes: activeUsers.reduce((acc, user) => { acc[user.id] = user.startedAt; return acc; }, {}),
                    activeUsers: activeUsers,
                    userRoster: (Array.isArray(localTask?.timer?.userRoster) ? localTask.timer.userRoster : [])
                        .filter(u => isUserAllowedInCurrentArea(u?.id))
                },
                images: t.imagens || localTask?.images || [],
                members: (Array.isArray(t.responsaveis) ? t.responsaveis.map(normalizeTaskMember) : (localTask?.members || []))
                    .filter(Boolean)
                    .filter(m => isUserAllowedInCurrentArea(getMemberUserId(m))),
                labels: t.etiquetas?.map(e => e.id) || localTask?.labels || [],
                subtasks: localTask?.subtasks || []
            };
        });

        // Adicionar tarefas locais que não vieram da API
        localTasks.forEach(localTask => {
            if (!apiTasks.find(t => t.id === localTask.id)) {
                console.log(`➕ Adicionando tarefa local não encontrada na API: ${localTask.id}`);
                apiTasks.push(localTask);
            }
        });

        // ✅ FILTRAR TAREFAS DUPLICADAS (manter apenas a primeira ocorrência de cada ID)
        const seenIds = new Set();
        const uniqueTasks = apiTasks.filter(task => {
            if (seenIds.has(task.id)) {
                console.warn(`⚠️ [DUPLICATA] Removendo tarefa duplicada ID ${task.id}`);
                return false;
            }
            seenIds.add(task.id);
            return true;
        });

        tasks = uniqueTasks;
        saveTasks(tasks);

        // Carregar imagens das tarefas via endpoint dedicado (bucket)
        try {
            await Promise.allSettled((tasks || []).map(t => loadTaskImagesFromAPI(t.id)));
        } catch (e) {
            console.warn('⚠️ Falha ao hidratar imagens das tarefas:', e);
        }

        console.log('✅ Tarefas processadas:', tasks.length);

        // SINCRONIZACAO DE TIMERS
        try {
            const timersResponse = await fetchAPI(`/api/timers/ativos?area_id=${currentAreaId}`);
            if (timersResponse.ok) {
                const timersData = await timersResponse.json();
                const activeTimers = Array.isArray(timersData?.timers)
                    ? timersData.timers
                    : (Array.isArray(timersData?.timers_ativos) ? timersData.timers_ativos : []);
                console.log(`🔄 [SYNC] ${activeTimers.length} timer(s) encontrado(s):`, activeTimers);
                activeTimers.forEach(timer => {
                    if (!recordBelongsToArea(timer, currentAreaId)) return;

                    const usuarioId = timer.usuario_id || timer.user_id || timer.userId;
                    if (!isUserAllowedInCurrentArea(usuarioId)) return;

                    const tarefaId = timer.tarefa_id || timer.task_id || timer.taskId;
                    const task = tasks.find(t => String(t.id) === String(tarefaId));
                    if (task) {
                        // ✅ USAR duracao_segundos do backend para calcular startedAt
                        // Isso evita problemas de timezone entre servidor e cliente
                        let startedAt = null;
                        const duracaoSeg = timer.duracao_segundos || timer.duracao || timer.duration || 0;

                        if (duracaoSeg > 0) {
                            // Calcular quando começou baseado na duração
                            startedAt = Date.now() - (duracaoSeg * 1000);
                        } else {
                            // Se não tem duração, acabou de começar
                            startedAt = Date.now();
                        }

                        const usuarioNome = timer.usuario_nome || timer.user_name || timer.userName || `Usuário ${usuarioId}`;

                        const timerState = ensureTaskTimerShape(task);
                        timerState.running = true;

                        const activeMap = new Map(
                            (Array.isArray(timerState.activeUsers) ? timerState.activeUsers : [])
                                .filter(u => u && u.id != null)
                                .map(u => [String(u.id), u])
                        );

                        const existingUser = activeMap.get(String(usuarioId)) || {};
                        activeMap.set(String(usuarioId), {
                            id: usuarioId,
                            name: usuarioNome,
                            startedAt: startedAt,
                            baseSeconds: Math.max(
                                Number(existingUser.baseSeconds || 0) || 0,
                                Number(duracaoSeg || 0) || 0
                            )
                        });

                        timerState.activeUsers = Array.from(activeMap.values());
                        timerState.startedAt = Math.min(
                            ...timerState.activeUsers
                                .map(u => Number(u.startedAt))
                                .filter(v => Number.isFinite(v))
                        );

                        console.log(`✅ [SYNC] Tarefa ${task.id} sincronizada - Duração: ${duracaoSeg}s`);
                    }
                });

                // Hidratar resumo por usuário para manter informações de timer no card após F5
                const timerTasks = tasks.filter(t => t?.id != null);
                if (timerTasks.length > 0) {
                    await Promise.allSettled(timerTasks.map(t => loadTaskTimerRoster(t.id)));
                }
                saveTasks(tasks);
            }
        } catch (syncError) {
            console.warn(`⚠️ [SYNC] Erro:`, syncError);
        }

        return tasks;

    } catch (error) {
        console.error('⚠️ Erro ao carregar tarefas da API:', error);
        console.log('📂 Usando tarefas locais como fallback');

        isOnlineMode = false;
        tasks = localTasks;

        // Não mostrar toast se for apenas falta de área
        if (currentAreaId) {
            showToast({
                icon: '⚠️',
                type: 'warning',
                title: 'Modo Offline',
                message: 'Usando dados locais. Verifique sua conexão.'
            });
        }

        return tasks;
    }
}

/**
 * ✅ DESABILITADA: Esta função estava parando timers válidos
 * REGRA: Timer só para quando usuário PAUSA manualmente
 */
function cleanupInconsistentTimers() {

    console.log('🔒 cleanupInconsistentTimers desabilitada - timers não serão parados automaticamente');
    return;

}


// =============================================================================
// HELPERS DE TEMPO - EVITAM VALORES NEGATIVOS / INCONSISTENTES
// =============================================================================
// Cache para reduzir logs repetitivos (apenas para debug)
let _safeDiffLastLog = null;

function safeDiffSeconds(startTimestamp, nowTimestamp = Date.now()) {
    if (startTimestamp === null || startTimestamp === undefined) return 0;

    // Garantir que startTimestamp é um número em milissegundos
    let ts = null;
    if (typeof startTimestamp === 'string') {
        const raw = startTimestamp.trim();
        if (/^\d+$/.test(raw)) {
            ts = Number(raw);
        } else {
            const parsedDate = Date.parse(raw);
            ts = Number.isFinite(parsedDate) ? parsedDate : Number(raw);
        }
    } else {
        ts = Number(startTimestamp);
    }

    if (!Number.isFinite(ts)) {
        // ✅ Log condicional - apenas se mudou
        if (_safeDiffLastLog !== 'invalid') {
            console.log('[DEBUG] safeDiffSeconds recebeu timestamp inválido');
            _safeDiffLastLog = 'invalid';
        }
        return 0;
    }

    const now = Number.isFinite(nowTimestamp) ? nowTimestamp : Date.now();
    const diff = Math.floor((now - ts) / 1000);

    if (!Number.isFinite(diff) || diff < 0) {
        // ✅ Log condicional - apenas se mudou
        if (_safeDiffLastLog !== 'negative') {
            console.log('[DEBUG] safeDiffSeconds calculou diferença inválida:', diff);
            _safeDiffLastLog = 'negative';
        }
        return 0;
    }

    // ✅ Resetar cache se tudo está ok (para próximos erros serem logados)
    if (_safeDiffLastLog !== null) {
        _safeDiffLastLog = null;
    }

    return diff;
}

function computeClosedElapsedMs(tempoTotalSegundos, activeUsers) {
    // Se não vier nada do backend, considera 0
    if (!tempoTotalSegundos || !Number.isFinite(tempoTotalSegundos)) return 0;

    // Começa assumindo que todo o tempo é "fechado"
    let closedSeconds = tempoTotalSegundos;

    // Se existem usuários ativos, precisamos separar a parte "em execução"
    if (Array.isArray(activeUsers) && activeUsers.length > 0) {
        let earliestStart = null;

        // Pegamos apenas o INÍCIO MAIS ANTIGO entre todos os usuários ativos
        activeUsers.forEach(u => {
            if (!u || !u.startedAt || !Number.isFinite(u.startedAt)) return;

            if (earliestStart === null || u.startedAt < earliestStart) {
                earliestStart = u.startedAt;
            }
        });

        // Tempo atualmente em execução = agora - início mais antigo
        const activeSeconds = earliestStart ? safeDiffSeconds(earliestStart) : 0;

        // Parte fechada = total do backend - parte em execução
        closedSeconds = Math.max(0, tempoTotalSegundos - activeSeconds);
    }

    // Converte para ms
    return closedSeconds * 1000;
}



// =============================================================================
// TIMER DINÂMICO - SISTEMA ROBUSTO COM PERSISTÊNCIA
// =============================================================================

/**
 * Salva o estado dos timers ativos no localStorage para persistência
 * entre navegações e recarregamentos
 */
function saveActiveTimersToStorage() {
    // desabilitado (sem persistência local)
    return;
}

function loadActiveTimersFromStorage() {
    // desabilitado (sem persistência local)
    return {};
}

function mergeStoredTimersWithTasks() {
    // desabilitado (sem persistência local)
    return;
}



// =============================================================================
// ✅ SISTEMA DE PROTEÇÃO CONTRA RESTAURAÇÃO INDEVIDA DE TIMERS
// =============================================================================

/**
 * Marca um timer como pausado recentemente.
 * Isso impede que o backend restaure o timer por um período de tempo.
 */
// (sem persistência local) marcações ficam apenas em memória desta aba
const _pausedTimerMarks = new Map();
const _startingTimerMarks = new Map();
const TIMER_START_GRACE_PERIOD = 8000;

/**
 * Marca um timer como pausado.
 * Isso impede que respostas atrasadas do backend "revivam" o timer na UI.
 * A marca fica ativa até o usuário iniciar novamente (clearPausedTimerMark).
 */
function markTimerAsPaused(taskId, userId) {
    const key = `${taskId}_${userId}`;
    _pausedTimerMarks.set(key, { taskId, userId, pausedAt: Date.now() });
    console.log(`🛡️ Timer marcado como pausado (memória): tarefa ${taskId} user ${userId}`);
}

/**
 * Retorna true se existe marcação de pausa para (tarefa, usuário).
 */
function wasTimerRecentlyPaused(taskId, userId) {
    const key = `${taskId}_${userId}`;
    return _pausedTimerMarks.has(key);
}

/**
 * Remove a marcação de pausa quando o usuário inicia novamente.
 */
function clearPausedTimerMark(taskId, userId) {
    const key = `${taskId}_${userId}`;
    if (_pausedTimerMarks.delete(key)) {
        console.log(`🔓 Proteção removida (memória): tarefa ${taskId} user ${userId}`);
    }
}

function markTimerAsStarting(taskId, userId) {
    const key = `${taskId}_${userId}`;
    _startingTimerMarks.set(key, { taskId, userId, startedAt: Date.now() });
}

function wasTimerRecentlyStarted(taskId, userId) {
    const key = `${taskId}_${userId}`;
    const info = _startingTimerMarks.get(key);
    if (!info) return false;
    if (Date.now() - info.startedAt > TIMER_START_GRACE_PERIOD) {
        _startingTimerMarks.delete(key);
        return false;
    }
    return true;
}

function clearStartingTimerMark(taskId, userId) {
    const key = `${taskId}_${userId}`;
    _startingTimerMarks.delete(key);
}

function cleanupExpiredPauseMarks() {
    // ✅ DESABILITADA - Não fazer nada
    // Esta função não deve mais limpar marcações de pausa
    // O timer deve permanecer pausado indefinidamente até ação manual do usuário
    return;

    /* CÓDIGO ORIGINAL COMENTADO:
    try {
        const pausedTimers = JSON.parse(localStorage.getItem(TIMER_PAUSED_KEY) || '{}');
        const now = Date.now();
        let cleaned = 0;
        Object.keys(pausedTimers).forEach(key => {
            const pauseInfo = pausedTimers[key];
            if (now - pauseInfo.pausedAt > TIMER_PAUSE_GRACE_PERIOD) {
                delete pausedTimers[key];
                cleaned++;
            }
        });
        if (cleaned > 0) {
            localStorage.setItem(TIMER_PAUSED_KEY, JSON.stringify(pausedTimers));
            console.log(`🧹 ${cleaned} marcações expiradas removidas`);
        }
    } catch (error) {
        console.error('❌ Erro ao limpar marcações:', error);
    }
    */
}



/**
 * Inicia o intervalo de atualização visual do timer de uma tarefa
 */

function startTaskTimerInterval(taskId) {
    // Clear any existing interval/timeout for this task
    _clearTimerHandle(timerIntervals[taskId]);

    // Store both the initial timeout and the recurring interval so we can fully stop them.
    timerIntervals[taskId] = { timeoutId: null, intervalId: null };

    const task = getTaskById(taskId);
    if (!task || !task.timer || !task.timer.running) return;

    // ✅ Log quando o intervalo do timer principal é iniciado
    console.log(`🔄 [INTERVALO] Timer principal iniciando atualização visual para tarefa ${taskId}`);
    console.log(`   → Usuários ativos: ${task.timer.activeUsers?.length || 0}`);

    // One immediate paint (updateTimerDisplay respects any visibility clamp).
    updateTimerDisplay(task);

    const startedAt = _getCurrentUserTimerStartedAt(task);
    const delay = _computeMsToNextSecond(startedAt);

    const tick = () => {
        // 🔧 CORREÇÃO: Atualizar o display do timer específico
        const currentTask = getTaskById(taskId);
        if (!currentTask || !currentTask.timer || !currentTask.timer.running) {
            stopTaskTimerInterval(taskId);
            return;
        }

        // Atualiza o display do timer (números no card e no modal)
        updateTimerDisplay(currentTask);
    };

    timerIntervals[taskId].timeoutId = setTimeout(() => {
        tick();
        timerIntervals[taskId].intervalId = setInterval(tick, 1000);
    }, delay);
}


function stopTaskTimerInterval(taskId) {
    console.log(`⏹️ [INTERVALO] Timer principal parando atualização visual para tarefa ${taskId}`);
    _clearTimerHandle(timerIntervals[taskId]);
    delete timerIntervals[taskId];
}


/**
 * Atualiza a exibição visual do timer de uma tarefa específica
 * Chamada a cada segundo para timers ativos
 */
function updateTaskTimer(taskId) {
    const task = tasks.find(t => t.id === taskId);

    // Verifica se o timer ainda deve estar rodando
    if (!task || !task.timer || !task.timer.running) {
        stopTaskTimerInterval(taskId);
        return;
    }

    // Verifica se há usuários ativos
    if (!task.timer.activeUsers || task.timer.activeUsers.length === 0) {
        console.warn(`⚠️ Timer da tarefa ${taskId} sem usuários ativos - parando`);
        task.timer.running = false;
        task.timer.startedAt = null;
        stopTaskTimerInterval(taskId);
        saveTasks();
        renderBoard();
        return;
    }

    let totalSeconds = calculateCurrentTimerSeconds(task);

    // If the user left and returned to the tab quickly, clamp the displayed value
    // until the next real second boundary to avoid an apparent 'jump' in the UI.
    if (task.__visibilityClampUntil) {
        if (Date.now() < task.__visibilityClampUntil) {
            if (typeof task.__visibilityClampSeconds === 'number') {
                totalSeconds = task.__visibilityClampSeconds;
            }
        } else {
            delete task.__visibilityClampUntil;
            delete task.__visibilityClampSeconds;
        }
    }
    // Atualiza o timer no card do board
    const cardTimerValueEl = document.querySelector(`[data-card-id="${taskId}"] .card-timer-value`);
    if (cardTimerValueEl) {
        cardTimerValueEl.textContent = formatTime(totalSeconds);
    }

    // Garante que a classe 'timer-active' está aplicada
    const cardTimerEl = document.querySelector(`[data-card-id="${taskId}"] .card-timer`);
    if (cardTimerEl) {
        cardTimerEl.classList.add('timer-active');
    }

    // Se o modal desta tarefa está aberto, atualiza também
    if (currentTask && currentTask.id === taskId) {
        const modalTimerEl = document.getElementById('timerValue');
        if (modalTimerEl) {
            modalTimerEl.textContent = formatTime(totalSeconds);
        }

        // Atualiza também os usuários ativos no modal
        renderActiveTimerUsers(task);
    }

    // Atualiza o painel de timers se estiver aberto
    if (isPanelOpen) {
        const panelTimerEl = document.getElementById(`timer-${taskId}`);
        if (panelTimerEl) {
            panelTimerEl.textContent = formatTime(totalSeconds);
        }

        // Atualiza tempo individual de cada usuário
        task.timer.activeUsers.forEach(user => {
            const userTimerEl = document.getElementById(`timer-user-${taskId}-${user.id}`);
            if (userTimerEl) {
                const userSeconds = safeDiffSeconds(user.startedAt);
                userTimerEl.textContent = formatTime(userSeconds);
            }
        });

    }
}

/**
 * Restaura todos os timers ativos ao carregar a página
 * Combina dados do localStorage com dados do backend
 */
function restoreActiveTimers() {
    console.log('🔄 Restaurando timers ativos...');
    let restoredCount = 0;

    // 1) Mescla backend + localStorage
    mergeStoredTimersWithTasks();

    tasks.forEach(task => {
        // Garante estrutura básica
        if (!task.timer) {
            task.timer = {
                elapsedMs: 0,
                running: false,
                startedAt: null,
                activeUsers: []
            };
        }

        // Se houver usuários ativos, força running = true
        if (Array.isArray(task.timer.activeUsers) && task.timer.activeUsers.length > 0) {
            task.timer.running = true;

            // Se não tiver startedAt global, usa o primeiro como referência
            if (!task.timer.startedAt) {
                task.timer.startedAt = task.timer.activeUsers[0].startedAt;
            }
        }

        // Se tiver timer rodando, liga o intervalo para essa tarefa
        if (task.timer.running && task.timer.activeUsers.length > 0) {
            startTaskTimerInterval(task.id);
            updateTimerDisplay(task);
            restoredCount++;
        }
    });

    console.log(`✅ Timers restaurados: ${restoredCount}`);
}

/**
 * Inicia sincronização periódica dos timers com o backend
 */
async function syncTimersWithBackend() {
    if (!isOnlineMode) return;
    try {
        await syncTimersFromBackend();
    } catch (err) {
        console.warn('[Timer] syncTimersWithBackend failed:', err);
    }
}

function startTimerSyncInterval() {
    if (timerSyncInterval) {
        clearInterval(timerSyncInterval);
    }

    timerSyncInterval = setInterval(async () => {
        await syncTimersWithBackend();
    }, TIMER_SYNC_INTERVAL);

    console.log('🔄 Sincronização periódica de timers iniciada');
}

/**
 * Sincroniza os timers locais com o estado do backend
 */
async function syncTimersFromBackendLegacy() {
    if (!isOnlineMode) return;

    try {
        const queryArea = currentAreaId ? `?area_id=${encodeURIComponent(currentAreaId)}` : '';
        const response = await fetchAPI('/api/timers/ativos' + queryArea);
        if (!response.ok) return;

        const data = await response.json();
        const backendTimers = (data.timers_ativos || []).filter(bt => recordBelongsToArea(bt, currentAreaId));

        console.log('🔄 Sincronizando com backend:', backendTimers.length, 'timers ativos');

        // ✅ MAPA de tarefas com timers ativos no backend
        const backendActiveTaskIds = new Set(backendTimers.map(bt => bt.tarefa_id));

        // Atualiza as tarefas locais com dados do backend
        backendTimers.forEach(backendTimer => {
            const task = tasks.find(t => t.id === backendTimer.tarefa_id);
            if (!task) return;
            if (!recordBelongsToArea(task, currentAreaId)) return;

            // ✅ CRÍTICO: Verificar se o usuário pausou esta tarefa ANTES de processar
            if (currentUser && wasTimerRecentlyPaused(backendTimer.tarefa_id, currentUser.id)) {
                console.log(`🛡️🛡️🛡️ PROTEÇÃO ATIVADA: Tarefa ${backendTimer.tarefa_id} está pausada - IGNORANDO resposta do backend`);

                // Garantir que o timer local está completamente parado
                if (!task.timer) {
                    task.timer = {
                        running: false,
                        startedAt: null,
                        elapsedMs: 0,
                        activeUsers: []
                    };
                }

                task.timer.running = false;
                task.timer.startedAt = null;
                task.timer.activeUsers = [];
                stopTaskTimerInterval(task.id);

                return; // NÃO processar este timer
            }

            // Garante que o objeto timer exista
            if (!task.timer) {
                task.timer = {
                    running: false,
                    startedAt: null,
                    elapsedMs: 0,
                    activeUsers: []
                };
            }

            // ✅ CRÍTICO: Usar o tempo do backend diretamente (sessões fechadas)
            const tempoTotalSegundos = backendTimer.tempo_total_segundos || 0;

            // Monta lista de usuários ativos vindos do backend
            let activeUsers = (backendTimer.usuarios_ativos || [])
                .filter(u => isUserAllowedInCurrentArea(u?.usuario_id))
                .map(u => {
                // ✅ CRÍTICO: Usar o timestamp 'inicio' do backend DIRETAMENTE
                // Não calcular nada, só converter para milliseconds
                const userStartTime = u.inicio ? new Date(u.inicio).getTime() : Date.now();

                console.log(`👤 Usuário ${u.usuario_nome}: inicio=${u.inicio}, timestamp=${userStartTime}`);

                return {
                    id: u.usuario_id,
                    name: u.usuario_nome,
                    startedAt: userStartTime,
                    baseSeconds: Number(u.usuario_base_segundos || 0) || 0
                };
            });

            // ✅ CRÍTICO: Filtrar usuários pausados recentemente ANTES de atualizar
            activeUsers = activeUsers.filter(user => {
                if (wasTimerRecentlyPaused(backendTimer.tarefa_id, user.id)) {
                    console.log(`🛡️ Bloqueando reativação: ${user.name} na tarefa ${backendTimer.tarefa_id}`);
                    return false; // NÃO adicionar usuário pausado
                }
                return true;
            });

            // ✅ IMPORTANTE: elapsedMs representa APENAS tempo de sessões FECHADAS
            // O tempo da sessão ATUAL é calculado em tempo real por calculateCurrentTimerSeconds()
            // usando Date.now() - startedAt

            const elapsedMsBefore = task.timer.elapsedMs;

            // Se há usuários ativos, calcular qual o tempo JÁ FECHADO
            if (activeUsers.length > 0) {
                // Pegar o início mais antigo
                const earliestStart = Math.min(...activeUsers.map(u => u.startedAt));
                const tempoAtualRodando = Math.floor((Date.now() - earliestStart) / 1000);

                // Tempo fechado = tempo total do backend - tempo da sessão atual
                const tempoFechado = Math.max(0, tempoTotalSegundos - tempoAtualRodando);
                task.timer.elapsedMs = tempoFechado * 1000;

                console.log(`📊 [SYNC] Tarefa ${task.id}:
                    - elapsedMs ANTES: ${Math.floor(elapsedMsBefore / 1000)}s
                    - elapsedMs DEPOIS: ${Math.floor(task.timer.elapsedMs / 1000)}s
                    - Total backend: ${tempoTotalSegundos}s
                    - Sessão atual: ${tempoAtualRodando}s (desde ${new Date(earliestStart).toLocaleTimeString()})
                    - Tempo fechado: ${tempoFechado}s`);
            } else {
                // Sem usuários ativos = todo o tempo está fechado
                task.timer.elapsedMs = tempoTotalSegundos * 1000;

                console.log(`📊 [SYNC] Tarefa ${task.id}:
                    - elapsedMs ANTES: ${Math.floor(elapsedMsBefore / 1000)}s
                    - elapsedMs DEPOIS: ${Math.floor(task.timer.elapsedMs / 1000)}s
                    - Total backend: ${tempoTotalSegundos}s (sem usuários ativos)`);
            }

            // ✅ Atualizar estado do timer
            task.timer.activeUsers = activeUsers;
            task.timer.running = activeUsers.length > 0;

            if (task.timer.running) {
                // Timer está rodando - garantir intervalo ativo
                task.timer.startedAt = activeUsers[0].startedAt;

                if (!timerIntervals[task.id]) {
                    console.log(`▶️ Iniciando intervalo visual: tarefa ${task.id}`);
                    startTaskTimerInterval(task.id);
                }
            } else {
                // Timer parado - parar intervalo
                task.timer.startedAt = null;
                stopTaskTimerInterval(task.id);
            }
        });

        // ✅ CRÍTICO: Parar timers que NÃO existem no backend
        tasks.forEach(task => {
            if (!task.timer) return;

            // Se a tarefa NÃO está na lista de timers ativos do backend
            if (!backendActiveTaskIds.has(task.id)) {
                // E se estava rodando localmente, parar
                if (task.timer.running) {
                    console.log(`⏹️ Parando timer local: tarefa ${task.id} (não existe no backend)`);

                    task.timer.running = false;
                    task.timer.activeUsers = [];
                    task.timer.startedAt = null;
                    stopTaskTimerInterval(task.id);
                }
            }
        });

        saveTasks();
        saveActiveTimersToStorage();
        updateTimerIndicator();

    } catch (error) {
        console.error('❌ Erro ao sincronizar timers com backend:', error);
    }
}


/**
 * Calcula o tempo total em segundos de uma tarefa
 * Soma o tempo já finalizado (elapsedMs) com o tempo em execução atual
 */

function calculateCurrentTimerSeconds(task) {
    // Barrier 1: no timer data
    if (!task || !task.timer) return 0;

    // Barrier 2: base (already-finished) seconds - TEMPO TOTAL ACUMULADO
    // Este é o tempo de TODAS as sessões anteriores (já finalizadas/pausadas)
    const baseSeconds = Math.floor((task.timer.elapsedMs || 0) / 1000);

    // Barrier 3: not running or no active users - retorna apenas o tempo acumulado
    // Quando ninguém está trabalhando, mostra apenas o tempo já registrado
    if (!task.timer.running || !Array.isArray(task.timer.activeUsers) || task.timer.activeUsers.length === 0) {
        return baseSeconds;
    }

    // ✅ LÓGICA DO TIMER PRINCIPAL (MAIOR):
    // O timer principal roda continuamente enquanto QUALQUER usuário estiver trabalhando,
    // mas NÃO soma múltiplos usuários simultaneamente.
    // 
    // Como funciona:
    // - Pega o momento que o PRIMEIRO usuário iniciou (oldestStartTime)
    // - Calcula tempo desde esse momento (sessionSeconds)
    // - Soma com tempo acumulado (baseSeconds)
    // 
    // Exemplos:
    // 1) Usuário A trabalhou 1h ontem (baseSeconds = 3600s)
    //    Usuário A inicia hoje há 30min (sessionSeconds = 1800s)
    //    Display: 1h30min (3600 + 1800 = 5400s) ✅
    // 
    // 2) Usuário A e B trabalham juntos por 1 minuto
    //    Timer principal conta: 1 minuto (NÃO 2 minutos) ✅
    // 
    // 3) Usuário A trabalha 10min, pausa
    //    Usuário B inicia e trabalha 5min
    //    Timer principal mostra: tempo_anterior + 5min ✅
    //
    // Isso garante CONTINUIDADE VISUAL e CONTAGEM CORRETA de tempo total da tarefa
    const now = Date.now();
    let oldestStartTime = null;

    task.timer.activeUsers.forEach(user => {
        if (!user) return;

        // ✅ Se o usuário pausou recentemente, NÃO contar no cálculo da sessão atual
        if (wasTimerRecentlyPaused(task.id, user.id)) return;

        if (typeof user.startedAt !== 'number' || !isFinite(user.startedAt)) return;

        // ✅ CRÍTICO: Pegar o início mais antigo (primeiro usuário que iniciou)
        // Isso garante que 2 usuários trabalhando ao mesmo tempo = 1x tempo, não 2x
        if (oldestStartTime === null || user.startedAt < oldestStartTime) {
            oldestStartTime = user.startedAt;
        }
    });

    // Se não encontrou nenhum startedAt válido, retornar apenas tempo acumulado
    if (oldestStartTime === null) return baseSeconds;

    // Calcular quanto tempo passou desde o início da sessão atual (do primeiro usuário)
    const sessionSeconds = safeDiffSeconds(oldestStartTime, now);

    // ✅ RETORNA: tempo acumulado + tempo da sessão atual = TEMPO TOTAL
    // Este é o tempo REAL da tarefa (não soma usuários duplicados)
    return baseSeconds + sessionSeconds;
}

function calculateIndividualUserSeconds(task) {
    if (!task || !task.timer) return {};

    // Se não está rodando, não há tempo individual atual
    if (!task.timer.running || !Array.isArray(task.timer.activeUsers) || task.timer.activeUsers.length === 0) {
        return {};
    }

    const now = Date.now();
    const userTimes = {};

    task.timer.activeUsers.forEach(user => {
        if (!user || !user.id) return;

        // Se usuário pausou, não contar
        if (wasTimerRecentlyPaused(task.id, user.id)) return;

        if (typeof user.startedAt !== 'number' || !isFinite(user.startedAt)) return;

        // Calcular segundos deste usuário especificamente
        const seconds = safeDiffSeconds(user.startedAt, now);

        userTimes[user.id] = {
            name: user.name || 'Usuário',
            seconds: seconds,
            startedAt: user.startedAt
        };
    });

    return userTimes;
}

function ensureTaskTimerShape(task) {
    if (!task) return null;
    task.timer = task.timer || { elapsedMs: 0, running: false, startedAt: null, activeUsers: [] };
    if (!Array.isArray(task.timer.activeUsers)) task.timer.activeUsers = [];
    if (!Array.isArray(task.timer.userRoster)) task.timer.userRoster = [];
    return task.timer;
}

function getTaskTimerUsersSnapshot(task) {
    const timer = ensureTaskTimerShape(task);
    if (!timer) return [];

    const rosterMap = new Map();
    (timer.userRoster || []).forEach(u => {
        if (!u || u.id == null) return;
        if (!isUserAllowedInCurrentArea(u.id)) return;
        const key = String(u.id);
        rosterMap.set(key, {
            id: u.id,
            name: u.name || 'Usuário',
            totalSeconds: Number(u.totalSeconds || 0) || 0
        });
    });

    const activeMap = new Map();
    (timer.activeUsers || []).forEach(u => {
        if (!u || u.id == null) return;
        if (!isUserAllowedInCurrentArea(u.id)) return;
        activeMap.set(String(u.id), u);
    });

    const allIds = new Set([...rosterMap.keys(), ...activeMap.keys()]);
    const users = Array.from(allIds).map(id => {
        const active = activeMap.get(id);
        const rosterEntry = rosterMap.get(id);
        const paused = task && task.id != null ? wasTimerRecentlyPaused(task.id, Number(id)) : false;
        const isActive = Boolean(active) && !paused;
        const startedAtRaw = active?.startedAt;
        let startedAt = Number(startedAtRaw);
        if (!Number.isFinite(startedAt) && typeof startedAtRaw === 'string') {
            const parsedDate = Date.parse(startedAtRaw);
            if (Number.isFinite(parsedDate)) {
                startedAt = parsedDate;
            }
        }
        if (Number.isFinite(startedAt) && startedAt > 0 && startedAt < 1e12) {
            startedAt = startedAt * 1000;
        }
        const rosterSeconds = Number(rosterEntry?.totalSeconds || 0) || 0;
        const activeBase = Number(active?.baseSeconds || 0) || 0;
        const baseSeconds = Math.max(rosterSeconds, activeBase);
        const elapsed = (isActive && Number.isFinite(startedAt)) ? safeDiffSeconds(startedAt) : 0;
        const totalSeconds = isActive ? (baseSeconds + elapsed) : baseSeconds;
        const displaySeconds = isActive ? elapsed : baseSeconds;

        return {
            id: active?.id ?? rosterEntry?.id,
            name: active?.name || rosterEntry?.name || 'Usuário',
            active: isActive,
            startedAt: Number.isFinite(startedAt) ? startedAt : null,
            baseSeconds,
            totalSeconds,
            displaySeconds
        };
    });

    users.sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    });

    return users;
}

async function loadTaskTimerRoster(taskId) {
    if (!isOnlineMode || !taskId) return;
    try {
        const areaId = currentAreaId || currentTask?.area_id || currentTask?.areaId || null;
        const query = `?tarefa_id=${encodeURIComponent(taskId)}${areaId ? `&area_id=${encodeURIComponent(areaId)}` : ''}`;
        const resp = await fetchAPI(`/api/timers/resumo-usuario-tarefa${query}`, { method: 'GET' });
        if (!resp.ok) return;
        const data = await resp.json();
        const list = Array.isArray(data?.resumos) ? data.resumos : (Array.isArray(data) ? data : []);
        const task = getTaskById(taskId);
        if (!task) return;
        ensureTaskTimerShape(task);

        const merged = new Map();
        (task.timer.userRoster || []).forEach(u => {
            if (!u || u.id == null) return;
            if (!isUserAllowedInCurrentArea(u.id)) return;
            merged.set(String(u.id), {
                id: u.id,
                name: u.name || 'Usuário',
                totalSeconds: Number(u.totalSeconds || 0) || 0
            });
        });

        list.map(r => ({
            id: r.usuario_id || r.user_id || r.id,
            name: r.usuario_nome || r.user_name || r.name || (typeof getUserNameById === 'function' ? getUserNameById(r.usuario_id || r.user_id || r.id) : 'Usuario'),
            totalSeconds: Number(r.total_segundos || r.totalSeconds || 0) || 0
        })).filter(u => u.id != null && isUserAllowedInCurrentArea(u.id))
            .forEach(u => {
                const key = String(u.id);
                const existing = merged.get(key);
                if (!existing) {
                    merged.set(key, u);
                    return;
                }
                existing.name = u.name || existing.name;
                existing.totalSeconds = Math.max(Number(existing.totalSeconds || 0) || 0, Number(u.totalSeconds || 0) || 0);
                merged.set(key, existing);
            });

        (task.timer.activeUsers || []).forEach(u => {
            if (!u || u.id == null) return;
            if (!isUserAllowedInCurrentArea(u.id)) return;
            const key = String(u.id);
            const existing = merged.get(key) || {
                id: u.id,
                name: u.name || (typeof getUserNameById === 'function' ? getUserNameById(u.id) : 'Usuario'),
                totalSeconds: 0
            };
            existing.name = u.name || existing.name;
            existing.totalSeconds = Math.max(
                Number(existing.totalSeconds || 0) || 0,
                Number(u.baseSeconds || 0) || 0
            );
            merged.set(key, existing);
        });

        task.timer.userRoster = Array.from(merged.values());
    } catch (e) {
        console.warn('⚠️ Erro ao carregar roster do timer:', e);
    }

    // Quando vier em segundos Unix, normalizar para milissegundos
    if (ts > 0 && ts < 1e12) {
        ts = ts * 1000;
    }
}



/**
 * Limpa todos os intervalos de timer (usado ao sair da página)
 */
function clearAllTimerIntervals() {
    Object.keys(timerIntervals).forEach(taskId => {
        _clearTimerHandle(timerIntervals[taskId]);
    });
    timerIntervals = {};

    // ✅ VERSÃO PROTEGIDA (JÁ ESTÁ BOA):
    try {
        if (typeof userTimerIntervals !== 'undefined') {
            Object.keys(userTimerIntervals).forEach(taskId => {
                Object.values(userTimerIntervals[taskId]).forEach(interval => {
                    clearInterval(interval);
                });
            });
            userTimerIntervals = {};
            userTimerState = {};
        }
    } catch (error) {
        console.warn('⚠️ Erro ao limpar intervalos de usuário:', error);
    }

    if (timerSyncInterval) {
        clearInterval(timerSyncInterval);
        timerSyncInterval = null;
    }

    if (timerIndicatorInterval) {
        clearInterval(timerIndicatorInterval);
        timerIndicatorInterval = null;
    }

    stopTimerPanelRealtimeUpdates();

    console.log('🧹 Todos os intervalos limpos');
}



// =============================================================================
// SINCRONIZAÇÃO COM BACKEND
// =============================================================================
async function syncCreateTask(task) {
    if (!isOnlineMode) {
        saveTasks();
        return;
    }

    try {
        const response = await fetchAPI('/api/tarefas', {
            method: 'POST',
            body: JSON.stringify({
                titulo: task.title,
                descricao: task.description,
                coluna_id: task.status,
                prioridade: task.priority
            })
        });

        if (response.ok) {
            const data = await response.json();
            task.id = data.tarefa_id;
            saveTasks();
            console.log('✅ Tarefa sincronizada com ID:', data.tarefa_id);
        }
    } catch (error) {
        console.error('❌ Erro ao sincronizar criação:', error);
        showToast('syncError');
        saveTasks();
    }
}

async function syncUpdateTask(taskId, updates) {
    if (!isOnlineMode) {
        saveTasks();
        return;
    }

    try {
        const response = await fetchAPI(`/api/tarefas/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });

        if (response.ok) {
            saveTasks();
            console.log('✅ Tarefa atualizada:', taskId);
        }
    } catch (error) {
        console.error('❌ Erro ao sincronizar atualização:', error);
        showToast('syncError');
        saveTasks();
    }
}

async function syncMoveTask(taskId, novaColuna) {
    if (!isOnlineMode) {
        saveTasks();
        return { ok: false, offline: true, activityLogged: false };
    }

    let activityLogged = false;
    let moveOk = false;

    try {
        const response = await fetchAPI(`/api/tarefas/${taskId}/mover`, {
            method: 'POST',
            body: JSON.stringify({ nova_coluna_id: novaColuna })
        });

        if (response.ok) {
            activityLogged = true;
            try {
                const data = await response.clone().json();
                if (data && typeof data.activity_logged === 'boolean') {
                    activityLogged = data.activity_logged;
                }
            } catch (_) { }
            moveOk = true;
            saveTasks();
            console.log('✅ Tarefa movida:', taskId, '→', novaColuna);
        }
    } catch (error) {
        console.error('❌ Erro ao sincronizar movimentação:', error);
        showToast('syncError');
        saveTasks();
    }
    return { ok: moveOk, activityLogged };
}

async function syncDeleteTask(taskId) {
    if (!isOnlineMode) {
        saveTasks();
        return;
    }

    try {
        const response = await fetchAPI(`/api/tarefas/${taskId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            saveTasks();
            console.log('✅ Tarefa excluída:', taskId);
        }
    } catch (error) {
        console.error('❌ Erro ao sincronizar exclusão:', error);
        showToast('syncError');
        saveTasks();
    }
}

// =============================================================================
// RENDERIZAÇÃO DO BOARD
// =============================================================================
function renderBoard() {
    const board = document.getElementById('board');
    board.innerHTML = '';

    const sortedColumns = [...columns].sort((a, b) => {
        const aIsFinalizados = a.id === 10 ||
            a.name.toLowerCase().includes('finalizado') ||
            a.name.toLowerCase().includes('done') ||
            a.name.toLowerCase().includes('concluído');
        const bIsFinalizados = b.id === 10 ||
            b.name.toLowerCase().includes('finalizado') ||
            b.name.toLowerCase().includes('done') ||
            b.name.toLowerCase().includes('concluído');

        if (aIsFinalizados && !bIsFinalizados) return 1;
        if (!aIsFinalizados && bIsFinalizados) return -1;
        return a.id - b.id;
    });

    sortedColumns.forEach(column => {
        const columnTasks = tasks.filter(t => t.status === column.id);
        const columnEl = document.createElement('div');
        columnEl.className = 'column';

        const isFinalizados = column.id === 10 ||
            column.name.toLowerCase().includes('finalizado') ||
            column.name.toLowerCase().includes('done') ||
            column.name.toLowerCase().includes('concluído');
        const isProtected = column.id === 1 || isFinalizados;
        const menuHtml = isProtected ? '' : `
            <div class="column-menu">
                <button class="column-menu-btn" onclick="toggleColumnMenu(${column.id})">⋮</button>
                <div class="column-menu-dropdown" id="menu-${column.id}" style="display: none;">
                    <button class="menu-item" onclick="openCreateCardFlow(${column.id}, '${column.name.replace(/'/g, "\\'")}')">
                        ➕ Adicionar Card
                    </button>
                    <button class="menu-item" onclick="showEditColumnModal(${column.id}, '${column.name.replace(/'/g, "\\'")}', '${column.color}')">
                        ✏️ Editar Coluna
                    </button>
                    <button class="menu-item danger" onclick="deleteColumn(${column.id}, '${column.name.replace(/'/g, "\\'")}')">
                        🗑️ Excluir Coluna
                    </button>
                </div>
            </div>
        `;

        const addCardButton = isFinalizados ? '' : `
            <div class="column-footer">
                <button class="add-card-btn" onclick="openCreateCardFlow(${column.id}, '${column.name.replace(/'/g, "\\'")}')">
                    ➕ Adicionar card
                </button>
            </div>
        `;

        columnEl.innerHTML = `
            <div class="column-header" style="border-left: 4px solid ${column.color}">
                <div class="column-title">
                    <span class="column-count" id="count-${column.id}">${columnTasks.length}</span>
                    ${column.name}
                </div>
                ${menuHtml}
            </div>
            <div class="column-body cards-list" id="column-${column.id}">
            </div>
            ${addCardButton}
        `;

        const cardsList = columnEl.querySelector('.cards-list');
        columnTasks.forEach(task => cardsList.appendChild(createCardElement(task)));
        setupDropZone(cardsList, column.id);
        board.appendChild(columnEl);
    });

    const loadingScreen = document.getElementById('initialLoading');
    if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        loadingScreen.style.transition = 'opacity 0.3s';
        setTimeout(() => loadingScreen.remove(), 300);
    }
}

function createCardElement(task) {
    const card = document.createElement('div');
    card.className = 'card';
    card.draggable = true;
    card.dataset.id = task.id;
    card.dataset.cardId = task.id;

    let labelsHtml = '';
    if (task.labels?.length > 0) {
        labelsHtml = '<div class="card-labels">';
        task.labels.forEach(labelId => {
            const label = labels.find(l => l.id === labelId);
            if (label) {
                labelsHtml += `<div class="label" style="background: ${label.color}"><span class="label-text">${escapeHtml(label.name)}</span></div>`;
            }
        });
        labelsHtml += '</div>';
    }

    let priorityFlagHtml = '';
    const priorityConfig = {
        'urgente': { icon: '🔴', color: '#ef4444', label: 'Urgente' },
        'alta': { icon: '🟠', color: '#f97316', label: 'Alta' },
        'media': { icon: '🟡', color: '#eab308', label: 'Média' },
        'baixa': { icon: '🟢', color: '#22c55e', label: 'Baixa' }
    };
    const priority = priorityConfig[task.priority] || priorityConfig['media'];
    priorityFlagHtml = `
        <div class="card-priority-flag" style="background: ${priority.color}" title="Prioridade: ${priority.label}">
            ${priority.icon}
        </div>
    `;

    let timerHtml = '';
    const hasActiveTimer = task.timer && task.timer.running && task.timer.activeUsers && task.timer.activeUsers.length > 0;
    const displaySeconds = getTaskDisplayTimerSeconds(task);
    const hasElapsedTime = displaySeconds > 0;

    if (hasActiveTimer || hasElapsedTime) {
        console.log(`🎨 [RENDERBOARD - TAREFA ${task.id}] Estado ANTES de calcular:`, {
            running: task.timer?.running,
            activeUsers: task.timer?.activeUsers?.length || 0,
            elapsedMs: task.timer?.elapsedMs,
            startedAt: task.timer?.startedAt ? new Date(task.timer.startedAt).toLocaleTimeString() : null
        });

        let totalSeconds = displaySeconds;

        // If the user left and returned to the tab quickly, clamp the displayed value
        // until the next real second boundary to avoid an apparent 'jump' in the UI.
        if (task.__visibilityClampUntil) {
            if (Date.now() < task.__visibilityClampUntil) {
                if (typeof task.__visibilityClampSeconds === 'number') {
                    totalSeconds = task.__visibilityClampSeconds;
                }
            } else {
                delete task.__visibilityClampUntil;
                delete task.__visibilityClampSeconds;
            }
        }
        console.log(`🎨 [RENDERBOARD - TAREFA ${task.id}] Tempo calculado: ${totalSeconds}s = ${formatTime(totalSeconds)}`);

        const isRunning = hasActiveTimer;
        const timerClass = isRunning ? 'timer-active' : '';
        const timerIcon = '⏱️';

        timerHtml = `
            <div class="card-timer-container">
                <span class="card-timer ${timerClass}">${timerIcon} <span class="card-timer-value">${formatTime(totalSeconds)}</span></span>
                ${isRunning ? '<span class="timer-pulse">●</span>' : ''}
            </div>
        `;
    }

    let activeUsersHtml = '';
    const timerUsers = getTaskTimerUsersSnapshot(task);
    if (timerUsers.length > 0) {
        const activeCount = timerUsers.filter(u => u.active).length;
        const pausedCount = timerUsers.length - activeCount;
        activeUsersHtml = `
            <div class="card-active-users">
                <div class="card-active-users-summary">👥 ${activeCount} ativo(s) • ${pausedCount} pausado(s)</div>
        `;
        timerUsers.forEach(user => {
            const initials = (user.name || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
            const statusLabel = user.active ? 'ativo' : 'pausado';
            const statusDot = user.active ? '●' : '◌';
            activeUsersHtml += `
                <div class="card-active-user ${user.active ? 'is-active' : 'is-paused'}" title="${escapeHtml(user.name || 'Usuário')} • ${statusLabel}">
                    <div class="user-avatar-small">${initials}</div>
                    <span class="card-active-user-name">${escapeHtml(user.name || 'Usuário')}</span>
                    <span class="user-working-badge">${statusDot}</span>
                </div>
            `;
        });
        activeUsersHtml += '</div>';
    }

    let cardImageHtml = '';
    const coverImg = getCoverImageForTask(task);
    if (coverImg) {
        const imgUrl = normalizeImageUrl(coverImg.url || coverImg);
        cardImageHtml = `
            <div class="card-image-preview">
                <img src="${imgUrl}" alt="Imagem da tarefa">
            </div>
        `;
    }

    // ✅ EMPRESA (multi)
    let empresaHtml = '';
    const empresaRaw = task.empresa_cliente ||
        task.empresaSolicitante ||
        (task.dados_personalizados && task.dados_personalizados.empresa_cliente) ||
        getTaskFieldValue(task, 'empresa_cliente') ||
        '';
    const empresaList = parseEmpresaList(empresaRaw);

    if (empresaList.length > 0) {
        const empresaRendered = renderEmpresaListHtml(empresaList);
        empresaHtml = `
            <div class="card-empresa" style="
                display: flex;
                align-items: flex-start;
                gap: 6px;
                padding: 4px 8px;
                background: var(--bg-tertiary);
                border-radius: 4px;
                font-size: 11px;
                color: var(--text-secondary);
                margin-top: 8px;
            ">
                <span>🏢</span>
                <span>${empresaRendered}</span>
            </div>
        `;
    }

    // ✅ PRAZOS (Data de Início e Data de Entrega)
    let prazosHtml = '';
    const dataInicio = task.data_inicio ||
        (task.dados_personalizados && task.dados_personalizados.data_inicio) ||
        getTaskFieldValue(task, 'data_inicio');

    const dataEntrega = task.data_entrega ||
        (task.dados_personalizados && task.dados_personalizados.data_entrega) ||
        getTaskFieldValue(task, 'data_entrega');

    if (dataInicio || dataEntrega) {
        prazosHtml = '<div class="card-prazos" style="display: flex; gap: 8px; margin-top: 8px; font-size: 10px;">';

        if (dataInicio) {
            prazosHtml += `
                <div style="
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    padding: 3px 6px;
                    background: var(--bg-tertiary);
                    border-radius: 4px;
                    color: var(--text-secondary);
                ">
                    <span>📅</span>
                    <span>${formatarData(dataInicio)}</span>
                </div>
            `;
        }

        if (dataEntrega) {
            const hoje = new Date();
            const entrega = new Date(dataEntrega);
            const isAtrasado = entrega < hoje;
            const isProximo = (entrega - hoje) / (1000 * 60 * 60 * 24) <= 3;

            let corFundo = 'var(--bg-tertiary)';
            let corTexto = 'var(--text-secondary)';

            if (isAtrasado) {
                corFundo = '#fee2e2';
                corTexto = '#dc2626';
            } else if (isProximo) {
                corFundo = '#fef3c7';
                corTexto = '#d97706';
            }

            prazosHtml += `
                <div style="
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    padding: 3px 6px;
                    background: ${corFundo};
                    border-radius: 4px;
                    color: ${corTexto};
                    font-weight: ${isAtrasado || isProximo ? '600' : '400'};
                ">
                    <span>${isAtrasado ? '⚠️' : '🎯'}</span>
                    <span>${formatarData(dataEntrega)}</span>
                </div>
            `;
        }

        prazosHtml += '</div>';
    }

    // ✅ CAMPOS DINÂMICOS / CAMPOS DE TEMPLATE
    let dynamicFieldsHtml = '';
    const dadosPersonalizados = task.dados_personalizados || task.dadosPersonalizados || {};
    const templateCampos = Array.isArray(task.template?.campos)
        ? task.template.campos
        : (Array.isArray(currentTemplate?.campos) ? currentTemplate.campos : []);
    const templateFieldsByKey = new Map(
        templateCampos
            .filter(campo => campo && campo.key)
            .map(campo => [String(campo.key), campo])
    );

    if (dadosPersonalizados && typeof dadosPersonalizados === 'object') {
        const dynamicFieldsList = [];

        for (const [key, fieldData] of Object.entries(dadosPersonalizados)) {
            if (isInternalAttachmentMetadataField(key, fieldData)) continue;
            if (key === 'nota_interna') continue;

            const templateField = templateFieldsByKey.get(String(key));
            const isStructuredField =
                typeof fieldData === 'object' &&
                fieldData !== null &&
                Object.prototype.hasOwnProperty.call(fieldData, 'value');

            let label = templateField?.label || key;
            let type = templateField?.type || 'text';
            let value = fieldData;

            if (isStructuredField) {
                label = fieldData.label || label;
                type = fieldData.type || type;
                value = fieldData.value;
            }

            if (value === null || value === undefined || value === '') {
                continue;
            }

            let icon = '📌';
            if (type === 'currency') icon = '💰';
            else if (type === 'tel') icon = '📱';
            else if (type === 'email') icon = '📧';
            else if (type === 'url') icon = '🔗';
            else if (type === 'textarea') icon = '📄';
            else if (type === 'select') icon = '📋';
            else if (type === 'date') icon = '📅';

            const displayValue = formatarValorParaExibicao(value, type);
            const normalizedLabel = String(label)
                .replace(/_/g, ' ')
                .replace(/\b\w/g, ch => ch.toUpperCase());

            dynamicFieldsList.push({
                label: normalizedLabel,
                value: String(displayValue),
                icon
            });
        }

        if (dynamicFieldsList.length > 0) {
            dynamicFieldsHtml = '<div class="card-dynamic-fields" style="margin-top: 8px; display: flex; flex-direction: column; gap: 4px;">';
            dynamicFieldsList.forEach(field => {
                dynamicFieldsHtml += `
                    <div style="
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        padding: 4px 8px;
                        background: var(--bg-tertiary);
                        border-radius: 4px;
                        font-size: 11px;
                        color: var(--text-secondary);
                    ">
                        <span>${field.icon}</span>
                        <span style="font-weight: 600;">${escapeHtml(field.label)}:</span>
                        <span style="flex: 1; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(field.value)}">${escapeHtml(field.value)}</span>
                    </div>
                `;
            });
            dynamicFieldsHtml += '</div>';
        }
    }

    // ✅ Botão Encerrar removido do card - apenas mostra quem está trabalhando
    console.log(`🔍 [CARD ${task.id}] Debug timer:`, { hasTimer: !!task.timer, hasActiveUsers: !!(task.timer && task.timer.activeUsers), activeUsersLength: task.timer?.activeUsers?.length || 0, activeUsers: task.timer?.activeUsers, currentUserId: currentUser?.id });

    const createdByHtml = `
        <div class="card-footer">
            <span class="card-created-by" title="Criado por ${escapeHtml(task.createdBy)}">
                👤 ${escapeHtml(task.createdBy)}
            </span>
            ${timerHtml}
        </div>
    `;

    card.innerHTML = `
        ${priorityFlagHtml}
        ${labelsHtml}
        <div class="card-title">${escapeHtml(task.title)}</div>
        ${cardImageHtml}
        ${empresaHtml}
        ${prazosHtml}
        ${activeUsersHtml}
        ${createdByHtml}
    `;

    card.addEventListener('click', () => openModal(task));
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);

    return card;
}

// =============================================================================
// DRAG AND DROP
// =============================================================================
let draggedCard = null;

function handleDragStart(e) {
    draggedCard = e.target;
    e.target.style.opacity = '0.5';
}

function handleDragEnd(e) {
    e.target.style.opacity = '1';
}

function setupDropZone(container, status) {
    container.addEventListener('dragover', (e) => {
        e.preventDefault();
        container.style.background = 'rgba(0, 121, 191, 0.1)';
    });

    container.addEventListener('dragleave', () => {
        container.style.background = '';
    });

    container.addEventListener('drop', async (e) => {
        e.preventDefault();
        container.style.background = '';

        if (draggedCard) {
            const taskId = parseInt(draggedCard.dataset.id);
            const task = tasks.find(t => t.id === taskId);

            if (task && task.status !== status) {
                const oldStatus = task.status;
                task.status = status;
                await logColumnChangeActivity(task, oldStatus, status);

                const moveResult = await syncMoveTask(taskId, status);
                if (moveResult && moveResult.ok && moveResult.activityLogged === false) {
                    await persistSystemMoveComment(task, oldStatus, status);
                }
                renderBoard();
                showToast('cardMoved', getColumnName(status));
            }
        }
    });
}

async function logColumnChangeActivity(task, oldStatus, newStatus) {
    if (!task) return;
    const fromColumn = getColumnName(oldStatus);
    const toColumn = getColumnName(newStatus);
    const text = `moveu de ${fromColumn} para ${toColumn}`;

    const activityItem = {
        type: 'system',
        text,
        fromColumn,
        toColumn,
        user: currentUser?.name || 'Sistema',
        date: new Date()
    };

    task.activity = task.activity || [];
    task.activity.push(activityItem);

    if (currentTask && currentTask.id === task.id) {
        currentTask.status = newStatus;
        currentTask.activity = task.activity;
        const modalColumnEl = document.getElementById('modalColumn');
        if (modalColumnEl) {
            modalColumnEl.textContent = getColumnName(newStatus);
        }
        renderActivity(currentTask);
    }

    // Persistência no backend é feita no endpoint /tarefas/{id}/mover
    if (!isOnlineMode) return;
}

async function persistSystemMoveComment(task, oldStatus, newStatus) {
    if (!isOnlineMode || !task || !task.id) return false;

    const fromColumn = getColumnName(oldStatus);
    const toColumn = getColumnName(newStatus);
    const text = `moveu de ${fromColumn} para ${toColumn}`;
    const areaId = task.area_id || task.areaId || currentAreaId;
    const query = areaId ? `?area_id=${encodeURIComponent(areaId)}` : '';

    try {
        const resp = await fetchAPI(`/api/tarefas/${task.id}/comentarios${query}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ conteudo: text, tipo: 'sistema' })
        });
        if (!resp || !resp.ok) {
            const errorText = await resp.text().catch(() => '');
            console.warn('⚠️ Falha ao registrar atividade de movimentação:', resp?.status, errorText);
            return false;
        }

        const data = await resp.json().catch(() => ({}));
        const comentarioId = data?.comentario_id;
        if (comentarioId && Array.isArray(task.activity)) {
            const match = [...task.activity].reverse().find(a =>
                !a?.id &&
                (String(a?.type || '').toLowerCase() === 'system' || String(a?.type || '').toLowerCase() === 'sistema') &&
                String(a?.text || '') === text
            );
            if (match) {
                match.id = comentarioId;
            }
        }
        return true;
    } catch (e) {
        console.warn('⚠️ Erro ao registrar atividade de movimentação:', e);
        return false;
    }
}


// =============================================================================
// NOTA INTERNA (DENTRO DO CARD) + COMENTÁRIO RÁPIDO (SIDEBAR)
// =============================================================================

function ensureNoteSection() {
    // ✅ DESABILITADO: Nota interna agora é exibida na seção de informações
    return;
}

function renderNoteSection(task) {
    // ✅ DESABILITADO: Nota interna agora é exibida na seção de informações
    return;
}

// ✅ NOVA FUNÇÃO: Salvar nota interna da seção de informações
async function saveNotaInterna() {
    const textarea = document.getElementById('notaInternaTextarea');
    const novaNota = (textarea?.value || '').trim();

    if (!currentTask || !currentTask.id) return;
    if (isTaskFinishedStatus(currentTask)) {
        showToast({
            icon: '🔒',
            type: 'warning',
            title: 'Notas bloqueadas',
            message: 'Tarefa finalizada não permite novas notas.'
        });
        return;
    }

    if (!novaNota) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo vazio',
            message: 'Digite uma nota antes de salvar'
        });
        return;
    }

    // ✅ ACUMULAR notas - pegar notas existentes e adicionar a nova
    currentTask.dados_personalizados = currentTask.dados_personalizados || {};
    const notasExistentes = currentTask.dados_personalizados.nota_interna || '';

    // Adicionar nova nota (cada linha é uma nota separada)
    const todasNotas = notasExistentes
        ? notasExistentes + '\n' + novaNota
        : novaNota;

    currentTask.dados_personalizados.nota_interna = todasNotas;

    if (!isOnlineMode) {
        saveTasks();
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Nota salva',
            message: 'Nota salva localmente (offline)'
        });
        // ✅ Limpar textarea e re-renderizar
        textarea.value = '';
        openModal(currentTask);
        return;
    }

    try {
        // ✅ NOVO: Usar PUT /api/tarefas com campo customizado
        const resp = await fetchAPI(`/api/tarefas/${currentTask.id}`, {
            method: 'PUT',
            body: JSON.stringify({
                nota_interna: todasNotas
            })
        });

        if (!resp.ok) {
            const t = await resp.text();
            throw new Error(t || 'Erro ao salvar nota');
        }

        // ✅ Atualizar a tarefa no array tasks
        const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
        if (taskIndex !== -1) {
            tasks[taskIndex].dados_personalizados = tasks[taskIndex].dados_personalizados || {};
            tasks[taskIndex].dados_personalizados.nota_interna = todasNotas;
        }

        saveTasks();

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Nota adicionada',
            message: 'Nova nota salva com sucesso'
        });

        // ✅ Limpar textarea e re-renderizar
        textarea.value = '';
        openModal(currentTask);

    } catch (e) {
        console.error('❌ Erro ao salvar nota:', e);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível salvar a nota'
        });
    }
}


async function saveCardNote() {
    const input = document.getElementById('taskNoteInput');
    const value = (input?.value || '').trim();

    if (!currentTask || !currentTask.id) return;
    if (isTaskFinishedStatus(currentTask)) {
        showToast({
            icon: '🔒',
            type: 'warning',
            title: 'Notas bloqueadas',
            message: 'Tarefa finalizada não permite editar notas.'
        });
        return;
    }

    // Atualiza local
    currentTask.dados_personalizados = currentTask.dados_personalizados || {};
    currentTask.dados_personalizados.nota_interna = value;

    if (!isOnlineMode) {
        saveTasks();
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Nota salva',
            message: 'Nota salva localmente (offline)'
        });
        return;
    }

    try {
        // ✅ NOVO: Usar PUT /api/tarefas com campo customizado
        const resp = await fetchAPI(`/api/tarefas/${currentTask.id}`, {
            method: 'PUT',
            body: JSON.stringify({
                nota_interna: value
            })
        });

        if (!resp.ok) {
            const t = await resp.text();
            throw new Error(t || 'Erro ao salvar nota');
        }

        saveTasks();
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Nota salva',
            message: 'Nota salva no servidor'
        });
    } catch (e) {
        console.error('❌ Erro ao salvar nota:', e);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível salvar a nota'
        });
    }
}

async function addCardComment() {
    const input = document.getElementById('cardCommentInput');
    const text = (input?.value || '').trim();

    if (!text) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo vazio',
            message: 'Digite um comentário antes de enviar'
        });
        return;
    }

    if (!currentTask || !currentTask.id) return;

    try {
        // ✅ CORREÇÃO: Endpoint correto do backend
        const areaId = currentTask.area_id || currentTask.areaId || currentAreaId;
        const query = areaId ? `?area_id=${encodeURIComponent(areaId)}` : '';
        const resp = await fetchAPI(`/api/tarefas/${currentTask.id}/comentarios${query}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                conteudo: text,
                tipo: 'comentario'
            })
        });

        if (!resp.ok) {
            const t = await resp.text();
            throw new Error(t || 'Erro ao salvar comentário');
        }

        const data = await resp.json();

        currentTask.activity = currentTask.activity || [];
        currentTask.activity.push({
            id: data.comentario_id || Date.now(),
            type: 'comment',
            text,
            user: currentUser?.name || 'Usuário',
            date: new Date()
        });

        input.value = '';
        saveTasks();
        renderActivity(currentTask);

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Comentário adicionado',
            message: 'Comentário registrado com sucesso'
        });
    } catch (e) {
        console.error('❌ Erro ao adicionar comentário:', e);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível adicionar o comentário'
        });
    }
}

// =============================================================================
// MODAL
// =============================================================================
// =============================================================================
// TEMPLATE -> VISUALIZAÇÃO DO CARD (ESCONDER MÓDULOS / RENDERIZAR CAMPOS)
// =============================================================================

function getTaskFieldValue(task, key) {
    if (!task || !key) return null;
    // 1) Dados personalizados (novo)
    const dp = task.dados_personalizados || task.dadosPersonalizados || task.customFields || {};
    if (dp && Object.prototype.hasOwnProperty.call(dp, key)) return dp[key];

    // 2) Tentativa direta no objeto (fallback)
    if (Object.prototype.hasOwnProperty.call(task, key)) return task[key];

    return null;
}

function normalizeDateValue(task) {
    // tenta achar uma data consistente para "Criado em"
    return (
        task.date ||
        task.createdAt ||
        task.created_at ||
        task.criado_em ||
        task.created ||
        null
    );
}

function toDateTimeLocalValue(value) {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDateTimeLocalValue(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    const parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return null;
    return parsed.toISOString();
}

function isTaskFinishedStatus(task) {
    if (!task) return false;

    const statusId = Number(task.status ?? task.coluna_id ?? task.column_id ?? 0) || 0;
    const columnName = String(
        getColumnName(statusId) ||
        task.coluna_nome ||
        task.column_name ||
        ''
    ).toLowerCase();

    return statusId === 10 ||
        columnName.includes('finalizado') ||
        columnName.includes('done') ||
        columnName.includes('conclu');
}

function getTaskDisplayTimerSeconds(task) {
    if (!task || !task.timer) return 0;

    const calculated = Number(calculateCurrentTimerSeconds(task) || 0) || 0;
    const rosterMax = (Array.isArray(task.timer.userRoster) ? task.timer.userRoster : []).reduce((max, u) => {
        const seconds = Number(u?.totalSeconds || 0) || 0;
        return seconds > max ? seconds : max;
    }, 0);

    const isRunning = Boolean(
        task.timer.running &&
        Array.isArray(task.timer.activeUsers) &&
        task.timer.activeUsers.length > 0
    );

    const resolved = isRunning ? calculated : Math.max(calculated, rosterMax);
    return Math.max(0, Math.floor(resolved));
}

function buildTaskInfoHTML(task, template) {
    const items = [];
    const created = normalizeDateValue(task);
    const createdBy = task.createdBy || task.criado_por_nome || task.created_by_name || task.created_by || 'Sistema';
    const isFinished = isTaskFinishedStatus(task);

    // Campos base (mantém sempre)
    items.push({ label: '📅 Criado em', value: created ? formatDate(created) : '—' });
    items.push({ label: '👤 Criado por', value: escapeHtml(createdBy) });
    items.push({ label: '⚡ Prioridade', value: getPriorityLabel(task.priority || task.prioridade || 'media') });

    const descRaw = task.description || task.descricao || '';
    const desc = stripInternalAttachmentMetadataFromText(descRaw);
    items.push({ label: '📝 Descrição', value: escapeHtml(desc || 'Sem descrição'), full: true });

    // ✅ NOVO: Campo Empresa (multi)
    const empresaRaw = task.empresa_cliente ||
        task.empresaSolicitante ||
        getTaskFieldValue(task, 'empresa_cliente') ||
        getTaskFieldValue(task, 'empresaSolicitante');

    const empresaList = parseEmpresaList(empresaRaw);
    const empresaValue = empresaList.length ? renderEmpresaListHtml(empresaList) : '—';

    items.push({
        label: '🏢 Empresa',
        value: empresaValue
    });

    // ✅ ADICIONAR: Campos de Prazo (Data de Início e Data de Entrega)
    const dataInicio = task.data_inicio ||
        (task.dados_personalizados && task.dados_personalizados.data_inicio) ||
        getTaskFieldValue(task, 'data_inicio');

    const dataEntrega = task.data_entrega ||
        (task.dados_personalizados && task.dados_personalizados.data_entrega) ||
        getTaskFieldValue(task, 'data_entrega');

    console.log('🔍 Debug Prazos:', {
        data_inicio: task.data_inicio,
        data_entrega: task.data_entrega,
        dados_personalizados: task.dados_personalizados,
        dataInicio_final: dataInicio,
        dataEntrega_final: dataEntrega
    });

    if (dataInicio) {
        items.push({
            label: '📅 Data de Início',
            value: formatarData(dataInicio)
        });
    }

    if (dataEntrega) {
        // Verificar se está atrasado ou próximo do prazo
        const hoje = new Date();
        const entrega = new Date(dataEntrega);
        const isAtrasado = entrega < hoje;
        const diasRestantes = Math.ceil((entrega - hoje) / (1000 * 60 * 60 * 24));

        let statusEmoji = '🎯';
        let statusTexto = '';

        if (isAtrasado) {
            statusEmoji = '⚠️';
            statusTexto = ' (Atrasado)';
        } else if (diasRestantes <= 3 && diasRestantes > 0) {
            statusEmoji = '⏰';
            statusTexto = ` (${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'} restantes)`;
        }

        items.push({
            label: `${statusEmoji} Data de Entrega`,
            value: formatarData(dataEntrega) + statusTexto
        });
    }

    // ✅ ADICIONAR: Nota Interna como campo de informação
    const notaInterna = getTaskFieldValue(task, 'nota_interna') || '';
    const isAdminOrCoord = currentUser && (currentUser.isAdmin || currentUser.isCoordinator);

    // Sempre adiciona o campo se for admin/coordenador, mesmo que vazio
    if (isAdminOrCoord) {
        items.push({
            label: '🗒️ Notas Internas',
            value: notaInterna,
            full: true,
            isNote: true,
            editable: true,
            readOnly: isFinished
        });
    }

    // Campos do template (dinâmicos)
    const campos = (template && template.campos) ? template.campos : [];
    if (Array.isArray(campos) && campos.length > 0) {
        campos.forEach(campo => {
            const key = campo.key;
            const icon = campo.icon || '🔹';
            const label = campo.label || key;

            if (isInternalAttachmentMetadataKey(key) || isInternalAttachmentMetadataLabel(label)) {
                return;
            }

            let rawVal = getTaskFieldValue(task, key);

            // fallback para mapeamentos legados mais comuns
            if ((rawVal === null || rawVal === undefined || rawVal === '') && key) {
                const legacyMap = {
                    nomeSolicitante: task.nomeSolicitante,
                    emailSolicitante: task.emailSolicitante,
                    empresaSolicitante: task.empresaSolicitante
                };
                if (Object.prototype.hasOwnProperty.call(legacyMap, key)) rawVal = legacyMap[key];
            }

            let val = rawVal;
            if (val === null || val === undefined || val === '') val = '—';

            // Se for objeto/array, serializa com segurança
            if (typeof val === 'object') {
                try { val = JSON.stringify(val); } catch { val = '—'; }
            }

            // Aplica formatação baseada no tipo do campo
            if (val !== '—') {
                val = formatarValorParaExibicao(val, campo.type);
            }

            items.push({
                label: `${icon} ${escapeHtml(label)}`,
                value: escapeHtml(String(val)),
                full: campo.type === 'textarea'
            });
        });
    }

    // ✅ CAMPOS DINÂMICOS ADICIONADOS DIRETAMENTE (não via template)
    const dadosPersonalizados = task.dados_personalizados || task.dadosPersonalizados || {};
    if (dadosPersonalizados && typeof dadosPersonalizados === 'object') {
        for (const [key, fieldData] of Object.entries(dadosPersonalizados)) {
            if (isInternalAttachmentMetadataField(key, fieldData)) continue;

            // Ignorar campos que já foram processados pelo template
            const alreadyInTemplate = campos.some(c => c.key === key);
            if (alreadyInTemplate) continue;

            // Nota interna já aparece em bloco dedicado para admin/coordenador
            const normalizedKey = String(key).toLowerCase();
            if (
                normalizedKey === 'nota_interna' ||
                normalizedKey === 'empresa_cliente' ||
                normalizedKey === 'data_inicio' ||
                normalizedKey === 'data_entrega'
            ) continue;

            const isObjectField = typeof fieldData === 'object' && fieldData !== null;
            const hasStructuredValue = isObjectField && Object.prototype.hasOwnProperty.call(fieldData, 'value');

            // Formato estruturado: { label, type, value }
            if (hasStructuredValue) {
                const label = fieldData.label || key;
                const value = fieldData.value;
                const type = fieldData.type || 'text';

                if (value === null || value === undefined || value === '') {
                    continue;
                }

                let displayValue = value;
                let icon = '📌';

                // Formatar valor conforme tipo
                if (type === 'currency' && !isNaN(value)) {
                    displayValue = `R$ ${parseFloat(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                    icon = '💰';
                } else if (type === 'tel') {
                    // Aplicar máscara de telefone se necessário
                    if (value && String(value).length >= 10) {
                        const cleaned = String(value).replace(/\D/g, '');
                        if (cleaned.length === 11) {
                            displayValue = `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 7)}-${cleaned.substring(7)}`;
                        } else if (cleaned.length === 10) {
                            displayValue = `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 6)}-${cleaned.substring(6)}`;
                        }
                    }
                    icon = '📱';
                } else if (type === 'email') {
                    icon = '📧';
                } else if (type === 'url') {
                    icon = '🔗';
                } else if (type === 'textarea') {
                    icon = '📄';
                } else if (type === 'select') {
                    icon = '📋';
                }

                items.push({
                    label: `${icon} ${escapeHtml(label)}`,
                    value: escapeHtml(String(displayValue)),
                    full: type === 'textarea'
                });
                continue;
            }

            // Fallback: valor simples salvo direto em dados_personalizados
            if (fieldData === null || fieldData === undefined || fieldData === '') {
                continue;
            }

            const normalizedLabel = String(key)
                .replace(/_/g, ' ')
                .replace(/\b\w/g, ch => ch.toUpperCase());
            const displayValue = formatarValorParaExibicao(fieldData, typeof fieldData === 'number' ? 'number' : 'text');

            items.push({
                label: `📌 ${escapeHtml(normalizedLabel)}`,
                value: escapeHtml(String(displayValue)),
                full: String(fieldData).length > 120
            });
        }
    }

    return items.map(it => {
        if (it.isNote && it.editable) {
            // ✅ NOTAS INTERNAS - Formato mais leve e limpo
            const notas = it.value ? it.value.split('\n').filter(n => n.trim()) : [];
            const noteLocked = Boolean(it.readOnly);

            return `
                <div class="info-item full nota-interna-section">
                    <span class="info-label">${it.label} <span style="font-size: 11px; opacity: 0.6; font-weight: 400;">(Visível apenas para Admin/Coordenador)</span></span>
                    <div class="info-value" style="display: flex; flex-direction: column; gap: 10px;">
                        ${notas.length > 0 ? `
                            <div class="notas-internas-list" style="display: flex; flex-direction: column; gap: 8px;">
                                ${notas.map((nota, index) => `
                                    <div class="nota-interna-card" style="
                                        background: #f8f9ff;
                                        border-left: 3px solid #6366f1;
                                        padding: 10px 14px;
                                        border-radius: 6px;
                                        font-size: 13px;
                                        line-height: 1.6;
                                        color: var(--text-color);
                                        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
                                    ">
                                        <div style="font-weight: 400;">${escapeHtml(nota)}</div>
                                        <div style="
                                            margin-top: 6px;
                                            font-size: 10px;
                                            color: var(--text-secondary);
                                            opacity: 0.7;
                                        ">
                                            📝 Nota #${index + 1}
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : `
                            <div style="
                                padding: 12px;
                                background: var(--bg-tertiary);
                                border: 1px dashed var(--border-color);
                                border-radius: 6px;
                                text-align: center;
                                color: var(--text-secondary);
                                font-size: 12px;
                            ">
                                Nenhuma nota adicionada
                            </div>
                        `}
                        <div style="
                            background: var(--card-bg);
                            border: 2px solid var(--border-color);
                            border-radius: 8px;
                            padding: 10px;
                        ">
                            ${noteLocked ? `
                                <div style="
                                    padding: 10px;
                                    border-radius: 6px;
                                    background: var(--bg-tertiary);
                                    color: var(--text-secondary);
                                    font-size: 12px;
                                ">
                                    🔒 Tarefa finalizada. Campo de notas bloqueado.
                                </div>
                            ` : `
                                <textarea id="notaInternaTextarea" class="info-textarea" 
                                    style="
                                        min-height: 60px; 
                                        resize: vertical; 
                                        background: var(--bg-tertiary);
                                        border: 1px solid var(--border-color);
                                        border-radius: 6px;
                                        padding: 10px;
                                        width: 100%;
                                        font-size: 13px;
                                        font-family: inherit;
                                        line-height: 1.5;
                                    "
                                    placeholder="Digite uma nova nota interna..."></textarea>
                                <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
                                    <button class="btn btn-primary btn-small" onclick="saveNotaInterna()" 
                                        style="padding: 8px 14px; font-size: 12px;">
                                        💾 Salvar Notas
                                    </button>
                                </div>
                            `}
                        </div>
                    </div>
                </div>
            `;
        } else if (it.isNote) {
            // Apenas visualização (não usado no momento)
            return '';
        } else {
            // Campos normais
            return `
                <div class="info-item ${it.full ? 'full' : ''}">
                    <span class="info-label">${it.label}</span>
                    <span class="info-value">${it.value}</span>
                </div>
            `;
        }
    }).join('');
}

function applyTemplateModulesToTaskModal(template) {
    const t = template || {};

    // Defaults: se não vier no template, mantém ligado
    const modules = {
        responsaveis: (t.modulo_responsaveis !== undefined) ? !!t.modulo_responsaveis : true,
        etiquetas: (t.modulo_etiquetas !== undefined) ? !!t.modulo_etiquetas : true,
        subtarefas: (t.modulo_subtarefas !== undefined) ? !!t.modulo_subtarefas : true,
        timer: (t.modulo_timer !== undefined) ? !!t.modulo_timer : true,
        comentarios: (t.modulo_comentarios !== undefined) ? !!t.modulo_comentarios : true,
        imagens: (t.modulo_imagens !== undefined) ? !!t.modulo_imagens : true
    };

    // ✅ REMOVIDO: Não forçar comentários sempre visíveis
    // Comentários agora respeitam o template

    // Responsáveis (seção inteira)
    const membersEl = document.getElementById('taskMembers');
    const membersSection = membersEl ? membersEl.closest('.modal-section') : null;
    if (membersSection) membersSection.style.display = modules.responsaveis ? '' : 'none';

    // Etiquetas (apenas elementos, pois ficam junto com responsáveis)
    const labelsEl = document.getElementById('taskLabels');
    if (labelsEl) labelsEl.style.display = modules.etiquetas ? '' : 'none';
    const labelsBtn = document.querySelector('button[onclick="openLabelsModal()"]');
    if (labelsBtn) labelsBtn.style.display = modules.etiquetas ? '' : 'none';

    // Subtarefas
    const subtasksEl = document.getElementById('subtasksList');
    const subtasksSection = subtasksEl ? subtasksEl.closest('.modal-section') : null;
    if (subtasksSection) subtasksSection.style.display = modules.subtarefas ? '' : 'none';

    // Timer (inclui bloco de comentário inline)
    const timerEl = document.getElementById('timerValue');
    const timerSection = timerEl ? timerEl.closest('.modal-section') : null;
    if (timerSection) timerSection.style.display = modules.timer ? '' : 'none';

    // Imagens
    const imagesEl = document.getElementById('imagesGrid');
    const imagesSection = imagesEl ? imagesEl.closest('.modal-section') : null;
    if (imagesSection) imagesSection.style.display = modules.imagens ? '' : 'none';

    // Comentários e atividade (sidebar inteira)
    const sidebar = document.querySelector('.modal-sidebar');
    if (sidebar) sidebar.style.display = modules.comentarios ? '' : 'none';

    // ✅ NOVO: Adicionar/remover campo de comentário dinamicamente
    const commentBoxContainer = document.getElementById('commentBoxContainer');
    const activityList = document.getElementById('activityList');
    const commentList = document.getElementById('commentList');
    const fallbackList = commentList || activityList;

}

function isUserAssignedToTask(task) {
    if (!task || !Array.isArray(task.members) || !currentUser) return false;
    return task.members.some(m =>
        String(getMemberUserId(m)) === String(currentUser.id)
    );
}

function canUserCommentOnTask(task) {
    if (!currentUser) return false;
    if (currentUser.isAdmin || currentUser.isCoordinator) return true;
    const nivel = (currentUser.nivel_acesso || '').toLowerCase();
    if (nivel === 'dev') return true;
    return isUserAssignedToTask(task);
}

function canUserUploadImages(task) {
    if (!currentUser) return false;
    if (currentUser.isAdmin || currentUser.isCoordinator) return true;
    const nivel = (currentUser.nivel_acesso || '').toLowerCase();
    if (nivel === 'dev') return true;
    return isUserAssignedToTask(task);
}

function renderCommentBox(task) {
    const container = document.getElementById('commentBoxContainer');
    if (!container) return;
    container.innerHTML = '';
    container.style.display = 'none';
}


function openModal(task) {
    task.activity = task.activity || [];
    task.subtasks = task.subtasks || [];
    task.members = task.members || [];
    task.labels = task.labels || [];
    task.images = task.images || [];
    task.timer = task.timer || { elapsedMs: 0, running: false, startedAt: null, activeUsers: [] };

    console.log('📂 Abrindo modal da tarefa:', task.id);

    currentTask = task;
    currentTaskId = task.id;
    activeTaskId = task.id;

    const modalTitleEl = document.getElementById('modalTitle');
    const modalColumnEl = document.getElementById('modalColumn');
    const modalOverlayEl = document.getElementById('modalOverlay');
    if (!modalTitleEl || !modalColumnEl || !modalOverlayEl) {
        console.error('Elementos do modal nao encontrados');
        return;
    }

    // ✅ VERIFICAR TIMER ATIVO DO USUÁRIO NESTA TAREFA
    verificarTimerAtivoUsuario(task.id, currentAreaId || areaId);
    modalTitleEl.textContent = task.title;
    modalColumnEl.textContent = getColumnName(task.status);

    // ✅ Nota interna sempre disponível
    ensureNoteSection();


    const isFinished = isTaskFinishedStatus(task);

    const modalInfo = document.getElementById('modalInfo');
    if (!modalInfo) {
        console.error('Elemento modalInfo nao encontrado');
        return;
    }

    const templateToUse = task.template || currentTemplate;
    applyTemplateModulesToTaskModal(templateToUse);
    setActivityTab('comments');

    modalInfo.innerHTML = buildTaskInfoHTML(task, templateToUse);

    // Renderização por módulo (de acordo com o template)
    const mt = templateToUse || {};
    if (mt.modulo_responsaveis !== false) {
        renderMembers(task);
    }
    if (mt.modulo_subtarefas !== false) {
        renderSubtasks(task);
        hydrateSubtasksFromBackend(task);
    }
    if (mt.modulo_etiquetas !== false) {
        renderTaskLabels(task);
    }
    // Comentários/atividade sempre disponíveis
    renderActivity(task);

    renderCommentBox(task);

    if (mt.modulo_comentarios !== false) {
        hydrateTaskActivityFromBackend(task);
    }

    // Nota interna sempre disponível (independe do template)
    renderNoteSection(task);
    if (mt.modulo_imagens !== false) {
        loadTaskImagesFromAPI(task.id).then(() => {
            renderImages(task);
            if (typeof ImageManager !== 'undefined') {
                ImageManager.init(task.id, task.images || []);
            }
        });
    }
    if (mt.modulo_timer !== false) {
        updateTimerDisplay(task);
        renderActiveTimerUsers(task);

        // 🔄 Garantir dados frescos do backend (inclui baseSeconds por usuário)
        if (typeof syncTimersFromBackend === 'function') {
            syncTimersFromBackend().then(async () => {
                const latestTask = typeof getTaskById === 'function' ? (getTaskById(task.id) || task) : task;
                if (typeof loadTaskTimerRoster === 'function') {
                    await loadTaskTimerRoster(latestTask.id);
                }
                if (currentTask && String(currentTask.id) === String(latestTask.id)) {
                    updateTimerDisplay(latestTask);
                    renderActiveTimerUsers(latestTask);
                }
            }).catch(() => { });
        }
    }


    if (isFinished) {
        const editBtn = document.getElementById('editBtn');
        if (editBtn) editBtn.style.display = 'none';
        const saveBtn = document.getElementById('saveBtn');
        if (saveBtn) saveBtn.style.display = 'none';
        const finishBtn = document.getElementById('finishBtn');
        if (finishBtn) finishBtn.style.display = 'none';
        const duplicateBtn = document.getElementById('duplicateBtn');
        if (duplicateBtn) duplicateBtn.style.display = 'none';

        const addMemberForm = document.querySelector('.add-member-form');
        if (addMemberForm) addMemberForm.style.display = 'none';

        const addSubtaskForm = document.querySelector('.add-subtask-form');
        if (addSubtaskForm) addSubtaskForm.style.display = 'none';

        const addLabelsBtn = document.querySelector('.modal-section button[onclick="openLabelsModal()"]');
        if (addLabelsBtn) addLabelsBtn.style.display = 'none';

        const uploadArea = document.getElementById('uploadArea');
        if (uploadArea) uploadArea.style.display = 'none';

        const timerControls = document.querySelector('.timer-controls');
        if (timerControls) timerControls.style.display = 'none';

        const inlineCommentBlock = document.getElementById('inlineCommentBlock');
        if (inlineCommentBlock) inlineCommentBlock.style.display = 'none';

        document.querySelectorAll('.member-chip-remove').forEach(btn => btn.style.display = 'none');
        document.querySelectorAll('.label-tag button').forEach(btn => btn.style.display = 'none');

        const modalActionsDiv = document.querySelector('.modal-actions');
        if (modalActionsDiv && !document.getElementById('finishedMessage')) {
            const messageDiv = document.createElement('div');
            messageDiv.id = 'finishedMessage';
            messageDiv.style.cssText = `
                background: #10b981; 
                color: white; 
                padding: 12px 20px; 
                border-radius: 8px; 
                margin-bottom: 16px; 
                text-align: center; 
                font-weight: 500;
            `;
            messageDiv.innerHTML = '✅ Tarefa Finalizada - Modo Visualização';
            modalActionsDiv.parentNode.insertBefore(messageDiv, modalActionsDiv);
        }
    } else {
        const editBtn = document.getElementById('editBtn');
        if (editBtn) editBtn.style.display = 'inline-flex';
        const finishBtn = document.getElementById('finishBtn');
        if (finishBtn) finishBtn.style.display = 'inline-flex';
        const duplicateBtn = document.getElementById('duplicateBtn');
        if (duplicateBtn) duplicateBtn.style.display = 'inline-flex';

        const canManageMembers = currentUser && (currentUser.isAdmin || currentUser.isCoordinator);

        const addMemberForm = document.querySelector('.add-member-form');
        if (addMemberForm) addMemberForm.style.display = canManageMembers ? 'flex' : 'none';

        const canShowSubtasks = !templateToUse || templateToUse.modulo_subtarefas !== false;
        const showSubtaskForm = canShowSubtasks && canManageMembers;
        const addSubtaskForm = document.querySelector('.add-subtask-form');
        if (addSubtaskForm) addSubtaskForm.style.display = showSubtaskForm ? 'flex' : 'none';

        const subtaskTitle = document.getElementById('subtaskTitle');
        if (subtaskTitle) subtaskTitle.style.display = showSubtaskForm ? '' : 'none';

        const subtaskAddBtn = document.querySelector('.add-subtask-form .btn');
        if (subtaskAddBtn) subtaskAddBtn.style.display = showSubtaskForm ? '' : 'none';

        const subtaskAssignee = document.getElementById('subtaskAssignee');
        if (subtaskAssignee) {
            subtaskAssignee.style.display = showSubtaskForm ? '' : 'none';
            subtaskAssignee.disabled = !showSubtaskForm;
            if (!showSubtaskForm) subtaskAssignee.value = '';
        }

        if (!canManageMembers) {
            document.querySelectorAll('.member-chip-remove').forEach(btn => btn.style.display = 'none');
        }

        const uploadArea = document.getElementById('uploadArea');
        const imageInput = document.getElementById('imageInput');
        const canUploadImages = canUserUploadImages(task);
        if (uploadArea) uploadArea.style.display = canUploadImages ? 'flex' : 'none';
        if (imageInput) imageInput.disabled = !canUploadImages;

        const timerControls = document.querySelector('.timer-controls');
        if (timerControls) timerControls.style.display = 'flex';

        const inlineCommentBlock = document.getElementById('inlineCommentBlock');
        if (inlineCommentBlock) inlineCommentBlock.style.display = 'block';

        const finishedMessage = document.getElementById('finishedMessage');
        if (finishedMessage) finishedMessage.remove();
    }

    if (task.timer) {
        updateTimerDisplay(task);
        renderActiveTimerUsers(task);

        // Atualizar botão de timer
        const btn = document.getElementById('toggleTimerBtn');
        if (btn) {
            const isCurrentlyRunning = task.timer.running &&
                task.timer.activeUsers?.some(u => u.id === currentUser.id);

            if (isCurrentlyRunning) {
                // ✅ Se está rodando, mostrar FINALIZAR
                btn.innerHTML = '⏹️ Finalizar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            } else {
                // ✅ Se não está rodando, mostrar INICIAR
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
            }
        }
    }

    if (modalOverlayEl) {
        modalOverlayEl.classList.add('show');
    }

    initUploadDragDrop();
}

function closeModal() {
    if (isEditMode) {
        cancelEdit();
    }

    // ✅ VERSÃO PROTEGIDA:
    if (currentTask && currentTask.id) {
        try {
            stopAllUserTimerUpdates(currentTask.id);
        } catch (error) {
            console.warn('⚠️ Erro ao limpar intervalos:', error);
        }
    }

    if (typeof ImageManager !== 'undefined') {
        ImageManager.clear();
    }

    const modalOverlayEl = document.getElementById('modalOverlay');
    if (modalOverlayEl) {
        modalOverlayEl.classList.remove('show');
    }
    currentTask = null;
    currentTaskId = null;
    activeTaskId = null;
}

function closeModalOnOverlay(event) {
    if (event.target.id === 'modalOverlay') {
        if (isEditMode) {
            cancelEdit();
        }
        closeModal();
    }
}

// =============================================================================
// GERENCIAMENTO DE MEMBROS
// =============================================================================
function renderMembers(task) {
    const membersSection = document.getElementById('taskMembers');
    membersSection.innerHTML = '';

    if (task.members && task.members.length > 0) {
        task.members.forEach(member => {
            const memberRefId = getMemberUserId(member) ?? Number(member.id) ?? 0;
            const memberEl = document.createElement('div');
            memberEl.className = 'member-chip';
            memberEl.innerHTML = `
                <div class="member-chip-avatar">${(member.name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}</div>
                <span>${escapeHtml(member.name || 'Usuário')}</span>
                <button class="member-chip-remove" onclick="removeMember(${memberRefId})">×</button>
            `;
            membersSection.appendChild(memberEl);
        });
    } else {
        membersSection.innerHTML = '<p style="color: var(--text-secondary); font-size: 13px;">Nenhum responsável atribuído</p>';
    }

    populateMemberSelect();
}

async function populateMemberSelect() {
    const select = document.getElementById('memberNameInput');
    const addBtn = document.querySelector('.add-member-form button.btn-success');
    if (!select) return;

    // Carregar usuários da área atual
    await loadUsersForArea(currentAreaId);

    select.innerHTML = '<option value="">Selecione um responsável...</option>';

    const availableUsers = getAvailableUsers();

    if (!availableUsers || availableUsers.length === 0) {
        select.innerHTML = '<option value="">Nenhum usuário cadastrado nesta área</option>';
        select.disabled = true;
        if (addBtn) addBtn.disabled = true;
        return;
    }

    select.disabled = false;
    if (addBtn) addBtn.disabled = false;

    // Remove os que já estão na tarefa
    const already = new Set(
        (currentTask?.members || [])
            .map(m => Number(getMemberUserId(m)))
            .filter(Number.isFinite)
    );
    availableUsers.forEach(user => {
        if (!user?.id) return;

        // Se já existe como "usuário" (usuario_id), não oferece novamente
        if (already.has(Number(user.id))) return;

        const option = document.createElement('option');
        option.value = user.id;
        option.textContent = user.name;
        option.dataset.email = user.email || '';
        select.appendChild(option);
    });
}

async function addMember() {
    const canManageMembers = currentUser && (currentUser.isAdmin || currentUser.isCoordinator);
    if (!canManageMembers) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Sem permissão',
            message: 'Você não pode adicionar responsáveis nesta tarefa'
        });
        return;
    }

    const select = document.getElementById('memberNameInput');
    const userId = Number(select?.value || 0);

    if (!userId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Selecione um responsável',
            message: 'Por favor, escolha um usuário da lista'
        });
        return;
    }

    // Garantir lista carregada
    await loadUsersForArea(currentAreaId);

    const selectedUser =
        getAvailableUsers().find(u => Number(u.id) === Number(userId)) ||
        (CURRENT_AREA_USERS || []).find(u => Number(u.id) === Number(userId));

    if (!selectedUser) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Usuário não encontrado para esta área'
        });
        return;
    }

    // Ev (de novo) duplicar na UI por usuario_id
    const already = (currentTask.members || []).some(m => Number(getMemberUserId(m)) === Number(selectedUser.id));
    if (already) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Já adicionado',
            message: 'Este usuário já está como responsável nesta tarefa'
        });
        return;
    }

    let responsavelRecordId = null;

    if (isOnlineMode) {
        try {
            // ✅ CORREÇÃO FINAL: Endpoint do backend atual com query parameters
            const resp = await fetchAPI(`/api/tarefas/${currentTask.id}/responsavel?responsavel_id=${userId}&area_id=${currentAreaId}`, {
                method: 'POST'
            });

            if (!resp.ok) {
                const errorText = await resp.text();
                throw new Error(errorText || 'Erro ao adicionar responsável');
            }

            const data = await resp.json();
            responsavelRecordId = data.responsavel_id || userId;

        } catch (error) {
            console.error('Erro ao adicionar responsável:', error);
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro',
                message: error.message || 'Não foi possível adicionar responsável no servidor'
            });
            return;
        }
    }

    const newMember = {
        id: responsavelRecordId || Date.now(),
        usuario_id: selectedUser.id,
        userId: selectedUser.id,
        name: selectedUser.name,
        email: selectedUser.email || '',
        avatar: selectedUser.avatar || null
    };

    if (!Array.isArray(currentTask.members)) {
        currentTask.members = [];
    }
    currentTask.members.push(newMember);

    saveTasks();
    renderMembers(currentTask);
    select.value = '';

    // ✅ B2 FIX: Atualizar card no board imediatamente
    updateCardInBoard(currentTask);

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Responsável adicionado',
        message: `${selectedUser.name} foi adicionado à tarefa`
    });
}

async function removeMember(memberId) {
    const memberIndex = (currentTask.members || []).findIndex(m =>
        Number(getMemberUserId(m)) === Number(memberId) ||
        Number(m.id) === Number(memberId)
    );

    if (memberIndex === -1) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Não encontrado',
            message: 'Responsável não encontrado na tarefa'
        });
        return;
    }

    const member = (currentTask.members || [])[memberIndex] || {};
    const memberName = escapeHtml(member.name || 'responsável');
    const confirmed = await showConfirmModal({
        title: 'Remover responsável',
        message:
            `Tem certeza que deseja remover <b>${memberName}</b> desta tarefa?<br><br>` +
            'Ele deixará de aparecer como responsável nesta tarefa.',
        confirmText: 'Remover responsável',
        cancelText: 'Cancelar',
        icon: '👤',
        type: 'danger'
    });
    if (!confirmed) return;

    if (isOnlineMode) {
        try {
            // ✅ CORREÇÃO FINAL: Endpoint do backend atual
            const resp = await fetchAPI(`/api/tarefas/${currentTask.id}/responsavel?area_id=${currentAreaId}`, {
                method: 'DELETE'
            });

            if (!resp.ok) {
                const errorText = await resp.text();
                throw new Error(errorText || 'Erro ao remover responsável');
            }

        } catch (error) {
            console.error('Erro ao remover responsável:', error);
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro',
                message: error.message || 'Não foi possível remover responsável'
            });
            return;
        }
    }

    currentTask.members.splice(memberIndex, 1);
    saveTasks();
    renderMembers(currentTask);

    // ✅ Atualizar card no board
    updateCardInBoard(currentTask);

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Removido',
        message: 'Responsável removido com sucesso'
    });
}

// =============================================================================
// GERENCIAMENTO DE ETIQUETAS
// =============================================================================
function renderTaskLabels(task) {
    const labelsDiv = document.getElementById('modalLabelsTop') || document.getElementById('taskLabels');
    labelsDiv.innerHTML = '';

    if (task.labels && task.labels.length > 0) {
        task.labels.forEach(labelId => {
            const label = labels.find(l => l.id === labelId);
            if (label) {
                const labelEl = document.createElement('div');
                labelEl.className = 'label-tag';
                labelEl.style.background = label.color;
                labelEl.setAttribute('data-full-text', label.name);
                labelEl.innerHTML = `
                    ${escapeHtml(label.name)}
                    <button onclick="removeTaskLabel(${labelId})" style="background: none; border: none; color: white; cursor: pointer; margin-left: 6px; font-size: 16px;">×</button>
                `;
                labelsDiv.appendChild(labelEl);
            }
        });
    }

    if (document.getElementById('modalLabelsTop')) {
        const addBtn = document.createElement('button');
        addBtn.className = 'btn btn-secondary btn-small';
        addBtn.style.marginLeft = '8px';
        addBtn.textContent = '➕ Adicionar Etiquetas';
        addBtn.onclick = openLabelsModal;
        labelsDiv.appendChild(addBtn);
    }
}

async function removeTaskLabel(labelId) {
    // ✅ C2.2 FIX: Confirmação antes de remover
    const label = labels.find(l => l.id === labelId);
    if (!label) return;

    const confirmed = await showConfirmModal({
        title: 'Remover etiqueta',
        message:
            `Remover a etiqueta <b>"${escapeHtml(label.name)}"</b> desta tarefa?<br><br>` +
            'Ela deixará de aparecer neste card.',
        confirmText: 'Remover etiqueta',
        cancelText: 'Cancelar',
        icon: '🏷️',
        type: 'danger'
    });
    if (!confirmed) return;

    const index = currentTask.labels.indexOf(labelId);
    if (index > -1) {
        currentTask.labels.splice(index, 1);

        if (isOnlineMode) {
            try {
                // ✅ Endpoint correto (ajustar conforme backend)
                await fetchAPI(`/api/tarefas/${currentTask.id}/etiquetas/${labelId}`, {
                    method: 'DELETE'
                });
            } catch (error) {
                console.error('Erro ao remover etiqueta:', error);
            }
        }

        saveTasks();
        renderTaskLabels(currentTask);
        renderBoard();

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Etiqueta removida',
            message: `"${label.name}" foi removida desta tarefa`
        });
    }
}

function openLabelsModal() {
    const modal = document.getElementById('labelsModal');
    if (modal) {
        modal.classList.add('show');
        modal.style.display = 'flex';
        loadLabelsModal();
    }
}

function closeLabelsModal() {
    const modal = document.getElementById('labelsModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.style.display = 'none';
        }, 300);
    }
}

function loadLabelsModal() {
    const labelsList = document.getElementById('labelsList');
    if (!labelsList) return;

    labelsList.innerHTML = '';

    labels.forEach(label => {
        const isSelected = currentTask && currentTask.labels && currentTask.labels.includes(label.id);
        const item = document.createElement('div');
        item.className = 'label-item';
        item.innerHTML = `
            <div class="label-item-content">
                ${isSelected ? '<span class="label-check">✓</span>' : ''}
                <div class="label-color" style="background: ${label.color}; flex: 1; padding: 8px 12px; border-radius: 6px; color: white;">
                    ${escapeHtml(label.name)}
                </div>
                <button class="label-delete-btn" onclick="deleteLabel(${label.id})" title="Excluir etiqueta">
                    🗑️
                </button>
            </div>
        `;

        const labelColor = item.querySelector('.label-color');
        labelColor.addEventListener('click', () => toggleTaskLabel(label.id));

        labelsList.appendChild(item);
    });
}

async function toggleTaskLabel(labelId) {
    if (!currentTask) return;

    const label = labels.find(l => l.id === labelId);
    if (!label) return;

    const index = currentTask.labels.indexOf(labelId);
    const isRemoving = index > -1;

    if (isRemoving) {
        // Remover etiqueta
        currentTask.labels.splice(index, 1);

        if (isOnlineMode) {
            try {
                // ✅ C2.2 FIX: Endpoint correto
                await fetchAPI(`/api/tarefas/${currentTask.id}/etiquetas/${labelId}`, {
                    method: 'DELETE'
                });
            } catch (error) {
                console.error('Erro ao remover etiqueta:', error);
            }
        }
    } else {
        // Adicionar etiqueta
        currentTask.labels.push(labelId);

        if (isOnlineMode) {
            try {
                // ✅ C2.2 FIX: Endpoint correto
                await fetchAPI(`/api/tarefas/${currentTask.id}/etiquetas/${labelId}`, {
                    method: 'POST'
                });
            } catch (error) {
                console.error('Erro ao adicionar etiqueta:', error);
            }
        }
    }

    saveTasks();
    renderTaskLabels(currentTask);
    loadLabelsModal();
    renderBoard();

    // ✅ C2.2 FIX: Feedback visual
    showToast({
        icon: isRemoving ? '✅' : '🏷️',
        type: 'success',
        title: isRemoving ? 'Etiqueta removida' : 'Etiqueta adicionada',
        message: `"${label.name}" ${isRemoving ? 'removida' : 'adicionada'}`,
        duration: 2000
    });
}

async function deleteLabel(labelId) {
    event.stopPropagation();

    const label = labels.find(l => l.id === labelId);
    if (!label) return;

    // ✅ C2.2 FIX: MENSAGEM CORRETA PARA ETIQUETA
    const confirmed = await showConfirmModal({
        title: 'Excluir Etiqueta',
        message:
            `Tem certeza que deseja excluir a etiqueta <b>"${escapeHtml(label.name)}"</b>?<br><br>` +
            'Esta etiqueta será removida de todas as tarefas que a utilizam.<br><br>' +
            '<span style="color:#ef4444;font-weight:600;">Esta ação não pode ser desfeita.</span>',
        confirmText: 'Sim, excluir etiqueta',
        cancelText: 'Cancelar',
        icon: '🗑️',
        type: 'danger'
    });

    if (!confirmed) return;

    try {
        if (isOnlineMode) {
            const response = await fetchAPI(`/api/etiquetas/${labelId}`, {
                method: 'DELETE'
            });

            if (!response.ok) throw new Error('Erro ao excluir etiqueta');
        }

        // Remove etiqueta de todas as tarefas
        tasks.forEach(task => {
            if (task.labels && task.labels.includes(labelId)) {
                const index = task.labels.indexOf(labelId);
                if (index > -1) {
                    task.labels.splice(index, 1);
                }
            }
        });

        // Remove do array de etiquetas
        const labelIndex = labels.findIndex(l => l.id === labelId);
        if (labelIndex > -1) {
            labels.splice(labelIndex, 1);
        }

        saveTasks();
        saveLabels();

        // ✅ Atualiza UI sem recarregar
        loadLabelsModal();
        if (currentTask) {
            renderTaskLabels(currentTask);
        }
        renderBoard();

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Etiqueta excluída',
            message: `"${label.name}" foi removida do sistema e de todas as tarefas`
        });

    } catch (error) {
        console.error('Erro ao excluir etiqueta:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível excluir a etiqueta'
        });
    }
}

function showLabelForm() {
    const form = document.getElementById('labelForm');
    if (form) {
        form.style.display = 'flex';
        loadLabelColors();
    }
}

function cancelLabelForm() {
    const form = document.getElementById('labelForm');
    if (form) {
        form.style.display = 'none';
        document.getElementById('labelNameInput').value = '';
    }
}

function loadLabelColors() {
    const grid = document.getElementById('labelColorsGrid');
    if (!grid) return;

    const colors = [
        '#ef4444', '#f59e0b', '#eab308', '#84cc16', '#10b981', '#14b8a6',
        '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899',
        '#f43f5e', '#64748b', '#0ea5e9', '#f97316'
    ];

    grid.innerHTML = '';
    colors.forEach((color, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-option';
        if (index === 0) btn.classList.add('selected');
        btn.dataset.color = color;
        btn.style.background = color;
        btn.onclick = () => selectLabelColor(color);
        grid.appendChild(btn);
    });

    selectedLabelColor = colors[0];
}

function selectLabelColor(color) {
    selectedLabelColor = color;

    const grid = document.getElementById('labelColorsGrid');
    if (grid) {
        grid.querySelectorAll('.color-option').forEach(btn => {
            btn.classList.remove('selected');
            if (btn.dataset.color === color) {
                btn.classList.add('selected');
            }
        });
    }
}

async function saveLabel() {
    const nameInput = document.getElementById('labelNameInput');
    const name = nameInput?.value.trim();

    if (!name) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo obrigatório',
            message: 'Digite um nome para a etiqueta'
        });
        return;
    }

    try {
        const response = await fetchAPI('/api/etiquetas', {
            method: 'POST',
            body: JSON.stringify({
                nome: name,
                cor: selectedLabelColor,
                descricao: null,
                area_id: currentAreaId
            })
        });

        if (!response.ok) throw new Error('Erro ao criar etiqueta');

        const data = await response.json();

        labels.push({
            id: data.etiqueta_id,
            name: name,
            color: selectedLabelColor
        });

        saveLabels();
        cancelLabelForm();
        loadLabelsModal();

        showToast({
            icon: '✨',
            type: 'success',
            title: 'Etiqueta criada',
            message: `"${name}" foi adicionada`
        });
    } catch (error) {
        console.error('Erro ao criar etiqueta:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível criar a etiqueta'
        });
    }
}

function filterLabels() {
    const search = document.getElementById('labelSearch')?.value.toLowerCase();
    const items = document.querySelectorAll('.label-item');

    items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(search || '') ? '' : 'none';
    });
}

// =============================================================================
// ATIVIDADES E IMAGENS
// =============================================================================
function normalizeInternalMetaText(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function isInternalAttachmentMetadataKey(key) {
    const normalizedKey = String(key || '').toLowerCase().trim();
    if (!normalizedKey) return false;

    return normalizedKey === 'card_cover_image_id' ||
        normalizedKey === 'card_cover_image_url' ||
        normalizedKey === 'card_cover_id' ||
        normalizedKey === 'card_cover_url' ||
        normalizedKey === 'card_cover';
}

function isInternalAttachmentMetadataLabel(label) {
    const normalizedLabel = normalizeInternalMetaText(label);
    if (!normalizedLabel) return false;

    return normalizedLabel.includes('card cover image id') ||
        normalizedLabel.includes('card cover image url') ||
        normalizedLabel.includes('card cover id') ||
        normalizedLabel.includes('card cover url') ||
        normalizedLabel.includes('id da imagem de capa') ||
        normalizedLabel.includes('url da imagem de capa');
}

function isInternalAttachmentMetadataText(text) {
    const rawText = String(text || '');
    if (!rawText.trim()) return false;

    if (/card[_\s-]*cover[_\s-]*(image[_\s-]*)?(id|url)/i.test(rawText)) {
        return true;
    }

    if (/id da imagem de capa|url da imagem de capa/i.test(rawText)) {
        return true;
    }

    const hasStorageBucketUrl = /https?:\/\/storage\.googleapis\.com\/arbo-crm-anexos-prod\//i.test(rawText);
    const hasCoverContext = /card[_\s-]*cover|imagem de capa|cover image/i.test(rawText);
    return hasStorageBucketUrl && hasCoverContext;
}

function stripInternalAttachmentMetadataFromText(text) {
    const rawText = String(text || '').replace(/\r/g, '');
    if (!rawText.trim()) return '';

    let cleaned = rawText;
    const hasCoverMetadata = /card[_\s-]*cover|imagem de capa|cover image|id da imagem de capa|url da imagem de capa/i.test(rawText);

    cleaned = cleaned.replace(
        /^[ \t]*[*\-•]?\s*(card[_\s-]*cover[_\s-]*(image[_\s-]*)?(id|url)|id da imagem de capa|url da imagem de capa)\s*$\n?/gim,
        ''
    );

    if (hasCoverMetadata) {
        cleaned = cleaned.replace(/^[ \t]*https?:\/\/storage\.googleapis\.com\/arbo-crm-anexos-prod\/\S+\s*$\n?/gim, '');
    }

    cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();
    return cleaned;
}

function isInternalAttachmentMetadataField(key, fieldData) {
    if (isInternalAttachmentMetadataKey(key)) return true;

    if (!fieldData) return false;

    if (typeof fieldData === 'object') {
        if (isInternalAttachmentMetadataLabel(fieldData.label)) return true;
        if (Object.prototype.hasOwnProperty.call(fieldData, 'value') && isInternalAttachmentMetadataText(fieldData.value)) {
            return true;
        }
        return false;
    }

    return isInternalAttachmentMetadataText(fieldData);
}

function shouldHideActivityItemFromUsers(act) {
    if (!act) return false;

    if (isInternalAttachmentMetadataKey(act.key)) return true;
    if (isInternalAttachmentMetadataLabel(act.label)) return true;

    const content = act.text || act.content || act.conteudo || '';
    return isInternalAttachmentMetadataText(content);
}

function isCommentActivityItem(act) {
    const t = (act && act.type ? String(act.type) : '').toLowerCase();
    return t === 'comment' || t === 'comentario' || t === 'timer_comment' || t === 'subtask_comment' || t === 'sistema' || t === 'system';
}

function isDisplayCommentItem(act) {
    const t = (act && act.type ? String(act.type) : '').toLowerCase();
    return t === 'comment' || t === 'comentario' || t === 'timer_comment' || t === 'subtask_comment';
}

function mapComentarioToActivity(comentario, task) {
    const subtaskId = comentario?.subtarefa_id ?? comentario?.subtask_id ?? null;
    const subtasks = (task && Array.isArray(task.subtasks)) ? task.subtasks : [];
    const subtask = subtasks.find(s => String(s.id) === String(subtaskId));
    const tipo = (comentario?.tipo || '').toString().toLowerCase();
    const isSystem = tipo === 'sistema' || tipo === 'system';

    return {
        id: comentario.id,
        type: isSystem ? 'system' : 'comment',
        text: comentario.conteudo || '',
        user: comentario.nome_autor || comentario.usuario_nome || 'Usuario',
        date: comentario.created_at || comentario.editado_em || comentario.createdAt || new Date(),
        subtaskId: subtaskId || null,
        subtaskTitle: subtask ? (subtask.title || subtask.titulo || null) : null,
        color: subtask ? (subtask.color || subtask.cor || null) : null
    };
}

async function loadTaskCommentsFromAPI(task) {
    if (!task || !task.id || !isOnlineMode) return [];
    try {
        const areaId = task.area_id || task.areaId || currentAreaId;
        const query = areaId ? `?area_id=${encodeURIComponent(areaId)}` : '';
        const response = await fetchAPI(`/api/tarefas/${task.id}/comentarios${query}`);
        if (!response || !response.ok) {
            console.warn('Nao foi possivel carregar comentarios da tarefa', task.id, response?.status);
            return [];
        }
        const data = await response.json();
        const comentarios = Array.isArray(data?.comentarios) ? data.comentarios : [];
        return comentarios.map(c => mapComentarioToActivity(c, task));
    } catch (error) {
        console.warn('Erro ao carregar comentarios da tarefa', task?.id, error);
        return [];
    }
}

async function hydrateTaskActivityFromBackend(task) {
    if (!task || !task.id) return;

    const serverComments = await loadTaskCommentsFromAPI(task);
    const existing = Array.isArray(task.activity) ? task.activity : [];
    const nonComment = existing.filter(a => !isCommentActivityItem(a));
    const serverIds = new Set(serverComments.map(c => String(c.id)));
    const normalizeSigValue = (val) => String(val || '').trim().toLowerCase();
    const toTimestamp = (val) => {
        const ts = new Date(val).getTime();
        return Number.isFinite(ts) ? ts : null;
    };
    const systemServerSignatures = serverComments
        .filter(c => {
            const t = (c?.type || '').toLowerCase();
            return t === 'system' || t === 'sistema';
        })
        .map(c => ({
            text: normalizeSigValue(c.text),
            user: normalizeSigValue(c.user),
            ts: toTimestamp(c.date)
        }))
        .filter(sig => sig.text);

    const isDuplicateSystemEntry = (item) => {
        const sig = {
            text: normalizeSigValue(item?.text),
            user: normalizeSigValue(item?.user),
            ts: toTimestamp(item?.date)
        };
        if (!sig.text) return false;
        return systemServerSignatures.some(serverSig => {
            if (serverSig.text !== sig.text) return false;
            if (serverSig.user && sig.user && serverSig.user !== sig.user) return false;
            if (serverSig.ts != null && sig.ts != null) {
                return Math.abs(serverSig.ts - sig.ts) < 120000; // 2 minutos
            }
            return true;
        });
    };

    const localUnsynced = existing.filter(a => {
        if (!isCommentActivityItem(a)) return false;
        if (a.id && serverIds.has(String(a.id))) return false;
        const aType = (a?.type || '').toLowerCase();
        if (!a.id && (aType === 'system' || aType === 'sistema') && isDuplicateSystemEntry(a)) {
            return false;
        }
        return true;
    });

    const merged = [...nonComment, ...serverComments, ...localUnsynced].filter(Boolean);
    merged.sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));

    task.activity = merged;

    const idx = tasks.findIndex(t => t.id === task.id);
    if (idx !== -1) {
        tasks[idx] = { ...tasks[idx], activity: merged };
    }

    if (currentTask && currentTask.id === task.id) {
        currentTask.activity = merged;
        renderActivity(task);
    }
}

function setActivityTab(tabKey) {
    const tabs = document.querySelectorAll('.activity-tab');
    const panels = document.querySelectorAll('.activity-tab-panel');

    if (!tabs.length || !panels.length) return;

    const targetKey = tabKey || tabs[0]?.dataset?.tab;

    tabs.forEach(btn => {
        const isActive = btn.dataset.tab === targetKey;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    panels.forEach(panel => {
        const isActive = panel.dataset.tabPanel === targetKey;
        panel.classList.toggle('active', isActive);
    });
}

function renderActivity(task) {
    const activityList = document.getElementById('activityList');
    const commentList = document.getElementById('commentList');

    if (!activityList && !commentList) return;

    const allItems = Array.isArray(task.activity) ? task.activity : [];
    const visibleItems = allItems.filter(act => !shouldHideActivityItemFromUsers(act));
    const commentItems = visibleItems.filter(isDisplayCommentItem);
    const activityItems = visibleItems.filter(act => !isDisplayCommentItem(act));

    const renderItems = (listEl, items) => {
        if (!listEl) return;
        listEl.innerHTML = '';
        items.forEach(act => {
            const actEl = document.createElement('div');
            actEl.className = 'activity-item';
            actEl.classList.toggle('subtask-linked', !!act.subtaskId);

            const badge = act.subtaskId
                ? `<span class="activity-badge" style="background: ${act.color || '#6366f1'}; color: white; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">
                     ${escapeHtml(act.subtaskTitle || 'Subtarefa')}
                   </span>`
                : '';

            const actType = (act.type || '').toLowerCase();
            let activityText = escapeHtml(act.text || '');
            if (actType === 'status' || actType === 'system' || actType === 'sistema') {
                const fromCol = escapeHtml(act.fromColumn || '');
                const toCol = escapeHtml(act.toColumn || '');
                if (fromCol && toCol) {
                    activityText = `moveu de <strong>${fromCol}</strong> para <strong>${toCol}</strong>`;
                } else {
                    const rawText = String(act.text || '');
                    const match = rawText.match(/moveu de (.+) para (.+)/i);
                    if (match) {
                        activityText = `moveu de <strong>${escapeHtml(match[1])}</strong> para <strong>${escapeHtml(match[2])}</strong>`;
                    }
                }
            }

            actEl.innerHTML = `
                <div class="activity-avatar">${(act.user || '').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}</div>
                <div class="activity-content">
                    <div class="activity-header">
                        <span class="activity-user">${escapeHtml(act.user || 'Sistema')}</span>
                        ${badge}
                    </div>
                    <div class="activity-text">${activityText}</div>
                    <div class="activity-date">${formatDate(act.date)}</div>
                </div>
            `;
            listEl.appendChild(actEl);
        });
    };

    if (!commentList && activityList) {
        renderItems(activityList, visibleItems);
        return;
    }

    renderItems(commentList, commentItems);
    renderItems(activityList, activityItems);
}

function getAttachmentExtension(nameOrUrl) {
    if (!nameOrUrl) return '';
    const normalized = String(nameOrUrl).toLowerCase().split('?')[0].split('#')[0];
    const pieces = normalized.split('.');
    return pieces.length > 1 ? pieces.pop() : '';
}

function getAttachmentName(item) {
    if (!item) return 'arquivo';
    return item.name || item.nome_arquivo || item.filename || item.id || 'arquivo';
}

function isImageAttachment(item) {
    if (!item) return false;
    if (item.isImage === true) return true;
    if (item.isImage === false) return false;

    const mimeType = String(item.mimeType || item.tipo_mime || item.contentType || item.type || '').toLowerCase();
    if (mimeType.startsWith('image/')) return true;

    const ext = getAttachmentExtension(item.name || item.nome_arquivo || item.filename || item.url || '');
    return ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext);
}

function renderImages(task) {
    const imagesGrid = document.getElementById('imagesGrid');
    if (!imagesGrid) return;
    imagesGrid.innerHTML = '';

    if (!task?.images?.length) return;

    task.images.forEach(item => {
        const itemEl = document.createElement('div');
        itemEl.className = 'image-item';

        const fileUrl = normalizeImageUrl(item.url || item);
        const imageFile = isImageAttachment(item);

        if (imageFile) {
            const imgTag = document.createElement('img');
            imgTag.src = fileUrl;
            imgTag.alt = 'Imagem';
            imgTag.addEventListener('click', () => openImageModal(fileUrl, item.id || null));
            itemEl.appendChild(imgTag);
        } else {
            const fileBtn = document.createElement('button');
            fileBtn.type = 'button';
            fileBtn.className = 'attachment-file-body';
            fileBtn.title = `Abrir ${getAttachmentName(item)}`;

            const iconEl = document.createElement('span');
            iconEl.className = 'attachment-file-icon';
            iconEl.textContent = '📄';

            const nameEl = document.createElement('span');
            nameEl.className = 'attachment-file-name';
            nameEl.textContent = getAttachmentName(item);

            const hintEl = document.createElement('span');
            hintEl.className = 'attachment-file-hint';
            hintEl.textContent = 'Clique para abrir';

            fileBtn.appendChild(iconEl);
            fileBtn.appendChild(nameEl);
            fileBtn.appendChild(hintEl);
            fileBtn.addEventListener('click', () => {
                if (fileUrl) {
                    window.open(fileUrl, '_blank', 'noopener,noreferrer');
                }
            });

            itemEl.appendChild(fileBtn);
        }

        if (canUserUploadImages(task)) {
            const actions = document.createElement('div');
            actions.className = 'image-actions';

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'image-btn delete';
            delBtn.textContent = 'X';
            delBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                deleteImage(item.id || Date.now());
            });

            actions.appendChild(delBtn);
            itemEl.appendChild(actions);
        }
        imagesGrid.appendChild(itemEl);
    });
}

async function loadTaskImagesFromAPI(taskId) {
    if (!taskId) return [];
    try {
        const task = typeof getTaskById === 'function' ? getTaskById(taskId) : null;
        const areaId = currentAreaId || task?.area_id || task?.areaId || null;
        const url = areaId
            ? `/api/tarefas/${taskId}/imagens?area_id=${areaId}`
            : `/api/tarefas/${taskId}/imagens`;

        const response = await fetchAPI(url, { method: 'GET' });
        if (!response || !response.ok) return [];
        const data = await response.json();
        const anexos = Array.isArray(data?.anexos)
            ? data.anexos
            : (Array.isArray(data?.imagens) ? data.imagens : []);
        const normalized = anexos.map(i => ({
            id: i.id,
            url: i.url_publica || i.url || i.caminho_arquivo || '',
            name: i.nome_arquivo || i.filename || '',
            mimeType: i.tipo_mime || '',
            isImage: i.is_image === true || i.tipo_anexo === 'imagem'
        }));
        if (task) {
            task.images = normalized;
            applyCoverImagePreference(task);
        }
        return normalized;
    } catch (e) {
        console.warn('⚠️ Erro ao carregar anexos da tarefa:', e);
        return [];
    }
}

function normalizeImageUrl(url) {
    if (!url) return url;
    // If backend returns a relative URL like /uploads/..., prefix with API base.
    if (typeof url === 'string' && url.startsWith('/')) {
        return `${API_BASE_URL}${url}`;
    }
    return url;
}

function getTaskCoverData(task) {
    const dp = task?.dados_personalizados || task?.dadosPersonalizados || {};
    return {
        id: dp.card_cover_image_id || dp.card_cover_id || dp.card_cover || null,
        url: dp.card_cover_image_url || dp.card_cover_url || null
    };
}

function getCoverImageForTask(task) {
    if (!task || !Array.isArray(task.images) || task.images.length === 0) return null;
    const imageAttachments = task.images.filter(isImageAttachment);
    if (imageAttachments.length === 0) return null;

    const { id: coverId, url: coverUrl } = getTaskCoverData(task);

    if (coverId) {
        const byId = imageAttachments.find(img => String(img?.id || '') === String(coverId));
        if (byId) return byId;
    }

    if (coverUrl) {
        const normalizedCover = normalizeImageUrl(coverUrl);
        const byUrl = imageAttachments.find(img => normalizeImageUrl(img?.url || img) === normalizedCover);
        if (byUrl) return byUrl;
    }

    return imageAttachments[0];
}

function applyCoverImagePreference(task) {
    if (!task || !Array.isArray(task.images) || task.images.length === 0) return;
    const cover = getCoverImageForTask(task);
    if (!cover) return;

    const idx = task.images.findIndex(img => {
        if (cover?.id && img?.id) return String(img.id) === String(cover.id);
        return normalizeImageUrl(img?.url || img) === normalizeImageUrl(cover?.url || cover);
    });

    if (idx > 0) {
        const [img] = task.images.splice(idx, 1);
        task.images.unshift(img);
    }
}

async function persistCoverImagePreference(task, coverId, coverUrl) {
    if (!isOnlineMode || !task || !task.id) return;

    const payload = {};
    if (coverId !== undefined) payload.card_cover_image_id = coverId;
    if (coverUrl !== undefined) payload.card_cover_image_url = coverUrl;
    if (!Object.keys(payload).length) return;

    try {
        const resp = await fetchAPI(`/api/tarefas/${task.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
        if (!resp.ok) {
            const t = await resp.text();
            console.warn('⚠️ Erro ao salvar imagem de capa:', t);
        }
    } catch (e) {
        console.warn('⚠️ Erro ao salvar imagem de capa:', e);
    }
}

function setTaskCoverFields(task, coverId, coverUrl) {
    if (!task) return;
    task.dados_personalizados = task.dados_personalizados || {};
    task.dados_personalizados.card_cover_image_id = coverId ?? null;
    task.dados_personalizados.card_cover_image_url = coverUrl ?? null;

    const taskIndex = tasks.findIndex(t => t.id === task.id);
    if (taskIndex !== -1) {
        tasks[taskIndex].dados_personalizados = {
            ...(tasks[taskIndex].dados_personalizados || {}),
            ...task.dados_personalizados
        };
    }
}

function syncCoverWithImages(task, preferredImage, allowFallback = true) {
    if (!task || !Array.isArray(task.images)) return { changed: false };
    const imageAttachments = task.images.filter(isImageAttachment);

    const coverData = getTaskCoverData(task) || {};
    const coverId = coverData.id || null;
    const coverUrl = coverData.url || null;

    const hasCover = imageAttachments.some(img => {
        if (coverId && img?.id) return String(img.id) === String(coverId);
        if (coverUrl) return normalizeImageUrl(img?.url || img) === normalizeImageUrl(coverUrl);
        return false;
    });

    if (hasCover) {
        return { changed: false, coverId, coverUrl };
    }

    const preferredCover = isImageAttachment(preferredImage) ? preferredImage : null;
    const newCover = preferredCover || (allowFallback ? imageAttachments[0] : null) || null;
    if (!newCover) {
        if (coverId || coverUrl) {
            setTaskCoverFields(task, null, null);
            return { changed: true, coverId: null, coverUrl: null };
        }
        return { changed: false, coverId: null, coverUrl: null };
    }

    const newCoverId = newCover.id || null;
    const newCoverUrl = normalizeImageUrl(newCover.url || newCover) || null;
    setTaskCoverFields(task, newCoverId, newCoverUrl);
    return { changed: true, coverId: newCoverId, coverUrl: newCoverUrl };
}


function openImageModal(imageUrl, imageId) {
    const modal = document.getElementById('imageModal');
    const img = document.getElementById('modalImage');
    img.src = normalizeImageUrl(imageUrl);
    window.__currentModalImageUrl = img.src;
    window.__currentModalImageId = imageId || null;
    modal.classList.add('show');
}

function closeImageModal() {
    document.getElementById('imageModal').classList.remove('show');
}

async function setCardCoverFromModal() {
    if (!currentTask || !Array.isArray(currentTask.images)) return;
    const url = window.__currentModalImageUrl;
    const imageId = window.__currentModalImageId;
    if (!url && !imageId) return;

    const idx = currentTask.images.findIndex(i => {
        if (imageId && i?.id) return String(i.id) === String(imageId);
        return normalizeImageUrl(i.url || i) === url;
    });

    const selected = idx > -1 ? currentTask.images[idx] : null;
    const coverId = selected?.id || imageId || null;
    const coverUrl = normalizeImageUrl(selected?.url || selected || url);

    currentTask.dados_personalizados = currentTask.dados_personalizados || {};
    currentTask.dados_personalizados.card_cover_image_id = coverId;
    currentTask.dados_personalizados.card_cover_image_url = coverUrl;

    const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
    if (taskIndex !== -1) {
        tasks[taskIndex].dados_personalizados = {
            ...(tasks[taskIndex].dados_personalizados || {}),
            ...currentTask.dados_personalizados
        };
    }

    if (idx > -1) {
        const [img] = currentTask.images.splice(idx, 1);
        currentTask.images.unshift(img);
    }

    applyCoverImagePreference(currentTask);
    await persistCoverImagePreference(currentTask, coverId, coverUrl);
    renderImages(currentTask);
    renderBoard();
    closeImageModal();
}

async function deleteImage(imageId) {
    if (!currentTask || !Array.isArray(currentTask.images)) return;
    if (!canUserUploadImages(currentTask)) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Sem permissão',
            message: 'Você só pode excluir anexos quando estiver como responsável da tarefa.'
        });
        return;
    }

    const imgToDelete = currentTask.images.find(i => String(i?.id || '') === String(imageId));
    const imgUrl = imgToDelete ? normalizeImageUrl(imgToDelete.url || imgToDelete) : null;
    const isImageFile = isImageAttachment(imgToDelete);
    const coverData = getTaskCoverData(currentTask) || {};
    const isCover = isImageFile && (
        (coverData.id && String(coverData.id) === String(imageId)) ||
        (coverData.url && imgUrl && normalizeImageUrl(coverData.url) === imgUrl)
    );

    const confirmed = await confirmDeleteModal({
        titulo: '⚠️ Excluir Anexo',
        mensagem:
            'Tem certeza que deseja excluir este anexo?' +
            (isCover
                ? '<br><br><b>Esta imagem é a capa do card</b> e será removida da capa.'
                : ''),
        dangerLabel: '🗑️ Excluir Anexo',
        cancelLabel: 'Cancelar'
    });
    if (!confirmed) return;

    const imgIndex = currentTask.images.findIndex(i => String(i?.id || '') === String(imageId));
    if (imgIndex > -1) {
        currentTask.images.splice(imgIndex, 1);
    }

    if (isOnlineMode) {
        try {
            const areaId = currentAreaId || currentTask.area_id || currentTask.areaId || null;
            await fetchAPI(`/api/tarefas/${currentTask.id}/imagens/${imageId}?area_id=${areaId}`, {
                method: 'DELETE'
            });
        } catch (error) {
            console.error('Erro ao excluir anexo:', error);
        }
    }

    if (isCover) {
        setTaskCoverFields(currentTask, null, null);
    }

    const coverUpdate = isCover
        ? { changed: true, coverId: null, coverUrl: null }
        : syncCoverWithImages(currentTask, null, false);
    applyCoverImagePreference(currentTask);
    if (coverUpdate && coverUpdate.changed) {
        await persistCoverImagePreference(currentTask, coverUpdate.coverId, coverUpdate.coverUrl);
    }

    saveTasks();
    renderImages(currentTask);
    renderBoard();
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_DOCUMENT_TYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv'
];
const ALLOWED_ATTACHMENT_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_DOCUMENT_TYPES];
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const ALLOWED_DOCUMENT_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'csv'];
const ALLOWED_ATTACHMENT_EXTENSIONS = [...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_DOCUMENT_EXTENSIONS];

function isAllowedAttachmentFile(file) {
    if (!file) return false;
    const mimeType = (file.type || '').toLowerCase();
    if (mimeType && ALLOWED_ATTACHMENT_TYPES.includes(mimeType)) return true;
    const name = (file.name || '').toLowerCase();
    const ext = name.split('.').pop();
    return !!(ext && ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext));
}

function setUploadAreaLoading(uploadArea, isLoading) {
    if (!uploadArea) return;
    const textEl = uploadArea.querySelector('.upload-text');
    const subtextEl = uploadArea.querySelector('.upload-subtext');
    const iconEl = uploadArea.querySelector('.upload-icon');

    if (isLoading) {
        if (textEl && !uploadArea.dataset.originalUploadText) {
            uploadArea.dataset.originalUploadText = textEl.textContent || '';
        }
        if (subtextEl && !uploadArea.dataset.originalUploadSubtext) {
            uploadArea.dataset.originalUploadSubtext = subtextEl.textContent || '';
        }
        if (iconEl && !uploadArea.dataset.originalUploadIcon) {
            uploadArea.dataset.originalUploadIcon = iconEl.textContent || '';
        }
        uploadArea.classList.add('uploading');
        if (textEl) textEl.textContent = 'Enviando anexos...';
        if (subtextEl) subtextEl.textContent = 'Aguarde o upload';
        if (iconEl) iconEl.textContent = '⏳';
    } else {
        uploadArea.classList.remove('uploading');
        if (textEl && uploadArea.dataset.originalUploadText) {
            textEl.textContent = uploadArea.dataset.originalUploadText;
        }
        if (subtextEl && uploadArea.dataset.originalUploadSubtext) {
            subtextEl.textContent = uploadArea.dataset.originalUploadSubtext;
        }
        if (iconEl && uploadArea.dataset.originalUploadIcon) {
            iconEl.textContent = uploadArea.dataset.originalUploadIcon;
        }
    }
}

async function processImageFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || !currentTask) return;
    if (!canUserUploadImages(currentTask)) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Sem permissão',
            message: 'Você só pode enviar anexos quando estiver como responsável da tarefa.'
        });
        return;
    }

    if (!Array.isArray(currentTask.images)) {
        currentTask.images = [];
    }

    const uploadArea = document.getElementById('uploadArea');
    setUploadAreaLoading(uploadArea, true);

    try {
        for (const file of files) {
            if (!isAllowedAttachmentFile(file)) {
                showToast({
                    icon: '⚠️',
                    type: 'warning',
                    title: 'Arquivo inválido',
                    message: 'Formatos aceitos: JPG, PNG, WEBP, GIF, PDF, DOC, DOCX, XLS, XLSX, TXT, CSV'
                });
                continue;
            }

            if (file.size > 5 * 1024 * 1024) {
                showToast({
                    icon: '⚠️',
                    type: 'warning',
                    title: 'Arquivo muito grande',
                    message: 'Tamanho máximo: 5MB'
                });
                continue;
            }

            try {
                const formData = new FormData();
                formData.append('file', file);

                const token = sessionStorage.getItem('authToken');
                const areaId = currentAreaId || currentTask.area_id || currentTask.areaId || null;
                if (!areaId) {
                    throw new Error('area_id não identificado para upload');
                }
                const response = await fetch(`${API_BASE_URL}/api/tarefas/${currentTask.id}/imagens?area_id=${areaId}`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    },
                    body: formData
                });

                if (!response.ok) throw new Error('Erro ao fazer upload');

                const data = await response.json();

                currentTask.images.push({
                    id: data.imagem_id,
                    url: data.url,
                    name: file.name,
                    mimeType: data.tipo_mime || file.type || '',
                    isImage: data.is_image === true || isImageAttachment({ name: file.name, type: file.type })
                });

                const newAttachment = currentTask.images[currentTask.images.length - 1];
                if (isImageAttachment(newAttachment)) {
                    const coverUpdate = syncCoverWithImages(currentTask, newAttachment, true);
                    applyCoverImagePreference(currentTask);
                    if (coverUpdate && coverUpdate.changed) {
                        await persistCoverImagePreference(currentTask, coverUpdate.coverId, coverUpdate.coverUrl);
                    }
                }

                saveTasks();
                renderImages(currentTask);
                renderBoard();

                showToast({
                    icon: '📎',
                    type: 'success',
                    title: 'Anexo enviado',
                    message: file.name
                });
            } catch (error) {
                console.error('Erro ao fazer upload:', error);
                showToast({
                    icon: '❌',
                    type: 'error',
                    title: 'Erro no upload',
                    message: 'Não foi possível enviar o anexo'
                });
            }
        }
    } finally {
        setUploadAreaLoading(uploadArea, false);
    }
}

function initUploadDragDrop() {
    const uploadArea = document.getElementById('uploadArea');
    if (!uploadArea || uploadArea.dataset.dragDropReady === '1') return;
    uploadArea.dataset.dragDropReady = '1';

    const prevent = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const addDrag = (e) => {
        prevent(e);
        uploadArea.classList.add('dragover');
    };

    const removeDrag = (e) => {
        prevent(e);
        uploadArea.classList.remove('dragover');
    };

    uploadArea.addEventListener('dragenter', addDrag);
    uploadArea.addEventListener('dragover', addDrag);
    uploadArea.addEventListener('dragleave', removeDrag);
    uploadArea.addEventListener('drop', (e) => {
        prevent(e);
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer?.files;
        if (files && files.length) {
            processImageFiles(files);
        }
    });
}

async function handleImageUpload(event) {
    const files = event?.target?.files;
    await processImageFiles(files);
    if (event?.target) {
        event.target.value = '';
    }
}

function downloadModalImage() {
    const img = document.getElementById('modalImage');
    if (img && img.src) {
        const a = document.createElement('a');
        a.href = img.src;
        a.download = 'imagem.jpg';
        a.click();
    }
}

// =============================================================================
// TIMER E COMENTÁRIOS
// =============================================================================

/**
 * Atualiza a exibição do timer no modal da tarefa
 * Mostra o tempo total e ajusta o estado do botão de acordo
 */
function updateTimerDisplay(task) {
    if (!task || !task.timer) return;

    // ✅ SEMPRE calcular e mostrar o tempo total correto
    // O tempo deve ser visível mesmo quando pausado
    let totalSeconds = getTaskDisplayTimerSeconds(task);

    // ✅ CRÍTICO: Verificar se o timer está pausado APÓS calcular o tempo
    // Isso garante que o display sempre mostra o tempo correto
    const isUserTimerPaused = currentUser && wasTimerRecentlyPaused(task.id, currentUser.id);

    if (isUserTimerPaused) {
        console.log(`🛡️ Timer pausado para usuário: tarefa ${task.id} - display atualizado com tempo correto`);
    }

    // If the user left and returned to the tab quickly, clamp the displayed value
    // until the next real second boundary to avoid an apparent 'jump' in the UI.
    if (task.__visibilityClampUntil) {
        if (Date.now() < task.__visibilityClampUntil) {
            if (typeof task.__visibilityClampSeconds === 'number') {
                totalSeconds = task.__visibilityClampSeconds;
            }
        } else {
            delete task.__visibilityClampUntil;
            delete task.__visibilityClampSeconds;
        }
    }
    const formattedTime = formatTime(totalSeconds);

    const cardTimerValueEl = document.querySelector(`[data-card-id="${task.id}"] .card-timer-value`);
    if (cardTimerValueEl) {
        cardTimerValueEl.textContent = formattedTime;
    }

    const boardUsers = getTaskTimerUsersSnapshot(task);
    boardUsers.forEach(user => {
        const userTimerEl = document.getElementById(`card-user-timer-${task.id}-${user.id}`);
        if (userTimerEl) {
            userTimerEl.textContent = formatTime(Number(user.totalSeconds || 0) || 0);
        }
    });

    if (currentTask && currentTask.id === task.id) {
        const modalTimerEl = document.getElementById('timerValue');
        if (modalTimerEl) {
            modalTimerEl.textContent = formattedTime;
        }

        const btn = document.getElementById('toggleTimerBtn');
        if (btn) {
            // ✅ Verificar se o timer está rodando E se o usuário não pausou
            const isCurrentlyRunning = task.timer.running &&
                task.timer.activeUsers?.some(u => u.id === currentUser.id) &&
                !isUserTimerPaused; // ← Adicionar verificação de pausa aqui

            if (isCurrentlyRunning) {
                // ✅ Se está rodando, mostrar FINALIZAR
                btn.innerHTML = '⏹️ Finalizar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
                btn.disabled = false;
            } else {
                // ✅ Se não está rodando, mostrar INICIAR
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
                btn.disabled = false;
            }
        }

        const commentInput = document.getElementById('inlineCommentInput');
        if (commentInput) {
            const isCurrentlyRunning = task.timer.running &&
                task.timer.activeUsers?.some(u => u.id === currentUser.id) &&
                !isUserTimerPaused;

            commentInput.disabled = !isCurrentlyRunning;
            commentInput.style.opacity = isCurrentlyRunning ? '1' : '0.6';
            commentInput.style.cursor = isCurrentlyRunning ? 'text' : 'not-allowed';
            commentInput.placeholder = isCurrentlyRunning
                ? 'Adicione um comentário...'
                : 'Timer pausado. Inicie para comentar...';
        }
    }

    const panelTimerEl = document.getElementById(`timer-${task.id}`);
    if (panelTimerEl) {
        panelTimerEl.textContent = formattedTime;
    }

    const cardTimerEl = document.querySelector(`[data-card-id="${task.id}"] .card-timer`);
    if (cardTimerEl) {
        if (task.timer.running) {
            cardTimerEl.classList.add('timer-active');
            cardTimerEl.classList.remove('timer-paused');
        } else {
            cardTimerEl.classList.remove('timer-active');
            cardTimerEl.classList.add('timer-paused');
        }
    }
}

/**
 * ✅ NOVA FUNÇÃO: Força atualização visual de TODOS os timers ativos
 * Útil ao voltar para a aba para garantir que os displays estão corretos
 * Usa requestAnimationFrame para atualização mais suave
 * ✅ CRÍTICO: NÃO atualiza timers que estão pausados
 */
function forceUpdateAllActiveTimers() {
    console.log('🔄 Forçando atualização de todos os timers ativos...');

    let updatedCount = 0;

    // Usar requestAnimationFrame para atualização suave sem "pulo"
    requestAnimationFrame(() => {
        tasks.forEach(task => {
            // ✅ CRÍTICO: Verificar se o timer está realmente rodando
            // E se não foi pausado pelo usuário atual
            if (task.timer && task.timer.running) {
                // ✅ Verificar se o usuário atual está na lista de ativos
                const userIsActive = task.timer.activeUsers &&
                    task.timer.activeUsers.length > 0 &&
                    task.timer.activeUsers.some(u => u.id === currentUser?.id);

                // ✅ Se o usuário pausou, NÃO atualizar
                if (userIsActive && wasTimerRecentlyPaused(task.id, currentUser.id)) {
                    console.log(`🛡️ Não atualizando timer pausado: tarefa ${task.id}`);
                    return;
                }

                updateTimerDisplay(task);
                updatedCount++;
            }
        });

        console.log(`✅ ${updatedCount} timer(s) atualizado(s)`);
    });
}

/**
 * ✅ DESABILITADA: Esta função estava parando timers ativos
 * REGRA: Timer roda indefinidamente até usuário pausar manualmente
 */
function startTimerHealthCheck() {
    // ✅ NÃO FAZER NADA
    console.log('🔒 Verificação de saúde desabilitada - timers rodarão indefinidamente');
    return;

    /* CÓDIGO ORIGINAL COMENTADO
    setInterval(() => {
        console.log('🏥 Verificação de saúde...');
        cleanupInconsistentTimers(); // ❌ Isso parava timers válidos
        if (isOnlineMode) {
            syncTimersFromBackend();
        }
    }, 120000);
    */
}


async function toggleTimerLegacy() {
    if (!currentTask) {
        console.error('❌ toggleTimer chamado sem tarefa atual');
        return;
    }

    // Verifica permissão
    if (!hasTimerPermission(currentTask)) {
        showPermissionDenied();
        return;
    }

    const btn = document.getElementById('toggleTimerBtn');

    // Verifica se o usuário atual tem um timer rodando nesta tarefa
    const isCurrentlyRunning = currentTask.timer &&
        currentTask.timer.running &&
        currentTask.timer.activeUsers?.some(u => u.id === currentUser.id);

    if (!isCurrentlyRunning) {
        // ========== INICIAR TIMER ==========
        try {
            console.log('🎬 Iniciando timer para tarefa:', currentTask.id);

            // Limpar marcação de pausa ao iniciar timer
            clearPausedTimerMark(currentTask.id, currentUser.id);
            markTimerAsStarting(currentTask.id, currentUser.id);

            // Desabilita o botão durante a requisição
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '⏳ Iniciando...';
            }

            const response = await fetchAPI('/api/timers/iniciar', {
                method: 'POST',
                body: JSON.stringify({ tarefa_id: currentTask.id })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Erro ao iniciar timer');
            }

            const data = await response.json();
            console.log('✅ Timer iniciado no backend:', data);

            // ✅ Garantir estrutura do timer
            if (!currentTask.timer) {
                currentTask.timer = {
                    elapsedMs: 0,
                    running: false,
                    startedAt: null,
                    activeUsers: []
                };
            }

            // Atualiza o estado local
            currentTask.timer.running = true;
            const now = Date.now();
            currentTask.timer.startedAt = now;

            // Garantir que activeUsers existe
            if (!currentTask.timer.activeUsers) {
                currentTask.timer.activeUsers = [];
            }

            // Evitar duplicar o usuário se já estiver na lista
            const existingUserIndex = currentTask.timer.activeUsers.findIndex(u => u.id === currentUser.id);
            if (existingUserIndex === -1) {
                currentTask.timer.activeUsers.push({
                    id: currentUser.id,
                    name: currentUser.name,
                    startedAt: now
                });
            } else {
                // Atualiza o startedAt se já existir
                currentTask.timer.activeUsers[existingUserIndex].startedAt = now;
            }

            // Atualiza a tarefa no array global
            const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
            if (taskIndex !== -1) {
                tasks[taskIndex] = { ...currentTask };
                console.log('📊 Task atualizada no array global');
            }

            // Inicia o intervalo de atualização visual
            startTaskTimerInterval(currentTask.id);

            // Atualiza a UI
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            }

            // Habilita o campo de comentário
            const commentInput = document.getElementById('inlineCommentInput');
            if (commentInput) {
                commentInput.disabled = false;
                commentInput.style.opacity = '1';
                commentInput.style.cursor = 'text';
                commentInput.placeholder = 'Adicione um comentário sobre o que está fazendo...';
            }

            // Renderiza as atualizações
            renderActiveTimerUsers(currentTask);
            startIndividualUserTimerUpdates({
                id: currentTask.id,
                timer: { activeUsers: currentTask.timer.activeUsers || [] }
            });
            renderBoard();
            saveTasks();
            saveActiveTimersToStorage();
            updateTimerIndicator();

            showToast('timerStarted', currentUser.name);

        } catch (error) {
            console.error('❌ Erro ao iniciar timer:', error);

            // Restaura o botão
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
            }

            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao iniciar timer',
                message: error.message
            });
        }
    } else {
        // ========== PAUSAR TIMER ==========
        try {
            console.log('⏸️ Pausando timer para tarefa:', currentTask.id);

            // Desabilita o botão durante a requisição
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '⏳ Finalizando...';
            }

            // Encontra o timer do usuário atual ANTES da requisição
            const userTimer = currentTask.timer.activeUsers.find(u => u.id === currentUser.id);
            if (!userTimer) {
                throw new Error('Timer do usuário não encontrado');
            }

            const sessionDuration = Math.floor((Date.now() - userTimer.startedAt) / 1000);

            // ✅ Marcar timer como pausado ANTES da requisição
            // Isso garante que mesmo se a página recarregar durante a requisição,
            // o timer não será restaurado indevidamente
            markTimerAsPaused(currentTask.id, currentUser.id);


            // ✅ CORRIGIDO: Obter tempo_execucao_id do timer ativo
            const pauseScopeAreaId = currentAreaId || currentTask.area_id || currentTask.areaId || null;
            const timersAtivosUrl = pauseScopeAreaId
                ? `/api/timers/ativos?area_id=${encodeURIComponent(pauseScopeAreaId)}`
                : '/api/timers/ativos';
            const timersAtivos = await fetchAPI(timersAtivosUrl, {
                method: 'GET'
            });

            if (!timersAtivos.ok) {
                clearPausedTimerMark(currentTask.id, currentUser.id);
                throw new Error('Erro ao obter timers ativos');
            }

            const timersData = await timersAtivos.json();
            const meuTimer = timersData.timers?.find(t =>
                t.tarefa_id === currentTask.id && t.usuario_id === currentUser.id
            );

            if (!meuTimer) {
                clearPausedTimerMark(currentTask.id, currentUser.id);
                throw new Error('Timer não encontrado no backend');
            }

            const response = await fetchAPI('/api/timers/pausar', {
                method: 'POST',
                body: JSON.stringify({
                    tempo_execucao_id: meuTimer.id
                })
            });

            if (!response.ok) {
                // Se falhar, remove a marcação de pausa
                clearPausedTimerMark(currentTask.id, currentUser.id);
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Erro ao pausar timer');
            }

            const data = await response.json();
            console.log('✅ Timer pausado no backend:', data);
            console.log('⏱️ Duração da sessão:', sessionDuration, 'segundos');

            // ✅ Atualizar tempo total
            // Buscar tempo atualizado do backend para garantir precisão
            try {
                const scopeAreaId = currentAreaId || currentTask.area_id || currentTask.areaId || null;
                const timersUrl = scopeAreaId
                    ? `/api/timers/ativos?area_id=${encodeURIComponent(scopeAreaId)}`
                    : '/api/timers/ativos';
                const timersResponse = await fetchAPI(timersUrl);
                if (timersResponse.ok) {
                    const timersData = await timersResponse.json();
                    const taskTimer = timersData.timers_ativos?.find(t =>
                        t.tarefa_id === currentTask.id && recordBelongsToArea(t, scopeAreaId)
                    );

                    if (taskTimer && taskTimer.tempo_total_segundos !== undefined) {
                        currentTask.timer.elapsedMs = taskTimer.tempo_total_segundos * 1000;
                        console.log('⏱️ Tempo total atualizado do backend:', taskTimer.tempo_total_segundos, 's');
                    } else {
                        // Fallback: adiciona o tempo da sessão local
                        currentTask.timer.elapsedMs = (currentTask.timer.elapsedMs || 0) + (sessionDuration * 1000);
                        console.log('⏱️ Tempo calculado localmente (fallback)');
                    }
                }
            } catch (syncError) {
                console.warn('⚠️ Erro ao sincronizar tempo total, usando cálculo local:', syncError);
                currentTask.timer.elapsedMs = (currentTask.timer.elapsedMs || 0) + (sessionDuration * 1000);
            }

            // Remove o usuário atual da lista de usuários ativos
            currentTask.timer.activeUsers = currentTask.timer.activeUsers.filter(
                u => u.id !== currentUser.id
            );

            // Se não há mais usuários ativos, marca o timer como parado
            if (currentTask.timer.activeUsers.length === 0) {
                currentTask.timer.running = false;
                currentTask.timer.startedAt = null;
                stopTaskTimerInterval(currentTask.id);
            }

            // Atualiza a tarefa no array global
            const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
            if (taskIndex !== -1) {
                tasks[taskIndex] = { ...currentTask };
            }

            // Atualiza a UI
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
            }

            // Desabilita o campo de comentário
            const commentInput = document.getElementById('inlineCommentInput');
            if (commentInput) {
                commentInput.disabled = true;
                commentInput.style.opacity = '0.6';
                commentInput.style.cursor = 'not-allowed';
                commentInput.placeholder = 'Timer pausado. Inicie o timer para comentar...';
            }

            // Renderiza as atualizações
            updateTimerDisplay(currentTask);
            renderActiveTimerUsers(currentTask);
            renderBoard();
            saveTasks();
            saveActiveTimersToStorage();
            updateTimerIndicator();

            // Atualiza roster (pausados) para manter o usuário visível
            if (typeof loadTaskTimerRoster === 'function') {
                loadTaskTimerRoster(currentTask.id).then(() => {
                    renderActiveTimerUsers(currentTask);
                });
            }

            showToast('timerPaused', currentUser.name, formatTime(sessionDuration));

        } catch (error) {
            console.error('❌ Erro ao pausar timer:', error);

            // Restaura o botão
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            }

            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao pausar timer',
                message: error.message || 'Não foi possível pausar o timer. Tente novamente.'
            });
        }
    }
}


/**
 * Renderiza a lista de usuários com timers ativos no modal
 */
function renderUserTimersList(container, usersMap, taskId) {
    container.innerHTML = '';

    // Ordena: ativos primeiro, depois por nome
    const sortedUsers = Array.from(usersMap.values()).sort((a, b) => {
        if (a.isActive !== b.isActive) {
            return b.isActive - a.isActive;
        }
        return a.name.localeCompare(b.name);
    });

    sortedUsers.forEach(user => {
        const userEl = document.createElement('div');
        userEl.className = 'timer-user-chip';
        userEl.id = `timer-user-chip-${taskId}-${user.id}`;

        const isCurrentUser = user.id === currentUser?.id;

        if (isCurrentUser) {
            userEl.classList.add('current-user');
        }

        if (!user.isActive) {
            userEl.classList.add('paused');
        }

        // Calcula tempo atual
        let displaySeconds = user.totalSeconds;
        if (user.isActive && user.startedAt) {
            const sessionTime = Math.floor((Date.now() - user.startedAt) / 1000);
            displaySeconds += sessionTime;
        }

        userEl.innerHTML = `
            <span class="user-working-indicator" style="${user.isActive ? 'color: #10b981;' : 'color: #6b7280;'}">
                ${user.isActive ? '●' : '○'}
            </span>
            <span>${escapeHtml(user.name)}${isCurrentUser ? ' (você)' : ''}</span>
            <span class="user-timer-duration" id="user-timer-${taskId}-${user.id}">
                ${formatTime(displaySeconds)}
            </span>
            ${!user.isActive ? '<span class="timer-paused-badge">Pausado</span>' : ''}
        `;

        container.appendChild(userEl);
    });

    // Inicia atualização para usuários ativos
    startIndividualUserTimerUpdates({ id: taskId, timer: { activeUsers: Array.from(usersMap.values()).filter(u => u.isActive) } });
}

function startIndividualUserTimerUpdates(task) {
    if (!task || !task.timer || !Array.isArray(task.timer.activeUsers)) return;

    if (!userTimerIntervals[task.id]) userTimerIntervals[task.id] = {};
    if (!userTimerState[task.id]) userTimerState[task.id] = {};

    const activeIds = new Set(
        task.timer.activeUsers
            .filter(u => u && u.id != null)
            .map(u => String(u.id))
    );

    // Limpar intervalos de usuários que não estão mais ativos
    Object.keys(userTimerIntervals[task.id]).forEach(userIdKey => {
        if (!activeIds.has(String(userIdKey))) {
            clearInterval(userTimerIntervals[task.id][userIdKey]);
            delete userTimerIntervals[task.id][userIdKey];
            delete userTimerState[task.id][userIdKey];
        }
    });

    task.timer.activeUsers.forEach(user => {
        if (!user || user.id == null) return;

        const userIdKey = String(user.id);
        const previousState = userTimerState[task.id][userIdKey];
        const incomingStartedAt = Number(user.startedAt);
        const incomingBaseSeconds = Number(user.baseSeconds || 0) || 0;
        const previousStartedAt = Number(previousState?.startedAt);
        const previousBaseSeconds = Number(previousState?.baseSeconds || 0) || 0;
        let stableStartedAt = Number.isFinite(incomingStartedAt) && incomingStartedAt > 0
            ? incomingStartedAt
            : previousStartedAt;
        if (Number.isFinite(previousStartedAt) && previousStartedAt > 0 && Number.isFinite(stableStartedAt) && stableStartedAt > 0) {
            stableStartedAt = Math.min(previousStartedAt, stableStartedAt);
        }

        userTimerState[task.id][userIdKey] = {
            id: user.id,
            startedAt: stableStartedAt,
            baseSeconds: Math.max(previousBaseSeconds, incomingBaseSeconds)
        };

        const tick = () => {
            const current = userTimerState?.[task.id]?.[userIdKey];
            if (!current || !current.startedAt) return;

            const baseSeconds = Number(current.baseSeconds || 0) || 0;
            const elapsed = safeDiffSeconds(current.startedAt);
            const total = baseSeconds + elapsed;
            const session = elapsed;

            const userTimerEl = document.getElementById(`user-timer-${task.id}-${current.id}`);
            if (userTimerEl) userTimerEl.textContent = formatTime(total);

            const panelUserTimerEl = document.getElementById(`timer-user-${task.id}-${current.id}`);
            if (panelUserTimerEl) panelUserTimerEl.textContent = formatTime(total);

            const activeUserTimerEl = document.getElementById(`active-user-timer-${task.id}-${current.id}`);
            if (activeUserTimerEl) activeUserTimerEl.textContent = `⏱️ ${formatTime(session)}`;
        };

        // Atualizar imediatamente para evitar sensação de "travado"
        tick();

        if (!userTimerIntervals[task.id][userIdKey]) {
            userTimerIntervals[task.id][userIdKey] = setInterval(tick, 1000);
        }
    });
}

function stopIndividualUserTimerUpdates(taskId, userId) {
    const userIdKey = String(userId);
    if (userTimerIntervals[taskId] && userTimerIntervals[taskId][userIdKey]) {
        clearInterval(userTimerIntervals[taskId][userIdKey]);
        delete userTimerIntervals[taskId][userIdKey];
    }
    if (userTimerState[taskId] && userTimerState[taskId][userIdKey]) {
        delete userTimerState[taskId][userIdKey];
    }
}

function stopAllUserTimerUpdates(taskId) {
    if (userTimerIntervals[taskId]) {
        Object.values(userTimerIntervals[taskId]).forEach(interval => clearInterval(interval));
        delete userTimerIntervals[taskId];
    }
    if (userTimerState[taskId]) {
        delete userTimerState[taskId];
    }
}

// Atualiza o roster local com o tempo do usuário pausado
function applyLocalUserPause(task, userId, sessionSeconds, userName = null) {
    if (!task || !task.timer || !userId) return;
    if (!isUserAllowedInCurrentArea(userId)) return;
    if (!Array.isArray(task.timer.userRoster)) task.timer.userRoster = [];
    let entry = task.timer.userRoster.find(u => String(u.id) === String(userId));
    if (!entry) {
        const fallbackName = userName || ((typeof getUserNameById === 'function')
            ? getUserNameById(userId)
            : ((currentUser && String(currentUser.id) === String(userId)) ? currentUser.name : 'Usuario'));
        entry = { id: userId, name: fallbackName, totalSeconds: 0 };
        task.timer.userRoster.push(entry);
    }
    if (userName) entry.name = userName;
    const add = Number(sessionSeconds || 0) || 0;
    const currentTotal = Number(entry.totalSeconds || 0) || 0;
    let nextTotal = currentTotal + add;

    // Fallback: se sessão veio zerada, manter ao menos o total já acumulado no card.
    if (nextTotal <= 0) {
        const taskTotalSeconds = Math.floor((Number(task.timer.elapsedMs || 0) || 0) / 1000);
        if (taskTotalSeconds > 0) {
            nextTotal = taskTotalSeconds;
        }
    }

    entry.totalSeconds = nextTotal;
}

if (typeof window !== 'undefined') {
    window.applyLocalUserPause = applyLocalUserPause;
}

async function toggleTimer() {
    if (!currentTask) {
        console.error('❌ Sem tarefa atual');
        return;
    }

    if (!hasTimerPermission(currentTask)) {
        showPermissionDenied();
        return;
    }

    const btn = document.getElementById('toggleTimerBtn');
    const isCurrentlyRunning = currentTask.timer &&
        currentTask.timer.running &&
        currentTask.timer.activeUsers?.some(u => u.id === currentUser.id);

    if (!isCurrentlyRunning) {
        // ========== INICIAR ==========
        try {
            console.log('🎬 Iniciando timer:', currentTask.id);

            // ✅ VERIFICAÇÃO: Verificar se há timer ativo na MESMA tarefa
            const timerAtivoMesmaTarefa = currentTask.timer?.activeUsers?.find(u => u.id === currentUser.id);
            if (timerAtivoMesmaTarefa) {
                console.log('⚠️ Já existe timer ativo nesta tarefa para este usuário');
                showToast({
                    icon: '⚠️',
                    type: 'warning',
                    title: 'Timer já ativo',
                    message: 'Finalize o timer atual antes de iniciar um novo'
                });
                return;
            }

            // ✅ CORREÇÃO: Buscar area_id da tarefa
            const areaId = currentTask.area_id ||
                currentTask.areaId ||
                currentTask.area ||
                currentAreaId ||
                null;

            console.log('📍 Area ID para timer:', areaId);
            console.log('📋 Dados da tarefa:', {
                id: currentTask.id,
                titulo: currentTask.title,
                area_id: currentTask.area_id,
                areaId: currentTask.areaId,
                currentAreaId: currentAreaId
            });

            clearPausedTimerMark(currentTask.id, currentUser.id);

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '⏳ Iniciando...';
            }

            // ✅ NOVO: Usar /api/timers/iniciar
            const response = await fetchAPI('/api/timers/iniciar', {
                method: 'POST',
                body: JSON.stringify({
                    tarefa_id: currentTask.id,
                    area_id: currentAreaId || areaId  // ✅ Adicionar area_id
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Erro ao iniciar');
            }

            const data = await response.json();
            console.log('✅ Timer iniciado:', data);
            console.log('✅ Area ID salvo:', data.area_id || areaId);
            if (!currentTask.timer) {
                currentTask.timer = { elapsedMs: 0, running: false, startedAt: null, activeUsers: [], timerId: null };
            }

            // ✅ SALVAR timer_id para usar depois ao pausar
            currentTask.timer.timerId = data.timer_id;
            console.log('✅ Timer ID salvo:', data.timer_id);

            // ✅ ATIVAR TIMER PRINCIPAL
            // O timer principal é ativado quando QUALQUER usuário inicia
            const timerJaEstavaRodando = currentTask.timer.running;
            currentTask.timer.running = true;
            const now = Date.now();

            // Se o timer já estava rodando (outro usuário), não resetar o startedAt
            if (!timerJaEstavaRodando) {
                currentTask.timer.startedAt = now;
                console.log(`⏱️ [TIMER PRINCIPAL] INICIADO na tarefa ${currentTask.id} por ${currentUser.name}`);
            } else {
                console.log(`⏱️ [TIMER PRINCIPAL] JÁ ESTAVA ATIVO na tarefa ${currentTask.id}`);
                console.log(`   → ${currentUser.name} se juntou ao trabalho`);
            }

            if (!currentTask.timer.activeUsers) {
                currentTask.timer.activeUsers = [];
            }

            const rosterEntry = Array.isArray(currentTask.timer.userRoster)
                ? currentTask.timer.userRoster.find(u => String(u.id) === String(currentUser.id))
                : null;
            const baseSeconds = Number(rosterEntry?.totalSeconds || 0) || 0;

            // Adicionar usuário atual à lista de ativos
            const existingUserIndex = currentTask.timer.activeUsers.findIndex(u => u.id === currentUser.id);
            if (existingUserIndex === -1) {
                currentTask.timer.activeUsers.push({
                    id: currentUser.id,
                    name: currentUser.name,
                    startedAt: now,
                    baseSeconds: baseSeconds
                });
                console.log(`   → Usuário ${currentUser.name} adicionado aos ativos`);
            } else {
                currentTask.timer.activeUsers[existingUserIndex].startedAt = now;
                currentTask.timer.activeUsers[existingUserIndex].baseSeconds = baseSeconds;
                console.log(`   → Usuário ${currentUser.name} reiniciou timer`);
            }

            console.log(`   → Total de usuários ativos: ${currentTask.timer.activeUsers.length}`);
            console.log(`   → Usuários: ${currentTask.timer.activeUsers.map(u => u.name).join(', ')}`);

            const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
            if (taskIndex !== -1) {
                tasks[taskIndex] = { ...currentTask };
            }

            // ✅ Garantir que o intervalo do timer principal está rodando
            startTaskTimerInterval(currentTask.id);

            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '⏹️ Finalizar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            }

            const commentInput = document.getElementById('inlineCommentInput');
            if (commentInput) {
                commentInput.disabled = false;
                commentInput.style.opacity = '1';
                commentInput.style.cursor = 'text';
                commentInput.placeholder = 'Adicione um comentário...';
            }

            renderActiveTimerUsers(currentTask);
            renderBoard();
            saveTasks();
            saveActiveTimersToStorage();
            updateTimerIndicator();

            // ✅ Re-sincronizar para remover timers antigos encerrados no backend
            if (typeof syncTimersFromBackend === 'function') {
                await syncTimersFromBackend();
            }

            // ✅ RE-RENDERIZAR MODAL PARA ATUALIZAR BOTÃO
            const modal = document.getElementById('taskModal');
            if (modal && modal.style.display !== 'none') {
                console.log('🔄 Re-renderizando modal para atualizar botão');
                openModal(currentTask);
            }

            showToast('timerStarted', currentUser.name);

        } catch (error) {
            console.error('❌ Erro ao iniciar:', error);
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
            }
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao iniciar',
                message: error.message
            });
        }
    } else {
        // ========== FINALIZAR ==========
        try {
            console.log('⏹️ Finalizando timer:', currentTask.id);

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '⏳ Finalizando...';
            }

            const userTimer = currentTask.timer.activeUsers.find(u => u.id === currentUser.id);
            if (!userTimer) {
                throw new Error('Timer não encontrado');
            }

            // ✅ CRÍTICO: Capturar o tempo TOTAL da tarefa (não apenas da sessão do usuário)
            // Isso garante que o elapsedMs seja atualizado corretamente
            const tempoTotalAtual = calculateCurrentTimerSeconds(currentTask);
            const sessionDurationUsuario = Math.floor((Date.now() - userTimer.startedAt) / 1000);

            console.log('📊 [FINALIZAR] Cálculo de tempo:', {
                tempoTotalTarefa: tempoTotalAtual,
                elapsedMsAnterior: Math.floor((currentTask.timer.elapsedMs || 0) / 1000),
                sessionDurationUsuario: sessionDurationUsuario,
                usuarioAtual: currentUser.name
            });

            // ✅ OBTER TIMER ATIVO DO BACKEND


            // ✅ CORRIGIDO: Obter tempo_execucao_id do timer ativo
            // Backend espera tempo_execucao_id, não tarefa_id
            const areaIdFinal = currentAreaId || currentTask.area_id;
            console.log('🔍 [FINALIZAR] Procurando timer com:', {
                tarefa_id: currentTask.id,
                area_id: areaIdFinal,
                currentAreaId: currentAreaId,
                currentTask_area_id: currentTask.area_id
            });

            try {
                let meuTimer = null;

                // ✅ PRIMEIRO: Tentar usar timer_id salvo
                if (currentTask.timer?.timerId) {
                    console.log('✅ Usando timer_id salvo:', currentTask.timer.timerId);
                    meuTimer = { id: currentTask.timer.timerId };
                }

                // ✅ FALLBACK: Se não tiver timer_id salvo, buscar no backend
                if (!meuTimer) {
                    console.log('⚠️ Timer ID não salvo, buscando no backend...');

                    let tentativa = 0;

                    // Aguardar 500ms para garantir que o backend processou
                    await new Promise(resolve => setTimeout(resolve, 500));

                    // Tentar até 3 vezes com delay
                    while (!meuTimer && tentativa < 3) {
                        if (tentativa > 0) {
                            console.log('🔄 Tentativa ' + (tentativa + 1) + ' de 3...');
                            await new Promise(resolve => setTimeout(resolve, 1000)); // Aguardar 1 segundo
                        }

                        const timersAtivos = await fetchAPI('/api/timers/ativos?area_id=' + areaIdFinal, {
                            method: 'GET'
                        });

                        console.log('📊 Resposta de /api/timers/ativos (tentativa ' + (tentativa + 1) + '):', timersAtivos.status);

                        if (!timersAtivos.ok) {
                            console.warn('⚠️ Erro ao obter timers ativos (status ' + timersAtivos.status + ')');
                            tentativa++;
                            continue;
                        }

                        const timersData = await timersAtivos.json();
                        console.log('📊 Timers ativos recebidos:', timersData);
                        console.log('🔍 Total de timers:', timersData.timers?.length || 0);

                        // Procurar o timer do usuário atual na tarefa atual
                        meuTimer = timersData.timers?.find(t => {
                            const match = t.tarefa_id === currentTask.id && t.usuario_id === currentUser.id;
                            console.log('🔍 Comparando timer:', { timer_tarefa_id: t.tarefa_id, timer_usuario_id: t.usuario_id, currentTask_id: currentTask.id, currentUser_id: currentUser.id, match });
                            return match;
                        });

                        if (meuTimer) {
                            console.log('✅ Timer encontrado (tentativa ' + (tentativa + 1) + '):', meuTimer.id);
                            break; // Sair do while
                        }

                        tentativa++;
                    }
                }

                // Se encontrou o timer, pausar
                if (meuTimer) {
                    const response = await fetchAPI('/api/timers/pausar', {
                        method: 'POST',
                        body: JSON.stringify({
                            tempo_execucao_id: meuTimer.id
                        })
                    });

                    if (!response.ok) {
                        clearPausedTimerMark(currentTask.id, currentUser.id);
                        const errorData = await response.json();
                        throw new Error(errorData.detail || 'Erro ao pausar');
                    }

                    const data = await response.json();
                    console.log('✅ Timer pausado (resposta backend):', data);

                    // Atualizar UI
                    markTimerAsPaused(currentTask.id, currentUser.id);
                    applyLocalUserPause(currentTask, currentUser.id, sessionDurationUsuario);
                    currentTask.timer.activeUsers = currentTask.timer.activeUsers.filter(u => u.id !== currentUser.id);
                    if (currentTask.timer.activeUsers.length === 0) {
                        currentTask.timer.elapsedMs = Math.max(
                            Number(currentTask.timer.elapsedMs || 0) || 0,
                            tempoTotalAtual * 1000
                        );
                        currentTask.timer.running = false;
                        currentTask.timer.startedAt = null;
                        stopTaskTimerInterval(currentTask.id);
                    }

                    const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
                    if (taskIndex !== -1) tasks[taskIndex] = { ...currentTask };

                    if (btn) {
                        btn.innerHTML = '▶️ Iniciar';
                        btn.disabled = false;
                    }

                    updateTimerDisplay(currentTask);
                    renderActiveTimerUsers(currentTask);
                    renderBoard();
                    updateTimerIndicator();
                    saveTasks();
                    if (typeof loadTaskTimerRoster === 'function') {
                        loadTaskTimerRoster(currentTask.id).then(() => {
                            renderActiveTimerUsers(currentTask);
                            renderBoard();
                        }).catch(() => { });
                    }
                    return;
                }
            } catch (e) {
                console.warn('⚠️ Erro ao buscar timers:', e);
            }

            // Se chegou aqui, não encontrou timer ativo
            console.warn('⚠️ Timer não encontrado no backend, mas continuando');
            console.log('❌ Não é possível pausar sem tempo_execucao_id');

            // Apenas atualizar UI localmente
            markTimerAsPaused(currentTask.id, currentUser.id);
            applyLocalUserPause(currentTask, currentUser.id, sessionDurationUsuario);
            currentTask.timer.activeUsers = currentTask.timer.activeUsers.filter(u => u.id !== currentUser.id);
            if (currentTask.timer.activeUsers.length === 0) {
                currentTask.timer.elapsedMs = Math.max(
                    Number(currentTask.timer.elapsedMs || 0) || 0,
                    tempoTotalAtual * 1000
                );
                currentTask.timer.running = false;
                currentTask.timer.startedAt = null;
                stopTaskTimerInterval(currentTask.id);
            }

            const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
            if (taskIndex !== -1) tasks[taskIndex] = { ...currentTask };

            if (btn) {
                btn.innerHTML = '▶️ Iniciar';
                btn.disabled = false;
            }

            updateTimerDisplay(currentTask);
            renderActiveTimerUsers(currentTask);
            renderBoard();
            updateTimerIndicator();
            saveTasks();
            if (typeof loadTaskTimerRoster === 'function') {
                loadTaskTimerRoster(currentTask.id).then(() => {
                    renderActiveTimerUsers(currentTask);
                    renderBoard();
                }).catch(() => { });
            }
            return;

        } catch (error) {
            console.error('❌ Erro ao pausar:', error);
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            }
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao pausar',
                message: error.message || 'Tente novamente'
            });
        }
    }
}

async function addInlineComment() {
    const input = document.getElementById('inlineCommentInput');
    const text = input?.value.trim();
    const stSel = document.getElementById('inlineCommentSubtask');
    let stId = stSel ? stSel.value : '';

    if (stId) {
        const stFound = (currentTask.subtasks || []).find(s => String(s.id) === String(stId));
        if (!stFound || stFound.status === 'done') stId = '';
    }

    if (!text) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo vazio',
            message: 'Digite um comentário antes de enviar'
        });
        return;
    }

    if (!currentTask || !currentTask.timer.running) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Timer parado',
            message: 'Inicie o timer para adicionar comentários'
        });
        return;
    }

    try {
        console.log('💬 Salvando comentário com vínculo ao timer...');

        // ✅ CORREÇÃO: Endpoint correto do backend
        const payload = { conteudo: text, tipo: 'timer_comment' };
        if (stId && Number.isFinite(Number(stId))) {
            payload.subtarefa_id = Number(stId);
        }

        const areaId = currentTask?.area_id || currentTask?.areaId || currentAreaId;
        const query = areaId ? `?area_id=${encodeURIComponent(areaId)}` : '';
        const response = await fetchAPI(`/api/tarefas/${currentTask.id}/comentarios${query}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            throw new Error(errorText || 'Erro ao salvar coment?rio');
        }

        const data = await response.json();
        console.log('✅ Comentário salvo no backend:', data);

        currentTask.activity = currentTask.activity || [];
        currentTask.activity.push({
            id: data.comentario_id,
            subtaskId: stId || null,
            color: (currentTask.subtasks || []).find(s => s.id == stId)?.color || null,
            subtaskTitle: (currentTask.subtasks || []).find(s => s.id == stId)?.title || null,
            type: 'comment',
            text: text,
            user: currentUser.name,
            date: new Date()
        });

        console.log('✅ Comentário adicionado ao activity local');

        const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
        if (taskIndex !== -1) {
            tasks[taskIndex] = { ...currentTask };
        }

        saveTasks();
        renderActivity(currentTask);
        input.value = '';

        showToast({
            icon: '💬',
            type: 'success',
            title: 'Comentário adicionado',
            message: 'Registrado durante a execução'
        });
    } catch (error) {
        console.error('❌ Erro ao adicionar comentário:', error);
        showToast({
            icon: '💬',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível salvar o comentário no servidor'
        });
    }
}

function startPeriodicSync() {
    if (syncInterval) {
        clearInterval(syncInterval);
    }

    syncInterval = setInterval(async () => {
        if (!isOnlineMode) return;

        console.log('🔄 Sincronização periódica iniciada...');

        try {
            // ✅ NÃO limpar marcações - timers pausados ficam pausados
            // cleanupExpiredPauseMarks(); // REMOVIDO

            // ✅ CORRIGIDO: Escopo por área para evitar vazamento entre áreas
            const queryArea = currentAreaId ? `?area_id=${encodeURIComponent(currentAreaId)}` : '';
            const response = await fetchAPI('/api/timers/ativos' + queryArea); if (response.ok) {
                const data = await response.json();
                const backendTimers = (data.timers_ativos || []).filter(bt => recordBelongsToArea(bt, currentAreaId));

                console.log('📊 Timers ativos do backend:', backendTimers);

                // Mapa tarefa_id -> info vinda do backend
                const backendMap = {};
                backendTimers.forEach(bt => {
                    backendMap[bt.tarefa_id] = bt;
                });

                // ✅ CRÍTICO: APENAS ADICIONAR novos timers do backend
                // NUNCA remover/parar timers que estão rodando localmente
                backendTimers.forEach(bt => {
                    const task = tasks.find(t => t.id === bt.tarefa_id);
                    if (!task) return;
                    if (!recordBelongsToArea(task, currentAreaId)) return;

                    // Garante que o objeto timer existe
                    if (!task.timer) {
                        task.timer = {
                            running: false,
                            startedAt: null,
                            elapsedMs: 0,
                            activeUsers: []
                        };
                    }

                    // Sincronizar tempo acumulado (histórico já fechado)
                    if (bt.tempo_total_segundos) {
                        const backendMs = bt.tempo_total_segundos * 1000;

                        if (backendMs > task.timer.elapsedMs) {
                            console.log(
                                `⏱️ Atualizando tempo da tarefa ${task.id}: ` +
                                `${backendMs}ms (backend) vs ${task.timer.elapsedMs}ms (local)`
                            );
                            task.timer.elapsedMs = backendMs;
                        }
                    }

                    // ✅ CRÍTICO: APENAS adicionar usuários que não estão no local
                    // NUNCA remover usuários que estão trabalhando
                    if (bt.usuarios_ativos && bt.usuarios_ativos.length > 0) {
                        const backendUserIds = new Set(bt.usuarios_ativos.map(u => u.usuario_id));

                        // Adicionar novos usuários do backend que não estão localmente
                        bt.usuarios_ativos.forEach(u => {
                            if (!isUserAllowedInCurrentArea(u?.usuario_id)) return;
                            const localUser = task.timer.activeUsers?.find(lu => lu.id === u.usuario_id);

                            if (!localUser) {
                                // Verificar se não foi pausado recentemente
                                if (!wasTimerRecentlyPaused(task.id, u.usuario_id)) {
                                    console.log(`➕ Adicionando usuário ${u.usuario_nome} à tarefa ${task.id}`);

                                    if (!task.timer.activeUsers) {
                                        task.timer.activeUsers = [];
                                    }

                                    task.timer.activeUsers.push({
                                        id: u.usuario_id,
                                        name: u.usuario_nome,
                                        startedAt: new Date(u.inicio).getTime()
                                    });
                                }
                            }
                        });

                        // ✅ NUNCA remover usuários locais, mesmo se não estiverem no backend
                        // Eles podem estar em processo de sincronização

                        // Se temos usuários ativos, garantir que timer está rodando
                        if (task.timer.activeUsers && task.timer.activeUsers.length > 0) {
                            task.timer.running = true;

                            if (!timerIntervals[task.id]) {
                                startTaskTimerInterval(task.id);
                            }
                        }
                    }
                });

                // ✅ CRÍTICO: NÃO parar timers que não estão no backend
                // Eles podem estar em processo de sincronização ou o backend pode estar atrasado

                saveTasks();
                renderBoard();
                updateTimerIndicator();
            }
        } catch (error) {
            console.error('❌ Erro na sincronização periódica:', error);
        }
    }, 30000); // 30 segundos
}




// ✅ CORREÇÃO: Listener de visibilitychange movido para o final do arquivo (linha ~6810)
// para evitar duplicação e garantir sincronização correta ao voltar para a aba

// ✅ NOVO: Função para sincronizar timers do backend imediatamente
async function syncTimersFromBackend() {
    if (!isOnlineMode) return;

    try {
        const queryArea = currentAreaId ? `?area_id=${encodeURIComponent(currentAreaId)}` : '';
        const response = await fetchAPI('/api/timers/ativos' + queryArea);
        if (!response || !response.ok) return;

        const data = await response.json();
        const timersList = (
            Array.isArray(data?.timers)
                ? data.timers
                : (Array.isArray(data?.timers_ativos) ? data.timers_ativos : (Array.isArray(data) ? data : []))
        )
            .filter(t => recordBelongsToArea(t, currentAreaId));
        if (!Array.isArray(timersList)) return;

        const nowMs = Date.now();
        const timersByTask = new Map();
        const openedTaskId = currentTask && currentTask.id != null ? String(currentTask.id) : null;
        let shouldRefreshOpenedTaskUsers = false;
        timersList.forEach(t => {
            const tidRaw = t.tarefa_id || t.task_id || t.taskId;
            if (tidRaw === null || tidRaw === undefined || tidRaw === '') return;
            const tid = String(tidRaw);
            if (!timersByTask.has(tid)) timersByTask.set(tid, []);
            timersByTask.get(tid).push(t);
        });

        // Limpar timers locais que não existem mais no backend
        tasks.forEach(task => {
            const list = timersByTask.get(String(task.id)) || [];
            const hasPendingStart = Array.isArray(task?.timer?.activeUsers) && task.timer.activeUsers.some(u => wasTimerRecentlyStarted(task.id, u.id));
            const currentUserPending = currentUser && currentUser.id && wasTimerRecentlyStarted(task.id, currentUser.id);
            if (task.timer && task.timer.running && list.length === 0) {
                if (hasPendingStart || currentUserPending) {
                    return;
                }
                task.timer.running = false;
                task.timer.activeUsers = [];
                task.timer.startedAt = null;
                stopTaskTimerInterval(task.id);
                updateTimerDisplay(task);
                if (openedTaskId && String(task.id) === openedTaskId) {
                    shouldRefreshOpenedTaskUsers = true;
                }
            }
        });

        for (const [taskId, taskTimers] of timersByTask.entries()) {
            const task = tasks.find(t => String(t.id) === String(taskId));
            if (!task) continue;

            if (!task.timer) {
                task.timer = { elapsedMs: 0, startedAt: null, running: false, intervalId: null, activeUsers: [] };
            }
            if (!Array.isArray(task.timer.userRoster)) task.timer.userRoster = [];

            const rosterMap = new Map();
            task.timer.userRoster.forEach(u => {
                if (!u || u.id == null) return;
                if (!isUserAllowedInCurrentArea(u.id)) return;
                rosterMap.set(String(u.id), {
                    id: u.id,
                    name: u.name || 'Usuário',
                    totalSeconds: Number(u.totalSeconds || 0) || 0
                });
            });

            const previousActiveById = new Map(
                (Array.isArray(task.timer.activeUsers) ? task.timer.activeUsers : [])
                    .filter(u => u && u.id != null)
                    .map(u => [String(u.id), u])
            );
            const activeUsersAll = [];
            const upsertActiveUser = (rawUserId, rawName, rawStartedAt, rawDuration = 0, rawBaseSeconds = 0) => {
                if (rawUserId === null || rawUserId === undefined || rawUserId === '') return;
                if (!isUserAllowedInCurrentArea(rawUserId)) return;

                const previous = previousActiveById.get(String(rawUserId));
                const durationSeconds = Number(rawDuration || 0) || 0;
                const parsedStartedAt = rawStartedAt ? new Date(rawStartedAt).getTime() : NaN;
                const previousStartedAt = Number(previous?.startedAt);
                let startedAt = Number.isFinite(parsedStartedAt) && parsedStartedAt > 0
                    ? parsedStartedAt
                    : (Number.isFinite(previousStartedAt) && previousStartedAt > 0
                        ? previousStartedAt
                        : (durationSeconds > 0 ? (nowMs - (durationSeconds * 1000)) : nowMs));

                // O início da sessão não deve "andar para frente" em cada sync.
                if (Number.isFinite(previousStartedAt) && previousStartedAt > 0) {
                    if (!Number.isFinite(startedAt) || startedAt <= 0) {
                        startedAt = previousStartedAt;
                    } else if (startedAt > previousStartedAt + 2000) {
                        startedAt = previousStartedAt;
                    } else {
                        startedAt = Math.min(startedAt, previousStartedAt);
                    }
                }
                const name = rawName || previous?.name || `Usuário ${rawUserId}`;
                const rosterBase = Number(rosterMap.get(String(rawUserId))?.totalSeconds || 0) || 0;
                const baseSeconds = Math.max(
                    rosterBase,
                    Number(previous?.baseSeconds || 0) || 0,
                    Number(rawBaseSeconds || 0) || 0
                );

                const existing = activeUsersAll.find(u => String(u.id) === String(rawUserId));
                if (!existing) {
                    activeUsersAll.push({
                        id: rawUserId,
                        name,
                        startedAt,
                        baseSeconds
                    });
                    return;
                }

                existing.startedAt = Math.min(existing.startedAt, startedAt);
                existing.baseSeconds = Math.max(Number(existing.baseSeconds || 0) || 0, baseSeconds);
                if (!existing.name || /^Usu[aá]rio\s+/i.test(existing.name)) {
                    existing.name = name;
                }
            };

            taskTimers.forEach(t => {
                if (!recordBelongsToArea(t, currentAreaId)) return;

                // Formato agrupado por tarefa: { tarefa_id, usuarios_ativos: [...] }
                const groupedUsers = Array.isArray(t?.usuarios_ativos)
                    ? t.usuarios_ativos
                    : (Array.isArray(t?.active_users) ? t.active_users : []);

                if (groupedUsers.length > 0) {
                    groupedUsers.forEach(u => {
                        upsertActiveUser(
                            u?.usuario_id ?? u?.user_id ?? u?.userId ?? u?.id,
                            u?.usuario_nome ?? u?.user_name ?? u?.userName ?? u?.name,
                            u?.inicio ?? u?.started_at ?? u?.startedAt,
                            u?.duracao_segundos ?? u?.duracao ?? u?.duration ?? 0,
                            u?.usuario_base_segundos ?? u?.base_seconds ?? u?.baseSeconds ?? 0
                        );
                    });
                    return;
                }

                // Formato plano por usuário: { tarefa_id, usuario_id, ... }
                upsertActiveUser(
                    t?.usuario_id ?? t?.user_id ?? t?.userId,
                    t?.usuario_nome ?? t?.user_name ?? t?.userName,
                    t?.inicio ?? t?.started_at ?? t?.startedAt,
                    t?.duracao_segundos ?? t?.duracao ?? t?.duration ?? 0,
                    t?.usuario_base_segundos ?? t?.base_seconds ?? t?.baseSeconds ?? 0
                );
            });

            activeUsersAll.forEach(u => {
                const key = String(u.id);
                const entry = rosterMap.get(key) || { id: u.id, name: u.name || 'Usuário', totalSeconds: 0 };
                entry.name = u.name || entry.name;
                entry.totalSeconds = Math.max(
                    Number(entry.totalSeconds || 0) || 0,
                    Number(u.baseSeconds || 0) || 0
                );
                rosterMap.set(key, entry);
            });

            task.timer.userRoster = Array.from(rosterMap.values());

            activeUsersAll.forEach(u => clearStartingTimerMark(taskId, u.id));

            const activeUsersFiltered = activeUsersAll.filter(u => !wasTimerRecentlyPaused(taskId, u.id));

            task.timer.activeUsers = activeUsersFiltered;
            task.timer.running = activeUsersFiltered.length > 0;
            task.timer.startedAt = activeUsersFiltered.length
                ? Math.min(...activeUsersFiltered.map(u => u.startedAt))
                : null;

            if (task.timer.running) startTaskTimerInterval(task.id);
            else stopTaskTimerInterval(task.id);

            // Se eu pausei aqui mas o backend ainda me considera ativo, parar no backend (best-effort)
            if (currentUser && currentUser.id) {
                const mePaused = wasTimerRecentlyPaused(taskId, currentUser.id);
                const meActiveBackend = activeUsersAll.some(u => String(u.id) === String(currentUser.id));
                if (mePaused && meActiveBackend) {
                    try {
                        const timersResp = await fetchAPI('/api/timers/ativos?area_id=' + currentAreaId, { method: 'GET' });
                        if (timersResp.ok) {
                            const timersData = await timersResp.json();
                            const timerCorreto = timersData.timers?.find(t =>
                                String(t.tarefa_id) === String(taskId) && String(t.usuario_id) === String(currentUser.id)
                            );
                            if (timerCorreto) {
                                await fetchAPI('/api/timers/pausar', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ tempo_execucao_id: timerCorreto.id })
                                });
                            }
                        }
                    } catch (_) { }
                }
            }

            updateTimerDisplay(task);
            if (openedTaskId && String(task.id) === openedTaskId) {
                shouldRefreshOpenedTaskUsers = true;
            }
        }

        if (shouldRefreshOpenedTaskUsers && openedTaskId && currentTask && String(currentTask.id) === openedTaskId) {
            const latestOpenedTask = typeof getTaskById === 'function' ? (getTaskById(currentTask.id) || currentTask) : currentTask;
            renderActiveTimerUsers(latestOpenedTask);
        }

        saveActiveTimersToStorage();
        updateTimerIndicator();
    } catch (error) {
        console.error('Error syncing timers from backend:', error);
    }
}

// =============================================================================
// FILTROS
// =============================================================================
function toggleFilterPanel() {
    const panel = document.getElementById('filterPanel');
    panel.classList.toggle('show');
    if (panel.classList.contains('show')) {
        loadAllFilters();
    }
}

function loadAllFilters() {
    loadPriorityFilters();
    loadMemberFilters();
    loadFilterLabels();
}

function loadPriorityFilters() {
    const list = document.getElementById('priorityFiltersList');
    if (!list) return;

    list.innerHTML = '';

    const priorities = [
        { value: 'urgente', label: '🔴 Urgente', color: '#ef4444' },
        { value: 'alta', label: '🟠 Alta', color: '#f97316' },
        { value: 'media', label: '🟡 Média', color: '#eab308' },
        { value: 'baixa', label: '🟢 Baixa', color: '#22c55e' }
    ];

    priorities.forEach(priority => {
        const count = tasks.filter(t => t.priority === priority.value).length;
        const isActive = activePriorityFilters.includes(priority.value);

        const item = document.createElement('div');
        item.className = 'filter-checkbox-item';
        item.innerHTML = `
            <input type="checkbox" 
                   id="priority-${priority.value}" 
                   ${isActive ? 'checked' : ''}
                   onchange="togglePriorityFilter('${priority.value}')">
            <label for="priority-${priority.value}" class="filter-checkbox-label">
                <span class="priority-indicator">${priority.label}</span>
            </label>
            <span class="filter-count">${count}</span>
        `;
        list.appendChild(item);
    });
}

function togglePriorityFilter(priority) {
    const index = activePriorityFilters.indexOf(priority);
    if (index > -1) {
        activePriorityFilters.splice(index, 1);
    } else {
        activePriorityFilters.push(priority);
    }
    updateActiveFilters();
    applyAllFilters();
}

function loadMemberFilters() {
    const list = document.getElementById('memberFiltersList');
    if (!list) return;

    list.innerHTML = '';

    const availableUsers = getAvailableUsers();

    if (availableUsers.length === 0) {
        list.innerHTML = '<p style="color: var(--text-secondary); font-size: 12px; padding: 8px;">Nenhum usuário disponível</p>';
        return;
    }

    availableUsers.forEach(user => {
        const userId = Number(user.id);
        const count = tasks.filter(t =>
            t.members && t.members.some(m => {
                const memberUserId = getMemberUserId(m);
                return memberUserId !== null && Number(memberUserId) === userId;
            })
        ).length;

        const isActive = activeMemberFilters.includes(userId);

        const item = document.createElement('div');
        item.className = 'filter-checkbox-item';
        item.innerHTML = `
            <input type="checkbox" 
                   id="member-${user.id}" 
                   ${isActive ? 'checked' : ''}
                   onchange="toggleMemberFilter(${userId})">
            <label for="member-${user.id}" class="filter-checkbox-label">
                👤 ${escapeHtml(user.name)}
            </label>
            <span class="filter-count">${count}</span>
        `;
        list.appendChild(item);
    });
}

function toggleMemberFilter(memberId) {
    const normalizedId = Number(memberId);
    const index = activeMemberFilters.indexOf(normalizedId);
    if (index > -1) {
        activeMemberFilters.splice(index, 1);
    } else {
        activeMemberFilters.push(normalizedId);
    }
    updateActiveFilters();
    applyAllFilters();
}

function loadFilterLabels() {
    const list = document.getElementById('filterLabelsList');
    list.innerHTML = '';

    labels.forEach(label => {
        const item = document.createElement('div');
        item.className = 'filter-label-item';
        const isActive = activeFilters.includes(label.id);
        item.innerHTML = `
            <input type="checkbox" class="filter-label-checkbox" id="filter-${label.id}" ${isActive ? 'checked' : ''} onchange="toggleFilter(${label.id})">
            <label for="filter-${label.id}" class="filter-label-color" style="background: ${label.color}">
                ${escapeHtml(label.name)}
            </label>
            <span class="filter-label-count">${tasks.filter(t => t.labels?.includes(label.id)).length}</span>
        `;
        list.appendChild(item);
    });
}

function toggleFilter(labelId) {
    const index = activeFilters.indexOf(labelId);
    if (index > -1) {
        activeFilters.splice(index, 1);
    } else {
        activeFilters.push(labelId);
    }
    updateActiveFilters();
    applyAllFilters();
}

function updateActiveFilters() {
    const container = document.getElementById('activeFilters');
    const totalFilters = activeFilters.length + activePriorityFilters.length + activeMemberFilters.length;

    if (totalFilters === 0) {
        container.classList.remove('show');
        return;
    }

    container.classList.add('show');
    container.innerHTML = '<span class="active-filters-label">Filtros Ativos:</span>';

    activeFilters.forEach(labelId => {
        const label = labels.find(l => l.id === labelId);
        if (label) {
            const chip = document.createElement('div');
            chip.className = 'filter-chip';
            chip.style.background = label.color;
            chip.innerHTML = `
                ${escapeHtml(label.name)}
                <button class="filter-chip-remove" onclick="toggleFilter(${labelId})">×</button>
            `;
            container.appendChild(chip);
        }
    });

    activePriorityFilters.forEach(priority => {
        const priorityConfig = {
            'urgente': { label: '🔴 Urgente', color: '#ef4444' },
            'alta': { label: '🟠 Alta', color: '#f97316' },
            'media': { label: '🟡 Média', color: '#eab308' },
            'baixa': { label: '🟢 Baixa', color: '#22c55e' }
        };
        const config = priorityConfig[priority];
        if (config) {
            const chip = document.createElement('div');
            chip.className = 'filter-chip';
            chip.style.background = config.color;
            chip.innerHTML = `
                ${config.label}
                <button class="filter-chip-remove" onclick="togglePriorityFilter('${priority}')">×</button>
            `;
            container.appendChild(chip);
        }
    });

    activeMemberFilters.forEach(memberId => {
        const allMembers = new Map();
        tasks.forEach(task => {
            if (task.members && task.members.length > 0) {
                task.members.forEach(member => {
                    const normalizedId = getMemberUserId(member);
                    if (normalizedId === null) return;
                    if (!allMembers.has(String(normalizedId))) {
                        allMembers.set(String(normalizedId), { id: Number(normalizedId), name: member.name });
                    }
                });
            }
        });
        const member = allMembers.get(String(memberId));

        if (member) {
            const chip = document.createElement('div');
            chip.className = 'filter-chip';
            chip.style.background = '#6366f1';
            chip.innerHTML = `
                👤 ${escapeHtml(member.name)}
                <button class="filter-chip-remove" onclick="toggleMemberFilter(${memberId})">×</button>
            `;
            container.appendChild(chip);
        }
    });

    const clearBtn = document.createElement('button');
    clearBtn.className = 'clear-all-filters';
    clearBtn.textContent = 'Limpar Tudo';
    clearBtn.onclick = clearAllFilters;
    container.appendChild(clearBtn);
}

function clearAllFilters() {
    activeFilters = [];
    activePriorityFilters = [];
    activeMemberFilters = [];
    updateActiveFilters();
    applyAllFilters();
    loadAllFilters();
}

function applyAllFilters() {
    const hasLabelFilters = activeFilters.length > 0;
    const hasPriorityFilters = activePriorityFilters.length > 0;
    const hasMemberFilters = activeMemberFilters.length > 0;

    console.log('🔍 Aplicando filtros:', {
        etiquetas: activeFilters,
        prioridades: activePriorityFilters,
        membros: activeMemberFilters
    });

    if (!hasLabelFilters && !hasPriorityFilters && !hasMemberFilters) {
        document.querySelectorAll('.card').forEach(c => c.style.display = '');
        console.log('✅ Sem filtros ativos - mostrando todos os cards');
        return;
    }

    let cardsVisiveis = 0;

    document.querySelectorAll('.card').forEach(card => {
        const taskId = parseInt(card.dataset.id);
        const task = tasks.find(t => t.id === taskId);

        if (!task) {
            card.style.display = 'none';
            return;
        }

        let shouldShow = true;

        if (hasLabelFilters) {
            const taskLabels = task.labels || [];
            const hasLabel = taskLabels.some(labelId => activeFilters.includes(labelId));

            if (!hasLabel) {
                shouldShow = false;
            }
        }

        if (hasPriorityFilters && shouldShow) {
            const hasPriority = activePriorityFilters.includes(task.priority);
            if (!hasPriority) shouldShow = false;
        }

        if (hasMemberFilters && shouldShow) {
            const hasMember = task.members && task.members.some(m =>
                (() => {
                    const memberUserId = getMemberUserId(m);
                    return memberUserId !== null && activeMemberFilters.includes(Number(memberUserId));
                })()
            );
            if (!hasMember) shouldShow = false;
        }

        card.style.display = shouldShow ? '' : 'none';
        if (shouldShow) cardsVisiveis++;
    });

    console.log(`✅ Filtros aplicados - ${cardsVisiveis} cards visíveis`);
}

function filterLabelsInPanel() {
    const search = document.getElementById('filterSearchInput').value.toLowerCase();
    const items = document.querySelectorAll('.filter-label-item');
    items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(search) ? '' : 'none';
    });
}

function filterCards() {
    const search = document.getElementById('searchInput').value.toLowerCase();

    if (!search) {
        applyAllFilters();
        return;
    }

    const hasLabelFilters = activeFilters.length > 0;
    const hasPriorityFilters = activePriorityFilters.length > 0;
    const hasMemberFilters = activeMemberFilters.length > 0;
    const hasAnyFilters = hasLabelFilters || hasPriorityFilters || hasMemberFilters;

    document.querySelectorAll('.card').forEach(card => {
        const taskId = parseInt(card.dataset.id);
        const task = tasks.find(t => t.id === taskId);

        if (!task) {
            card.style.display = 'none';
            return;
        }

        const matchesSearch = task.title.toLowerCase().includes(search) ||
            (task.description && task.description.toLowerCase().includes(search));

        if (!matchesSearch) {
            card.style.display = 'none';
            return;
        }

        if (hasAnyFilters) {
            let shouldShow = true;

            if (hasLabelFilters) {
                const taskLabels = task.labels || [];
                const hasLabel = taskLabels.some(labelId => activeFilters.includes(labelId));
                if (!hasLabel) shouldShow = false;
            }

            if (hasPriorityFilters && shouldShow) {
                const hasPriority = activePriorityFilters.includes(task.priority);
                if (!hasPriority) shouldShow = false;
            }

            if (hasMemberFilters && shouldShow) {
                const hasMember = task.members && task.members.some(m =>
                    (() => {
                        const memberUserId = getMemberUserId(m);
                        return memberUserId !== null && activeMemberFilters.includes(Number(memberUserId));
                    })()
                );
                if (!hasMember) shouldShow = false;
            }

            card.style.display = shouldShow ? '' : 'none';
        } else {
            card.style.display = '';
        }
    });
}

// =============================================================================
// SUBTAREFAS
// =============================================================================
function pickSubtaskColor(index = 0) {
    const palette = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#84CC16'];
    return palette[index % palette.length];
}

async function loadSubtasksFromAPI(task) {
    if (!task || !task.id || !isOnlineMode) return [];
    try {
        const response = await fetchAPI(`/api/tarefas/${task.id}/subtarefas`);
        if (!response || !response.ok) {
            console.warn('Não foi possível carregar subtarefas:', task.id, response?.status);
            return [];
        }
        const data = await response.json();
        const subtarefas = Array.isArray(data?.subtarefas) ? data.subtarefas : [];
        return subtarefas.map((st, index) => {
            const concluida = st.concluida === 1 || st.concluida === true;
            return {
                id: st.id,
                title: st.nome || st.titulo || 'Subtarefa',
                assigneeId: st.responsavel_id ?? st.assigneeId ?? null,
                assigneeName: st.responsavel_nome || st.assigneeName || null,
                responsavel_id: st.responsavel_id ?? st.assigneeId ?? null,
                color: st.cor || pickSubtaskColor(index),
                status: concluida ? 'done' : 'open',
                ordem: st.ordem ?? index
            };
        });
    } catch (error) {
        console.warn('Erro ao carregar subtarefas:', error);
        return [];
    }
}

async function hydrateSubtasksFromBackend(task) {
    if (!task || !task.id) return;
    const serverSubtasks = await loadSubtasksFromAPI(task);
    if (!Array.isArray(serverSubtasks)) return;

    task.subtasks = serverSubtasks;

    const idx = tasks.findIndex(t => t.id === task.id);
    if (idx !== -1) {
        tasks[idx] = { ...tasks[idx], subtasks: serverSubtasks };
    }

    if (currentTask && currentTask.id === task.id) {
        currentTask.subtasks = serverSubtasks;
        renderSubtasks(task);
    }
}

function renderSubtasks(task) {
    const list = document.getElementById('subtasksList');
    if (!list) return;
    list.innerHTML = '';

    const subtasks = task.subtasks || [];
    subtasks.forEach(st => {
        st.timer = st.timer || { running: false, startedAt: null, elapsedMs: 0 };

        // ✅ B2.1 FIX: BUSCAR NOME DO RESPONSÁVEL
        let responsavelNome = st.assigneeName || 'Nenhum responsável atribuído a subtarefa';
        if (st.assignee || st.responsavel_id) {
            const respId = st.assignee || st.responsavel_id;
            const responsavel = (CURRENT_AREA_USERS || []).find(u => Number(u.id) === Number(respId));
            if (responsavel) {
                responsavelNome = responsavel.name;
                st.assigneeName = responsavel.name;
            } else {
                const membro = (task.members || []).find(m =>
                    Number(getMemberUserId(m)) === Number(respId)
                );
                if (membro) {
                    responsavelNome = membro.name;
                    st.assigneeName = membro.name;
                }
            }
        }

        const el = document.createElement('div');
        el.className = 'subtask-item';

        // ✅ CORREÇÃO 2: Mostrar botão apenas se não estiver finalizada
        const finalizarBtn = st.status === 'done'
            ? '<span class="subtask-done-badge">✅ Finalizada</span>'
            : `<button class="btn btn-small btn-success" onclick="completeSubtask(${st.id})">✅ Finalizar</button>`;

        el.innerHTML = `
            <div class="subtask-flag" style="color:${st.color || '#64748b'}"></div>
            <div class="subtask-title ${st.status === 'done' ? 'done' : ''}">${escapeHtml(st.title)}</div>
            <div class="subtask-assignee">👤 ${escapeHtml(responsavelNome)}</div>
            <div class="subtask-actions">
                ${finalizarBtn}
            </div>
        `;
        list.appendChild(el);
    });

    refreshSubtaskAssigneeOptions(task);
    refreshCommentSubtaskOptions(task);
}

function refreshSubtaskAssigneeOptions(task) {
    const sel = document.getElementById('subtaskAssignee');
    if (!sel) return;
    sel.innerHTML = '<option value="">Atribuir a...</option>';

    (task.members || []).forEach(m => {
        const memberUserId = getMemberUserId(m);
        if (memberUserId === null) return;
        const opt = document.createElement('option');
        opt.value = memberUserId;
        opt.textContent = m.name;
        opt.dataset.email = m.email || '';
        sel.appendChild(opt);
    });
}

function refreshCommentSubtaskOptions(task) {
    const sel = document.getElementById('inlineCommentSubtask');
    if (!sel) return;
    sel.innerHTML = '<option value="">(Sem vínculo)</option>';
    (task.subtasks || []).forEach(st => {
        const opt = document.createElement('option');
        opt.value = st.id;
        opt.textContent = st.title;
        sel.appendChild(opt);
    });
}

async function addSubtask() {
    if (!currentTask) return;
    const canManageMembers = currentUser && (currentUser.isAdmin || currentUser.isCoordinator);
    if (!canManageMembers) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Sem permissão',
            message: 'Você não pode adicionar subtarefas nesta tarefa'
        });
        return;
    }
    const titleEl = document.getElementById('subtaskTitle');
    const assigneeEl = document.getElementById('subtaskAssignee');
    const title = (titleEl?.value || '').trim();
    const canAssign = canManageMembers;
    const assigneeKey = canAssign ? (assigneeEl?.value || '') : '';

    // ✅ CORREÇÃO 1: Validar título obrigatório
    if (!title) {
        return showToast({ icon: '⚠️', type: 'warning', title: 'Título obrigatório', message: 'Dê um nome para a subtarefa' });
    }

    // ✅ CORREÇÃO 1: Validar responsável obrigatório
    if (canAssign && !assigneeKey) {
        return showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Responsável obrigatório',
            message: 'Selecione um responsável para a subtarefa'
        });
    }

    const assignee = (currentTask.members || []).find(m => String(getMemberUserId(m) ?? m.name) === String(assigneeKey));
    const assigneeUserId = getMemberUserId(assignee);

    let newId = Date.now();
    if (isOnlineMode) {
        try {
            const resp = await fetchAPI(`/api/tarefas/${currentTask.id}/subtarefas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nome: title,
                    responsavel_id: assigneeUserId || null
                })
            });

            if (!resp.ok) {
                const t = await resp.text();
                throw new Error(t || 'Erro ao criar subtarefa');
            }

            const data = await resp.json();
            newId = data.subtarefa_id || newId;
        } catch (error) {
            console.error('❌ Erro ao criar subtarefa no backend:', error);
            showToast({ icon: '❌', type: 'error', title: 'Erro', message: 'Não foi possível salvar a subtarefa' });
            return;
        }
    }

    const st = {
        id: newId,
        title,
        assigneeId: assigneeUserId || null,
        assigneeName: assignee?.name || null,
        responsavel_id: assigneeUserId || null,
        color: pickSubtaskColor((currentTask.subtasks || []).length),
        status: 'open',
        timer: { running: false, startedAt: null, elapsedMs: 0 }
    };
    currentTask.subtasks = currentTask.subtasks || [];
    currentTask.subtasks.push(st);

    currentTask.activity = currentTask.activity || [];
    currentTask.activity.push({
        type: 'subtask',
        text: `criou subtarefa "${title}" ${assignee ? '→ ' + assignee.name : ''}`,
        user: currentUser.name,
        date: new Date(),
        color: st.color,
        subtaskId: st.id,
        subtaskTitle: st.title
    });

    const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
    if (taskIndex !== -1) {
        tasks[taskIndex] = currentTask;
    }

    titleEl.value = '';
    assigneeEl.value = '';
    renderSubtasks(currentTask);
    renderActivity(currentTask);
    saveTasks();

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Subtarefa criada',
        message: `"${title}" foi adicionada`
    });
}

async function completeSubtask(subtaskId) {
    if (!currentTask) return;
    const st = (currentTask.subtasks || []).find(s => s.id === subtaskId);
    if (!st) return;

    if (isOnlineMode) {
        try {
            const resp = await fetchAPI(`/api/subtarefas/${subtaskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ concluida: true })
            });
            if (!resp.ok) {
                const t = await resp.text();
                throw new Error(t || 'Erro ao finalizar subtarefa');
            }
        } catch (error) {
            console.error('❌ Erro ao finalizar subtarefa no backend:', error);
            showToast({ icon: '❌', type: 'error', title: 'Erro', message: 'Não foi possível finalizar a subtarefa' });
            return;
        }
    }

    st.status = 'done';
    currentTask.activity = currentTask.activity || [];
    currentTask.activity.push({
        type: 'subtask',
        subtaskId,
        text: `finalizou a subtarefa "${st.title}"`,
        user: currentUser.name,
        date: new Date(),
        color: st.color,
        subtaskTitle: st.title
    });

    const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
    if (taskIndex !== -1) {
        tasks[taskIndex] = currentTask;
    }

    renderSubtasks(currentTask);
    renderActivity(currentTask);
    saveTasks();
}

// =============================================================================
// CRIAÇÃO E EDIÇÃO DE TAREFAS
// =============================================================================
async function openCreateCardFlow(colunaId, colunaTitulo) {
    // garantir estado do template system
    if (!window.templateSystemState) {
        window.templateSystemState = {
            currentColumnForTask: null,
            currentColumnNameForTask: '',
            currentCustomTemplate: null,
            customFieldsCounter: 0,
            originalShowCreateCardModal: null,
            editingTemplate: false
        };
    }

    window.templateSystemState.currentColumnForTask = colunaId;
    window.templateSystemState.currentColumnNameForTask = colunaTitulo;

    const hasLocalTemplate =
        !!currentTemplate &&
        Array.isArray(currentTemplate.campos) &&
        currentTemplate.campos.length > 0;

    if (hasLocalTemplate) {
        openCreateTaskWithTemplate(currentTemplate);
        return;
    }

    if (currentAreaId) {
        try {
            const templateFromApi = await getAreaTemplate(currentAreaId);
            const hasApiTemplate =
                !!templateFromApi &&
                Array.isArray(templateFromApi.campos) &&
                templateFromApi.campos.length > 0;

            if (hasApiTemplate) {
                currentTemplate = templateFromApi;
                window.templateSystemState.currentCustomTemplate = templateFromApi;
                try {
                    sessionStorage.setItem(`area_template_${currentAreaId}`, JSON.stringify(templateFromApi));
                } catch (_) { }
                if (typeof updateTemplateIndicator === 'function') {
                    updateTemplateIndicator();
                }
                openCreateTaskWithTemplate(templateFromApi);
                return;
            }
        } catch (error) {
            console.warn('⚠️ Erro ao buscar template da área para criação:', error);
        }
    }

    showCreateCardModal(colunaId, colunaTitulo);
}

function showCreateCardModal(colunaId, colunaTitulo) {
    const canCustomize = isDevOrCoordinator();
    const modal = document.createElement('div');
    modal.className = 'modal-overlay show centered';
    modal.id = 'createCardModal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal" style="max-width: 600px;" onclick="event.stopPropagation()">
            <div class="modal-header">
                <div class="modal-title-row">
                    <span class="modal-icon">➕</span>
                    <div class="modal-title-content">
                        <div class="modal-title">Criar Nova Tarefa</div>
                        <div class="modal-subtitle">Na coluna <strong>${colunaTitulo}</strong></div>
                    </div>
                    <button class="close-modal" onclick="closeCreateCardModal()">✕</button>
                </div>
            </div>
            <div class="modal-body" style="max-height: 70vh; overflow-y: auto; padding: 24px;">
                <div class="modal-section">
                    <div class="modal-field-group" style="margin-bottom: 16px;">
                        <label class="info-label">* Título da Tarefa</label>
                        <input type="text" id="newCardTitle" class="add-member-input" 
                               placeholder="Ex: Criar landing page">
                    </div>
                    <div class="modal-field-group" style="margin-bottom: 16px;">
                        <label class="info-label">Descrição</label>
                        <textarea id="newCardDescription" class="comment-input" 
                                  placeholder="Descreva os detalhes da tarefa..."
                                  style="width: 100%; min-height: 80px; padding: 10px 12px;"></textarea>
                    </div>
                    <div class="modal-field-group">
                        <label class="info-label">Prioridade</label>
                        <select id="newCardPriority" class="add-member-input">
                            <option value="baixa">🟢 Baixa</option>
                            <option value="media" selected>🟡 Média</option>
                            <option value="alta">🟠 Alta</option>
                            <option value="urgente">🔴 Urgente</option>
                        </select>
                    </div>
                </div>
                <div class="modal-section">
                    <h4>🏢 Empresas</h4>
                    <div class="modal-field-group">
                        <label class="info-label">Empresa(s)</label>
                        <div id="newCardEmpresaList"></div>
                        <div style="display:flex; gap:8px; margin-top:8px;">
                            <select id="newCardEmpresaSelect" class="add-member-input"></select>
                            <button type="button" class="btn btn-secondary btn-small" onclick="addEmpresaItem('new')">Adicionar</button>
                        </div>
                        <div style="font-size:12px; color: var(--text-secondary); margin-top:6px;">Selecione na lista e vá adicionando.</div>
                    </div>
                </div>
                <div class="modal-section">
                    <h4>📅 Prazos (Opcional)</h4>
                    <div class="modal-field-row">
                        <div class="modal-field-group">
                            <label class="info-label">Data de Início</label>
                            <input type="date" id="newCardDataInicio" class="add-member-input" data-allow-past="1">
                        </div>
                        <div class="modal-field-group">
                            <label class="info-label">Data de Entrega</label>
                            <input type="date" id="newCardDataEntrega" class="add-member-input">
                        </div>
                    </div>
                </div>
                <div class="modal-section" id="dynamicFieldsSection" style="display: none;">
                    <h4>📋 Campos Adicionais</h4>
                    <div id="dynamicFieldsList" style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px;"></div>
                </div>
            </div>
            <div class="modal-actions" style="justify-content: space-between;">
                <button id="addDynamicFieldBtn" class="btn btn-secondary btn-small" onclick="addDynamicField()" style="margin-left: 0; ${canCustomize ? '' : 'display:none;'}">
                    ➕ Adicionar Campo
                </button>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-secondary" onclick="closeCreateCardModal()">Cancelar</button>
                    <button class="btn btn-success" onclick="createCard(${colunaId})">✅ Criar Tarefa</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    renderEmpresaListToDom('newCardEmpresaList', []);
    renderEmpresaSelectOptions('newCardEmpresaSelect');
    setupEmailValidation(modal);
    applyDateConstraints(modal);

    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            closeCreateCardModal();
        }
    });

    setTimeout(() => {
        document.getElementById('newCardTitle')?.focus();
    }, 100);
}

function closeCreateCardModal() {
    const modal = document.getElementById('createCardModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
    }
}

// =============================================================================
// CAMPOS DINÂMICOS
// =============================================================================

function addDynamicField() {
    const fieldId = `dynamicField_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const container = document.getElementById('dynamicFieldsList');
    const section = document.getElementById('dynamicFieldsSection');

    if (!container) return;

    section.style.display = 'block';

    const fieldHTML = `
        <div class="dynamic-field-item" data-field-id="${fieldId}" style="
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 12px;
            background: var(--bg-tertiary);
            border-radius: 6px;
            border: 1px solid var(--border-color);
        ">
            <div style="display: flex; gap: 8px; align-items: center;">
                <input type="text" 
                       class="dynamic-field-name" 
                       placeholder="Nome do campo" 
                       data-part="name"
                       style="flex: 0 0 150px; padding: 6px 10px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary); font-size: 13px;">
                <select class="dynamic-field-type" 
                        data-part="type"
                        onchange="handleFieldTypeChange('${fieldId}', this.value)"
                        style="flex: 0 0 180px; padding: 6px 10px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary); font-size: 13px;">
                    <option value="">Selecione o tipo...</option>
                    <option value="text">📝 Texto</option>
                    <option value="email">📧 E-mail</option>
                    <option value="tel">📱 Telefone</option>
                    <option value="currency">💰 Valor</option>
                    <option value="url">🔗 Link</option>
                    <option value="textarea">📄 Texto Longo</option>
                    <option value="select">📋 Lista Suspensa</option>
                </select>
                <button class="btn-remove-field" 
                        onclick="removeDynamicField('${fieldId}')"
                        style="
                            padding: 6px 10px;
                            background: var(--red);
                            color: white;
                            border: none;
                            border-radius: 4px;
                            cursor: pointer;
                            font-size: 13px;
                        ">✕ Remover</button>
            </div>
            <div class="dynamic-field-input-container" data-part="input-container" style="display: none;">
                <!-- Campo de entrada será inserido aqui quando o tipo for selecionado -->
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', fieldHTML);
}

function handleFieldTypeChange(fieldId, fieldType) {
    const fieldItem = document.querySelector(`[data-field-id="${fieldId}"]`);
    if (!fieldItem) return;

    const inputContainer = fieldItem.querySelector('[data-part="input-container"]');
    const fieldName = fieldItem.querySelector('[data-part="name"]').value.trim() || 'Campo';

    if (!fieldType) {
        inputContainer.style.display = 'none';
        inputContainer.innerHTML = '';
        return;
    }

    inputContainer.style.display = 'block';

    let inputHTML = '';

    switch (fieldType) {
        case 'text':
            inputHTML = `<input type="text" 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="Digite ${fieldName.toLowerCase()}"
                                style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">`;
            break;
        case 'email':
            inputHTML = `<input type="email" 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="email@exemplo.com"
                                style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">`;
            break;
        case 'tel':
            inputHTML = `<input type="tel" 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="(00) 00000-0000"
                                maxlength="15"
                                oninput="aplicarMascaraTelefone(this)"
                                style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">`;
            break;
        case 'currency':
            inputHTML = `<input type="text" 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="R$ 0,00"
                                oninput="aplicarMascaraValor(this)"
                                style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">`;
            break;
        case 'url':
            inputHTML = `<input type="url" 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="https://"
                                style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">`;
            break;
        case 'textarea':
            inputHTML = `<textarea 
                                class="dynamic-field-value" 
                                data-part="value" 
                                placeholder="Digite ${fieldName.toLowerCase()}"
                                style="width: 100%; min-height: 80px; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary); resize: vertical;"></textarea>`;
            break;
        case 'select':
            inputHTML = `
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="text" 
                               class="dynamic-field-option" 
                               placeholder="Digite uma opção"
                               style="flex: 1; padding: 6px 10px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary); font-size: 13px;">
                        <button type="button" 
                                onclick="addSelectOption('${fieldId}', this.previousElementSibling)"
                                style="padding: 6px 12px; background: var(--green); color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 13px;">
                            ➕ Adicionar
                        </button>
                    </div>
                    <select class="dynamic-field-value" 
                            data-part="value"
                            style="width: 100%; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: 4px; background: var(--bg-primary); color: var(--text-primary);">
                        <option value="">Selecione uma opção...</option>
                    </select>
                    <div class="dynamic-select-options" data-part="options" style="display: flex; flex-wrap: wrap; gap: 4px;"></div>
                </div>
            `;
            break;
    }

    inputContainer.innerHTML = inputHTML;

    if (fieldType === 'email') {
        setupEmailValidation(inputContainer);
    }

    // Armazenar o tipo do campo
    fieldItem.setAttribute('data-field-type', fieldType);
}

function addSelectOption(fieldId, inputElement) {
    const optionValue = inputElement.value.trim();
    if (!optionValue) return;

    const fieldItem = document.querySelector(`[data-field-id="${fieldId}"]`);
    if (!fieldItem) return;

    const selectElement = fieldItem.querySelector('[data-part="value"]');
    const optionsContainer = fieldItem.querySelector('[data-part="options"]');

    // Adicionar ao select
    const option = document.createElement('option');
    option.value = optionValue;
    option.textContent = optionValue;
    selectElement.appendChild(option);

    // Adicionar tag visual
    const tag = document.createElement('span');
    tag.textContent = optionValue;
    tag.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: 4px;
        font-size: 12px;
        color: var(--text-primary);
    `;

    const removeBtn = document.createElement('button');
    removeBtn.textContent = '✕';
    removeBtn.style.cssText = `
        background: none;
        border: none;
        color: var(--text-secondary);
        cursor: pointer;
        padding: 0;
        margin-left: 4px;
        font-size: 14px;
    `;
    removeBtn.onclick = () => {
        option.remove();
        tag.remove();
    };

    tag.appendChild(removeBtn);
    optionsContainer.appendChild(tag);

    // Limpar input
    inputElement.value = '';
}

function removeDynamicField(fieldId) {
    const field = document.querySelector(`[data-field-id="${fieldId}"]`);
    if (field) {
        field.style.animation = 'slideOutDown 0.3s ease';
        setTimeout(() => {
            field.remove();
            // Se não houver mais campos, esconder a seção
            const container = document.getElementById('dynamicFieldsList');
            if (container && container.children.length === 0) {
                const section = document.getElementById('dynamicFieldsSection');
                if (section) section.style.display = 'none';
            }
        }, 300);
    }
}

function normalizeDynamicFieldKey(fieldName) {
    if (!fieldName) return '';
    return String(fieldName)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '_')
        .replace(/^_+|_+$/g, '')
        .replace(/_{2,}/g, '_');
}

function mapDynamicFieldTypeToTemplateType(type) {
    const allowedTypes = new Set(['text', 'email', 'tel', 'currency', 'url', 'textarea', 'select']);
    return allowedTypes.has(type) ? type : 'text';
}

function collectDynamicFieldDefinitions() {
    const fields = {};
    const fieldItems = document.querySelectorAll('.dynamic-field-item');

    fieldItems.forEach(item => {
        const fieldName = item.querySelector('[data-part="name"]')?.value.trim();
        const fieldType =
            item.getAttribute('data-field-type') ||
            item.querySelector('[data-part="type"]')?.value ||
            '';

        if (!fieldName || !fieldType) return;

        const key = normalizeDynamicFieldKey(fieldName);
        if (!key) return;

        fields[key] = {
            key,
            label: fieldName,
            type: mapDynamicFieldTypeToTemplateType(fieldType)
        };
    });

    return fields;
}

function collectDynamicFields() {
    const fields = {};
    const fieldItems = document.querySelectorAll('.dynamic-field-item');

    fieldItems.forEach(item => {
        const fieldName = item.querySelector('[data-part="name"]')?.value.trim();
        const fieldType = item.getAttribute('data-field-type');
        const fieldValue = item.querySelector('[data-part="value"]')?.value.trim();

        if (fieldName && fieldType && fieldValue) {
            let value = fieldValue;

            // Remover máscaras se necessário
            if (fieldType === 'tel') {
                value = removerMascaraTelefone(value);
            } else if (fieldType === 'currency') {
                value = removerMascaraValor(value);
            } else if (fieldType === 'email') {
                value = normalizeEmailValue(value);
            }

            // Criar chave única baseada no nome (normalizado)
            const key = normalizeDynamicFieldKey(fieldName);
            if (!key) return;

            fields[key] = {
                label: fieldName,
                type: fieldType,
                value: value
            };
        }
    });

    return fields;
}

async function upsertAreaTemplateFromDynamicFields(dynamicFieldDefinitions) {
    if (!currentAreaId) return null;

    const dynamicFields = Object.values(dynamicFieldDefinitions || {});
    if (!dynamicFields.length) return currentTemplate;

    const fallbackName = currentAreaName ? `Template ${currentAreaName}` : 'Template da area';
    const fallbackDescription = currentAreaName
        ? `Template personalizado para ${currentAreaName}`
        : 'Template personalizado da area';

    let baseTemplate = currentTemplate;
    if (!baseTemplate) {
        baseTemplate = await getAreaTemplate(currentAreaId);
    }

    const existingFields = Array.isArray(baseTemplate?.campos) ? baseTemplate.campos : [];
    const mergedByKey = new Map();

    existingFields.forEach(campo => {
        if (!campo || !campo.key) return;
        mergedByKey.set(String(campo.key), { ...campo });
    });

    dynamicFields.forEach(field => {
        const key = normalizeDynamicFieldKey(field.key || field.label || '');
        if (!key) return;

        const prev = mergedByKey.get(key) || {};
        const label = field.label || prev.label || key;
        const type = mapDynamicFieldTypeToTemplateType(field.type || prev.type);

        mergedByKey.set(key, {
            ...prev,
            key,
            label,
            type,
            required: typeof prev.required === 'boolean' ? prev.required : false,
            placeholder: prev.placeholder || `Digite ${String(label).toLowerCase()}`
        });
    });

    const mergedFields = Array.from(mergedByKey.values());
    if (!mergedFields.length) return baseTemplate || null;

    const templatePayload = {
        area_id: currentAreaId,
        nome: baseTemplate?.nome || fallbackName,
        descricao: baseTemplate?.descricao || fallbackDescription,
        modulo_subtarefas: baseTemplate?.modulo_subtarefas ?? true,
        modulo_timer: baseTemplate?.modulo_timer ?? true,
        modulo_comentarios: baseTemplate?.modulo_comentarios ?? true,
        modulo_imagens: baseTemplate?.modulo_imagens ?? true,
        campos: mergedFields
    };

    let response = await fetchAPI(`/api/templates?area_id=${currentAreaId}`, {
        method: baseTemplate ? 'PUT' : 'POST',
        body: JSON.stringify(templatePayload)
    });

    if (!response.ok && response.status === 409) {
        response = await fetchAPI(`/api/templates?area_id=${currentAreaId}`, {
            method: 'PUT',
            body: JSON.stringify(templatePayload)
        });
    }

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const message = errorData.detail || errorData.message || `Erro ao salvar template (HTTP ${response.status})`;
        throw new Error(message);
    }

    const result = await response.json().catch(() => ({}));
    const persistedTemplate = {
        ...(baseTemplate || {}),
        ...(result.template || {}),
        ...templatePayload,
        campos: Array.isArray(result?.template?.campos) && result.template.campos.length
            ? result.template.campos
            : mergedFields
    };

    currentTemplate = persistedTemplate;
    window.templateSystemState.currentCustomTemplate = persistedTemplate;
    try {
        sessionStorage.setItem(`area_template_${currentAreaId}`, JSON.stringify(persistedTemplate));
    } catch (_) { }

    if (typeof updateTemplateIndicator === 'function') {
        updateTemplateIndicator();
    }

    return persistedTemplate;
}

async function createCard(colunaId) {
    const titulo = document.getElementById('newCardTitle').value.trim();

    if (!titulo) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo obrigatório',
            message: 'Digite um título para a tarefa'
        });
        return;
    }

    // ✅ CORREÇÃO: Verificar se há área selecionada
    if (!currentAreaId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Área não selecionada',
            message: 'Selecione uma área antes de criar tarefas'
        });
        return;
    }

    const createModal = document.getElementById('createCardModal');
    if (createModal) {
        if (!validateEmailInputs(createModal)) return;
        if (!validateDateInputs(createModal)) return;
    }

    // Coletar campos dinâmicos
    const dynamicFieldDefinitions = collectDynamicFieldDefinitions();
    const dynamicFields = collectDynamicFields();
    const hasDynamicFieldDefinitions = Object.keys(dynamicFieldDefinitions).length > 0;

    const hasCustomFields = Object.keys(dynamicFields).length > 0;
    const taskData = {
        titulo: titulo,
        descricao: document.getElementById('newCardDescription').value.trim() || null,
        coluna_id: colunaId,
        prioridade: document.getElementById('newCardPriority').value,
        nome_cliente: document.getElementById('newCardCliente')?.value?.trim() || null,
        email_cliente: normalizeEmailValue(document.getElementById('newCardEmail')?.value) || null,
        telefone_cliente: null,
        empresa_cliente: formatEmpresaListForStorage(getEmpresaListFromDom('newCardEmpresaList')),
        data_inicio: document.getElementById('newCardDataInicio').value || null,
        data_entrega: document.getElementById('newCardDataEntrega').value || null,
        dados_personalizados: hasCustomFields ? dynamicFields : null
    };

    const btnCreate = document.querySelector('#createCardModal .btn-success');
    if (btnCreate) {
        btnCreate.disabled = true;
        btnCreate.innerHTML = '<span style="display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-radius: 50%; border-top-color: white; animation: spin 0.6s linear infinite; margin-right: 8px;"></span> Criando...';
    }

    try {
        // ✅ CORRIGIDO: Usar rota correta /api/tarefas
        const response = await fetchAPI('/api/tarefas', {
            method: 'POST',
            body: JSON.stringify(taskData)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.detail || errorData.message || 'Erro ao criar tarefa';
            throw new Error(errorMessage);
        }

        showToast('cardCreated', titulo);
        closeCreateCardModal();

        // Se criou campos extras (dev/coordenador), sincroniza template da área
        if (hasDynamicFieldDefinitions && isDevOrCoordinator() && currentAreaId) {
            try {
                await upsertAreaTemplateFromDynamicFields(dynamicFieldDefinitions);
            } catch (e) {
                console.warn('⚠️ Não foi possível sincronizar template após criação:', e);
                showToast({
                    icon: '⚠️',
                    type: 'warning',
                    title: 'Tarefa criada',
                    message: 'A tarefa foi criada, mas os novos campos não foram salvos no template da área.'
                });
            }
        }

        columns = await loadColumnsFromAPI();
        tasks = await loadTasksFromAPI();
        cleanupInconsistentTimers();
        renderBoard();

    } catch (error) {
        console.error('Erro ao criar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: error.message || 'Não foi possível criar a tarefa'
        });

        if (btnCreate) {
            btnCreate.disabled = false;
            btnCreate.innerHTML = '✅ Criar Tarefa';
        }
    }
}

async function deleteCard(tarefaId) {
    const task = tasks.find(t => t.id === tarefaId);
    const taskTitle = task ? task.title : 'esta tarefa';

    const confirmado = await confirmDeleteModal({
        titulo: '⚠️ Excluir Tarefa',
        mensagem:
            `Tem certeza que deseja excluir a tarefa <b>"${taskTitle}"</b>?<br><br>` +
            `Todos os dados relacionados (comentários, subtarefas, tempo registrado) serão <b>permanentemente perdidos</b>.`,
        dangerLabel: '🗑️ Excluir Tarefa',
        cancelLabel: 'Cancelar'
    });

    if (!confirmado) return;

    try {
        const response = await fetchAPI(`/api/tarefas/${tarefaId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error('Erro ao excluir tarefa');
        }

        const taskIndex = tasks.findIndex(t => t.id === tarefaId);
        if (taskIndex !== -1) {
            tasks.splice(taskIndex, 1);
        }

        saveTasks();

        showToast({
            icon: '🗑️',
            type: 'success',
            title: 'Tarefa excluída',
            message: `"${taskTitle}" foi removida com sucesso`
        });

        closeModal();
        renderBoard();

    } catch (error) {
        console.error('Erro ao excluir tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao excluir',
            message: 'Não foi possível excluir a tarefa'
        });
    }
}

async function duplicateTask() {
    if (!currentTask) return;

    try {
        const response = await fetchAPI(`/api/tarefas/${currentTask.id}/duplicar`, {
            method: 'POST'
        });

        if (!response.ok) {
            throw new Error('Erro ao duplicar tarefa');
        }

        showToast('cardDuplicated');
        closeModal();

        columns = await loadColumnsFromAPI();
        tasks = await loadTasksFromAPI();
        renderBoard();

    } catch (error) {
        console.error('Erro ao duplicar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível duplicar a tarefa'
        });
    }
}

async function finishTask() {
    if (!currentTask) return;

    if (currentTask.timer.running && currentTask.timer.activeUsers.some(u => u.id === currentUser.id)) {
        const confirmPause = confirm('Você possui um timer ativo nesta tarefa. Deseja pausá-lo antes de finalizar?');

        if (confirmPause) {
            await toggleTimer();
        } else {
            return;
        }
    }

    try {
        console.log('🏁 Finalizando tarefa:', currentTask.id);

        // ✅ Usar /mover para a coluna FINALIZADOS da área (dinâmica)
        // O backend não tem endpoint /finalizar, usa coluna para representar status
        const isFinalColumn = (col) => {
            if (!col) return false;
            const name = (col.name || col.titulo || '').toString().toLowerCase();
            return col.id === 10 ||
                name.includes('finalizado') ||
                name.includes('finalizada') ||
                name.includes('finalizados') ||
                name.includes('done') ||
                name.includes('conclu');
        };

        let finalColumn = Array.isArray(columns) ? columns.find(isFinalColumn) : null;
        if (!finalColumn && isOnlineMode) {
            try {
                const refreshed = await loadColumnsFromAPI();
                finalColumn = Array.isArray(refreshed) ? refreshed.find(isFinalColumn) : null;
            } catch (_) { }
        }

        if (!finalColumn) {
            showToast({
                icon: '⚠️',
                type: 'warning',
                title: 'Coluna final não encontrada',
                message: 'Não foi possível identificar a coluna de finalizados desta área.'
            });
            return;
        }

        const response = await fetchAPI(`/api/tarefas/${currentTask.id}/mover`, {
            method: 'POST',
            body: JSON.stringify({
                nova_coluna_id: finalColumn.id
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || 'Erro ao finalizar tarefa');
        }

        const elapsedSeconds = calculateCurrentTimerSeconds(currentTask);
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Tarefa Finalizada!',
            message: `Tempo total: ${formatTime(elapsedSeconds)}`
        });
        closeModal();

        columns = await loadColumnsFromAPI();
        tasks = await loadTasksFromAPI();
        renderBoard();

    } catch (error) {
        console.error('❌ Erro ao finalizar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível finalizar a tarefa'
        });
    }
}

function enableEdit() {
    isEditMode = true;
    const modalInfo = document.getElementById('modalInfo');
    if (!modalInfo) {
        console.error('Elemento modalInfo nao encontrado');
        return;
    }

    // ✅ Buscar template da forma correta
    const templateToUse = currentTask.template || currentTemplate || {};
    const campos = (templateToUse && templateToUse.campos) ? templateToUse.campos : [];

    console.log('🔧 Modo edição ativado:', {
        taskId: currentTask.id,
        template: templateToUse?.nome || 'Padrão',
        totalCampos: campos.length
    });

    // ========================================================================
    // CAMPOS BÁSICOS
    // ========================================================================
    const empresaRaw = currentTask.empresa_cliente || currentTask.empresaSolicitante || '';
    const empresaList = parseEmpresaList(empresaRaw);
    const createdAtRaw = normalizeDateValue(currentTask);
    const createdAtInputValue = toDateTimeLocalValue(createdAtRaw);

    let html = `
        <div class="info-item full">
            <label class="info-label">📝 Título *</label>
            <input type="text" 
                   class="info-input" 
                   id="editTitle" 
                   value="${escapeHtml(currentTask.title)}"
                   required>
        </div>
        
        <div class="info-item full">
            <label class="info-label">📄 Descrição</label>
            <textarea class="info-textarea" 
                      id="editDescription" 
                      rows="4"
                      placeholder="Descreva os detalhes da tarefa...">${escapeHtml(stripInternalAttachmentMetadataFromText(currentTask.description || currentTask.descricao || ''))}</textarea>
        </div>
        
        <div class="info-item full">
            <label class="info-label">🏢 Empresa(s)</label>
            <div>
                <div id="editEmpresaList"></div>
                <div style="display:flex; gap:8px; margin-top:8px;">
                    <select id="editEmpresaSelect" class="info-input"></select>
                    <button type="button" class="btn btn-secondary btn-small" onclick="addEmpresaItem('edit')">Adicionar</button>
                </div>
                <div style="font-size:12px; color: var(--text-secondary); margin-top:6px;">Selecione na lista e vá adicionando.</div>
            </div>
        </div>

        <div class="info-item">
            <label class="info-label">⚡ Prioridade</label>
            <select class="info-select" id="editPriority">
                <option value="baixa" ${currentTask.priority === 'baixa' ? 'selected' : ''}>🟢 Baixa</option>
                <option value="media" ${currentTask.priority === 'media' ? 'selected' : ''}>🟡 Média</option>
                <option value="alta" ${currentTask.priority === 'alta' ? 'selected' : ''}>🟠 Alta</option>
                <option value="urgente" ${currentTask.priority === 'urgente' ? 'selected' : ''}>🔴 Urgente</option>
            </select>
        </div>
    `;

    // ========================================================================
    // CAMPOS PERSONALIZADOS DO TEMPLATE
    // ========================================================================

    if (Array.isArray(campos) && campos.length > 0) {
        campos.forEach((campo, index) => {
            const key = campo.key;
            const label = campo.label || key;
            const type = campo.type || 'text';
            const icon = campo.icon || '🔹';
            const required = campo.required ? 'required' : '';
            const placeholder = campo.placeholder || '';

            // Buscar valor atual
            let currentValue = getTaskFieldValue(currentTask, key);
            if (currentValue === null || currentValue === undefined) {
                currentValue = currentTask[key] || '';
            }

            console.log(`  ${index + 1}. ${key}: "${currentValue}" (${type})`);

            const isFull = type === 'textarea' || campo.full;
            const fullClass = isFull ? 'full' : '';

            html += `<div class="info-item ${fullClass}">`;
            html += `<label class="info-label">${icon} ${escapeHtml(label)}${required ? ' *' : ''}</label>`;

            switch (type) {
                case 'textarea':
                    html += `<textarea class="info-textarea" id="edit_${key}" rows="3" placeholder="${escapeHtml(placeholder)}" ${required}>${escapeHtml(currentValue || '')}</textarea>`;
                    break;

                case 'select':
                    html += `<select class="info-select" id="edit_${key}" ${required}>`;
                    html += `<option value="">Selecione...</option>`;
                    if (campo.options && Array.isArray(campo.options)) {
                        campo.options.forEach(opt => {
                            const selected = String(currentValue) === String(opt) ? 'selected' : '';
                            html += `<option value="${escapeHtml(opt)}" ${selected}>${escapeHtml(opt)}</option>`;
                        });
                    }
                    html += `</select>`;
                    break;

                case 'date':
                    let dateValue = '';
                    if (currentValue) {
                        try {
                            const d = new Date(currentValue);
                            if (!isNaN(d.getTime())) {
                                dateValue = d.toISOString().split('T')[0];
                            }
                        } catch (e) { }
                    }
                    html += `<input type="date" class="info-input" id="edit_${key}" value="${dateValue}"${shouldAllowPastDateField(key) ? ' data-allow-past="1"' : ''} ${required}>`;
                    break;

                case 'currency':
                case 'number':
                    let numValue = currentValue || '';
                    if (typeof numValue === 'string') {
                        numValue = numValue.replace(/[^\d,.-]/g, '').replace(',', '.');
                    }
                    html += `<input type="number" class="info-input" id="edit_${key}" value="${escapeHtml(numValue)}" step="${type === 'currency' ? '0.01' : 'any'}" placeholder="${escapeHtml(placeholder)}" ${required}>`;
                    break;

                case 'tel':
                case 'phone':
                    html += `<input type="tel" class="info-input" id="edit_${key}" value="${escapeHtml(currentValue || '')}" placeholder="${escapeHtml(placeholder || '(11) 98765-4321')}" ${required}>`;
                    break;

                case 'email':
                    html += `<input type="email" class="info-input" id="edit_${key}" value="${escapeHtml(currentValue || '')}" placeholder="${escapeHtml(placeholder || 'email@exemplo.com')}" ${required}>`;
                    break;

                case 'url':
                    html += `<input type="url" class="info-input" id="edit_${key}" value="${escapeHtml(currentValue || '')}" placeholder="${escapeHtml(placeholder || 'https://exemplo.com')}" ${required}>`;
                    break;

                case 'checkbox':
                    const checked = currentValue === true || currentValue === 'true' || currentValue === 1 || currentValue === '1' ? 'checked' : '';
                    html += `<div style="display: flex; align-items: center; gap: 8px;"><input type="checkbox" id="edit_${key}" ${checked} style="width: 20px; height: 20px;"><span style="font-size: 13px;">${escapeHtml(placeholder || 'Marque se aplicável')}</span></div>`;
                    break;

                default:
                    html += `<input type="text" class="info-input" id="edit_${key}" value="${escapeHtml(currentValue || '')}" placeholder="${escapeHtml(placeholder)}" ${required}>`;
            }

            html += `</div>`;
        });
    }

    // Notas internas (admin)
    const isAdminOrCoord = currentUser && (
        currentUser.role === 'Administrador' ||
        currentUser.nivel_acesso === 'admin' ||
        currentUser.nivel_acesso === 'coordenador' ||
        currentUser.nivel_acesso === 'dev'
    );

    if (isAdminOrCoord) {
        const notaInterna = getTaskFieldValue(currentTask, 'nota_interna') || '';
        html += `
            <div class="info-item full">
                <label class="info-label">🗒️ Notas Internas <span style="font-size: 11px; opacity: 0.6;">(Admin)</span></label>
                <textarea class="info-textarea" id="edit_nota_interna" rows="4" placeholder="Notas internas..." style="background: #f8f9ff; border-left: 3px solid #6366f1;">${escapeHtml(notaInterna)}</textarea>
            </div>
        `;
    }

    // Info base
    html += `
        <div class="info-item">
            <label class="info-label">📅 Criado em</label>
            <input type="datetime-local" class="info-input" id="editCreatedAt" value="${createdAtInputValue}">
        </div>
        <div class="info-item" style="opacity: 0.6;">
            <span class="info-label">👤 Criado por</span>
            <span class="info-value">${escapeHtml(currentTask.createdBy)}</span>
        </div>
    `;

    modalInfo.innerHTML = html;
    setupEmailValidation(modalInfo);
    applyDateConstraints(modalInfo);
    renderEmpresaListToDom('editEmpresaList', empresaList);
    renderEmpresaSelectOptions('editEmpresaSelect');

    document.getElementById('editBtn').style.display = 'none';
    document.getElementById('saveBtn').style.display = 'inline-flex';

    // ✅ NOVO: Aplicar máscaras nos campos após renderização
    setTimeout(() => {
        aplicarMascarasNoCampos();
    }, 100);

    console.log('✅ Modo edição pronto com', campos.length, 'campos personalizados');
}

function cancelEdit() {
    isEditMode = false;
    document.getElementById('editBtn').style.display = 'inline-flex';
    document.getElementById('saveBtn').style.display = 'none';

    const modalInfo = document.getElementById('modalInfo');
    if (!modalInfo) {
        console.error('Elemento modalInfo nao encontrado');
        return;
    }
    const empresaRaw = currentTask.empresa_cliente || currentTask.empresaSolicitante || '';
    const empresaList = parseEmpresaList(empresaRaw);
    const empresaValue = empresaList.length ? renderEmpresaListHtml(empresaList) : '—';

    modalInfo.innerHTML = `
        <div class="info-item">
            <span class="info-label">📅 Criado em</span>
            <span class="info-value">${formatDate(currentTask.date)}</span>
        </div>
        <div class="info-item">
            <span class="info-label">👤 Criado por</span>
            <span class="info-value">${escapeHtml(currentTask.createdBy)}</span>
        </div>
        
        <div class="info-item">
            <span class="info-label">📧 E-mail</span>
            <span class="info-value">${escapeHtml(currentTask.emailSolicitante || '—')}</span>
        </div>
        <div class="info-item">
            <span class="info-label">🏢 Empresa</span>
            <span class="info-value">${empresaValue}</span>
        </div>
        <div class="info-item">
            <span class="info-label">⚡ Prioridade</span>
            <span class="info-value">${getPriorityLabel(currentTask.priority)}</span>
        </div>
        <div class="info-item full">
            <span class="info-label">📝 Descrição</span>
            <span class="info-value">${escapeHtml(stripInternalAttachmentMetadataFromText(currentTask.description || currentTask.descricao || '') || 'Sem descrição')}</span>
        </div>
    `;
}

async function saveEdit() {
    if (!currentTask) return;

    const newTitle = document.getElementById('editTitle')?.value.trim();
    const newDescription = document.getElementById('editDescription')?.value.trim();
    const newPriority = document.getElementById('editPriority')?.value;
    const newCreatedAtRaw = document.getElementById('editCreatedAt')?.value.trim() || '';
    const newCreatedAtIso = newCreatedAtRaw ? parseDateTimeLocalValue(newCreatedAtRaw) : null;
    const empresaList = getEmpresaListFromDom('editEmpresaList');
    const empresaStorage = formatEmpresaListForStorage(empresaList);

    if (!newTitle) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo obrigatório',
            message: 'O título não pode estar vazio'
        });
        return;
    }

    if (newCreatedAtRaw && !newCreatedAtIso) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Data inválida',
            message: 'Formato inválido para "Criado em"'
        });
        return;
    }

    const editContainer = document.getElementById('modalInfo');
    if (editContainer) {
        if (!validateEmailInputs(editContainer)) return;
        if (!validateDateInputs(editContainer)) return;
    }

    // ✅ Buscar template e campos
    const templateToUse = currentTask.template || currentTemplate || {};
    const campos = (templateToUse && templateToUse.campos) ? templateToUse.campos : [];

    console.log('💾 Salvando edição:', {
        taskId: currentTask.id,
        titulo: newTitle,
        totalCamposPersonalizados: campos.length
    });

    // ✅ Coletar TODOS os campos personalizados
    const dadosPersonalizados = {};

    campos.forEach((campo, index) => {
        const key = campo.key;
        const inputEl = document.getElementById(`edit_${key}`);

        if (inputEl) {
            let value = null;

            if (campo.type === 'checkbox') {
                value = inputEl.checked;
            } else if (campo.type === 'number' || campo.type === 'currency') {
                const numVal = inputEl.value.trim();
                if (!numVal) {
                    value = null;
                } else {
                    const parsed = parseFloat(String(numVal).replace(',', '.'));
                    value = Number.isFinite(parsed) ? parsed : null;
                }
            } else {
                value = inputEl.value.trim();
                if (campo.type === 'email') {
                    value = normalizeEmailValue(value);
                }
            }

            const hasValue = value !== null && value !== undefined && value !== '';
            dadosPersonalizados[key] = hasValue ? value : null;
            console.log(`  ${index + 1}. ${key} = "${value}"`);
        }
    });

    // Notas internas
    const notaInternaEl = document.getElementById('edit_nota_interna');
    if (notaInternaEl) {
        dadosPersonalizados['nota_interna'] = notaInternaEl.value.trim() || null;
    }

    // ✅ Atualizar tarefa local
    currentTask.title = newTitle;
    currentTask.description = newDescription;
    currentTask.priority = newPriority;
    currentTask.empresa_cliente = empresaStorage;
    currentTask.empresaSolicitante = empresaStorage;
    if (newCreatedAtIso) {
        currentTask.date = new Date(newCreatedAtIso);
        currentTask.criado_em = newCreatedAtIso;
        currentTask.created_at = newCreatedAtIso;
        currentTask.createdAt = newCreatedAtIso;
    }

    if (!currentTask.dados_personalizados) {
        currentTask.dados_personalizados = {};
    }
    Object.assign(currentTask.dados_personalizados, dadosPersonalizados);

    // ✅ Salvar no backend
    if (isOnlineMode) {
        try {
            // ✅ CORRIGIDO: Usar um único PUT com todos os campos
            // Backend suporta campos customizados via model_config = ConfigDict(extra='allow')
            const updatePayload = {
                titulo: newTitle,
                descricao: newDescription,
                prioridade: newPriority,
                empresa_cliente: empresaStorage,
                dados_personalizados: dadosPersonalizados,
                ...dadosPersonalizados  // Compatibilidade com backend legado
            };
            if (newCreatedAtIso) {
                updatePayload.criado_em = newCreatedAtIso;
                updatePayload.created_at = newCreatedAtIso;
            }

            const respBase = await fetchAPI(`/api/tarefas/${currentTask.id}`, {
                method: 'PUT',
                body: JSON.stringify(updatePayload)
            });

            if (!respBase.ok) {
                const err = await respBase.text();
                throw new Error(err || 'Erro ao salvar tarefa');
            }

            console.log('✅ Salvo no backend (base + campos customizados)');
        } catch (error) {
            console.error('❌ Erro ao salvar:', error);
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao salvar',
                message: error.message || 'Erro ao salvar no servidor'
            });
            return;
        }
    }

    saveTasks();
    isEditMode = false;

    document.getElementById('modalTitle').textContent = newTitle;
    document.getElementById('editBtn').style.display = 'inline-flex';
    document.getElementById('saveBtn').style.display = 'none';

    // ✅ CRÍTICO: Usar buildTaskInfoHTML para recarregar (mantém layout correto)
    const modalInfo = document.getElementById('modalInfo');
    if (!modalInfo) {
        console.error('Elemento modalInfo nao encontrado');
        return;
    }
    modalInfo.innerHTML = buildTaskInfoHTML(currentTask, templateToUse);

    renderBoard();
    showToast('cardUpdated');

    console.log('✅ Edição concluída');
}

// =============================================================================
// GERENCIAMENTO DE COLUNAS
// =============================================================================
function showCreateColumnModal() {
    const existingModal = document.getElementById('createColumnModal');
    if (existingModal) {
        existingModal.remove();
    }

    selectedColumnColor = '#6366f1';

    const modal = document.createElement('div');
    modal.className = 'modal-overlay show';
    modal.id = 'createColumnModal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal" style="max-width: 500px;" onclick="event.stopPropagation()">
            <div class="modal-header">
                <div class="modal-title-row">
                    <span class="modal-icon">➕</span>
                    <div class="modal-title-content">
                        <div class="modal-title">Criar Nova Coluna</div>
                        <div class="modal-subtitle">Defina o nome e a cor da coluna</div>
                    </div>
                    <button class="close-modal" onclick="closeCreateColumnModal()">✕</button>
                </div>
            </div>
            <div class="modal-body" style="padding: 24px;">
                <div class="modal-section">
                    <label class="info-label" style="display: block; margin-bottom: 8px; font-weight: 600;">📝 Nome da Coluna *</label>
                    <input type="text" id="newColumnTitle" class="add-member-input" 
                           placeholder="Ex: Em Desenvolvimento, Revisão, Aprovação..." 
                           style="width: 100%; margin-bottom: 24px;"
                           maxlength="100">
                    
                    <label class="info-label" style="display: block; margin-bottom: 12px; font-weight: 600;">🎨 Escolha a Cor</label>
                    <div id="colorGrid" style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-top: 8px;">
                        ${['#ef4444', '#f59e0b', '#eab308', '#84cc16', '#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#64748b', '#0ea5e9', '#f97316']
            .map(color => `<button type="button" class="color-option ${color === '#6366f1' ? 'selected' : ''}" data-color="${color}" style="background: ${color};"></button>`)
            .join('')}
                    </div>
                    <div style="margin-top: 16px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; display: flex; align-items: center; gap: 12px;">
                        <div id="previewColorBox" style="width: 40px; height: 40px; border-radius: 8px; background: #6366f1; box-shadow: 0 2px 8px rgba(0,0,0,0.15);"></div>
                        <div>
                            <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 2px;">Cor Selecionada</div>
                            <div id="selectedColorCode" style="font-size: 13px; font-weight: 600; color: var(--text-primary);">#6366f1</div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-success" onclick="createColumn()">
                    ✅ Criar Coluna
                </button>
                <button type="button" class="btn btn-secondary" onclick="closeCreateColumnModal()">
                    Cancelar
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelectorAll('.color-option').forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            selectColumnColor(this.dataset.color);
        });
    });

    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            closeCreateColumnModal();
        }
    });

    setTimeout(() => {
        document.getElementById('newColumnTitle')?.focus();
    }, 100);
}

function selectColumnColor(color) {
    selectedColumnColor = color;

    const modal = document.getElementById('createColumnModal') || document.getElementById('editColumnModal');
    if (modal) {
        modal.querySelectorAll('.color-option').forEach(btn => {
            btn.classList.remove('selected');
            if (btn.dataset.color === color) {
                btn.classList.add('selected');
            }
        });

        const preview = modal.querySelector('#previewColorBox') || modal.querySelector('#editPreviewColorBox');
        if (preview) {
            preview.style.background = color;
        }

        const colorCode = modal.querySelector('#selectedColorCode') || modal.querySelector('#editSelectedColorCode');
        if (colorCode) {
            colorCode.textContent = color;
        }
    }
}

function closeCreateColumnModal() {
    const modal = document.getElementById('createColumnModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
    }
}

async function createColumn() {
    const titleInput = document.getElementById('newColumnTitle');
    const titulo = titleInput?.value.trim();

    if (!titulo) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo obrigatório',
            message: 'Digite um nome para a coluna'
        });
        titleInput?.focus();
        return;
    }

    if (titulo.length < 3) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Nome muito curto',
            message: 'Use pelo menos 3 caracteres'
        });
        titleInput?.focus();
        return;
    }

    const btnCreate = document.querySelector('#createColumnModal .btn-success');
    if (btnCreate) {
        btnCreate.disabled = true;
        btnCreate.innerHTML = '<span style="display:inline-block;width:16px;height:16px;border-radius:50%;border:2px solid #fff;border-top-color:transparent;animation:spin 0.6s linear infinite;margin-right:8px;"></span> Criando...';
    }

    try {
        // Garantir que temos alguma área para associar
        const areaId =
            currentAreaId ||
            currentUser?.area_id ||
            null;

        if (!areaId) {
            throw new Error('Nenhuma área selecionada para criar a coluna.');
        }

        // 🔁 USAR fetchAPI para já incluir ?area_id=...
        const response = await fetchAPI('/api/colunas', {
            method: 'POST',
            body: JSON.stringify({
                titulo: titulo,
                cor: selectedColumnColor,
                area_id: areaId           // 👈 ESSENCIAL
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || 'Erro ao criar coluna');
        }

        showToast({
            icon: '✨',
            type: 'success',
            title: 'Coluna criada',
            message: `A coluna "${titulo}" foi criada com sucesso!`
        });

        // Limpar campo
        if (titleInput) titleInput.value = '';

        // Recarregar colunas da área atual
        await loadColumnsFromAPI();
        renderBoard();

        closeCreateColumnModal();

    } catch (error) {
        console.error('Erro ao criar coluna:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao criar coluna',
            message: error.message || 'Não foi possível criar a coluna'
        });
    } finally {
        if (btnCreate) {
            btnCreate.disabled = false;
            btnCreate.innerHTML = '✅ Criar Coluna';
        }
    }
}



function showEditColumnModal(colunaId, colunaTitulo, colunaCor) {
    const existingModal = document.getElementById('editColumnModal');
    if (existingModal) {
        existingModal.remove();
    }

    selectedColumnColor = colunaCor;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay show';
    modal.id = 'editColumnModal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal" style="max-width: 500px;" onclick="event.stopPropagation()">
            <div class="modal-header">
                <div class="modal-title-row">
                    <span class="modal-icon">✏️</span>
                    <div class="modal-title-content">
                        <div class="modal-title">Editar Coluna</div>
                        <div class="modal-subtitle">Altere o nome e a cor da coluna</div>
                    </div>
                    <button class="close-modal" onclick="closeEditColumnModal()">✕</button>
                </div>
            </div>
            <div class="modal-body" style="padding: 24px;">
                <div class="modal-section">
                    <label class="info-label" style="display: block; margin-bottom: 8px; font-weight: 600;">📝 Nome da Coluna *</label>
                    <input type="text" id="editColumnTitle" class="add-member-input" 
                           value="${escapeHtml(colunaTitulo)}"
                           style="width: 100%; margin-bottom: 24px;"
                           maxlength="100">
                    
                    <label class="info-label" style="display: block; margin-bottom: 12px; font-weight: 600;">🎨 Escolha a Cor</label>
                    <div id="editColorGrid" style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-top: 8px;">
                        ${['#ef4444', '#f59e0b', '#eab308', '#84cc16', '#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#64748b', '#0ea5e9', '#f97316']
            .map(color => `<button type="button" class="color-option ${color === colunaCor ? 'selected' : ''}" data-color="${color}" style="background: ${color};"></button>`)
            .join('')}
                    </div>
                    <div style="margin-top: 16px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px; display: flex; align-items: center; gap: 12px;">
                        <div id="editPreviewColorBox" style="width: 40px; height: 40px; border-radius: 8px; background: ${colunaCor}; box-shadow: 0 2px 8px rgba(0,0,0,0.15);"></div>
                        <div>
                            <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 2px;">Cor Selecionada</div>
                            <div id="editSelectedColorCode" style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${colunaCor}</div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-success" onclick="saveEditColumn(${colunaId})">
                    💾 Salvar Alterações
                </button>
                <button type="button" class="btn btn-secondary" onclick="closeEditColumnModal()">
                    Cancelar
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelectorAll('.color-option').forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            selectColumnColor(this.dataset.color);
        });
    });

    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            closeEditColumnModal();
        }
    });

    setTimeout(() => {
        document.getElementById('editColumnTitle')?.focus();
    }, 100);
}

function closeEditColumnModal() {
    const modal = document.getElementById('editColumnModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
    }
}

async function saveEditColumn(colunaId) {
    const titleInput = document.getElementById('editColumnTitle');
    const titulo = titleInput?.value.trim();

    if (!titulo) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo obrigatório',
            message: 'Digite um nome para a coluna'
        });
        titleInput?.focus();
        return;
    }

    const btnSave = document.querySelector('#editColumnModal .btn-success');
    if (btnSave) {
        btnSave.disabled = true;
        btnSave.innerHTML = '<span style="display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-radius: 50%; border-top-color: white; animation: spin 0.6s linear infinite; margin-right: 8px;"></span> Salvando...';
    }

    try {
        const response = await fetchAPI(`/api/colunas/${colunaId}`, {
            method: 'PUT',
            body: JSON.stringify({
                titulo: titulo,
                cor: selectedColumnColor
            })
        });

        if (!response.ok) {
            throw new Error('Erro ao editar coluna');
        }

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Coluna atualizada!',
            message: `"${titulo}" foi modificada com sucesso`
        });

        closeEditColumnModal();

        columns = await loadColumnsFromAPI();
        tasks = await loadTasksFromAPI();
        renderBoard();

    } catch (error) {
        console.error('Erro ao editar coluna:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao editar coluna',
            message: 'Não foi possível editar a coluna'
        });

        if (btnSave) {
            btnSave.disabled = false;
            btnSave.innerHTML = '💾 Salvar Alterações';
        }
    }
}

function confirmDeleteModal({ titulo, mensagem, dangerLabel = 'Excluir', cancelLabel = 'Cancelar' }) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'confirm-overlay';
        overlay.innerHTML = `
            <div class="confirm-box" role="dialog" aria-modal="true">
                <div class="confirm-icon">⚠️</div>
                <h2 class="confirm-title">${titulo}</h2>
                <p class="confirm-text">${mensagem}</p>
                <p class="confirm-warning">Esta ação não pode ser desfeita.</p>
                <div class="confirm-actions">
                    <button class="btn-cancel" type="button">${cancelLabel}</button>
                    <button class="btn-confirm" type="button">${dangerLabel}</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('show'));

        const onKey = (e) => { if (e.key === 'Escape') close(false); };
        document.addEventListener('keydown', onKey);

        const close = (val) => {
            overlay.classList.remove('show');
            document.removeEventListener('keydown', onKey);
            setTimeout(() => { overlay.remove(); resolve(val); }, 200);
        };

        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
        overlay.querySelector('.btn-cancel').onclick = () => close(false);
        overlay.querySelector('.btn-confirm').onclick = () => close(true);
    });
}

async function deleteColumn(colunaId, colunaTitulo) {
    const tasksInColumn = tasks.filter(t => t.status === colunaId);
    const taskCount = tasksInColumn.length;

    const confirmado = await confirmDeleteModal({
        titulo: '⚠️ Excluir Coluna',
        mensagem:
            `Tem certeza que deseja excluir a coluna <b>"${colunaTitulo}"</b>?<br><br>` +
            (taskCount > 0
                ? `A coluna contém <b>${taskCount} tarefa${taskCount > 1 ? 's' : ''}</b> que ${taskCount > 1 ? 'serão' : 'será'} <b>permanentemente excluída${taskCount > 1 ? 's' : ''}</b> junto com todos os seus dados.`
                : `A coluna está vazia e será removida permanentemente.`),
        dangerLabel: '🗑️ Excluir Coluna',
        cancelLabel: 'Cancelar'
    });

    if (!confirmado) return;

    try {
        const response = await fetchAPI(`/api/colunas/${colunaId}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Erro ao excluir coluna');

        tasks = tasks.filter(t => t.status !== colunaId);
        saveTasks();

        showToast({
            icon: '🗑️',
            type: 'success',
            title: 'Coluna excluída',
            message: `"${colunaTitulo}" foi removida com sucesso`
        });

        columns = await loadColumnsFromAPI();
        tasks = await loadTasksFromAPI();
        renderBoard();
    } catch (error) {
        console.error('Erro ao excluir coluna:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao excluir',
            message: 'Não foi possível excluir a coluna'
        });
    }
}

function toggleColumnMenu(columnId) {
    const menu = document.getElementById(`menu-${columnId}`);
    const allMenus = document.querySelectorAll('.column-menu-dropdown');

    allMenus.forEach(m => {
        if (m !== menu) m.style.display = 'none';
    });

    menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}

function showConfirmModal(options) {
    return new Promise((resolve) => {
        const {
            title = 'Confirmação',
            message = 'Tem certeza?',
            confirmText = 'Confirmar',
            cancelText = 'Cancelar',
            icon = '❓',
            type = 'warning'
        } = options;

        const existingModal = document.getElementById('customConfirmModal');
        if (existingModal) existingModal.remove();

        const typeColors = {
            warning: { bg: '#f59e0b', hover: '#d97706' },
            danger: { bg: '#ef4444', hover: '#dc2626' },
            info: { bg: '#3b82f6', hover: '#2563eb' },
            success: { bg: '#10b981', hover: '#059669' }
        };

        const colors = typeColors[type] || typeColors.warning;

        const modalOverlay = document.createElement('div');
        modalOverlay.id = 'customConfirmModal';
        modalOverlay.className = 'custom-confirm-overlay';
        modalOverlay.innerHTML = `
            <div class="custom-confirm-modal">
                <div class="custom-confirm-header" style="background: ${colors.bg};">
                    <span class="custom-confirm-icon">${icon}</span>
                    <h3 class="custom-confirm-title">${title}</h3>
                </div>
                <div class="custom-confirm-body">
                    <p class="custom-confirm-message">${message}</p>
                </div>
                <div class="custom-confirm-footer">
                    <button class="custom-confirm-btn custom-confirm-cancel" id="confirmCancelBtn">
                        ${cancelText}
                    </button>
                    <button class="custom-confirm-btn custom-confirm-ok" id="confirmOkBtn" style="background: ${colors.bg};" data-hover="${colors.hover}">
                        ${confirmText}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modalOverlay);
        setTimeout(() => modalOverlay.classList.add('show'), 10);

        const okBtn = document.getElementById('confirmOkBtn');
        const cancelBtn = document.getElementById('confirmCancelBtn');

        const closeModal = (result) => {
            modalOverlay.classList.remove('show');
            setTimeout(() => modalOverlay.remove(), 300);
            resolve(result);
        };

        okBtn.addEventListener('click', () => closeModal(true));
        cancelBtn.addEventListener('click', () => closeModal(false));
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeModal(false);
        });

        okBtn.addEventListener('mouseenter', function () {
            this.style.background = this.dataset.hover;
        });
        okBtn.addEventListener('mouseleave', function () {
            this.style.background = colors.bg;
        });

        const escHandler = (e) => {
            if (e.key === 'Escape') {
                closeModal(false);
                document.removeEventListener('keydown', escHandler);
            }
        };
        document.addEventListener('keydown', escHandler);
    });
}

// =============================================================================
// INDICADOR DE TIMERS ATIVOS
// =============================================================================
function normalizeTimerTimestampMs(value) {
    let ts = Number(value);
    if (!Number.isFinite(ts) && typeof value === 'string') {
        const parsed = Date.parse(value);
        if (Number.isFinite(parsed)) ts = parsed;
    }

    if (!Number.isFinite(ts) || ts <= 0) return null;
    if (ts < 1e12) ts *= 1000;
    return ts;
}

function getLocalActiveUserLiveSeconds(taskId, userId, nowMs = Date.now()) {
    if (taskId == null || userId == null) return null;

    const task = tasks.find(t => String(t.id) === String(taskId));
    if (!task || !task.timer || !Array.isArray(task.timer.activeUsers)) return null;

    const localUser = task.timer.activeUsers.find(u => u && String(u.id) === String(userId));
    if (!localUser) return null;
    if (wasTimerRecentlyPaused(task.id, localUser.id)) return null;

    const startedAt = normalizeTimerTimestampMs(localUser.startedAt);
    if (!startedAt) return null;

    const baseSeconds = Number(localUser.baseSeconds || 0) || 0;
    return baseSeconds + safeDiffSeconds(startedAt, nowMs);
}

function resolveLiveTimerSeconds(timer, nowMs = Date.now()) {
    if (!timer) return 0;

    const taskId = timer.tarefa_id ?? timer.taskId ?? timer.task_id ?? null;
    const userId = timer.usuario_id ?? timer.userId ?? timer.user_id ?? null;

    const localSeconds = getLocalActiveUserLiveSeconds(taskId, userId, nowMs);
    if (Number.isFinite(localSeconds)) return Math.max(0, Math.floor(localSeconds));

    const backendSeconds =
        Number(
            timer.duracao_segundos ??
            timer.duracao ??
            timer.duration ??
            timer.duracao_exibicao_segundos ??
            0
        ) || 0;

    const snapshotAt = normalizeTimerTimestampMs(
        timer._snapshotAt ?? timer.snapshotAt ?? timer.snapshot_at ?? timer.fetchedAt ?? timer.fetched_at
    );
    if (snapshotAt) {
        return Math.max(0, backendSeconds + safeDiffSeconds(snapshotAt, nowMs));
    }

    const startedAt = normalizeTimerTimestampMs(
        timer.inicio ?? timer.startedAt ?? timer.started_at ?? timer.start_at
    );
    if (startedAt) {
        return Math.max(backendSeconds, safeDiffSeconds(startedAt, nowMs));
    }

    return Math.max(0, Math.floor(backendSeconds));
}

function getLiveIndicatorTimers(activeTimers) {
    if (!Array.isArray(activeTimers)) return [];

    const nowMs = Date.now();
    return activeTimers.map(timer => ({
        ...timer,
        duracao_exibicao_segundos: resolveLiveTimerSeconds(timer, nowMs)
    }));
}

function updateTimerPanelLiveDurations(activeTimers = null) {
    if (!isPanelOpen) return;

    const sourceTimers = Array.isArray(activeTimers)
        ? activeTimers
        : (Array.isArray(timerPanelLiveTimers) && timerPanelLiveTimers.length > 0
            ? timerPanelLiveTimers
            : (Array.isArray(cachedIndicatorTimers) ? cachedIndicatorTimers : []));

    if (!Array.isArray(sourceTimers) || sourceTimers.length === 0) return;

    const liveTimers = getLiveIndicatorTimers(sourceTimers);

    liveTimers.forEach(timer => {
        const timerId = timer.id || timer.tempo_execucao_id || timer.taskId || null;
        if (!timerId) return;

        const durationEl = document.getElementById(`timer-panel-duration-${timerId}`);
        if (durationEl) {
            durationEl.textContent = formatarSegundosAmigavel(Number(timer.duracao_exibicao_segundos || 0) || 0);
        }
    });
}

function startTimerPanelRealtimeUpdates() {
    if (timerPanelRealtimeInterval) return;

    timerPanelRealtimeInterval = setInterval(() => {
        if (!isPanelOpen) {
            stopTimerPanelRealtimeUpdates();
            return;
        }
        updateTimerPanelLiveDurations();
    }, 1000);
}

function stopTimerPanelRealtimeUpdates() {
    if (timerPanelRealtimeInterval) {
        clearInterval(timerPanelRealtimeInterval);
        timerPanelRealtimeInterval = null;
    }
}

function initTimerIndicator() {
    if (!document.getElementById('timerIndicator')) {
        createTimerIndicatorElement();
    }

    if (timerIndicatorInterval) {
        clearInterval(timerIndicatorInterval);
    }

    timerIndicatorInterval = setInterval(() => {
        updateTimerIndicator();
    }, 3000);

    updateTimerIndicator();
}

function createTimerIndicatorElement() {
    const indicatorHTML = `
        <div id="timerIndicator" class="timer-indicator">
            <div class="timer-indicator-button" onclick="toggleTimerPanel()">
                <div class="timer-indicator-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <span class="timer-pulse-ring"></span>
                </div>
                  <div class="timer-indicator-content">
                      <span class="timer-indicator-count" id="timerCount">0</span>
                      <span class="timer-indicator-label">Timer(s) Ativo(s)</span>
                      <span class="timer-indicator-users" id="timerUsersCount">0 funcionários</span>
                  </div>
                <div class="timer-indicator-arrow">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </div>
            </div>
            
            <div class="timer-panel" id="timerPanel">
                <div class="timer-panel-header">
                    <div class="timer-panel-title">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        <span>Timers Ativos no Sistema</span>
                    </div>
                    <button class="timer-panel-close" onclick="toggleTimerPanel()">✕</button>
                </div>
                
                <div class="timer-panel-alert">
                    <div class="alert-icon">⚠️</div>
                    <div class="alert-content">
                        <strong>Atenção!</strong> Não esqueça de pausar seus timers antes de sair.
                    </div>
                </div>
                
                <div class="timer-panel-body" id="timerPanelBody">
                </div>
                
                <div class="timer-panel-footer">
                    <button class="btn btn-warning btn-small" onclick="pauseAllTimers()">
                        ⏸️ Pausar Todos os Timers
                    </button>
                </div>
            </div>
        </div>
    `;

    const headerLeft = document.querySelector('.header-left');
    if (headerLeft) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = indicatorHTML;
        headerLeft.appendChild(tempDiv.firstElementChild);
    }
}

async function fetchTimersAtivos(areaId) {
    let response = null;
    if (areaId) {
        response = await fetchAPI(`/api/timers/ativos?area_id=${areaId}`, {
            method: 'GET'
        });
        if (response.ok) return response;
        if (response.status !== 404) {
            // ⚠️ fallback: tentar sem area_id (backend pode resolver por permissão)
            const fallback = await fetchAPI('/api/timers/ativos', { method: 'GET' });
            if (fallback && (fallback.ok || fallback.status !== 404)) return fallback;
            if (fallback && fallback.status === 404) {
                return fetchAPI(`/api/timers/sincronizar?area_id=${areaId}`, { method: 'GET' });
            }
            return fallback || response;
        }
    }

    response = await fetchAPI('/api/timers/ativos', {
        method: 'GET'
    });
    if (!areaId || response.status !== 404) return response;

    return fetchAPI(`/api/timers/sincronizar?area_id=${areaId}`, {
        method: 'GET'
    });
}

async function updateTimerIndicator(options = {}) {
    const forceRefresh = Boolean(options && typeof options === 'object' && options.force === true);

    if (timerIndicatorRequestInFlight && !forceRefresh) {
        return;
    }

    let activeTimers = Array.isArray(cachedIndicatorTimers) ? cachedIndicatorTimers : [];
    const now = Date.now();
    const shouldFetch = forceRefresh ||
        !Array.isArray(cachedIndicatorTimers) ||
        (now - lastTimerIndicatorFetchAt) >= TIMER_INDICATOR_FETCH_THROTTLE;

    if (shouldFetch) {
        timerIndicatorRequestInFlight = true;
        try {
            const scopeAreaId = shouldLimitTimersToArea() ? getTimerScopeAreaId() : null;
            const response = await fetchTimersAtivos(scopeAreaId);

            if (response.ok) {
                const data = await response.json();
                let timers = Array.isArray(data.timers) ? data.timers : [];
                const snapshotAt = Date.now();

                if (scopeAreaId) {
                    timers = timers.filter(t => String(t.area_id) === String(scopeAreaId));
                }

                // ✅ Mapear TODOS os campos necessários do backend
                activeTimers = timers.map(t => ({
                    id: t.id,
                    tarefa_id: t.tarefa_id,
                    taskId: t.tarefa_id,
                    usuario_id: t.usuario_id,
                    userId: t.usuario_id,
                    usuario_nome: t.usuario_nome || `Usuário ${t.usuario_id}`,
                    userName: t.usuario_nome || `Usuário ${t.usuario_id}`,
                    area_id: t.area_id || scopeAreaId || currentAreaId,
                    areaId: t.area_id || scopeAreaId || currentAreaId,
                    inicio: t.inicio,
                    duracao_segundos: t.duracao_segundos || 0,
                    duracao: t.duracao_segundos || 0,
                    _snapshotAt: snapshotAt
                }));
                cachedIndicatorTimers = activeTimers;
                lastTimerIndicatorFetchAt = snapshotAt;
            }
        } catch (e) {
            console.warn('⚠️ Erro ao buscar timers do backend:', e);
            activeTimers = Array.isArray(cachedIndicatorTimers) ? cachedIndicatorTimers : [];
        } finally {
            timerIndicatorRequestInFlight = false;
        }
    }

    const count = activeTimers.length;
    const activeUserIds = new Set();
    activeTimers.forEach(t => {
        const uid = t.userId ?? t.usuario_id ?? t.usuarioId;
        if (uid !== null && uid !== undefined && uid !== '') {
            activeUserIds.add(String(uid));
        }
    });
    const usersCount = activeUserIds.size;

    const indicator = document.getElementById('timerIndicator');
    const countElement = document.getElementById('timerCount');
    const usersElement = document.getElementById('timerUsersCount');

    if (!indicator || !countElement) return;

    countElement.textContent = count;
    if (usersElement) {
        usersElement.textContent = usersCount === 1 ? '1 funcionário' : `${usersCount} funcionários`;
    }

    if (count > 0) {
        indicator.classList.add('has-active-timers');

        // ✅ CRÍTICO: Atualizar painel SE estiver aberto
        if (isPanelOpen) {
            updateTimerPanel(getLiveIndicatorTimers(activeTimers));
            updateTimerPanelLiveDurations(activeTimers);
            startTimerPanelRealtimeUpdates();
        }
    } else {
        indicator.classList.remove('has-active-timers');
        if (isPanelOpen) {
            updateTimerPanel([]);
        }
        stopTimerPanelRealtimeUpdates();
        // ✅ NÃO fechar painel automaticamente - usuário decide quando fechar
    }

    if (!baseTitle) {
        baseTitle = document.title;
    }

    if (count > 0) {
        document.title = `(${count}) ${baseTitle}`;
    } else {
        document.title = baseTitle;
    }
}

function debugTimerState(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
        console.error(`❌ Tarefa ${taskId} não encontrada`);
        return;
    }

    console.log(`🔍 DEBUG TIMER - Tarefa ${taskId}:`);
    console.log(`   timer.running: ${task.timer?.running}`);
    console.log(`   timer.elapsedMs: ${task.timer?.elapsedMs}ms (${Math.floor((task.timer?.elapsedMs || 0) / 1000)}s)`);
    console.log(`   timer.startedAt: ${task.timer?.startedAt ? new Date(task.timer.startedAt).toLocaleTimeString() : 'null'}`);
    console.log(`   timer.activeUsers: ${task.timer?.activeUsers?.length || 0}`);

    if (task.timer?.activeUsers && task.timer.activeUsers.length > 0) {
        task.timer.activeUsers.forEach(user => {
            const elapsed = safeDiffSeconds(user.startedAt);
            console.log(`   - ${user.name}: ${elapsed}s (desde ${new Date(user.startedAt).toLocaleTimeString()})`);
        });
    }

    let totalSeconds = calculateCurrentTimerSeconds(task);

    // If the user left and returned to the tab quickly, clamp the displayed value
    // until the next real second boundary to avoid an apparent 'jump' in the UI.
    if (task.__visibilityClampUntil) {
        if (Date.now() < task.__visibilityClampUntil) {
            if (typeof task.__visibilityClampSeconds === 'number') {
                totalSeconds = task.__visibilityClampSeconds;
            }
        } else {
            delete task.__visibilityClampUntil;
            delete task.__visibilityClampSeconds;
        }
    }
    console.log(`   ⏱️ TOTAL CALCULADO: ${totalSeconds}s (${formatTime(totalSeconds)})`);

    // Verificar se o intervalo está rodando
    console.log(`   🔄 Intervalo ativo: ${!!timerIntervals[taskId]}`);

    return {
        task,
        totalSeconds,
        formatted: formatTime(totalSeconds)
    };
}

function getActiveTimers() {
    const activeTimers = [];

    tasks.forEach(task => {
        if (!task.timer) {
            return;
        }

        if (!task.timer.running) {
            return;
        }

        if (!task.timer.activeUsers || task.timer.activeUsers.length === 0) {
            console.warn(`⚠️ Tarefa ${task.id} marcada como running mas sem activeUsers. Corrigindo...`);
            task.timer.running = false;
            task.timer.startedAt = null;
            const taskIndex = tasks.findIndex(t => t.id === task.id);
            if (taskIndex !== -1) {
                tasks[taskIndex] = task;
            }
            saveTasks();
            return;
        }

        let totalSeconds = calculateCurrentTimerSeconds(task);

        // If the user left and returned to the tab quickly, clamp the displayed value
        // until the next real second boundary to avoid an apparent 'jump' in the UI.
        if (task.__visibilityClampUntil) {
            if (Date.now() < task.__visibilityClampUntil) {
                if (typeof task.__visibilityClampSeconds === 'number') {
                    totalSeconds = task.__visibilityClampSeconds;
                }
            } else {
                delete task.__visibilityClampUntil;
                delete task.__visibilityClampSeconds;
            }
        }
        const column = columns.find(c => c.id === task.status);
        const taskAreaId = task.area_id || task.areaId || currentAreaId || null;

        task.timer.activeUsers.forEach(user => {
            const userStartTime = user.startedAt ? Math.floor((Date.now() - user.startedAt) / 1000) : 0;

            activeTimers.push({
                taskId: task.id,
                taskTitle: task.title,
                columnName: column ? column.name : 'Desconhecida',
                columnColor: column ? column.color : '#6366f1',
                userName: user.name,
                userId: user.id,
                totalSeconds: totalSeconds,
                sessionSeconds: userStartTime,
                priority: task.priority,
                area_id: taskAreaId,
                areaId: taskAreaId
            });
        });
    });

    return activeTimers;
}

function toggleTimerPanel() {
    const panel = document.getElementById('timerPanel');
    const indicator = document.getElementById('timerIndicator');

    if (!panel || !indicator) return;

    isPanelOpen = !isPanelOpen;

    if (isPanelOpen) {
        panel.classList.add('open');
        indicator.classList.add('panel-open');
        refreshTimerPanel();
        startTimerPanelRealtimeUpdates();
    } else {
        panel.classList.remove('open');
        indicator.classList.remove('panel-open');
        stopTimerPanelRealtimeUpdates();
    }
}

function updateTimerPanel(activeTimers) {
    const panelBody = document.getElementById('timerPanelBody');
    if (!panelBody) return;
    timerPanelLiveTimers = Array.isArray(activeTimers) ? activeTimers.slice() : [];

    if (activeTimers.length === 0) {
        timerPanelLiveTimers = [];
        panelBody.innerHTML = `
              <div class="timer-panel-empty">
                  <div class="empty-icon">⏱️</div>
                  <div class="empty-text">Nenhum timer ativo no momento</div>
            </div>
        `;
        stopTimerPanelRealtimeUpdates();
        return;
    }

    // Mostrar cada timer em uma linha separada
    const uniqueUserIds = new Set();
    activeTimers.forEach(t => {
        const uid = t.userId ?? t.usuario_id ?? t.usuarioId;
        if (uid !== null && uid !== undefined && uid !== '') {
            uniqueUserIds.add(String(uid));
        }
    });
    const usersCount = uniqueUserIds.size;
    const usersLabel = usersCount === 1 ? '1 funcionário trabalhando' : `${usersCount} funcionários trabalhando`;

    let html = `<div class="timer-panel-summary">👥 ${usersLabel}</div>`;
    html += '<div style="display: flex; flex-direction: column; gap: 8px;">';

    activeTimers.forEach(timer => {
        if (!timer) return;

        // ✅ Extrair campos com fallbacks
        const tempoExecucaoId = timer.id || timer.tempo_execucao_id || null;
        const timerId = tempoExecucaoId || timer.taskId || 0;
        const tarefaId = timer.tarefa_id || timer.taskId || 0;
        const usuarioId = timer.usuario_id || timer.userId || 0;
        const usuarioNome = timer.usuario_nome || timer.userName || `Usuário ${usuarioId}`;
        const areaId = timer.area_id || timer.areaId || null;
        const areaLabel = areaId ? `Área ${areaId}` : 'Área N/A';
        const canManage = tempoExecucaoId && canManageTimerForUser(usuarioId, areaId);

        if (!timerId) return;

        // ✅ USAR duracao_segundos do backend (já calculado corretamente)
        let tempoDecorridoSeg = 0;
        if (timer.duracao_exibicao_segundos !== undefined && timer.duracao_exibicao_segundos !== null) {
            tempoDecorridoSeg = timer.duracao_exibicao_segundos;
        } else if (timer.duracao_segundos !== undefined && timer.duracao_segundos !== null) {
            tempoDecorridoSeg = timer.duracao_segundos;
        } else if (timer.duracao !== undefined && timer.duracao !== null) {
            tempoDecorridoSeg = timer.duracao;
        } else if (timer.duration !== undefined && timer.duration !== null) {
            tempoDecorridoSeg = timer.duration;
        }

        // ✅ Formatar tempo
        const tempoFormatado = formatarSegundosAmigavel(tempoDecorridoSeg);

        // ✅ Extrair hora de início
        let horaInicio = 'N/A';
        if (timer.inicio) {
            try {
                const inicioDate = new Date(timer.inicio);
                if (!isNaN(inicioDate.getTime())) {
                    horaInicio = inicioDate.toLocaleTimeString('pt-BR');
                }
            } catch (e) {
                horaInicio = 'N/A';
            }
        }

        html += `
            <div class="timer-item-line" data-timer-id="${timerId}" style="padding: 10px; border: 1px solid #ddd; border-radius: 6px; background: #f9f9f9; display: flex; justify-content: space-between; align-items: center;">
                <div style="flex: 1;">
                    <div style="font-weight: bold; margin-bottom: 4px; font-size: 14px;">⏱️ Tarefa #${tarefaId}</div>
                    <div style="font-size: 13px; color: #555; margin-bottom: 2px;">👤 Usuário: ${usuarioNome}</div>
                    <div style="font-size: 13px; color: #555; margin-bottom: 2px;">⏳ Tempo Ativo: <strong id="timer-panel-duration-${timerId}" style="color: #2196F3;">${tempoFormatado}</strong></div>
                    <div style="font-size: 12px; color: #999;">🕐 ${horaInicio} | 📍 ${areaLabel}</div>
                </div>
                ${canManage
                ? `<button class="btn btn-warning btn-small" onclick="event.stopPropagation(); pauseTimerFromPanel(${tempoExecucaoId}, ${tarefaId}, ${usuarioId}, ${JSON.stringify(areaId)})" style="margin-left: 10px; white-space: nowrap; padding: 6px 10px; font-size: 12px;">
                                ⏹️ Encerrar
                           </button>`
                : `<button class="btn btn-secondary btn-small" disabled title="Sem permissão" style="margin-left: 10px; white-space: nowrap; padding: 6px 10px; font-size: 12px; opacity: 0.6; cursor: not-allowed;">
                                🔒 Sem permissão
                           </button>`
            }
            </div>
        `;
    });

    html += '</div>';
    panelBody.innerHTML = html;

    if (isPanelOpen) {
        startTimerPanelRealtimeUpdates();
    }
}

async function pauseTimerFromIndicator(taskId) {
    // ========================================
    // VALIDAÇÕES INICIAIS
    // ========================================

    if (!taskId) {
        console.error('❌ [PAUSE] taskId não fornecido');
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'ID da tarefa inválido'
        });
        return;
    }

    console.log(`⏸️ [PAUSE] Iniciando pausa do timer da tarefa ${taskId}...`);

    try {
        // ========================================
        // 1️⃣ ENVIAR REQUISIÇÃO PARA O BACKEND
        // ========================================

        console.log('📡 [PAUSE] Enviando requisição ao backend...');

        // ✅ CORRIGIDO: Obter tempo_execucao_id correto
        const scopeAreaId = getTimerScopeAreaId();
        const timersResp = await fetchAPI(
            scopeAreaId ? `/api/timers/ativos?area_id=${scopeAreaId}` : '/api/timers/ativos',
            { method: 'GET' }
        );

        if (!timersResp.ok) {
            throw new Error('Erro ao obter timers ativos');
        }

        const timersData = await timersResp.json();
        const meuTimer = timersData.timers?.find(t =>
            t.tarefa_id === taskId && t.usuario_id === currentUser.id
        );

        if (!meuTimer) {
            throw new Error('Timer não encontrado');
        }

        const response = await fetchAPI('/api/timers/pausar', {
            method: 'POST',
            body: JSON.stringify({
                tempo_execucao_id: meuTimer.id
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Erro ao pausar timer no servidor');
        }

        const data = await response.json();
        console.log('✅ [PAUSE] Resposta do backend:', data);

        // ✅ Backend é a fonte de verdade: sincronizar e sair sem mexer em dados locais
        if (isOnlineMode && typeof syncTimersFromBackend === 'function') {
            await syncTimersFromBackend();
        }
        if (typeof renderBoard === 'function') {
            renderBoard();
        }
        if (typeof updateTimerIndicator === 'function') {
            updateTimerIndicator();
        }

        const duracaoFormatada = formatarSegundosAmigavel(data.duracao_segundos || 0);
        showToast({
            icon: '⏸️',
            type: 'success',
            title: 'Timer pausado',
            message: `Tempo registrado: ${duracaoFormatada}`
        });

        console.log(`✅ [PAUSE] Timer pausado com sucesso! Duração total: ${data.duracao_segundos}s`);
        return;

    } catch (error) {
        console.error('❌ [PAUSE] Erro ao pausar timer:', error);
        console.error('Stack trace:', error.stack);

        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao pausar timer',
            message: error.message || 'Não foi possível pausar o timer. Tente novamente.'
        });
    }
}

// =============================================================
// FUNÇÃO AUXILIAR: Formatar segundos para exibição amigável
// =============================================================

function formatarSegundosAmigavel(segundos) {
    if (!segundos || segundos < 0) return '0s';

    const h = Math.floor(segundos / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = Math.floor(segundos % 60);

    const partes = [];

    if (h > 0) partes.push(`${h}h`);
    if (m > 0) partes.push(`${m}m`);
    if (s > 0 || partes.length === 0) partes.push(`${s}s`);

    return partes.join(' ');
}

function openTaskFromTimer(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        if (isPanelOpen) {
            toggleTimerPanel();
        }

        openModal(task);
    }
}

async function pauseAllTimers() {
    let timers = [];
    try {
        const scopeAreaId = shouldLimitTimersToArea() ? getTimerScopeAreaId() : null;
        const response = await fetchTimersAtivos(scopeAreaId);
        if (!response.ok) {
            throw new Error('Erro ao buscar timers ativos');
        }
        const data = await response.json();
        timers = Array.isArray(data.timers) ? data.timers : [];
        if (scopeAreaId) {
            timers = timers.filter(t => String(t.area_id) === String(scopeAreaId));
        }
    } catch (error) {
        console.warn('⚠️ Erro ao buscar timers ativos:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao buscar timers',
            message: 'Não foi possível consultar o backend'
        });
        return;
    }

    if (timers.length === 0) {
        showToast({
            icon: 'ℹ️',
            type: 'info',
            title: 'Nenhum timer ativo',
            message: 'Não há timers para pausar'
        });
        return;
    }

    const normalizedTimers = timers.map(t => ({
        id: t.id || t.tempo_execucao_id || null,
        tarefa_id: t.tarefa_id || t.taskId || null,
        usuario_id: t.usuario_id || t.userId || null,
        area_id: t.area_id || t.areaId || null
    }));

    const allowedTimers = normalizedTimers.filter(t =>
        t.id && canManageTimerForUser(t.usuario_id, t.area_id)
    );

    if (allowedTimers.length === 0) {
        const level = getTimerAccessLevel();
        let message = 'Você não possui timers permitidos para pausar';
        if (level === 'user') {
            message = 'Você não possui timers ativos no momento';
        } else if (level === 'admin' || level === 'coordinator') {
            message = 'Não há timers ativos na sua área';
        } else if (level === 'dev') {
            message = 'Não há timers ativos no sistema';
        }
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Sem timers',
            message
        });
        return;
    }

    const level = getTimerAccessLevel();
    const scopeText =
        level === 'dev'
            ? 'todos os timers ativos do sistema'
            : (level === 'admin' || level === 'coordinator')
                ? 'todos os timers ativos da sua área'
                : 'todos os seus timers ativos';

    const confirmado = await confirmDeleteModal({
        titulo: '⏸️ Pausar Timers',
        mensagem: `Tem certeza que deseja pausar <b>${allowedTimers.length} timer(s)</b> (${scopeText})?<br><br>Esta ação irá encerrar esses timers ativos.`,
        dangerLabel: '⏸️ Pausar Todos',
        cancelLabel: 'Cancelar'
    });

    if (!confirmado) return;

    let pausedCount = 0;
    let errorCount = 0;

    for (const timerInfo of allowedTimers) {
        try {
            await pauseTimerFromPanel(
                timerInfo.id,
                timerInfo.tarefa_id,
                timerInfo.usuario_id,
                timerInfo.area_id,
                { silent: true, skipRefresh: true }
            );
            pausedCount++;
        } catch (error) {
            console.error(`❌ Erro ao pausar timer ${timerInfo.id}:`, error);
            errorCount++;
        }
    }

    await refreshTimerPanel();
    await updateTimerIndicator();

    if (errorCount === 0) {
        showToast({
            icon: '⏸️',
            type: 'success',
            title: 'Timers pausados',
            message: `${pausedCount} timer(s) pausado(s) com sucesso`
        });
    } else {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Timers pausados parcialmente',
            message: `${pausedCount} pausado(s), ${errorCount} erro(s)`
        });
    }

    if (isPanelOpen) {
        toggleTimerPanel();
    }
}

// =============================================================================
// MENU DO USUÁRIO
// =============================================================================

function toggleUserMenu(event) {
    event.stopPropagation();

    const menu = document.querySelector('.user-menu');
    const dropdown = document.getElementById('userDropdown');

    menu.classList.toggle('active');
    dropdown.classList.toggle('show');
}

function goToTimeTracking() {
    if (!currentUser || !currentUser.isAdmin) {
        showToast({
            icon: '🚫',
            type: 'error',
            title: 'Acesso Negado',
            message: 'Você não tem permissão para acessar esta página'
        });
        return;
    }

    // ✅ CORREÇÃO: Incluir area_id na navegação
    let url = 'admin-timetracking.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
}

function goToUserManagement() {
    if (!currentUser || !currentUser.isAdmin) {
        showToast({
            icon: '🚫',
            type: 'error',
            title: 'Acesso Negado',
            message: 'Você não tem permissão para acessar esta página'
        });
        return;
    }

    // ✅ CORREÇÃO: Incluir area_id na navegação
    let url = 'admin-users.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
}

function goToAccessControl() {
    console.log('🔐 Tentando acessar Controle de Acesso:', {
        user: currentUser?.name,
        isAdmin: currentUser?.isAdmin,
        isCoordinator: currentUser?.isCoordinator
    });

    if (!currentUser || (!currentUser.isAdmin && !currentUser.isCoordinator)) {
        showToast({
            icon: '🚫',
            type: 'error',
            title: 'Acesso Negado',
            message: 'Apenas coordenadores têm acesso a esta página'
        });
        return;
    }

    let url = 'access-control.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    console.log('✅ Redirecionando para:', url);
    window.location.href = url;
}

function viewProfile() {
    showToast({
        icon: 'ℹ️',
        type: 'info',
        title: 'Em Desenvolvimento',
        message: 'Funcionalidade de perfil será implementada em breve'
    });
}

// ✅ NOVO: Atualizar indicador de área no header

function updateUserMenu() {
    const adminItems = document.getElementById('adminMenuItems');
    const coordItems = document.getElementById('coordMenuItems');

    if (!adminItems || !coordItems) {
        console.error('❌ Elementos de menu não encontrados no DOM!');
        return;
    }

    if (!currentUser) {
        console.warn('⚠️ currentUser não está definido ainda');
        adminItems.style.display = 'none';
        coordItems.style.display = 'none';
        return;
    }

    console.log('🔍 Atualizando menu do usuário:', {
        nome: currentUser.name,
        role: currentUser.role,
        nivel_acesso: currentUser.nivel_acesso,
        isAdmin: currentUser.isAdmin,
        isCoordinator: currentUser.isCoordinator
    });

    // ✅ HIERARQUIA BASEADA EM nivel_acesso:
    // dev → Admin + Coordenador (tudo)
    // coordenador → Admin + Coordenador (tudo)
    // admin → apenas Admin
    // usuario → nada

    const nivel = (currentUser.nivel_acesso || '').toLowerCase();

    if (nivel === 'dev' || nivel === 'coordenador') {
        // DEV e COORDENADOR veem TODOS os menus
        adminItems.style.display = 'block';
        coordItems.style.display = 'block';
        console.log(`✅ [${nivel.toUpperCase()}] Todos os menus visíveis (Admin + Coordenador)`);
    } else if (nivel === 'admin' || currentUser.isAdmin === true) {
        // ADMIN vê apenas menus de Admin
        adminItems.style.display = 'block';
        coordItems.style.display = 'none';
        console.log('✅ [ADMIN] Apenas Controle de Tempo + Gerenciar Usuários');
    } else {
        // USUÁRIO não vê nada
        adminItems.style.display = 'none';
        coordItems.style.display = 'none';
        console.log('🚫 [USUARIO] Sem menus especiais');
    }
}

// =============================================================================
// UTILITÁRIOS
// =============================================================================
function getColumnName(status) {
    const column = columns.find(c => c.id === status);
    return column ? column.name : status;
}

// Funções utilitárias movidas para utils.js
// escapeHtml, formatDate, etc.

function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
        console.warn(`⚠️ Segundos inválidos: ${seconds}`);
        seconds = 0;
    }
    seconds = Math.floor(seconds);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}


function getPriorityLabel(priority) {
    const priorities = {
        'baixa': '🟢 Baixa',
        'media': '🟡 Média',
        'alta': '🟠 Alta',
        'urgente': '🔴 Urgente',
        'low': '🟢 Baixa',
        'medium': '🟡 Média',
        'high': '🟠 Alta'
    };
    return priorities[priority] || '🟡 Média';
}

function normalizeThemeValue(value) {
    const normalized = String(value || '').toLowerCase();
    return normalized === 'dark' ? 'dark' : 'light';
}

async function saveAreaTheme(theme) {
    const normalized = normalizeThemeValue(theme);
    if (!currentAreaId) {
        currentAreaTheme = normalized;
        applyTheme(normalized);
        return;
    }

    try {
        let response = await fetchAPI(`/api/areas/${currentAreaId}/tema`, {
            method: 'PUT',
            body: JSON.stringify({ tema: normalized })
        });

        if (response && response.status === 404) {
            response = await fetchAPI(`/api/areas/${currentAreaId}`, {
                method: 'PUT',
                body: JSON.stringify({ tema: normalized })
            });
        }

        if (response && response.ok) {
            currentAreaTheme = normalized;
            applyTheme(normalized);
            return;
        }

        let message = 'Erro ao salvar tema da área';
        if (response) {
            const text = await response.text();
            try {
                const data = JSON.parse(text);
                message = data.detail || message;
            } catch (_) {
                if (text) message = text;
            }
        }
        showToast({
            icon: '⚠️',
            type: 'error',
            title: 'Tema',
            message
        });
    } catch (error) {
        console.error('Erro ao salvar tema:', error);
        showToast({
            icon: '⚠️',
            type: 'error',
            title: 'Tema',
            message: 'Não foi possível salvar o tema da área'
        });
    }
}

async function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    await saveAreaTheme(nextTheme);
}

function loadTheme() {
    const existing = document.documentElement.getAttribute('data-theme');
    const theme = currentAreaTheme || existing || 'light';
    applyTheme(theme);
}

function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    document.body.classList.toggle('dark-theme', normalized === 'dark');

    const themeIcon = document.getElementById('themeIcon');
    const themeText = document.getElementById('themeText');

    if (themeIcon && themeText) {
        if (normalized === 'dark') {
            themeIcon.textContent = '☀️';
            themeText.textContent = 'Modo Claro';
        } else {
            themeIcon.textContent = '🌙';
            themeText.textContent = 'Modo Escuro';
        }
    }
}

// =============================================================================
// EVENT LISTENERS GLOBAIS
// =============================================================================
document.addEventListener('click', function (e) {
    if (!e.target.closest('.column-menu')) {
        document.querySelectorAll('.column-menu-dropdown').forEach(m => {
            m.style.display = 'none';
        });
    }
});

document.addEventListener('click', function (event) {
    const container = document.querySelector('.user-menu-container');
    const dropdown = document.getElementById('userDropdown');
    const menu = document.querySelector('.user-menu');

    if (container && !container.contains(event.target)) {
        dropdown?.classList.remove('show');
        menu?.classList.remove('active');
    }
});

// =============================================================================
// INICIALIZAÇÃO
// =============================================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Iniciando CRM Marketing...');

    createViewModeSelector();

    try {
        // ✅ PASSO 1: Fazer autenticação PRIMEIRO
        currentUser = await checkAuth();
        if (!currentUser) {
            console.error('❌ Falha na autenticação');
            return;
        }

        console.log('✅ Usuário autenticado:', currentUser.nome);

        // ✅ PASSO 2: Definir area_id (URL tem prioridade, senão usa do usuário)
        const params = new URLSearchParams(window.location.search);
        const areaParam = params.get('area_id');

        if (areaParam) {
            currentAreaId = parseInt(areaParam, 10);
            console.log('🌍 Área da URL:', currentAreaId);
        } else if (currentUser.area_id) {
            currentAreaId = currentUser.area_id;
            console.log('🌍 Área do usuário:', currentAreaId);
        } else {
            currentAreaId = 1; // Área padrão
            console.log('🌍 Área padrão:', currentAreaId);
        }

        // Salvar area_id na sessão
        if (currentAreaId) {
            sessionStorage.setItem('selectedAreaId', currentAreaId);
        }

        // ✅ Carregar sempre usuários da área atual para evitar vazamento entre áreas
        if (currentAreaId) {
            await loadUsersForArea(currentAreaId, true);
            console.log(`👥 Usuários da área ${currentAreaId}:`, getAvailableUsers().length);
        }

        // ✅ Se houve alteração de responsáveis (inativação/exclusão), recarregar lista
        if (currentAreaId && sessionStorage.getItem('responsaveis_dirty') === '1') {
            await loadUsersForArea(currentAreaId, true);
            if (typeof updateResponsibleFilter === 'function') {
                await updateResponsibleFilter(currentAreaId);
            }
            sessionStorage.removeItem('responsaveis_dirty');
        }

        // ✅ PASSO 3: Carregar template DA ÁREA DEFINIDA
        console.log('🔄 Carregando template da área:', currentAreaId);
        await loadAreaTemplate(currentAreaId);
        try {
            if (currentTemplate) {
                sessionStorage.setItem(`area_template_${currentAreaId}`, JSON.stringify(currentTemplate));
            }
        } catch (_) { }
        window.templateSystemState.currentCustomTemplate = currentTemplate;
        window.templateSystemState.editingTemplate = false;

        if (currentTemplate) {
            console.log('✅ Template carregado:', currentTemplate.nome, 'com', currentTemplate.campos?.length, 'campos');
        } else {
            console.log('ℹ️ Nenhum template personalizado para área', currentAreaId);
        }

        // ✅ PASSO 4: Carregar informações da área
        if (currentAreaId) {
            await loadAreaInfo(currentAreaId);
            await updateAreaIndicator();
        }

        loadTheme();

        console.log('📊 Carregando dados do servidor...');

        try {
            const loadPromises = [
                Promise.race([
                    loadColumnsFromAPI(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
                ]),
                Promise.race([
                    loadLabelsFromAPI(),  // ✅ JÁ ESTÁ SENDO CHAMADO!
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
                ]),
                Promise.race([
                    loadTasksFromAPI(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
                ])
            ];

            const [loadedColumns, loadedLabels, loadedTasks] = await Promise.all(loadPromises);

            columns = loadedColumns;
            labels = loadedLabels;  // ✅ JÁ ATRIBUI AS ETIQUETAS!
            tasks = loadedTasks;

            if (isOnlineMode) {
                await syncTimersFromBackend();
            }

            // ✅ NÃO limpar timers - deixar rodar indefinidamente
            // cleanupInconsistentTimers(); // REMOVIDO

            if (isOnlineMode) {
                showToast('serverOnline');
            } else {
                showToast('serverOffline');
            }

        } catch (error) {
            console.error('❌ Erro ao carregar dados da API:', error);

            columns = loadColumns();
            labels = loadLabels();
            tasks = loadTasks();
            restoreActiveTimers();

            // ✅ NÃO limpar - timers devem continuar rodando
            // cleanupInconsistentTimers(); // REMOVIDO

            showToast('serverOffline');
        }

        console.log('🎨 Renderizando board...');
        renderBoard();

        console.log('⏱️ Inicializando indicador de timers...');
        initTimerIndicator();

        // ✅ NÃO iniciar health check - ele parava timers válidos
        // startTimerHealthCheck(); // REMOVIDO

        console.log('✅ CRM carregado com sucesso!');
        console.log('📋 Timers ativos:', tasks.filter(t => t.timer && t.timer.running).length);

    } catch (error) {
        console.error('❌ ERRO FATAL NA INICIALIZAÇÃO:', error);
        console.error('Stack:', error.stack);

        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao Carregar',
            message: 'Ocorreu um erro ao carregar o sistema. Recarregando...'
        });

        setTimeout(() => {
            window.location.reload();
        }, 3000);
    }
});

// =============================================================================
// EVENT LISTENERS PARA PERSISTÊNCIA DO TIMER
// =============================================================================

/**
 * Salva o estado dos timers antes de sair da página
 */
window.addEventListener('beforeunload', function (event) {
    // Persist local timer state
    saveActiveTimersToStorage();
});
/**
 * Salva os timers quando a aba perde o foco
 */
document.addEventListener('visibilitychange', async () => {
    if (document.hidden) {
        // Snapshot running timers so a quick tab switch doesn't look like it "jumped" a second.
        const now = Date.now();
        visibilitySnapshots = {};
        try {
            tasks.forEach(task => {
                if (task?.timer?.running) {
                    const startedAt = _getCurrentUserTimerStartedAt(task);
                    visibilitySnapshots[task.id] = {
                        seconds: calculateCurrentTimerSeconds(task),
                        hiddenAt: now,
                        msToNextSecond: _computeMsToNextSecond(startedAt, now)
                    };
                }
            });
        } catch (_) { }

        stopAllTimerIntervals();
    } else {
        // When returning, resync (if backend exists) and restart aligned intervals.
        lastTimerResumeAt = Date.now();

        // ✅ DEBOUNCE: Adicionar pequeno delay para evitar sync imediato que causa flickering
        await new Promise(resolve => setTimeout(resolve, 200));

        try {
            await syncTimersFromBackend();
        } catch (err) {
            console.warn('[Timer] syncTimersFromBackend failed after visibility change:', err);
        }

        const now = Date.now();

        // Apply a temporary clamp only if we came back BEFORE the next natural second boundary.
        try {
            Object.keys(visibilitySnapshots || {}).forEach(taskId => {
                const snap = visibilitySnapshots[taskId];
                const task = getTaskById(taskId);
                if (!task?.timer?.running || !snap) return;

                const hiddenDuration = now - snap.hiddenAt;
                if (hiddenDuration < snap.msToNextSecond) {
                    task.__visibilityClampSeconds = snap.seconds;
                    task.__visibilityClampUntil = snap.hiddenAt + snap.msToNextSecond;

                    const msLeft = Math.max(0, task.__visibilityClampUntil - now);
                    setTimeout(() => {
                        delete task.__visibilityClampSeconds;
                        delete task.__visibilityClampUntil;
                        updateTimerDisplay(task);
                    }, msLeft + 5);
                } else {
                    delete task.__visibilityClampSeconds;
                    delete task.__visibilityClampUntil;
                }
            });
        } catch (_) { }

        visibilitySnapshots = {};

        // Restart per-task intervals (aligned).
        try {
            tasks.forEach(task => {
                if (task?.timer?.running) startTaskTimerInterval(task.id);
            });
        } catch (_) { }

        updateTimerIndicator();
    }
});

/*
  Trata quando a página ganha foco novamente
 */
window.addEventListener('focus', function () {
    console.log('🔄 Janela ganhou foco - verificando timers...');

    // Evita dupla re-sincronizacao quando visibilitychange->visible acabou de rodar.
    const now = Date.now();
    if (now - lastTimerResumeAt < 1200) {
        updateTimerIndicator();
        return;
    }
    lastTimerResumeAt = now;

    // Re-sincroniza com o backend
    if (isOnlineMode) {
        syncTimersWithBackend();
    }

    // Garante que os intervalos de atualização estão rodando
    tasks.forEach(task => {
        if (task.timer && task.timer.running && task.timer.activeUsers?.length > 0) {
            if (!timerIntervals[task.id]) {
                console.log(`⏱️ Reiniciando intervalo para tarefa ${task.id}`);
                startTaskTimerInterval(task.id);
            }
        }
    });

    updateTimerIndicator();
});

/*
  Salva os timers periodicamente para garantir persistência
 */
setInterval(() => {
    if (tasks.some(t => t.timer && t.timer.running)) {
        saveActiveTimersToStorage();
    }
}, 60000); // A cada 1 minuto// =====================================================================
// SISTEMA DE TEMPLATES DINÂMICOS - VERSÃO FINAL COMPLETA
// =====================================================================

window.templateSystemState = {
    currentColumnForTask: null,
    currentColumnNameForTask: '',
    currentCustomTemplate: null,
    customFieldsCounter: 0,
    originalShowCreateCardModal: null,
    editingTemplate: false
};

function initTemplateSystem() {
    console.log('🎨 Inicializando sistema de campos dinâmicos...');

    if (typeof window.showCreateCardModal === 'function') {
        window.templateSystemState.originalShowCreateCardModal = window.showCreateCardModal;

        // ✅ SEMPRE usar formulário padrão com capacidade de adicionar campos dinâmicos
        window.showCreateCardModal = function (columnId, columnName) {
            window.templateSystemState.currentColumnForTask = columnId;
            window.templateSystemState.currentColumnNameForTask = columnName;

            // Usar função original diretamente (já inclui o botão de adicionar campo)
            if (window.templateSystemState.originalShowCreateCardModal) {
                window.templateSystemState.originalShowCreateCardModal(columnId, columnName);
            }
        };

        console.log('✅ Sistema de campos dinâmicos inicializado');
    } else {
        setTimeout(initTemplateSystem, 1000);
    }
}
// =====================================================================
// FUNÇÕES DE API
// =====================================================================

async function checkAreaHasTemplate(areaId) {
    if (!areaId) return false;
    try {
        const response = await fetchAPI(`/api/templates?area_id=${areaId}`);
        if (response.ok) {
            const data = await response.json();
            return data.has_template;
        }
        return false;
    } catch (error) {
        console.error('❌ Erro ao verificar template:', error);
        return false;
    }
}

async function getAreaTemplate(areaId) {
    console.log('🔍 getAreaTemplate - Início (VERSÃO CORRIGIDA)');
    console.log('   - Area ID:', areaId);

    if (!areaId) {
        console.log('❌ getAreaTemplate - Area ID inválido, retornando null');
        return null;
    }

    try {
        // ✅ CORRIGIDO: Usar rota correta /api/templates
        const timestamp = new Date().getTime();
        const url = `/api/templates?area_id=${areaId}&_t=${timestamp}`;
        console.log('🌐 Fazendo requisição (sem cache):', url);

        const response = await fetchAPI(url, {
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
            }
        });
        console.log('📡 Resposta recebida. Status:', response.status, response.ok);

        if (response.ok) {
            const data = await response.json();
            console.log('📦 Dados retornados (getAreaTemplate):', JSON.stringify(data, null, 2));

            // ✅ VERIFICAR SE TEM TEMPLATE PERSONALIZADO COM CAMPOS
            const hasTemplate = data.has_template;
            const hasTemplateObject = data.template !== null && data.template !== undefined;
            const camposLength = data.template?.campos?.length || 0;

            console.log('?? Valida??es detalhadas:');
            console.log('   - has_template:', hasTemplate);
            console.log('   - template existe:', hasTemplateObject);
            console.log('   - quantidade campos:', camposLength);
            console.log('   - is_padrao:', data.template?.is_padrao);

            if (hasTemplate && data.template) {
                if (!Array.isArray(data.template.campos)) {
                    data.template.campos = [];
                }
                console.log('? getAreaTemplate - Template encontrado!');
                console.log('   - Nome:', data.template.nome);
                console.log('   - ID:', data.template.id);
                console.log('   - ? padr?o?:', data.template.is_padrao);
                console.log('   - Campos:', (data.template.campos || []).map(c => c.label || c.nome).join(', '));
                return data.template;
            }

            console.log('? getAreaTemplate - Template inexistente');
            return null;
        }

        console.log('❌ getAreaTemplate - Resposta não OK, retornando null');
        return null;
    } catch (error) {
        console.error('❌ getAreaTemplate - Erro:', error);
        console.error('Stack:', error.stack);
        return null;
    }
}

// =====================================================================
// MODAL DE SELEÇÃO (Apenas se não tiver template ainda)
// =====================================================================

async function showTaskCreationModeModal() {
    // ✅ DUPLA VERIFICAÇÃO: se já existe template personalizado, usar diretamente
    if (currentAreaId && currentTemplate && currentTemplate.campos && currentTemplate.campos.length > 0) {
        console.log('✅ Template personalizado já existe, usando automaticamente:', currentTemplate.nome);
        openCreateTaskWithTemplate(currentTemplate);
        return;
    }

    // ✅ Buscar template atualizado da API
    const template = await getAreaTemplate(currentAreaId);
    if (template && template.campos && template.campos.length > 0) {
        console.log('✅ Template personalizado encontrado na API, usando automaticamente:', template.nome);
        openCreateTaskWithTemplate(template);
        return;
    }

    // ❌ NÃO existe template - mostrar modal de escolha APENAS para Admin/Coordenador
    const canCustomize = isDevOrCoordinator();
    if (!canCustomize) {
        console.log('❌ Usuário sem permissão, usando formulário padrão');
        useStandardTemplate();
        return;
    }

    const modal = document.getElementById('taskCreationModeModal');
    if (!modal) {
        console.error('❌ Modal não encontrado!');
        return;
    }

    const customCard = document.getElementById('customTemplateCard');

    if (customCard) {
        customCard.style.opacity = canCustomize ? '1' : '0.5';
        customCard.style.pointerEvents = canCustomize ? 'auto' : 'none';
    }

    console.log('🔧 Mostrando modal de escolha para Admin/Coordenador');
    modal.style.display = 'flex';
}

// =============================================================================
// INDICADOR DE TEMPLATE DA ÁREA
// =============================================================================

function updateTemplateIndicator() {
    // Criar ou atualizar indicador no header
    const headerActions = document.querySelector('.header-actions');
    if (!headerActions) return;

    let indicator = document.getElementById('templateIndicator');

    if (currentTemplate && currentTemplate.campos && currentTemplate.campos.length > 0) {
        // Existe template - mostrar indicador
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'templateIndicator';
            indicator.className = 'template-indicator';

            const addTaskBtn = headerActions.querySelector('.btn-add-task');
            if (addTaskBtn) {
                addTaskBtn.parentNode.insertBefore(indicator, addTaskBtn);
            } else {
                headerActions.appendChild(indicator);
            }
        }

        const totalCampos = currentTemplate.campos.length;
        indicator.innerHTML = `
            <div class="template-info">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
                <span class="template-name">${currentTemplate.nome}</span>
                <span class="template-fields">${totalCampos} campo${totalCampos > 1 ? 's' : ''}</span>
            </div>
            <button class="template-actions-btn" onclick="showTemplateActionsMenu(event)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="1"></circle>
                    <circle cx="12" cy="5" r="1"></circle>
                    <circle cx="12" cy="19" r="1"></circle>
                </svg>
            </button>
        `;

        indicator.style.display = 'flex';
    } else {
        // Não existe template - esconder indicador
        if (indicator) {
            indicator.style.display = 'none';
        }
    }
}

function showTemplateActionsMenu(event) {
    event.stopPropagation();

    const isAdmin = isDevOrCoordinator();

    if (!isAdmin) {
        showToast({
            icon: '🚫',
            type: 'error',
            title: 'Sem permissão',
            message: 'Apenas Dev/Coordenador podem gerenciar templates'
        });
        return;
    }

    // Criar menu de contexto
    const existingMenu = document.getElementById('templateActionsMenu');
    if (existingMenu) existingMenu.remove();

    const menu = document.createElement('div');
    menu.id = 'templateActionsMenu';
    menu.className = 'template-actions-menu';
    menu.innerHTML = `
        <div class="menu-item" onclick="editCurrentTemplate()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
            <span>Editar Template</span>
        </div>
        <div class="menu-item menu-item-danger" onclick="deleteCurrentTemplate()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            <span>Excluir Template</span>
        </div>
    `;

    // Posicionar menu
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    menu.style.top = `${rect.bottom + 5}px`;
    menu.style.left = `${rect.left - 150}px`;

    document.body.appendChild(menu);

    // Fechar ao clicar fora
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        });
    }, 100);
}

async function editCurrentTemplate() {
    // Fechar menu
    const menu = document.getElementById('templateActionsMenu');
    if (menu) menu.remove();

    if (!currentTemplate) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Nenhum template',
            message: 'Não há template para editar'
        });
        return;
    }

    openCustomTemplateModal(currentTemplate);
}

async function deleteCurrentTemplate() {
    // Fechar menu
    const menu = document.getElementById('templateActionsMenu');
    if (menu) menu.remove();

    if (!currentTemplate || !currentAreaId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Erro',
            message: 'Não foi possível identificar o template'
        });
        return;
    }

    const confirmed = await showConfirmModal({
        title: 'Excluir Template',
        message:
            `Tem certeza que deseja excluir o template "<b>${currentTemplate.nome}</b>"?<br><br>` +
            'Isso não afetará as tarefas já criadas.',
        confirmText: 'Sim, excluir',
        cancelText: 'Cancelar',
        icon: '🗑️',
        type: 'danger'
    });

    if (!confirmed) return;

    try {
        const token = sessionStorage.getItem('authToken');

        if (!token) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Sessão expirada',
                message: 'Faça login novamente'
            });
            return;
        }

        // ✅ CORRIGIDO: Usar rota correta /api/templates
        // ✅ CORRIGIDO: Endpoint de template removido
        console.log('ℹ️ Sistema de templates desabilitado');
        return;
        const response = await fetch(`${API_BASE_URL}/api/templates?area_id=${currentAreaId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            currentTemplate = null;

            showToast({
                icon: '✅',
                type: 'success',
                title: 'Template excluído',
                message: 'O template foi removido com sucesso'
            });

            updateTemplateIndicator();
        } else {
            throw new Error('Erro ao excluir template');
        }

    } catch (error) {
        console.error('❌ Erro ao excluir template:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível excluir o template'
        });
    }
}


function closeTaskCreationMode() {
    const modal = document.getElementById('taskCreationModeModal');
    if (modal) modal.style.display = 'none';
}

async function showSavedTemplatesModal() {
    if (!currentAreaId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Área não selecionada',
            message: 'Selecione uma área antes de usar templates salvos'
        });
        return;
    }

    try {
        const template = await getAreaTemplate(currentAreaId);
        if (!template || !Array.isArray(template.campos) || template.campos.length === 0) {
            showToast({
                icon: 'ℹ️',
                type: 'info',
                title: 'Sem template salvo',
                message: 'Nenhum template personalizado encontrado para esta área'
            });
            return;
        }

        currentTemplate = template;
        window.templateSystemState.currentCustomTemplate = template;
        closeTaskCreationMode();
        openCreateTaskWithTemplate(template);
    } catch (error) {
        console.error('❌ Erro ao carregar template salvo:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível carregar o template salvo'
        });
    }
}

async function useStandardTemplate() {
    console.log('📄 Usando template padrão...');
    closeTaskCreationMode();

    // ✅ NÃO buscar template novamente - se chegou aqui é porque não tem template personalizado
    // Usar diretamente o formulário padrão original
    const originalFunc = window.templateSystemState.originalShowCreateCardModal;
    const columnId = window.templateSystemState.currentColumnForTask;
    const columnName = window.templateSystemState.currentColumnNameForTask;

    if (originalFunc && columnId && columnName) {
        console.log('📄 Abrindo formulário padrão original');
        originalFunc(columnId, columnName);
    } else {
        console.error('❌ Função original de criação não encontrada');
    }
}

function createCustomTaskTemplate() {
    const canCustomize = isDevOrCoordinator();
    if (!canCustomize) {
        showToast({ icon: '🚫', type: 'error', title: 'Acesso Negado', message: 'Apenas Dev/Coordenador' });
        return;
    }
    closeTaskCreationMode();
    openCustomTemplateModal();
}

// =====================================================================
// MODAL DE CRIAÇÃO/EDIÇÃO DE TEMPLATE
// =====================================================================

async function openCustomTemplateModal(templateExistente = null) {
    const modal = document.getElementById('customTemplateModal');
    if (!modal) return;

    window.templateSystemState.editingTemplate = templateExistente !== null;
    window.templateSystemState.currentCustomTemplate = templateExistente || null;

    if (templateExistente) {
        // Editar template existente
        document.getElementById('customTemplateName').value = templateExistente.nome;
        document.getElementById('module_subtarefas').checked = templateExistente.modulo_subtarefas;
        document.getElementById('module_timer').checked = templateExistente.modulo_timer;
        document.getElementById('module_comentarios').checked = templateExistente.modulo_comentarios;
        document.getElementById('module_imagens').checked = templateExistente.modulo_imagens;

        // Carregar campos existentes
        const container = document.getElementById('customFieldsList');
        container.innerHTML = '';
        window.templateSystemState.customFieldsCounter = 0;

        if (templateExistente.campos) {
            templateExistente.campos.forEach(campo => {
                addCustomFieldWithData(campo);
            });
        }

        // Mudar texto do botão
        const saveBtn = modal.querySelector('.btn-success');
        saveBtn.textContent = '✅ Atualizar Template';
    } else {
        // Criar novo template
        document.getElementById('customTemplateName').value = '';
        document.getElementById('customFieldsList').innerHTML = '';
        window.templateSystemState.customFieldsCounter = 0;

        ['module_subtarefas', 'module_timer', 'module_comentarios', 'module_imagens'].forEach(id => {
            document.getElementById(id).checked = true;
        });

        const saveBtn = modal.querySelector('.btn-success');
        saveBtn.textContent = '✅ Salvar e Usar Template';
    }

    modal.style.display = 'flex';
}

function closeCustomTemplateModal() {
    const modal = document.getElementById('customTemplateModal');
    if (modal) modal.style.display = 'none';
    window.templateSystemState.editingTemplate = false;
}

function addCustomField() {
    window.templateSystemState.customFieldsCounter++;
    const fieldId = `customField_${Date.now()}_${window.templateSystemState.customFieldsCounter}`;

    const container = document.getElementById('customFieldsList');
    if (!container) return;

    const fieldHTML = `
        <div class="custom-field-item" data-field-id="${fieldId}">
            <input type="text" class="field-icon-input" placeholder="📌" maxlength="2" data-part="icon" value="">
            <input type="text" class="field-label-input" placeholder="Nome do campo" data-part="label" value="">
            <select class="field-type-select" data-part="type">
                <option value="text">📝 Texto</option>
                <option value="email">📧 E-mail</option>
                <option value="tel">📱 Telefone</option>
                <option value="currency">💰 Valor</option>
                <option value="url">🔗 Link</option>
                <option value="textarea">📄 Texto Longo</option>
            </select>
            <input type="hidden" data-part="key" value="">
            <button class="remove-field-btn" onclick="removeCustomField('${fieldId}')">✕</button>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', fieldHTML);
}

function addCustomFieldWithData(campo) {
    window.templateSystemState.customFieldsCounter++;
    const fieldId = `customField_${Date.now()}_${window.templateSystemState.customFieldsCounter}`;

    const container = document.getElementById('customFieldsList');
    if (!container) return;

    const fieldHTML = `
        <div class="custom-field-item" data-field-id="${fieldId}">
            <input type="text" class="field-icon-input" placeholder="📌" maxlength="2" data-part="icon" value="${campo.icon || ''}">
            <input type="text" class="field-label-input" placeholder="Nome do campo" data-part="label" value="${campo.label || ''}">
            <select class="field-type-select" data-part="type">
                <option value="text" ${campo.type === 'text' ? 'selected' : ''}>📝 Texto</option>
                <option value="email" ${campo.type === 'email' ? 'selected' : ''}>📧 E-mail</option>
                <option value="tel" ${campo.type === 'tel' ? 'selected' : ''}>📱 Telefone</option>
                <option value="currency" ${campo.type === 'currency' ? 'selected' : ''}>💰 Valor</option>
                <option value="url" ${campo.type === 'url' ? 'selected' : ''}>🔗 Link</option>
                <option value="textarea" ${campo.type === 'textarea' ? 'selected' : ''}>📄 Texto Longo</option>
            </select>
            <input type="hidden" data-part="key" value="${campo.key || ''}">
            <button class="remove-field-btn" onclick="removeCustomField('${fieldId}')">✕</button>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', fieldHTML);
}

function removeCustomField(fieldId) {
    const field = document.querySelector(`[data-field-id="${fieldId}"]`);
    if (field) {
        field.style.animation = 'slideOutDown 0.3s ease';
        setTimeout(() => field.remove(), 300);
    }
}

// =====================================================================
// SALVAR/ATUALIZAR TEMPLATE
// =====================================================================

async function saveAndUseCustomTemplate() {
    const templateName = document.getElementById('customTemplateName').value.trim();

    if (!templateName) {
        showToast({ icon: '⚠️', type: 'warning', title: 'Nome obrigatório', message: 'Dê um nome ao template' });
        return;
    }

    // ✅ Verificar área
    if (!currentAreaId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Área não selecionada',
            message: 'Recarregue a página'
        });
        return;
    }

    const modules = {
        subtarefas: document.getElementById('module_subtarefas').checked,
        timer: document.getElementById('module_timer').checked,
        comentarios: document.getElementById('module_comentarios').checked,
        imagens: document.getElementById('module_imagens').checked
    };

    const campos = [];
    document.querySelectorAll('.custom-field-item').forEach(item => {
        const label = item.querySelector('[data-part="label"]')?.value.trim();
        const type = item.querySelector('[data-part="type"]')?.value || 'text';
        let key = item.querySelector('[data-part="key"]')?.value;

        if (!key) {
            key = `campo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        }

        if (label) {
            campos.push({
                key: key,
                label: label,
                type: type,
                required: false,
                placeholder: `Digite ${label.toLowerCase()}`
            });
        }
    });

    if (campos.length === 0) {
        showToast({ icon: '⚠️', type: 'warning', title: 'Adicione campos', message: 'Template precisa de pelo menos 1 campo' });
        return;
    }

    const templateData = {
        area_id: currentAreaId,
        nome: templateName,
        descricao: `Template personalizado para ${templateName}`,
        modulo_subtarefas: modules.subtarefas,
        modulo_timer: modules.timer,
        modulo_comentarios: modules.comentarios,
        modulo_imagens: modules.imagens,
        campos: campos
    };

    console.log('📤 Enviando template:', templateData);

    try {
        // ✅ CORREÇÃO 1: Token do sessionStorage
        const token = sessionStorage.getItem('authToken');

        if (!token) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Sessão expirada',
                message: 'Faça login novamente'
            });
            setTimeout(() => {
                window.location.href = 'LoginCRM.html';
            }, 1500);
            return;
        }

        // ✅ CORRIGIDO: Usar rota correta /api/templates
        const endpoint = `/api/templates?area_id=${currentAreaId}`;
        const isEditing = !!window.templateSystemState?.editingTemplate;

        console.log('🌐 Endpoint:', `${API_BASE_URL}${endpoint}`);
        console.log('🔑 Token presente:', token ? 'Sim' : 'Não');

        // ✅ CORREÇÃO 3: API_BASE_URL
        let response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: isEditing ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(templateData)
        });

        console.log('📡 Response status:', response.status);

        if (response.status === 401) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Não autorizado',
                message: 'Faça login novamente'
            });
            setTimeout(() => {
                sessionStorage.clear();
                window.location.href = 'LoginCRM.html';
            }, 1500);
            return;
        }

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Erro da API:', errorText);

            let errorMessage = 'Erro ao salvar template';
            try {
                const errorJson = JSON.parse(errorText);
                errorMessage = errorJson.detail || errorJson.message || errorMessage;
            } catch (e) {
                errorMessage = errorText || errorMessage;
            }

            // Se já existe, tentar UPDATE
            if (response.status === 409 && !isEditing) {
                console.warn('⚠️ Template já existe. Tentando atualizar (PUT)...');
                response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(templateData)
                });
                if (!response.ok) {
                    const retryText = await response.text().catch(() => '');
                    throw new Error(`Erro ${response.status}: ${retryText || errorMessage}`);
                }
            } else {
                throw new Error(`Erro ${response.status}: ${errorMessage}`);
            }
        }

        const result = await response.json();

        console.log('✅ Template salvo:', result);

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Template criado!',
            message: `"${templateName}" salvo com sucesso`
        });

        // Atualizar template atual
        // Atualizar template atual (e depois buscar do backend)
        currentTemplate = {
            ...result.template,
            campos: campos
        };
        window.templateSystemState.currentCustomTemplate = currentTemplate;
        try {
            sessionStorage.setItem(`area_template_${currentAreaId}`, JSON.stringify(currentTemplate));
        } catch (_) { }

        // Fechar modal
        const modal = document.getElementById('customTemplateModal');
        if (modal) {
            modal.style.display = 'none';
        }

        // Recarregar template da área
        const localTemplate = currentTemplate;
        const refreshedTemplate = await loadAreaTemplate(currentAreaId);

        if (
            !refreshedTemplate ||
            !Array.isArray(refreshedTemplate.campos) ||
            refreshedTemplate.campos.length < campos.length
        ) {
            // Se a API ainda não retornou os novos campos, mantenha o estado local
            currentTemplate = {
                ...localTemplate,
                ...(refreshedTemplate || {}),
                campos: campos
            };
            window.templateSystemState.currentCustomTemplate = currentTemplate;
            try {
                sessionStorage.setItem(`area_template_${currentAreaId}`, JSON.stringify(currentTemplate));
            } catch (_) { }
            if (typeof updateTemplateIndicator === 'function') {
                updateTemplateIndicator();
            }
        } else if (refreshedTemplate) {
            window.templateSystemState.currentCustomTemplate = refreshedTemplate;
        }

        // ✅ Abrir imediatamente o modal de criação da tarefa usando o template recém-criado
        try {
            if (window.templateSystemState?.currentColumnForTask && currentTemplate?.campos) {
                openCreateTaskWithTemplate(currentTemplate);
            }
        } catch (e) {
            console.warn('⚠️ Não foi possível abrir o modal de criação automaticamente:', e);
        }

        // Atualizar indicador visual (se implementado)
        if (typeof updateTemplateIndicator === 'function') {
            updateTemplateIndicator();
        }

        showToast({
            icon: '🎉',
            type: 'success',
            title: 'Pronto!',
            message: 'Agora você pode criar tarefas com os campos personalizados'
        });

    } catch (error) {
        console.error('❌ Erro completo:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao salvar',
            message: error.message || 'Verifique o console (F12)'
        });
    }
}

// =====================================================================
// EXCLUIR TEMPLATE
// =====================================================================

async function deleteAreaTemplate() {
    if (!currentAreaId) {
        showToast({ icon: '❌', type: 'error', title: 'Erro', message: 'Nenhuma área selecionada.' });
        return;
    }

    const confirmed = await showConfirmModal({
        title: 'Excluir Template',
        message:
            'Tem certeza que deseja excluir este template desta área?<br><br>' +
            'As tarefas já criadas continuarão existindo, mas novas tarefas usarão o formulário padrão.',
        confirmText: 'Sim, excluir',
        cancelText: 'Cancelar',
        icon: '🗑️',
        type: 'danger'
    });

    if (!confirmed) return;

    try {
        // Primeiro busca o template para ter certeza que existe
        const template = await getAreaTemplate(currentAreaId);

        if (!template) {
            showToast({
                icon: '⚠️',
                type: 'warning',
                title: 'Template não encontrado',
                message: 'Não há template para excluir nesta área.'
            });
            currentTemplate = null;
            try { closeCreateTaskModal?.(); } catch (_) { }
            return;
        }

        console.log('🗑️ Excluindo template:', template.id);

        // ✅ CORRIGIDO: Usar rota correta /api/templates
        const response = await fetchAPI(`/api/templates?area_id=${currentAreaId}`, { method: 'DELETE' });

        // Tenta ler JSON (sem quebrar se vier vazio / texto)
        let data = null;
        try {
            data = await response.clone().json();
        } catch (_) {
            data = null;
        }

        if (response.ok) {
            currentTemplate = null;

            showToast({
                icon: '✅',
                type: 'success',
                title: 'Template excluído',
                message: 'O template foi removido com sucesso!'
            });

            // Atualizações de UI (todas protegidas)
            try { updateTemplateBadge?.(); } catch (_) { }
            try { updateCustomTemplateButton?.(); } catch (_) { }
            try { closeCreateTaskModal?.(); } catch (_) { }
            try { resetTemplateFields?.(); } catch (_) { }

            // Recarrega a página para garantir estado limpo
            setTimeout(() => {
                location.reload();
            }, 1500);

            return;
        }

        const msg =
            (data && (data.detail || data.message)) ||
            `Falha ao excluir (HTTP ${response.status})`;

        console.error('❌ DELETE /api/areas/:id/template falhou:', { status: response.status, data });
        showToast({ icon: '❌', type: 'error', title: 'Erro ao excluir template', message: msg });

    } catch (error) {
        console.error('❌ Erro ao excluir:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: error?.message || 'Não foi possível excluir (erro de rede/servidor).'
        });
    }
}



// =====================================================================
// MODAL DE CRIAÇÃO DE TAREFA COM TEMPLATE
// =====================================================================

function openCreateTaskWithTemplate(template) {
    console.log('📋 Abrindo modal com template:', template);

    const modal = document.getElementById('createTaskModal');
    const bodyContainer = document.getElementById('createTaskBody');
    const titleElement = document.getElementById('createTaskTitle');

    if (!modal || !bodyContainer || !titleElement) {
        console.error('❌ Elementos não encontrados!');
        return;
    }

    const isAdmin = isDevOrCoordinator();
    const customBadge = '<span class="custom-template-badge">🎨 Personalizado</span>';

    // Botões de editar/excluir para admin
    let adminButtons = '';
    if (isAdmin) {
        adminButtons = `
            <div style="display: flex; gap: 8px; margin-left: auto;">
                <button class="btn btn-secondary btn-small" onclick="editTemplateFromModal()" title="Adicionar mais campos">
                    ✏️ Editar Template
                </button>
                <button class="btn btn-secondary btn-small" style="background: var(--red);" onclick="deleteAreaTemplate()" title="Excluir template">
                    🗑️ Excluir
                </button>
            </div>
        `;
    }

    titleElement.innerHTML = `
        <div style="display: flex; align-items: center; width: 100%;">
            <div>Criar: ${template.nome} ${customBadge}</div>
            ${adminButtons}
        </div>
    `;

    let formHTML = `
        <div class="modal-section">
            <div class="modal-field-group" style="margin-bottom: 16px;">
                <label class="info-label">* Título</label>
                <input type="text" id="taskTitle" class="info-input" placeholder="Digite o título" required>
            </div>
            <div class="modal-field-group" style="margin-bottom: 16px;">
                <label class="info-label">Descrição</label>
                <textarea id="taskDescription" class="info-textarea" placeholder="Detalhes"></textarea>
            </div>
            <div class="modal-field-group" style="margin-bottom: 16px;">
                <label class="info-label">Empresa(s)</label>
                <div id="taskEmpresaList"></div>
                <div style="display:flex; gap:8px; margin-top:8px;">
                    <select id="taskEmpresaSelect" class="info-input"></select>
                    <button type="button" class="btn btn-secondary btn-small" onclick="addEmpresaItem('template')">Adicionar</button>
                </div>
                <div style="font-size:12px; color: var(--text-secondary); margin-top:6px;">Selecione na lista e vá adicionando.</div>
            </div>
            <div class="modal-field-group">
                <label class="info-label">Prioridade</label>
                <select id="taskPriority" class="info-select">
                    <option value="baixa">🟢 Baixa</option>
                    <option value="media" selected>🟡 Média</option>
                    <option value="alta">🟠 Alta</option>
                    <option value="urgente">🔴 Urgente</option>
                </select>
            </div>
        </div>
    `;

    // Adicionar seção de Prazos (Data de Início e Data de Entrega)
    formHTML += `
        <div class="modal-section">
            <h4 style="font-size: 15px; font-weight: 600; margin-bottom: 16px;">📅 Prazos (Opcional)</h4>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div class="modal-field-group">
                    <label class="info-label">Data de Início</label>
                    <input type="date" id="taskDataInicio" class="info-input">
                </div>
                <div class="modal-field-group">
                    <label class="info-label">Data de Entrega</label>
                    <input type="date" id="taskDataEntrega" class="info-input">
                </div>
            </div>
        </div>
    `;

    if (template.campos && template.campos.length > 0) {
        formHTML += '<div class="modal-section" style="background: var(--bg-tertiary); border-radius: 8px; padding: 16px;">';
        formHTML += '<h4 style="font-size: 15px; font-weight: 600; margin-bottom: 16px;">📋 Campos Específicos</h4>';

        template.campos.forEach(campo => {
            const fieldId = `customField_${campo.key}`;
            const fieldIcon = campo.icon || '📌'; // Ícone padrão se não houver
            const fieldLabel = campo.label || 'Campo';
            let inputHTML = '';

            switch (campo.type) {
                case 'text': inputHTML = `<input type="text" id="${fieldId}" class="info-input" placeholder="Digite...">`; break;
                case 'email': inputHTML = `<input type="email" id="${fieldId}" class="info-input" placeholder="email@exemplo.com">`; break;
                case 'tel': inputHTML = `<input type="tel" id="${fieldId}" class="info-input" placeholder="(00) 00000-0000" maxlength="15" oninput="aplicarMascaraTelefone(this)">`; break;
                case 'currency': inputHTML = `<input type="text" id="${fieldId}" class="info-input" placeholder="R$ 0,00" oninput="aplicarMascaraValor(this)">`; break;
                case 'url': inputHTML = `<input type="url" id="${fieldId}" class="info-input" placeholder="https://">`; break;
                case 'textarea': inputHTML = `<textarea id="${fieldId}" class="info-textarea" placeholder="Digite..."></textarea>`; break;
                case 'select': inputHTML = `<select id="${fieldId}" class="info-select"><option value="">Selecione...</option><option value="Opção 1">Opção 1</option></select>`; break;
                default: inputHTML = `<input type="text" id="${fieldId}" class="info-input">`;
            }

            formHTML += `
                <div class="modal-field-group" style="margin-bottom: 14px;">
                    <label class="info-label">${fieldIcon} ${fieldLabel}</label>
                    ${inputHTML}
                </div>
            `;
        });

        formHTML += '</div>';
    }

    bodyContainer.innerHTML = formHTML;
    renderEmpresaListToDom('taskEmpresaList', []);
    renderEmpresaSelectOptions('taskEmpresaSelect');
    setupEmailValidation(bodyContainer);
    applyDateConstraints(bodyContainer);
    modal.style.display = 'flex';

    // Salvar template atual no estado
    window.templateSystemState.currentCustomTemplate = template;

    // ✅ NOVO: Aplicar máscaras nos campos após renderização
    setTimeout(() => {
        aplicarMascarasNoCampos();
        document.getElementById('taskTitle')?.focus();
    }, 100);
}

async function editTemplateFromModal() {
    let template = window.templateSystemState.currentCustomTemplate;
    if (!template) {
        template = await getAreaTemplate(currentAreaId);
        if (template) {
            window.templateSystemState.currentCustomTemplate = template;
        }
    }

    if (!template) {
        showToast({ icon: '⚠️', type: 'warning', title: 'Template não encontrado', message: 'Não foi possível carregar o template.' });
        return;
    }

    closeCreateTaskModal();
    openCustomTemplateModal(template);
}

function closeCreateTaskModal() {
    const modal = document.getElementById('createTaskModal');
    if (modal) modal.style.display = 'none';
}

// =====================================================================
// SUBMETER TAREFA
// =====================================================================

async function submitNewTask() {
    console.log('📤 Submetendo tarefa...');

    const title = document.getElementById('taskTitle')?.value.trim();
    const description = document.getElementById('taskDescription')?.value.trim();
    const priority = document.getElementById('taskPriority')?.value;
    const dataInicio = document.getElementById('taskDataInicio')?.value || null;
    const dataEntrega = document.getElementById('taskDataEntrega')?.value || null;
    const empresaList = getEmpresaListFromDom('taskEmpresaList');
    const empresaStorage = formatEmpresaListForStorage(empresaList);

    if (!title) {
        showToast({ icon: '⚠️', type: 'warning', title: 'Título obrigatório' });
        return;
    }

    const taskModal = document.getElementById('createTaskModal');
    if (taskModal) {
        if (!validateEmailInputs(taskModal)) return;
        if (!validateDateInputs(taskModal)) return;
    }

    // Coletar campos personalizados
    const camposPersonalizados = {};
    const template = window.templateSystemState?.currentCustomTemplate;
    const customFieldsRoot = taskModal || document;

    customFieldsRoot.querySelectorAll('[id^="customField_"]').forEach(input => {
        const key = input.id.replace('customField_', '');
        let value = input.value.trim();

        if (value) {
            // Verificar o tipo do campo no template para remover máscara se necessário
            const campo = template?.campos?.find(c => c.key === key);

            if (campo) {
                if (campo.type === 'tel') {
                    // Remove máscara do telefone
                    value = removerMascaraTelefone(value);
                } else if (campo.type === 'currency') {
                    // Remove máscara do valor e converte para número
                    value = removerMascaraValor(value);
                } else if (campo.type === 'email') {
                    value = normalizeEmailValue(value);
                }
            }

            camposPersonalizados[key] = value;
        }
    });

    console.log('📋 Campos personalizados coletados:', camposPersonalizados);

    const columnId = window.templateSystemState?.currentColumnForTask;

    if (!columnId) {
        console.error('❌ coluna_id não definido!');
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Coluna não identificada'
        });
        return;
    }

    // Token correto
    const token = sessionStorage.getItem('authToken');

    if (!token) {
        showToast({
            icon: '🔒',
            type: 'error',
            title: 'Sessão expirada',
            message: 'Faça login novamente'
        });
        setTimeout(() => {
            sessionStorage.clear();
            window.location.href = 'LoginCRM.html';
        }, 1500);
        return;
    }

    if (!currentAreaId) {
        showToast({
            icon: '⚠️',
            type: 'error',
            title: 'Erro',
            message: 'Área não identificada'
        });
        return;
    }

    // Preparar dados para envio
    const taskData = {
        titulo: title,
        descricao: description || '',
        coluna_id: columnId,
        prioridade: priority || 'media',
        visibility_scope: 'area',
        is_principal: false,
        data_inicio: dataInicio,
        data_entrega: dataEntrega,
        empresa_cliente: empresaStorage,
        dados_personalizados: Object.keys(camposPersonalizados).length > 0 ? camposPersonalizados : null
    };

    console.log('📤 Enviando tarefa com dados personalizados:', taskData);

    try {
        // ✅ CORRIGIDO: Usar rota correta /api/tarefas
        const response = await fetch(`${API_BASE_URL}/api/tarefas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(taskData)
        });

        console.log('📡 Response status:', response.status);

        if (response.status === 401) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Não autorizado',
                message: 'Faça login novamente'
            });
            setTimeout(() => {
                sessionStorage.clear();
                window.location.href = 'LoginCRM.html';
            }, 1500);
            return;
        }

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Erro da API:', errorText);
            throw new Error(`Erro ${response.status}: ${errorText}`);
        }

        const result = await response.json();

        console.log('✅ Tarefa criada:', result);

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Tarefa criada!',
            message: `"${title}" criada com sucesso`
        });

        // Fechar modal
        closeCreateTaskModal();

        // Recarregar tarefas
        try {
            if (typeof loadTasksFromAPI === 'function') {
                await loadTasksFromAPI();
            }
            if (typeof renderBoard === 'function') {
                renderBoard();
            }
        } catch (reloadError) {
            console.error('⚠️ Erro ao recarregar board:', reloadError);
            // Não bloquear o fluxo se houver erro no reload
        }

    } catch (error) {
        console.error('❌ Erro ao criar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao criar tarefa',
            message: error.message || 'Erro desconhecido'
        });
    }
}

// =====================================================================
// EXPOR FUNÇÕES GLOBALMENTE
// =====================================================================

window.showTaskCreationModeModal = showTaskCreationModeModal;
window.closeTaskCreationMode = closeTaskCreationMode;
window.showSavedTemplatesModal = showSavedTemplatesModal;
window.useStandardTemplate = useStandardTemplate;
window.createCustomTaskTemplate = createCustomTaskTemplate;
window.closeCustomTemplateModal = closeCustomTemplateModal;
window.addCustomField = addCustomField;
window.removeCustomField = removeCustomField;
window.saveAndUseCustomTemplate = saveAndUseCustomTemplate;
window.deleteAreaTemplate = deleteAreaTemplate;
// =====================================================================
// ✅ TIMER MULTI-USUÁRIO - FUNÇÕES OTIMIZADAS
// =====================================================================

/**
 * Intervalo de atualização visual do display (100ms para animação suave)
 */
const TIMER_DISPLAY_UPDATE_INTERVAL = 100;
let timerDisplayIntervals = {};

/**
 * Inicia atualização suave do display do timer
 */
function startTimerDisplayUpdate(task) {
    if (!task || !task.id) return;

    // Limpar intervalo anterior se existir
    if (timerDisplayIntervals[task.id]) {
        clearInterval(timerDisplayIntervals[task.id]);
    }

    // Atualizar a cada 100ms para animação suave
    timerDisplayIntervals[task.id] = setInterval(() => {
        if (!task.timer || !task.timer.running) {
            clearInterval(timerDisplayIntervals[task.id]);
            delete timerDisplayIntervals[task.id];
            return;
        }

        updateTimerDisplay(task);

        // Se for a tarefa atual, atualizar também a UI detalhada
        if (currentTask && currentTask.id === task.id) {
            updateCurrentTaskTimerDisplay(task);
        }
    }, TIMER_DISPLAY_UPDATE_INTERVAL);
}

/**
 * Atualiza o display do timer na tarefa atual (modal aberto)
 */
function updateCurrentTaskTimerDisplay(task) {
    if (!task) return;

    const totalSeconds = calculateCurrentTimerSeconds(task);
    const timeStr = formatTime(totalSeconds);

    // Atualizar display principal do tempo
    const timerDisplay = document.getElementById('timerDisplay');
    if (timerDisplay) {
        timerDisplay.textContent = timeStr;

        // Adicionar classe de ativo
        if (task.timer && task.timer.running) {
            timerDisplay.classList.add('timer-running');
        } else {
            timerDisplay.classList.remove('timer-running');
        }
    }

    // Atualizar botão de toggle
    const toggleBtn = document.getElementById('toggleTimerBtn');
    if (toggleBtn && task.timer && currentUser) {
        const isUserActive = task.timer.activeUsers &&
            task.timer.activeUsers.some(u => u.id === currentUser.id);

        if (isUserActive) {
            // ✅ Se usuário está ativo, mostrar FINALIZAR
            toggleBtn.innerHTML = '⏹️ Finalizar';
            toggleBtn.classList.remove('btn-primary');
            toggleBtn.classList.add('btn-warning');
        } else {
            // ✅ Se usuário não está ativo, mostrar INICIAR
            toggleBtn.innerHTML = '▶️ Iniciar';
            toggleBtn.classList.remove('btn-warning');
            toggleBtn.classList.add('btn-primary');
        }
    }
}

/**
 * Para todos os intervalos de display de timer
 */
function stopAllTimerDisplayUpdates() {
    Object.keys(timerDisplayIntervals).forEach(taskId => {
        clearInterval(timerDisplayIntervals[taskId]);
    });
    timerDisplayIntervals = {};
}

/**
 * Melhoria na função calculateCurrentTimerSeconds para usar cache
 */
const timerCalculationCache = new Map();
function calculateCurrentTimerSecondsOptimized(task) {
    if (!task || !task.timer) return 0;

    const cacheKey = `${task.id}_${task.timer.elapsedMs}_${task.timer.running}`;
    const now = Date.now();

    // Cache por 50ms para evitar recálculos excessivos
    const cached = timerCalculationCache.get(cacheKey);
    if (cached && (now - cached.timestamp) < 50) {
        return cached.value;
    }

    let totalSeconds = Math.floor(task.timer.elapsedMs / 1000);

    if (task.timer.running && task.timer.activeUsers && task.timer.activeUsers.length > 0) {
        const earliestStart = Math.min(...task.timer.activeUsers.map(u => u.startedAt));
        const sessionSeconds = Math.floor((now - earliestStart) / 1000);
        totalSeconds += sessionSeconds;
    }

    const result = Math.max(0, totalSeconds);

    // Armazenar no cache
    timerCalculationCache.set(cacheKey, {
        value: result,
        timestamp: now
    });

    // Limpar cache antigo (manter apenas últimas 10 entradas)
    if (timerCalculationCache.size > 10) {
        const firstKey = timerCalculationCache.keys().next().value;
        timerCalculationCache.delete(firstKey);
    }

    return result;
}

/**
 * Wrapper para usar a função otimizada ou fallback
 */
if (typeof calculateCurrentTimerSeconds === 'undefined') {
    window.calculateCurrentTimerSeconds = calculateCurrentTimerSecondsOptimized;
}

/**
 * Pausa TODOS os timers ativos ao finalizar uma tarefa
 */
async function stopAllTimersOnTaskComplete(taskId) {
    console.log('🏁 [TIMER] Finalizando card - parando TODOS os timers:', taskId);

    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.timer || !task.timer.activeUsers || task.timer.activeUsers.length === 0) {
        console.log('✅ [TIMER] Nenhum timer ativo para pausar');
        return;
    }

    // Parar localmente primeiro
    if (task.timer) {
        task.timer.running = false;
        task.timer.activeUsers = [];
        task.timer.startedAt = null;
        stopTaskTimerInterval(task.id);

        if (timerDisplayIntervals[task.id]) {
            clearInterval(timerDisplayIntervals[task.id]);
            delete timerDisplayIntervals[task.id];
        }
    }

    // Notificar backend para parar todos os timers
    try {
        // ✅ NOVO: Usar /api/timers/pausar
        // ✅ CORRIGIDO: Obter tempo_execucao_id correto
        const timersResp = await fetchAPI('/api/timers/ativos?area_id=' + currentAreaId, {
            method: 'GET'
        });

        if (timersResp.ok) {
            const timersData = await timersResp.json();
            const meuTimer = timersData.timers?.find(t =>
                t.tarefa_id === taskId && t.usuario_id === currentUser.id
            );

            if (meuTimer) {
                await fetchAPI('/api/timers/pausar', {
                    method: 'POST',
                    body: JSON.stringify({
                        tempo_execucao_id: meuTimer.id
                    })
                });
            }
        }
        console.log('✅ [TIMER] Todos os timers pausados no backend');
    } catch (error) {
        console.warn('⚠️ [TIMER] Erro ao pausar timers no backend:', error);
    }

    // Sincronizar imediatamente
    await syncTimersFromBackend();
}

/**
 * Melhorar a renderização de usuários ativos
 */
function renderActiveTimerUsersEnhanced(task) {
    const container = document.getElementById('activeTimerUsers');
    if (!container || !task || !task.timer) return;

    const allUsers = getTaskTimerUsersSnapshot(task);
    const activeCount = allUsers.filter(u => u.active).length;
    const pausedCount = allUsers.length - activeCount;
    const summaryText = `Usuarios: ${activeCount} ativo(s) • ${pausedCount} pausado(s)`;
    const renderKey = `${task.id}|` + allUsers
        .map(u => `${u.id}:${u.active ? 1 : 0}:${String(u.name || '').trim().toLowerCase()}`)
        .join('|');

    if (allUsers.length === 0) {
        // Try to load roster once if empty
        if (typeof loadTaskTimerRoster === 'function' && isOnlineMode) {
            loadTaskTimerRoster(task.id).then(() => renderActiveTimerUsers(task));
        }
        container.innerHTML = `
            <div class="no-active-users">
                <span class="no-users-icon">😴</span>
                <span>Nenhum usuário trabalhando no momento</span>
            </div>
        `;
        container.classList.remove('has-users');
        container.dataset.timerRenderKey = '';
        return;
    }

    if (container.dataset.timerRenderKey === renderKey) {
        const summaryEl = container.querySelector('.active-users-header span');
        if (summaryEl && summaryEl.textContent !== summaryText) {
            summaryEl.textContent = summaryText;
        }

        allUsers.forEach(user => {
            const timerEl = document.getElementById(`active-user-timer-${task.id}-${user.id}`);
            if (timerEl) {
                timerEl.textContent = `⏱️ ${formatTime(Number(user.displaySeconds || 0) || 0)}`;
            }
        });

        if (activeCount > 0) {
            startIndividualUserTimerUpdates({ id: task.id, timer: { activeUsers: allUsers.filter(u => u.active) } });
        } else {
            stopAllUserTimerUpdates(task.id);
        }
        return;
    }

    container.classList.add('has-users');
    container.dataset.timerRenderKey = renderKey;

    const usersHTML = allUsers.map(user => {
        const userSeconds = Number(user.displaySeconds || 0) || 0;
        const userTimeStr = formatTime(userSeconds);
        const isCurrentUser = currentUser && user.id === currentUser.id;
        const initials = user.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : '??';
        const statusLabel = user.active ? '<span class="timer-status-active">ativo</span>' : '<span class="timer-status-paused">pausado</span>';

        return `
            <div class="active-timer-user ${user.active ? 'is-active' : 'is-paused'} ${isCurrentUser ? 'current-user' : ''}">
                <div class="user-info">
                    <span class="user-avatar">${escapeHtml(initials)}</span>
                    <span class="user-name">
                        ${escapeHtml(user.name || 'Usuário')} 
                        ${isCurrentUser ? '<span class="user-badge">(você)</span>' : ''}
                        ${statusLabel}
                    </span>
                </div>
                <div class="user-timer">
                    <span class="user-time" id="active-user-timer-${task.id}-${user.id}">⏱️ ${userTimeStr}</span>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="active-users-header">
            <span>${summaryText}</span>
        </div>
        <div class="active-users-list">
            ${usersHTML}
        </div>
    `;

    if (activeCount > 0) {
        startIndividualUserTimerUpdates({ id: task.id, timer: { activeUsers: allUsers.filter(u => u.active) } });
    } else {
        stopAllUserTimerUpdates(task.id);
    }
}


// Alias (compatibilidade): o código antigo chama renderActiveTimerUsers()
function renderActiveTimerUsers(task) {
    return renderActiveTimerUsersEnhanced(task);
}

// Substituir a função original se existir
if (typeof renderActiveTimerUsers !== 'undefined') {
    const originalRenderActiveTimerUsers = window.renderActiveTimerUsers;
    window.renderActiveTimerUsers = function (task) {
        renderActiveTimerUsersEnhanced(task);
    };
}

/**
 * Indicador de sincronização visual
 */
function showSyncIndicator() {
    let indicator = document.getElementById('timerSyncIndicator');

    if (!indicator) {
        indicator = document.createElement('div');
        indicator.id = 'timerSyncIndicator';
        indicator.className = 'sync-indicator';
        indicator.innerHTML = '<span class="sync-icon">🔄</span><span>Sincronizando...</span>';
        document.body.appendChild(indicator);
    }

    indicator.classList.add('syncing');

    setTimeout(() => {
        indicator.classList.remove('syncing');
    }, 1000);
}

/**
 * Melhorar o início do intervalo de sincronização
 */
const originalStartTimerSyncInterval = typeof startTimerSyncInterval !== 'undefined' ? startTimerSyncInterval : null;
if (originalStartTimerSyncInterval) {
    window.startTimerSyncInterval = function () {
        originalStartTimerSyncInterval();
        console.log('🚀 [TIMER] Sincronização otimizada ativada (2s)');
    };
}

/**
 * Melhorar a sincronização com indicador visual
 */
const originalSyncTimersFromBackend = typeof syncTimersFromBackend !== 'undefined' ? syncTimersFromBackend : null;
if (originalSyncTimersFromBackend) {
    window.syncTimersFromBackend = async function () {
        showSyncIndicator();
        await originalSyncTimersFromBackend();
    };
}

/**
 * Limpar recursos ao sair
 */
window.addEventListener('beforeunload', () => {
    stopAllTimerDisplayUpdates();
    timerCalculationCache.clear();
});

console.log('✅ [TIMER] Sistema de timer multi-usuário otimizado carregado');

// =====================================================================
// FIM DAS FUNÇÕES OTIMIZADAS DE TIMER
// =====================================================================

window.editTemplateFromModal = editTemplateFromModal;
window.closeCreateTaskModal = closeCreateTaskModal;
window.submitNewTask = submitNewTask;

// =====================================================================
// INICIALIZAR
// =====================================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTemplateSystem);
} else {
    setTimeout(initTemplateSystem, 500);
}


// SISTEMA DE CAMPOS PERSONALIZADOS
// ========================================================================

function renderCustomFieldsInModal(campos) {
    const container = document.getElementById('customFieldsContainer');
    if (!container) {
        console.warn('⚠️ Container customFieldsContainer não encontrado');
        return;
    }

    container.innerHTML = '';

    if (!campos || campos.length === 0) {
        container.innerHTML = '<p class="no-fields">Nenhum campo personalizado</p>';
        return;
    }

    campos.forEach(campo => {
        const fieldHTML = `
            <div class="form-group custom-field">
                <label for="field_${campo.key}">
                    ${campo.label}
                    ${campo.required ? '<span class="required">*</span>' : ''}
                </label>
                ${getInputHTML(campo)}
            </div>
        `;
        container.insertAdjacentHTML('beforeend', fieldHTML);
    });

    setupEmailValidation(container);
    applyDateConstraints(container);

    // ✅ Aplicar máscaras nos campos após renderização
    setTimeout(() => {
        aplicarMascarasNoCampos();
    }, 100);

    console.log(`✅ ${campos.length} campos personalizados renderizados`);
}

/**
 * Aplica máscaras em campos que já possuem valores
 */
function aplicarMascarasNoCampos() {
    document.querySelectorAll('[data-campo-personalizado]').forEach(input => {
        const key = input.dataset.campoPersonalizado;
        const campo = currentTemplate?.campos?.find(c => c.key === key);

        if (!campo) return;

        // Se o campo já tem valor, aplica a máscara
        if (input.value && input.value.trim() !== '') {
            if (campo.type === 'tel') {
                aplicarMascaraTelefone(input);
            } else if (campo.type === 'currency') {
                // Para currency, precisa converter o valor numérico para formato com máscara
                const valorNumerico = parseFloat(input.value);
                if (!isNaN(valorNumerico)) {
                    input.value = (valorNumerico * 100).toString();
                    aplicarMascaraValor(input);
                }
            }
        }
    });
}

function getInputHTML(campo) {
    const common = `
        id="field_${campo.key}"
        name="${campo.key}"
        data-campo-personalizado="${campo.key}"
        class="form-control"
        ${campo.required ? 'required' : ''}
        placeholder="${campo.placeholder || ''}"
    `;

    switch (campo.type) {
        case 'textarea':
            return `<textarea ${common} rows="3"></textarea>`;

        case 'date':
            return `<input type="date" ${common}${shouldAllowPastDateField(campo.key) ? ' data-allow-past="1"' : ''}>`;

        case 'datetime':
            return `<input type="datetime-local" ${common}>`;

        case 'currency':
            return `
                <div class="input-group">
                    <input type="text" ${common} 
                        oninput="aplicarMascaraValor(this)">
                </div>
            `;

        case 'number':
            return `<input type="number" step="0.01" ${common}>`;

        case 'tel':
            return `<input type="tel" ${common}
                oninput="aplicarMascaraTelefone(this)"
                maxlength="15">`;

        case 'email':
            return `<input type="email" ${common}>`;

        case 'url':
            return `<input type="url" ${common}>`;

        case 'checkbox':
            return `
                <div class="form-check">
                    <input type="checkbox" ${common} class="form-check-input">
                    <label class="form-check-label" for="field_${campo.key}">
                        ${campo.label}
                    </label>
                </div>
            `;

        default:
            return `<input type="text" ${common}>`;
    }
}

function coletarDadosPersonalizados() {
    const dados = {};

    document.querySelectorAll('[data-campo-personalizado]').forEach(input => {
        const key = input.dataset.campoPersonalizado;
        let value;

        // Identifica o tipo de campo pelo campo mais próximo
        const campoInfo = currentTemplate?.campos?.find(c => c.key === key);
        const tipo = campoInfo?.type || input.type;

        if (input.type === 'checkbox') {
            value = input.checked;
        } else if (tipo === 'currency') {
            // Remove a máscara de valor e converte para número
            value = removerMascaraValor(input.value);
        } else if (tipo === 'tel') {
            // Remove a máscara de telefone
            value = removerMascaraTelefone(input.value);
        } else if (input.type === 'number' || input.step === '0.01') {
            value = input.value ? parseFloat(input.value) : null;
        } else {
            value = input.value.trim();
        }

        if (value !== '' && value !== null && value !== false) {
            dados[key] = value;
        }
    });

    console.log('📊 Dados personalizados coletados:', dados);
    return dados;
}

async function createTaskWithCustomFields(taskData) {
    try {
        const token = sessionStorage.getItem('authToken');

        if (!token) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Sessão expirada',
                message: 'Faça login novamente'
            });
            return;
        }

        if (!currentAreaId) {
            showToast({
                icon: '⚠️',
                type: 'error',
                title: 'Erro',
                message: 'Área não identificada'
            });
            return;
        }

        const dadosPersonalizados = coletarDadosPersonalizados();

        const payload = {
            titulo: taskData.titulo,
            descricao: taskData.descricao || '',
            coluna_id: taskData.coluna_id,
            prioridade: taskData.prioridade || 'media',
            visibility_scope: taskData.visibility_scope || 'area',
            is_principal: taskData.is_principal || false,
            dados_personalizados: dadosPersonalizados
        };

        console.log('📤 Criando tarefa com dados personalizados:', payload);

        // ✅ CORRIGIDO: Usar rota correta /api/tarefas
        const response = await fetch(`${API_BASE_URL}/api/tarefas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            showToast({
                icon: '🔒',
                type: 'error',
                title: 'Não autorizado',
                message: 'Faça login novamente'
            });
            setTimeout(() => {
                sessionStorage.clear();
                window.location.href = 'LoginCRM.html';
            }, 1500);
            return;
        }

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Erro da API:', errorText);
            throw new Error(`Erro ${response.status}`);
        }

        const result = await response.json();

        console.log('✅ Tarefa criada:', result);

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Tarefa criada!',
            message: `"${taskData.titulo}" criada com sucesso`
        });

        const modal = document.getElementById('createTaskModal');
        if (modal) {
            modal.style.display = 'none';
        }

        if (typeof loadTasksFromAPI === 'function') {
            await loadTasksFromAPI();
        }

        if (typeof renderBoard === 'function') {
            renderBoard();
        }

        return result;

    } catch (error) {
        console.error('❌ Erro ao criar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: error.message || 'Erro ao criar tarefa'
        });
    }
}



console.log('✅ Funções de campos personalizados carregadas');

// Expor helpers
window.saveCardNote = saveCardNote;
window.saveNotaInterna = saveNotaInterna;
window.addCardComment = addCardComment;

// ✅ NOVA FUNÇÃO: Verificar se usuário tem timer ativo nesta tarefa
async function verificarTimerAtivoUsuario(tarefaId, areaId) {
    try {
        console.log('🔍 [TIMER] Verificando timer ativo do usuário para tarefa:', tarefaId);

        const response = await fetchAPI(`/api/timers/usuario/${currentUser.id}/${tarefaId}?area_id=${areaId}`, {
            method: 'GET'
        });

        if (!response.ok) {
            console.warn('⚠️ Erro ao verificar timer:', response.status);
            return;
        }

        const data = await response.json();
        console.log('📊 Resposta do backend:', data);

        if (data.tem_timer_ativo && data.timer) {
            console.log('✅ Timer ativo encontrado:', data.timer);

            // ✅ ATUALIZAR ESTADO DO TIMER
            if (!currentTask.timer) {
                currentTask.timer = { elapsedMs: 0, running: false, startedAt: null, activeUsers: [] };
            }

            // ✅ Calcular startedAt baseado na duração
            const duracaoSeg = data.timer.duracao_segundos || 0;
            const startedAt = duracaoSeg > 0 ? Date.now() - (duracaoSeg * 1000) : Date.now();
            const rosterEntry = Array.isArray(currentTask.timer.userRoster)
                ? currentTask.timer.userRoster.find(u => String(u.id) === String(currentUser.id))
                : null;
            const baseSeconds = Number(rosterEntry?.totalSeconds || 0) || 0;

            currentTask.timer.running = true;
            currentTask.timer.timerId = data.timer.id;
            currentTask.timer.startedAt = startedAt;
            // ✅ CORRIGIDO: activeUsers deve ser array de OBJETOS, não IDs
            currentTask.timer.activeUsers = [{
                id: currentUser.id,
                name: currentUser.name || currentUser.nome || 'Usuário',
                startedAt: startedAt,
                baseSeconds: baseSeconds
            }];

            // ✅ Re-renderizar usuários ativos
            renderActiveTimerUsers(currentTask);

            // ✅ ATUALIZAR BOTÃO PARA MOSTRAR "FINALIZAR"
            const btn = document.getElementById('toggleTimerBtn');
            if (btn) {
                btn.innerHTML = '⏹️ Finalizar';
                btn.classList.remove('btn-primary');
                btn.classList.add('btn-warning');
            }

            // ✅ INICIAR INTERVALO DE ATUALIZAÇÃO
            // startTimerUpdateInterval(currentTask.id); // Função removida - usar renderização automática
        } else {
            console.log('ℹ️ Nenhum timer ativo para este usuário nesta tarefa');

            // ✅ ATUALIZAR BOTÃO PARA MOSTRAR "INICIAR"
            const btn = document.getElementById('toggleTimerBtn');
            if (btn) {
                btn.innerHTML = '▶️ Iniciar';
                btn.classList.remove('btn-warning');
                btn.classList.add('btn-primary');
            }
        }
    } catch (error) {
        console.error('❌ Erro ao verificar timer ativo:', error);
    }
}


// =============================================================
// FUNÇÃO: Pausar Timer do Painel de Timers Ativos
// =============================================================

// Flag para evitar cliques duplos
let isPausingTimer = false;

async function pauseTimerFromPanel(tempoExecucaoId, tarefaId, usuarioId, areaId, options = {}) {
    // ✅ Evitar cliques duplos
    if (isPausingTimer) {
        console.warn('⚠️ [PAUSE] Já está pausando um timer, ignorando clique');
        return;
    }

    if (!tempoExecucaoId) {
        console.error('❌ [PAUSE] tempoExecucaoId não fornecido');
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'ID do timer inválido'
        });
        return;
    }
    const silent = !!options.silent;
    const skipRefresh = !!options.skipRefresh;
    const timerUserId = usuarioId;
    const timerAreaId = areaId;

    if (!canManageTimerForUser(timerUserId, timerAreaId)) {
        if (!silent) {
            showToast({
                icon: '🚫',
                type: 'error',
                title: 'Sem permissão',
                message: 'Você não pode encerrar este timer'
            });
        }
        return;
    }

    isPausingTimer = true;
    console.log(`⏸️ [PAUSE] Iniciando pausa do timer ID ${tempoExecucaoId}...`);

    try {
        const response = await fetchAPI('/api/timers/pausar', {
            method: 'POST',
            body: JSON.stringify({
                tempo_execucao_id: tempoExecucaoId
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Erro ao pausar timer');
        }

        const data = await response.json();
        console.log('✅ [PAUSE] Timer pausado:', data);

        const pausedTask = tasks.find(t => String(t.id) === String(tarefaId));
        if (pausedTask) {
            ensureTaskTimerShape(pausedTask);
            const totalBeforePause = calculateCurrentTimerSeconds(pausedTask);
            const activeUser = pausedTask.timer.activeUsers.find(u => String(u.id) === String(timerUserId));
            const pausedUserName = activeUser?.name || (typeof getUserNameById === 'function' ? getUserNameById(timerUserId) : `Usuário ${timerUserId}`);
            const sessionDurationUsuario = (activeUser && Number.isFinite(Number(activeUser.startedAt)))
                ? safeDiffSeconds(Number(activeUser.startedAt))
                : (Number(data?.duracao_segundos || 0) || 0);

            markTimerAsPaused(pausedTask.id, timerUserId);
            applyLocalUserPause(pausedTask, timerUserId, sessionDurationUsuario, pausedUserName);
            pausedTask.timer.activeUsers = pausedTask.timer.activeUsers.filter(u => String(u.id) !== String(timerUserId));

            if (pausedTask.timer.activeUsers.length === 0) {
                pausedTask.timer.elapsedMs = Math.max(
                    Number(pausedTask.timer.elapsedMs || 0) || 0,
                    totalBeforePause * 1000
                );
                pausedTask.timer.running = false;
                pausedTask.timer.startedAt = null;
                stopTaskTimerInterval(pausedTask.id);
            }

            if (currentTask && String(currentTask.id) === String(pausedTask.id)) {
                updateTimerDisplay(currentTask);
                renderActiveTimerUsers(currentTask);
            }
        }

        // ✅ Sincronizar com o backend (fonte de verdade)
        if (isOnlineMode && typeof syncTimersFromBackend === 'function') {
            await syncTimersFromBackend();
            renderBoard();
        }

        if (pausedTask && typeof loadTaskTimerRoster === 'function') {
            loadTaskTimerRoster(pausedTask.id).then(() => {
                if (currentTask && String(currentTask.id) === String(pausedTask.id)) {
                    renderActiveTimerUsers(currentTask);
                }
                renderBoard();
            }).catch(() => { });
        }

        // Atualizar painel e indicador
        if (!skipRefresh) {
            await refreshTimerPanel();
            await updateTimerIndicator();
        }

        const duracaoFormatada = formatarSegundosAmigavel(data.duracao_segundos || 0);

        if (!silent) {
            showToast({
                icon: '⏹️',
                type: 'success',
                title: 'Timer encerrado',
                message: `Tempo registrado: ${duracaoFormatada}`
            });
        }

    } catch (error) {
        console.error('❌ [PAUSE] Erro ao pausar timer:', error);
        if (!silent) {
            showToast({
                icon: '❌',
                type: 'error',
                title: 'Erro ao encerrar timer',
                message: error.message
            });
        }
        throw error;
    } finally {
        // ✅ Sempre resetar a flag
        isPausingTimer = false;
    }
}
// Cache para evitar piscada
let lastTimersCache = null;
let lastTimersJSON = null;

// ✅ Controle de debounce para evitar chamadas simultâneas
let isRefreshingTimerPanel = false;
let refreshTimerPanelTimeout = null;

// =============================================================
// FUNÇÃO: Atualizar Painel de Timers Ativos
// =============================================================

async function refreshTimerPanel() {
    // ✅ DEBOUNCE: Se já há um refresh em andamento, não iniciar outro
    if (isRefreshingTimerPanel) {
        console.log("⏭️ [REFRESH] Já está atualizando, pulando chamada duplicada");
        return;
    }

    try {
        isRefreshingTimerPanel = true;
        console.log("🔄 [REFRESH] Atualizando painel de timers...");

        const limitToArea = shouldLimitTimersToArea();
        let scopeAreaId = limitToArea ? getTimerScopeAreaId() : null;

        if (!scopeAreaId && limitToArea) {
            const params = new URLSearchParams(window.location.search);
            scopeAreaId = params.get("area_id") || null;
        }

        if (limitToArea && !scopeAreaId) {
            console.warn("⚠️ [REFRESH] area_id não encontrado");
            updateTimerPanel([]);
            updateTimerBadge(0);
            return;
        }

        const response = await fetchTimersAtivos(scopeAreaId);

        if (!response.ok) {
            if (response.status === 404) {
                console.warn("⚠️ [REFRESH] Endpoint de timers não disponível (404). Limpando painel.");
                updateTimerPanel([]);
                updateTimerBadge(0);
                return;
            }
            throw new Error("Erro ao buscar timers ativos");
        }

        const data = await response.json();

        // ✅ CORRIGIDO: O backend retorna 'timers' como array direto
        // Estrutura: { total_ativos: 1, timers: [{ id, tarefa_id, usuario_id, area_id, inicio, duracao_segundos }] }
        let timers = (data.timers || []).slice();
        if (scopeAreaId) {
            timers = timers.filter(t => String(t.area_id) === String(scopeAreaId));
        }
        const snapshotAt = Date.now();

        const mappedTimers = timers.map(t => ({
            id: t.id,
            tarefa_id: t.tarefa_id,
            usuario_id: t.usuario_id,
            usuario_nome: t.usuario_nome || `Usuário ${t.usuario_id}`,
            area_id: t.area_id,
            inicio: t.inicio,
            duracao_segundos: t.duracao_segundos || 0,
            _snapshotAt: snapshotAt
        }));

        // Comparar com cache para evitar piscada
        const timersJSON = JSON.stringify(mappedTimers.map(t => ({
            id: t.id,
            tarefa_id: t.tarefa_id,
            usuario_id: t.usuario_id,
            usuario_nome: t.usuario_nome,
            area_id: t.area_id,
            inicio: t.inicio,
            duracao_segundos: t.duracao_segundos
        })));
        if (timersJSON === lastTimersJSON) {
            console.log("[CACHE HIT] Dados nao mudaram");
            if (isPanelOpen) {
                updateTimerPanelLiveDurations(mappedTimers);
                startTimerPanelRealtimeUpdates();
            }
            return; // Não atualizar se não mudou
        }

        lastTimersJSON = timersJSON;
        lastTimersCache = mappedTimers;

        console.log(`✅ [REFRESH] ${mappedTimers.length} timer(s) - ATUALIZANDO`);

        cachedIndicatorTimers = mappedTimers;
        lastTimerIndicatorFetchAt = snapshotAt;
        updateTimerPanel(getLiveIndicatorTimers(mappedTimers));
        if (isPanelOpen) {
            updateTimerPanelLiveDurations(mappedTimers);
            startTimerPanelRealtimeUpdates();
        }
        updateTimerBadge(mappedTimers.length);

    } catch (error) {
        console.error("❌ [REFRESH] Erro ao atualizar painel:", error);
    } finally {
        // ✅ Sempre resetar flag para permitir próximas atualizações
        isRefreshingTimerPanel = false;
    }
}

// =============================================================================
// EXPORTAÇÃO DE RELATÓRIOS DE TIMERS
// =============================================================================

/**
 * Formatar segundos para formato HH:MM:SS
 */
function formatarDuracaoParaExcel(segundos) {
    if (!segundos || !Number.isFinite(segundos)) return { hhmmss: '00:00:00', horas: 0 };

    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segs = Math.floor(segundos % 60);

    const hhmmss = `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
    const horasDecimais = Number((segundos / 3600).toFixed(2));

    return { hhmmss, horas: horasDecimais };
}

/**
 * Gerar e exportar relatório completo de timers em Excel
 */
async function gerarRelatorioTimers() {
    try {
        console.log('📊 Iniciando geração de relatório de timers...');

        showToast({
            icon: '⏳',
            type: 'info',
            title: 'Gerando relatório',
            message: 'Coletando dados dos timers...'
        });

        // Buscar todos os timers (tanto ativos quanto histórico)
        const response = await fetchAPI('/api/timers/relatorio', {
            method: 'GET'
        });

        if (!response.ok) {
            // Fallback: tentar buscar apenas ativos se endpoint não existir
            console.warn('Endpoint /api/timers/relatorio não disponível, usando apenas timers ativos');
            const reportAreaId = currentAreaId || null;
            const activeUrl = reportAreaId
                ? `/api/timers/ativos?area_id=${encodeURIComponent(reportAreaId)}`
                : '/api/timers/ativos';
            const activeResponse = await fetchAPI(activeUrl, { method: 'GET' });

            if (!activeResponse.ok) {
                throw new Error('Não foi possível buscar dados de timers');
            }

            const activeData = await activeResponse.json();
            const timers = (activeData.timers || []).filter(t => recordBelongsToArea(t, reportAreaId));

            await exportarTimersParaExcel(timers, true);
            return;
        }

        const data = await response.json();
        const timers = data.timers || data || [];

        console.log(`✅ Coletados ${timers.length} registros de timer`);

        if (timers.length === 0) {
            showToast({
                icon: '⚠️',
                type: 'warning',
                title: 'Sem dados',
                message: 'Não há registros de timers para exportar'
            });
            return;
        }

        await exportarTimersParaExcel(timers, false);

    } catch (error) {
        console.error('❌ Erro ao gerar relatório:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível gerar o relatório: ' + error.message
        });
    }
}

/**
 * Exportar timers para Excel com formatação adequada
 */
async function exportarTimersParaExcel(timers, apenasAtivos = false) {
    // Verificar se SheetJS está disponível
    if (typeof XLSX === 'undefined') {
        console.warn('SheetJS não disponível, exportando como CSV');
        exportarTimersParaCSV(timers);
        return;
    }

    // Preparar dados para o Excel
    const dadosExcel = [];

    timers.forEach(timer => {
        const duracao = formatarDuracaoParaExcel(timer.duracao_segundos || 0);

        // Formatar datas
        const dataInicio = timer.inicio ? new Date(timer.inicio) : null;
        const dataFim = timer.fim ? new Date(timer.fim) : null;

        const status = timer.fim ? 'Encerrado' : 'Ativo';

        dadosExcel.push({
            'ID Timer': timer.id || '',
            'Tarefa': timer.tarefa_titulo || timer.tarefa_id || '(Sem título)',
            'Usuário': timer.usuario_nome || `Usuário ${timer.usuario_id}`,
            'Área': timer.area_nome || timer.area_id || '',
            'Data/Hora Início': dataInicio ? dataInicio.toLocaleString('pt-BR') : '',
            'Data/Hora Fim': dataFim ? dataFim.toLocaleString('pt-BR') : '',
            'Duração (HH:MM:SS)': duracao.hhmmss,
            'Duração (horas)': duracao.horas,
            'Status': status,
            'Comentários': timer.comentarios || ''
        });
    });

    // Adicionar totalizadores
    const totalSegundos = timers.reduce((sum, t) => sum + (t.duracao_segundos || 0), 0);
    const totalDuracao = formatarDuracaoParaExcel(totalSegundos);

    dadosExcel.push({});
    dadosExcel.push({
        'ID Timer': 'TOTAL',
        'Duração (HH:MM:SS)': totalDuracao.hhmmss,
        'Duração (horas)': totalDuracao.horas
    });

    // Totais por usuário
    dadosExcel.push({});
    dadosExcel.push({ 'ID Timer': 'TOTAIS POR USUÁRIO' });

    const totaisPorUsuario = {};
    timers.forEach(timer => {
        const usuario = timer.usuario_nome || `Usuário ${timer.usuario_id}`;
        if (!totaisPorUsuario[usuario]) {
            totaisPorUsuario[usuario] = 0;
        }
        totaisPorUsuario[usuario] += (timer.duracao_segundos || 0);
    });

    Object.entries(totaisPorUsuario).forEach(([usuario, segundos]) => {
        const duracao = formatarDuracaoParaExcel(segundos);
        dadosExcel.push({
            'Usuário': usuario,
            'Duração (HH:MM:SS)': duracao.hhmmss,
            'Duração (horas)': duracao.horas
        });
    });

    // Totais por tarefa
    dadosExcel.push({});
    dadosExcel.push({ 'ID Timer': 'TOTAIS POR TAREFA' });

    const totaisPorTarefa = {};
    timers.forEach(timer => {
        const tarefa = timer.tarefa_titulo || `Tarefa ${timer.tarefa_id}`;
        if (!totaisPorTarefa[tarefa]) {
            totaisPorTarefa[tarefa] = 0;
        }
        totaisPorTarefa[tarefa] += (timer.duracao_segundos || 0);
    });

    Object.entries(totaisPorTarefa).forEach(([tarefa, segundos]) => {
        const duracao = formatarDuracaoParaExcel(segundos);
        dadosExcel.push({
            'Tarefa': tarefa,
            'Duração (HH:MM:SS)': duracao.hhmmss,
            'Duração (horas)': duracao.horas
        });
    });

    // Criar workbook e worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(dadosExcel);

    // Ajustar larguras das colunas
    const columnWidths = [
        { wch: 10 },  // ID Timer
        { wch: 30 },  // Tarefa
        { wch: 25 },  // Usuário
        { wch: 15 },  // Área
        { wch: 20 },  // Data/Hora Início
        { wch: 20 },  // Data/Hora Fim
        { wch: 18 },  // Duração (HH:MM:SS)
        { wch: 15 },  // Duração (horas)
        { wch: 12 },  // Status
        { wch: 40 }   // Comentários
    ];
    ws['!cols'] = columnWidths;

    // Adicionar worksheet ao workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Relatório de Timers');

    // Gerar arquivo
    const nomeArquivo = `relatorio_timers_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, nomeArquivo);

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Relatório gerado!',
        message: `${timers.length} registros exportados para ${nomeArquivo}`
    });

    console.log(`✅ Relatório exportado: ${nomeArquivo}`);
}

/**
 * Fallback: exportar como CSV se SheetJS não estiver disponível
 */
function exportarTimersParaCSV(timers) {
    const linhas = [];

    // Cabeçalho
    linhas.push('ID Timer,Tarefa,Usuário,Área,Data/Hora Início,Data/Hora Fim,Duração (HH:MM:SS),Duração (horas),Status,Comentários');

    // Dados
    timers.forEach(timer => {
        const duracao = formatarDuracaoParaExcel(timer.duracao_segundos || 0);
        const dataInicio = timer.inicio ? new Date(timer.inicio).toLocaleString('pt-BR') : '';
        const dataFim = timer.fim ? new Date(timer.fim).toLocaleString('pt-BR') : '';
        const status = timer.fim ? 'Encerrado' : 'Ativo';

        const linha = [
            timer.id || '',
            `"${(timer.tarefa_titulo || timer.tarefa_id || '(Sem título)').replace(/"/g, '""')}"`,
            `"${(timer.usuario_nome || `Usuário ${timer.usuario_id}`).replace(/"/g, '""')}"`,
            timer.area_nome || timer.area_id || '',
            dataInicio,
            dataFim,
            duracao.hhmmss,
            duracao.horas,
            status,
            `"${(timer.comentarios || '').replace(/"/g, '""')}"`
        ].join(',');

        linhas.push(linha);
    });

    // Criar blob e fazer download
    const csv = linhas.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', `relatorio_timers_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Relatório gerado!',
        message: `${timers.length} registros exportados (CSV)`
    });
}

// Tornar função global
if (typeof window !== 'undefined') {
    window.gerarRelatorioTimers = gerarRelatorioTimers;
}


// =============================================================
// FUNÇÃO: Atualizar Badge de Contagem
// =============================================================

function updateTimerBadge(count) {
    const badge = document.getElementById('timerIndicator');
    const countBadge = document.getElementById('timerCountBadge');
    const countDisplay = document.getElementById('timerCountDisplay');

    if (!badge) return;

    if (count > 0) {
        badge.style.display = 'flex';
        if (countBadge) countBadge.textContent = count;
        if (countDisplay) countDisplay.textContent = `${count} timer(s) ativo(s)`;
    } else {
        badge.style.display = 'none';
        if (countDisplay) countDisplay.textContent = 'Nenhum timer ativo';
    }
}

// =============================================================
// FUNÇÃO: Abrir Painel de Timers
// =============================================================

function showTimersPanel() {
    const modal = document.getElementById('timersModalOverlay');
    if (modal) {
        modal.style.display = 'flex';
        refreshTimerPanel();
    }
}

// =============================================================
// FUNÇÃO: Fechar Painel de Timers
// =============================================================

function closeTimersModal(event) {
    if (event && event.target.id !== 'timersModalOverlay') return;

    const modal = document.getElementById('timersModalOverlay');
    if (modal) {
        modal.style.display = 'none';
    }
}

// =============================================================
// FUNÇÃO: Iniciar Atualizações Automáticas
// =============================================================

let timerPanelInterval = null;

function startTimerPanelUpdates() {
    if (timerPanelInterval) clearInterval(timerPanelInterval);

    timerPanelInterval = setInterval(async () => {
        await refreshTimerPanel();
    }, 10000); // 10s para evitar piscada
}

// =============================================================
// FUNÇÃO: Parar Atualizações Automáticas
// =============================================================

function stopTimerPanelUpdates() {
    if (timerPanelInterval) {
        clearInterval(timerPanelInterval);
        timerPanelInterval = null;
    }
    stopTimerPanelRealtimeUpdates();
}

// Iniciar atualizações automáticas quando página carregar
document.addEventListener('DOMContentLoaded', () => {
    startTimerPanelUpdates();
});

// Parar atualizações quando página descarregar
window.addEventListener('beforeunload', () => {
    stopTimerPanelUpdates();
});


// =============================================================
// FUNÇÃO: Pausar Timer do Card
// =============================================================

async function pauseTimerFromCard(taskId) {
    try {
        console.log(`⏹️ [CARD] Pausando timer da tarefa ${taskId}...`);

        const response = await fetch(`http://localhost:8000/api/timers/${taskId}/pause`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                usuario_id: currentUser.id
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Erro ao pausar timer');
        }

        const data = await response.json();
        console.log('✅ [CARD] Timer pausado:', data);

        // Atualizar painel de timers
        await refreshTimerPanel();

        // Recarregar board para atualizar cards
        await loadBoard();

        const duracaoFormatada = formatarSegundosAmigavel(data.duracao_segundos || 0);

        showToast({
            icon: '⏹️',
            type: 'success',
            title: 'Timer encerrado',
            message: `Tempo registrado: ${duracaoFormatada}`
        });

    } catch (error) {
        console.error('❌ [CARD] Erro ao pausar timer:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao encerrar timer',
            message: error.message
        });
    }
}

// =============================================================================
// ✅ ITEM 1 - NOVAS FUNÇÕES ADICIONADAS
// =============================================================================

// =============================================================================
// B4 - COMENTÁRIOS EM SUBTAREFAS
// =============================================================================
function addSubtaskComment(subtaskId, commentText) {
    if (!commentText || !commentText.trim()) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Comentário vazio',
            message: 'Digite um comentário'
        });
        return;
    }

    const subtask = currentTask.subtasks.find(st => st.id === subtaskId);
    if (!subtask) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Subtarefa não encontrada'
        });
        return;
    }

    // ✅ B4 FIX: COMENTÁRIOS FICAM NA SUBTAREFA, NÃO NA TAREFA PAI
    if (!Array.isArray(subtask.comments)) {
        subtask.comments = [];
    }

    const newComment = {
        id: Date.now(),
        text: commentText.trim(),
        user: currentUser.name,
        user_id: currentUser.id,
        timestamp: new Date().toISOString(),
        type: 'subtask_comment'
    };

    subtask.comments.push(newComment);
    saveTasks();

    // Renderizar comentários da subtarefa se houver função
    if (typeof renderSubtaskComments === 'function') {
        renderSubtaskComments(subtaskId);
    }

    showToast({
        icon: '✅',
        type: 'success',
        title: 'Comentário adicionado',
        message: 'Comentário salvo na subtarefa'
    });
}

function renderSubtaskComments(subtaskId) {
    const subtask = currentTask.subtasks.find(st => st.id === subtaskId);
    const container = document.getElementById(`subtask-comments-${subtaskId}`);

    if (!container || !subtask) return;

    const comments = subtask.comments || [];

    if (comments.length === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); font-size: 13px;">Nenhum comentário</p>';
        return;
    }

    container.innerHTML = comments.map(comment => `
        <div class="comment-item" style="margin-bottom: 12px; padding: 10px; background: var(--hover-bg); border-radius: 8px;">
            <div class="comment-header" style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <strong style="font-size: 13px;">${escapeHtml(comment.user)}</strong>
                <small style="font-size: 12px; color: var(--text-secondary);">${formatDateTime(comment.timestamp)}</small>
            </div>
            <p style="font-size: 14px; margin: 0;">${escapeHtml(comment.text)}</p>
        </div>
    `).join('');
}

// =============================================================================
// B5 - FILTROS POR ÁREA
// =============================================================================
async function updateResponsibleFilter(areaId) {
    const filterSelect = document.getElementById('responsibleFilter');
    if (!filterSelect) return;

    filterSelect.innerHTML = '<option value="">Todos os responsáveis</option>';

    if (!areaId) {
        filterSelect.disabled = true;
        return;
    }

    await loadUsersForArea(areaId, true);

    const users = getAvailableUsers();

    if (users.length === 0) {
        filterSelect.innerHTML = '<option value="">Nenhum responsável nesta área</option>';
        filterSelect.disabled = true;
        return;
    }

    filterSelect.disabled = false;

    const sortedUsers = users.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    sortedUsers.forEach(user => {
        const option = document.createElement('option');
        option.value = user.id;
        option.textContent = user.name;
        filterSelect.appendChild(option);
    });

    console.log(`✅ B5: Filtro atualizado com ${users.length} responsáveis da área ${areaId}`);
}

function applyResponsibleFilter() {
    const filterSelect = document.getElementById('responsibleFilter');
    const selectedResponsibleId = filterSelect ? Number(filterSelect.value) : 0;

    const allCards = document.querySelectorAll('.task-card');

    allCards.forEach(card => {
        const taskId = Number(card.dataset.id);
        const task = tasks.find(t => t.id === taskId);

        if (!task) {
            card.style.display = 'none';
            return;
        }

        if (!selectedResponsibleId) {
            card.style.display = 'block';
            return;
        }

        const hasResponsible = (task.members || []).some(m =>
            Number(getMemberUserId(m)) === selectedResponsibleId
        );

        card.style.display = hasResponsible ? 'block' : 'none';
    });

    console.log(`✅ B5: Filtro aplicado - Responsável ID: ${selectedResponsibleId || 'Todos'}`);
}

// =============================================================================
// FUNÇÕES AUXILIARES
// =============================================================================
function updateCardInBoard(task) {
    const card = document.querySelector(`.task-card[data-id="${task.id}"]`);
    if (!card) return;

    const membersCount = card.querySelector('.card-members-count');
    if (membersCount) {
        const count = (task.members || []).length;
        membersCount.textContent = count;
        membersCount.style.display = count > 0 ? 'flex' : 'none';
    }

    const avatarsContainer = card.querySelector('.card-avatars');
    if (avatarsContainer) {
        renderCardAvatars(avatarsContainer, task.members || []);
    }
}

function renderCardAvatars(container, members) {
    if (!container) return;

    container.innerHTML = '';

    const maxVisible = 3;
    const visibleMembers = members.slice(0, maxVisible);
    const remaining = Math.max(0, members.length - maxVisible);

    visibleMembers.forEach(member => {
        const avatar = document.createElement('div');
        avatar.className = 'card-avatar';
        avatar.title = member.name || 'Responsável';

        if (member.avatar) {
            avatar.style.backgroundImage = `url(${member.avatar})`;
        } else {
            const initials = (member.name || 'U').substring(0, 2).toUpperCase();
            avatar.textContent = initials;
            avatar.style.background = getAvatarColor(member.name || 'User');
        }

        container.appendChild(avatar);
    });

    if (remaining > 0) {
        const moreAvatar = document.createElement('div');
        moreAvatar.className = 'card-avatar more';
        moreAvatar.textContent = `+${remaining}`;
        container.appendChild(moreAvatar);
    }
}

function getAvatarColor(name) {
    const colors = [
        '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
        '#f59e0b', '#10b981', '#06b6d4', '#3b82f6'
    ];
    const index = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[index % colors.length];
}
