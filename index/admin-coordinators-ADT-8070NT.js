
// ========================================================================

const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';
let allCoordinators = [];
let allAreas = [];
let allUsers = [];
let editingId = null;
let deletingCoordinator = null;
let currentUser = null;
let currentAreaTheme = null;
let currentThemeAreaId = null;

// ========================================================================
// HELPER PARA REQUISIÇÕES AUTENTICADAS
// ========================================================================

async function fetchWithAuth(url, options = {}) {
    const token = sessionStorage.getItem('authToken');
    if (!token) {
        window.location.href = 'LoginCRM.html';
        return null;
    }
    
    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok && (response.status === 401 || response.status === 403)) {
            sessionStorage.clear();
            window.location.href = 'LoginCRM.html';
            return null;
        }
        
        return response;
    } catch (error) {
        console.error('Erro na requisição:', error);
        return null;
    }
}

// ========================================================================
// INICIALIZAÇÃO
// ========================================================================

document.addEventListener('DOMContentLoaded', async () => {
    // ✅ CORRIGIDO: Garantir que o filtro padrão é 'active' (Apenas Ativos)
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.value = 'active';
    }
    
    await loadCurrentUser();
    await loadData();
    await loadTheme();
});

async function loadCurrentUser() {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios/me`);
        if (!response) return;
        
        currentUser = await response.json();
        
        // Atualizar UI com dados do usuário
        const nameEl = document.getElementById('userName');
        const avatarEl = document.getElementById('userAvatar');
        
        if (nameEl) nameEl.textContent = currentUser.nome;
        if (avatarEl) {
            const initials = currentUser.nome
                .split(' ')
                .map(n => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();
            avatarEl.textContent = initials;
        }
        
        // Verificar se é DEV
        if (currentUser.nivel_acesso !== 'dev') {
            showToast('Erro', 'Apenas DEV pode acessar esta página', 'error');
            setTimeout(() => window.location.href = 'access-control.html', 2000);
            return;
        }
        
        console.log('✅ DEV logado:', currentUser.nome);
        
    } catch (error) {
        console.error('Erro ao carregar usuário:', error);
    }
}

async function loadData() {
    try {
        // ✅ CORRIGIDO: Passar include_inativos=true para trazer inativos
        const usersResp = await fetchWithAuth(`${API_BASE_URL}/api/usuarios?include_inativos=true`);
        if (!usersResp) return;
        
        allUsers = await usersResp.json();
        
        // ✅ CORRIGIDO: Filtrar coordenadores (inclui ativos e inativos)
        allCoordinators = allUsers.filter(u => u.nivel_acesso === 'coordenador');
        
        // Carregar áreas
        const areasResp = await fetchWithAuth(`${API_BASE_URL}/api/areas`);
        if (areasResp) {
            allAreas = await areasResp.json();
        }
        
        console.log(`✅ Dados carregados: ${allCoordinators.length} coordenadores, ${allAreas.length} áreas`);
        
        updateStatistics();
        renderCoordinators();
        
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        showToast('Erro', 'Erro ao carregar dados', 'error');
    }
}

// ========================================================================
// ESTATÍSTICAS
// ========================================================================

function updateStatistics() {
    document.getElementById('totalCoordinators').textContent = allCoordinators.length;
    
    // Áreas que têm coordenadores atribuídos
    const coordIds = allCoordinators.map(c => c.id);
    const areasWithCoord = allAreas.filter(a => coordIds.includes(a.coordenador_id));
    document.getElementById('totalAreas').textContent = areasWithCoord.length;
    
    // Coordenadores ativos
    const activeCoords = allCoordinators.filter(c => c.ativo);
    document.getElementById('activeCoordinators').textContent = activeCoords.length;
}

// ========================================================================
// RENDERIZAR COORDENADORES
// ========================================================================

function renderCoordinators() {
    const container = document.getElementById('coordinatorsList');
    const emptyState = document.getElementById('emptyState');
    
    // ✅ CORRIGIDO: Garantir que o filtro padrão é 'active'
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter && (!statusFilter.value || statusFilter.value === '')) {
        statusFilter.value = 'active';
    }
    
    // ✅ CORRIGIDO: Mostrar coordenadores (ativos e inativos estão disponíveis)
    // Remover filtro padrão que ocultava inativos
    if (allCoordinators.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    // ✅ Chamar filterCoordinators para aplicar filtros
    filterCoordinators();
}

// Renderizar coordenadores filtrados
function renderFilteredCoordinators(coordinators) {
    const container = document.getElementById('coordinatorsList');
    const emptyState = document.getElementById('emptyState');
    
    if (coordinators.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    container.style.display = 'grid';
    emptyState.style.display = 'none';
    
    container.innerHTML = coordinators.map(coord => {
        // Áreas deste coordenador
        const coordAreas = allAreas.filter(a => a.coordenador_id === coord.id);
        
        // IDs das áreas
        const areaIds = coordAreas.map(a => a.id);
        
        // Usuários dessas áreas
        const coordUsers = allUsers.filter(u => areaIds.includes(u.area_id));
        
        // Admins dessas áreas
        const admins = coordUsers.filter(u => u.nivel_acesso === 'admin' || u.role === 'admin');
        
        // Iniciais do nome
        const initials = coord.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
        
        // Data de criação formatada
        const createdDate = coord.criado_em 
            ? new Date(coord.criado_em).toLocaleDateString('pt-BR')
            : '-';
        
        return `
            <div class="coordinator-card ${coord.ativo ? '' : 'inactive'}" data-coord-id="${coord.id}">
                <div class="coord-header">
                    <div class="coord-avatar">${initials}</div>
                    <div class="coord-info">
                        <h3 class="coord-name">${coord.nome}</h3>
                        <p class="coord-email">${coord.email}</p>
                        <p class="coord-username">@${coord.username}</p>
                    </div>
                    <span class="coord-status ${coord.ativo ? 'active' : 'inactive'}">
                        ${coord.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                </div>
                
                <div class="coord-body">
                    <div class="coord-stats">
                        <div class="coord-stat">
                            <div class="coord-stat-value">${coordAreas.length}</div>
                            <div class="coord-stat-label">Áreas</div>
                        </div>
                        <div class="coord-stat">
                            <div class="coord-stat-value">${coordUsers.length}</div>
                            <div class="coord-stat-label">Usuários</div>
                        </div>
                        <div class="coord-stat">
                            <div class="coord-stat-value">${admins.length}</div>
                            <div class="coord-stat-label">Admins</div>
                        </div>
                    </div>
                    
                    ${coordAreas.length > 0 ? `
                        <div class="coord-areas">
                            <div class="areas-title">Áreas Gerenciadas</div>
                            <div class="area-tags">
                                ${coordAreas.slice(0, 3).map(a => `
                                    <div class="area-tag" style="border-left: 3px solid ${a.cor_tema};">
                                        <div class="area-dot" style="background: ${a.cor_tema};"></div>
                                        ${a.nome}
                                    </div>
                                `).join('')}
                                ${coordAreas.length > 3 ? `
                                    <div class="area-tag more">+${coordAreas.length - 3} mais</div>
                                ` : ''}
                            </div>
                        </div>
                    ` : `
                        <div class="coord-areas empty">
                            <div class="areas-title">Nenhuma área atribuída</div>
                            <p class="areas-hint">Este coordenador ainda não possui áreas</p>
                        </div>
                    `}
                    
                    <div class="coord-meta">
                        <span class="meta-item">
                            <span class="meta-icon">📅</span>
                            Criado em: ${createdDate}
                        </span>
                    </div>
                </div>
                
                <div class="coord-footer">
                    <button class="coord-btn view" onclick="viewCoordinator(${coord.id})" title="Ver Detalhes">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                        Ver Detalhes
                    </button>
                    <button class="coord-btn edit" onclick="editCoordinator(${coord.id})" title="Editar">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                        Editar
                    </button>
                    <button class="coord-btn delete" onclick="openDeleteModal(${coord.id})" title="Excluir">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                        Excluir
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ========================================================================
// FILTRAR COORDENADORES
// ========================================================================

function filterCoordinators() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    
    // ✅ CORRIGIDO: Filtro padrão agora mostra TODOS (ativos + inativos)
    const filtered = allCoordinators.filter(coord => {
        const matchesSearch = coord.nome.toLowerCase().includes(searchTerm) || 
                            coord.email.toLowerCase().includes(searchTerm) ||
                            coord.username.toLowerCase().includes(searchTerm);
        // Se statusFilter for 'all', mostrar TODOS
        // Se for 'active', mostrar apenas ativos
        // Se for 'inactive', mostrar apenas inativos
        const matchesStatus = statusFilter === 'all' || 
                             (statusFilter === 'active' && coord.ativo) ||
                             (statusFilter === 'inactive' && !coord.ativo);
        return matchesSearch && matchesStatus;
    });
    
    // ✅ Garantir que o filtro padrão é 'active'
    const filterSelect = document.getElementById('statusFilter');
    if (!filterSelect.value || filterSelect.value === '') {
        filterSelect.value = 'active';
    }
    
    renderFilteredCoordinators(filtered);
}


// ========================================================================
// MODAL CRIAR/EDITAR COORDENADOR
// ========================================================================

function openCreateModal() {
    editingId = null;
    document.getElementById('modalTitle').textContent = 'Criar Novo Coordenador';
    document.getElementById('coordinatorForm').reset();
    document.getElementById('passwordGroup').style.display = 'block';
    document.getElementById('coordPassword').required = true;
    document.getElementById('submitText').textContent = 'Criar Coordenador';
    document.getElementById('coordinatorModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function editCoordinator(id) {
    const coord = allCoordinators.find(c => c.id === id);
    if (!coord) return;
    
    editingId = id;
    document.getElementById('modalTitle').textContent = 'Editar Coordenador';
    document.getElementById('coordNome').value = coord.nome;
    document.getElementById('coordEmail').value = coord.email;
    document.getElementById('coordUsername').value = coord.username;
    document.getElementById('coordStatus').value = coord.ativo ? 'true' : 'false';
    
    // Senha não é obrigatória na edição
    document.getElementById('passwordGroup').style.display = 'block';
    document.getElementById('coordPassword').required = false;
    document.getElementById('coordPassword').placeholder = 'Deixe vazio para manter a senha atual';
    
    document.getElementById('submitText').textContent = 'Salvar Alterações';
    document.getElementById('coordinatorModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    document.getElementById('coordinatorModal').classList.remove('show');
    document.body.style.overflow = '';
    editingId = null;
}

// ========================================================================
// SALVAR COORDENADOR
// ========================================================================

document.getElementById('coordinatorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const nome = document.getElementById('coordNome').value.trim();
    const email = document.getElementById('coordEmail').value.trim();
    const username = document.getElementById('coordUsername').value.trim();
    const password = document.getElementById('coordPassword').value;
    const ativo = document.getElementById('coordStatus').value === 'true';
    
    // Validações
    if (!nome || !email || !username) {
        showToast('Erro', 'Preencha todos os campos obrigatórios', 'error');
        return;
    }
    
    if (!editingId && (!password || password.length < 6)) {
        showToast('Erro', 'Senha deve ter no mínimo 6 caracteres', 'error');
        return;
    }
    
    try {
        let data = {
            nome,
            email,
            username,
            ativo,
            nivel_acesso: 'coordenador',
            role: 'admin',
            area_id: null,  // Coordenador não tem área fixa
            coordenador_id: currentUser?.id  // Vincula ao DEV que criou
        };
        
        // Só inclui senha se foi informada
        if (password) {
            data.password = password;
        }
        
        let url, method;
        
        if (editingId) {
            // Edição - usa a rota de usuários
            url = `${API_BASE_URL}/api/usuarios/${editingId}`;
            method = 'PUT';
        } else {
            // Criação - usa a rota de usuários diretamente
            url = `${API_BASE_URL}/api/usuarios`;
            method = 'POST';
        }
        
        console.log(`📤 ${method} ${url}`, data);
        
        const response = await fetchWithAuth(url, { 
            method, 
            body: JSON.stringify(data) 
        });
        
        if (response && response.ok) {
            showToast('Sucesso', editingId ? 'Coordenador atualizado!' : 'Coordenador criado!', 'success');
            closeModal();
            await loadData();
        } else {
            const errorData = await response?.json().catch(() => ({}));
            console.error('Erro na resposta:', errorData);
            showToast('Erro', errorData.detail || 'Não foi possível salvar', 'error');
        }
    } catch (error) {
        console.error('Erro:', error);
        showToast('Erro', 'Erro ao salvar coordenador', 'error');
    }
});

// ========================================================================
// MODAL EXCLUIR COORDENADOR
// ========================================================================

function openDeleteModal(coordId) {
    const coord = allCoordinators.find(c => c.id === coordId);
    if (!coord) {
        showToast('Erro', 'Coordenador não encontrado', 'error');
        return;
    }
    
    deletingCoordinator = coord;
    
    // Verificar dependências
    const coordAreas = allAreas.filter(a => a.coordenador_id === coordId);
    const areaIds = coordAreas.map(a => a.id);
    const coordUsers = allUsers.filter(u => areaIds.includes(u.area_id) || u.coordenador_id === coordId);
    
    // Atualizar modal com informações
    document.getElementById('deleteCoordName').textContent = coord.nome;
    
    const warningContainer = document.getElementById('deleteWarnings');
    
    if (coordAreas.length > 0 || coordUsers.length > 0) {
        warningContainer.innerHTML = `
            <div class="delete-warning">
                <div class="warning-icon">⚠️</div>
                <div class="warning-content">
                    <strong>Atenção!</strong> Este coordenador possui:
                    <ul>
                        ${coordAreas.length > 0 ? `<li>${coordAreas.length} área(s) vinculada(s)</li>` : ''}
                        ${coordUsers.length > 0 ? `<li>${coordUsers.length} usuário(s) vinculado(s)</li>` : ''}
                    </ul>
                    <p class="warning-note">
                        Para excluir este coordenador, primeiro você deve:
                        <ol>
                            <li>Reatribuir ou excluir as áreas</li>
                            <li>Reatribuir ou excluir os usuários</li>
                        </ol>
                    </p>
                </div>
            </div>
        `;
        document.getElementById('confirmDeleteBtn').disabled = true;
        document.getElementById('confirmDeleteBtn').classList.add('disabled');
    } else {
        warningContainer.innerHTML = `
            <div class="delete-safe">
                <div class="safe-icon">✅</div>
                <div class="safe-content">
                    Este coordenador não possui áreas ou usuários vinculados. 
                    A exclusão pode ser realizada com segurança.
                </div>
            </div>
        `;
        document.getElementById('confirmDeleteBtn').disabled = false;
        document.getElementById('confirmDeleteBtn').classList.remove('disabled');
    }
    
    document.getElementById('deleteModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    document.body.style.overflow = '';
    deletingCoordinator = null;
}

async function confirmDeleteCoordinator() {
    if (!deletingCoordinator) return;
    
    const confirmBtn = document.getElementById('confirmDeleteBtn');
    if (confirmBtn.disabled) return;
    
    try {
        // Usa a rota de usuários para excluir
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios/${deletingCoordinator.id}`, {
            method: 'DELETE'
        });
        
        if (response && response.ok) {
            showToast('Sucesso', `Coordenador "${deletingCoordinator.nome}" excluído com sucesso`, 'success');
            closeDeleteModal();
            await loadData();
        } else {
            const errorData = await response?.json().catch(() => ({}));
            showToast('Erro', errorData.detail || 'Não foi possível excluir', 'error');
        }
    } catch (error) {
        console.error('Erro ao excluir:', error);
        showToast('Erro', 'Erro ao excluir coordenador', 'error');
    }
}

// ========================================================================
// MODAL VER DETALHES
// ========================================================================

async function viewCoordinator(id) {
    const coord = allCoordinators.find(c => c.id === id);
    if (!coord) return;
    
    document.getElementById('detailsName').textContent = coord.nome;
    document.getElementById('detailsEmail').textContent = coord.email;
    
    const coordAreas = allAreas.filter(a => a.coordenador_id === id);
    const areaIds = coordAreas.map(a => a.id);
    const coordUsers = allUsers.filter(u => areaIds.includes(u.area_id));
    
    document.getElementById('tabAreasCount').textContent = coordAreas.length;
    document.getElementById('tabUsersCount').textContent = coordUsers.length;
    
    renderDetailAreas(coordAreas);
    renderDetailUsers(coordUsers);
    
    // Mostrar primeira aba
    switchTab('areas');
    
    document.getElementById('detailsModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function renderDetailAreas(areas) {
    const container = document.getElementById('areasList');
    
    if (areas.length === 0) {
        container.innerHTML = `
            <div class="empty-tab">
                <div class="empty-icon">🏢</div>
                <p>Nenhuma área atribuída a este coordenador</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = areas.map(area => {
        const areaUsers = allUsers.filter(u => u.area_id === area.id);
        const areaAdmins = areaUsers.filter(u => u.nivel_acesso === 'admin');
        
        return `
            <div class="detail-item">
                <div class="detail-icon" style="background: ${area.cor_tema}20; color: ${area.cor_tema};">🏢</div>
                <div class="detail-info">
                    <div class="detail-name">${area.nome}</div>
                    <div class="detail-meta">
                        Código: ${area.codigo} • 
                        ${areaAdmins.length} admin(s) • 
                        ${areaUsers.length} usuário(s)
                    </div>
                </div>
                <button class="btn-small" onclick="goToAreaCRM(${area.id})" title="Acessar CRM">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                </button>
            </div>
        `;
    }).join('');
}

function renderDetailUsers(users) {
    const container = document.getElementById('usersList');
    
    if (users.length === 0) {
        container.innerHTML = `
            <div class="empty-tab">
                <div class="empty-icon">👥</div>
                <p>Nenhum usuário nas áreas deste coordenador</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = users.map(user => {
        const initials = user.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
        const area = allAreas.find(a => a.id === user.area_id);
        const roleLabel = user.nivel_acesso === 'admin' ? '🛡️ Admin' : '👤 Usuário';
        
        return `
            <div class="detail-item">
                <div class="detail-icon user-avatar-small" style="background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white;">
                    ${initials}
                </div>
                <div class="detail-info">
                    <div class="detail-name">${user.nome}</div>
                    <div class="detail-meta">
                        ${user.email} • ${roleLabel}
                        ${area ? `• ${area.nome}` : ''}
                    </div>
                </div>
                <span class="status-badge ${user.ativo ? 'active' : 'inactive'}">
                    ${user.ativo ? 'Ativo' : 'Inativo'}
                </span>
            </div>
        `;
    }).join('');
}

function closeDetailsModal() {
    document.getElementById('detailsModal').classList.remove('show');
    document.body.style.overflow = '';
}

function switchTab(tabName) {
    // Remover classe active de todas as tabs
    document.querySelectorAll('.modal-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    // Adicionar classe active na tab clicada
    const tabButton = document.querySelector(`.modal-tab[onclick="switchTab('${tabName}')"]`);
    if (tabButton) tabButton.classList.add('active');
    
    // Mostrar conteúdo da tab
    const tabContent = document.getElementById(`tab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
    if (tabContent) tabContent.classList.add('active');
}

// ========================================================================
// NAVEGAÇÃO
// ========================================================================

function goToAccessControl() {
    window.location.href = 'access-control.html';
}

function goToAreaCRM(areaId) {
    window.location.href = `CRM.html?area_id=${areaId}`;
}

// ========================================================================
// MENU DO USUÁRIO
// ========================================================================

function toggleUserMenu(event) {
    event.stopPropagation();
    document.getElementById('userDropdown').classList.toggle('show');
}

document.addEventListener('click', () => {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) dropdown.classList.remove('show');
});

// ========================================================================
// LOGOUT
// ========================================================================

function logout() {
    sessionStorage.clear();
    showToast('Sucesso', 'Logout realizado', 'success');
    setTimeout(() => window.location.href = 'LoginCRM.html', 1000);
}

// ========================================================================
// TEMA
// ========================================================================

function normalizeThemeValue(value) {
    const normalized = String(value || '').toLowerCase();
    return normalized === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
    const normalized = normalizeThemeValue(theme);
    document.documentElement.setAttribute('data-theme', normalized);
    document.body.classList.toggle('dark-theme', normalized === 'dark');
    updateThemeButton();
}

function resolveThemeAreaId() {
    const params = new URLSearchParams(window.location.search);
    const areaParam = params.get('area_id');
    if (areaParam) return parseInt(areaParam, 10);
    const saved = sessionStorage.getItem('selectedAreaId');
    if (saved) return parseInt(saved, 10);
    if (currentUser?.area_id) return currentUser.area_id;
    return null;
}

async function loadTheme() {
    const areaId = resolveThemeAreaId();
    if (!areaId) {
        applyTheme('light');
        return;
    }

    currentThemeAreaId = areaId;
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${areaId}`);
        if (!response) {
            applyTheme('light');
            return;
        }
        const data = await response.json();
        const area = data?.area || data;
        const areaTheme = area?.tema || area?.theme || area?.modo_tema || area?.modoTema;
        currentAreaTheme = normalizeThemeValue(areaTheme || 'light');
        applyTheme(currentAreaTheme);
    } catch (error) {
        console.warn('?? N?o foi poss?vel carregar tema da ?rea:', error);
        applyTheme('light');
    }
}

async function saveAreaTheme(theme) {
    const normalized = normalizeThemeValue(theme);
    if (!currentThemeAreaId) {
        currentAreaTheme = normalized;
        applyTheme(normalized);
        return;
    }

    try {
        let response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${currentThemeAreaId}/tema`, {
            method: 'PUT',
            body: JSON.stringify({ tema: normalized })
        });

        if (response && response.status === 404) {
            response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${currentThemeAreaId}`, {
                method: 'PUT',
                body: JSON.stringify({ tema: normalized })
            });
        }
        if (!response) return;
        if (response.ok) {
            currentAreaTheme = normalized;
            applyTheme(normalized);
        }
    } catch (error) {
        console.warn('?? N?o foi poss?vel salvar tema da ?rea:', error);
    }
}

async function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    await saveAreaTheme(nextTheme);
}

function updateThemeButton() {
    const isDark = document.body.classList.contains('dark-theme');
    const icon = document.getElementById('themeIcon');
    const text = document.getElementById('themeText');
    if (icon) icon.textContent = isDark ? '??' : '??';
    if (text) text.textContent = isDark ? 'Modo Claro' : 'Modo Escuro';
}

// ========================================================================
// TOAST
// ========================================================================

function showToast(title, message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');
    
    if (!toast) return;
    
    const icons = {
        success: '✔',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };
    
    toastIcon.textContent = icons[type] || icons.success;
    toastTitle.textContent = title;
    toastMessage.textContent = message;
    
    toast.className = `toast toast-${type} show`;
    
    setTimeout(() => hideToast(), 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    if (toast) toast.classList.remove('show');
}

// ========================================================================
// LOG
// ========================================================================

console.log('🚀 Admin Coordinators v2.0 - Sistema de Hierarquia Completo');
console.log('📋 DEV pode criar, editar e excluir coordenadores');
console.log('🔗 Coordenadores ficam vinculados ao DEV que os criou');
