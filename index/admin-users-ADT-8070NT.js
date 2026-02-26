// =============================================================================
// CONFIGURAÇÃO DA API
// =============================================================================
const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';
let authToken = null;
let currentUser = null;
let allUsers = [];
let editingUserId = null;
let currentAreaId = null;
let currentAreaTheme = null;

// =============================================================================
// INICIALIZAÇÃO - ✅ CORRIGIDA
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    try {
        // ✅ Lê area_id da URL: admin-users.html?area_id=2
        const params = new URLSearchParams(window.location.search);
        const areaParam = params.get('area_id');
        currentAreaId = areaParam ? parseInt(areaParam, 10) : null;
        
        // ✅ Também verificar sessionStorage como fallback
        if (!currentAreaId) {
            const savedAreaId = sessionStorage.getItem('selectedAreaId');
            if (savedAreaId) {
                currentAreaId = parseInt(savedAreaId, 10);
            }
        }
        
        console.log('🌍 Área corrente em admin-users:', currentAreaId || 'todas');

        await checkAuth();
        
        // ✅ Mostrar nome da área no header
        if (currentAreaId) {
            await updateAreaIndicator();
        }

        loadTheme();
        
        await loadUsers();
        setupEventListeners();
        
    } catch (error) {
        console.error('Erro na inicialização de admin-users:', error);
        window.location.replace('LoginCRM.html');
    }
});

// =============================================================================
// AUTENTICAÇÃO
// =============================================================================

async function checkAuth() {
    authToken = sessionStorage.getItem('authToken');
    const userDataString = sessionStorage.getItem('marketingCRMUser');
  
    if (!authToken || !userDataString) {
        console.log('❌ Não autenticado - redirecionando para login');
        window.location.replace('LoginCRM.html');
        return;
    }
  
    try {
        currentUser = JSON.parse(userDataString);
  
        // Normaliza os campos vindos do back
        const rawRole = String(currentUser.role || '').toLowerCase().trim();
        const nivelAcesso = String(currentUser.nivel_acesso || '').toLowerCase().trim();
  
        const isAdminRole = (
            rawRole === 'admin' ||
            rawRole === 'administrador' ||
            rawRole === 'adm'
        );
  
        const isDev = (nivelAcesso === 'dev');
        const isCoordinator = (nivelAcesso === 'coordenador');
  
        // Só entra quem for admin OU dev OU coordenador
        if (!isAdminRole && !isDev && !isCoordinator) {
            alert('Apenas administradores podem acessar esta página.');
            window.location.replace('CRM.html');
            return;
        }
  
        // Marcar permissões
        currentUser.isAdmin = isAdminRole || isDev;
        currentUser.isCoordinator = isCoordinator;
  
        // Atualizar display do usuário
        updateUserDisplay();
        
        // ✅ Mostrar menu admin
        const adminItems = document.getElementById('adminMenuItems');
        if (adminItems && (isAdminRole || isDev)) {
            adminItems.style.display = 'block';
        }
        
        console.log('✅ Autenticado em Gerenciar Usuários como:', currentUser);
    } catch (error) {
        console.error('Erro ao carregar dados do usuário:', error);
        window.location.replace('LoginCRM.html');
    }
}


function updateUserDisplay() {
    const userNameElement = document.getElementById('userName');
    const userAvatarElement = document.getElementById('userAvatar');
    
    if (userNameElement) {
        userNameElement.textContent = currentUser.nome || 'Admin';
    }
    
    if (userAvatarElement) {
        const initials = currentUser.nome
            ? currentUser.nome.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
            : 'AD';
        userAvatarElement.textContent = initials;
    }
}

// =============================================================================
// ATUALIZAR INDICADOR DE ÁREA
// =============================================================================

async function updateAreaIndicator() {
    if (!currentAreaId) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/areas/${currentAreaId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            const area = data?.area || data;
            const areaColor = area?.cor_tema || area?.corTema || area?.cor || area?.color;
            if (areaColor) {
                document.documentElement.style.setProperty('--area-accent', areaColor);
            }
            const areaTheme = area?.tema || area?.theme || area?.modo_tema || area?.modoTema;
            if (areaTheme !== undefined && areaTheme !== null) {
                currentAreaTheme = normalizeThemeValue(areaTheme);
                applyTheme(currentAreaTheme);
            }

            const areaName = area?.nome || area?.name || '';
            // Atualizar t?tulo da p?gina
            const logoSpan = document.querySelector('.logo span:last-child');
            if (logoSpan) {
                logoSpan.textContent = areaName ? `Gerenciar Usuários - ${areaName}` : 'Gerenciar Usuários';
            }

            // Atualizar t?tulo do documento
            document.title = areaName ? `Usuários: ${areaName} | Arbo CRM` : 'Usuários | Arbo CRM';
        }
    } catch (error) {
        console.warn('⚠️ Não foi possível carregar nome da área:', error);
    }
}

// =============================================================================
// TEMA
// =============================================================================

function normalizeThemeValue(value) {
    const normalized = String(value || '').toLowerCase();
    return normalized === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
    const normalized = normalizeThemeValue(theme);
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

function loadTheme() {
    const existing = document.documentElement.getAttribute('data-theme');
    const theme = currentAreaTheme || existing || 'light';
    applyTheme(theme);
}

async function saveAreaTheme(theme) {
    const normalized = normalizeThemeValue(theme);
    if (!currentAreaId) {
        currentAreaTheme = normalized;
        applyTheme(normalized);
        return;
    }

    try {
        let response = await fetch(`${API_BASE_URL}/api/areas/${currentAreaId}/tema`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ tema: normalized })
        });

        if (response.status === 404) {
            response = await fetch(`${API_BASE_URL}/api/areas/${currentAreaId}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ tema: normalized })
            });
        }

        if (response.ok) {
            currentAreaTheme = normalized;
            applyTheme(normalized);
            return;
        }

        let message = 'Erro ao salvar tema da área';
        const text = await response.text();
        try {
            const data = JSON.parse(text);
            message = data.detail || message;
        } catch (_) {
            if (text) message = text;
        }
        showToast('Erro', message, 'error');
    } catch (error) {
        console.error('Erro ao salvar tema:', error);
        showToast('Erro', 'Não foi possível salvar o tema da área', 'error');
    }
}

async function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    await saveAreaTheme(nextTheme);
}

// =============================================================================
// MENU DO USUÁRIO
// =============================================================================

function toggleUserMenu(event) {
    event.stopPropagation();
    const dropdown = document.getElementById('userDropdown');
    dropdown.classList.toggle('show');
}

// Fechar dropdown ao clicar fora
document.addEventListener('click', (event) => {
    const dropdown = document.getElementById('userDropdown');
    const userMenu = document.querySelector('.user-menu');
    
    if (dropdown && userMenu && !userMenu.contains(event.target)) {
        dropdown.classList.remove('show');
    }
});

function goToPipeline() {
    let url = 'CRM.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
}

function goToTimeTracking() {
    let url = 'admin-timetracking.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
}

function goToUserManagement() {
    // Já está na página
    window.location.reload();
}

function logout() {
    sessionStorage.clear();
    showToast('info', '👋 Até logo!', 'Você foi desconectado com sucesso');
    setTimeout(() => {
        window.location.href = 'LoginCRM.html';
    }, 1500);
}

// =============================================================================
// NORMALIZAÇÃO DE DADOS
// =============================================================================

// Normaliza o objeto vindo da API para o que a tela espera
function normalizeUserFromApi(u) {
    const roleLower = String(u.role || '').toLowerCase().trim();
    const normalizedRole = roleLower === 'admin' ? 'Administrador' : 'Usuario';

    return {
        id: u.id,
        username: u.username,
        nome: u.nome,
        email: u.email,
        role: normalizedRole,
        ativo: Boolean(u.ativo),
        created_at: u.criado_em || u.created_at,
        updated_at: u.atualizado_em || u.updated_at,

        // Campos para isolar por área e hierarquia
        area_id: u.area_id ?? null,
        nivel_acesso: u.nivel_acesso || null,
        coordenador_id: u.coordenador_id ?? null
    };
}

// =============================================================================
// HELPER: EXTRAIR MENSAGEM DE ERRO DE FORMA ROBUSTA
// =============================================================================

function extractErrorMessage(errorData, defaultMessage = 'Erro desconhecido') {
    if (!errorData) return defaultMessage;
    
    // Se já for string, retorna
    if (typeof errorData === 'string') {
        return errorData;
    }
    
    // Tenta extrair de diferentes propriedades
    if (errorData.detail) {
        if (typeof errorData.detail === 'string') {
            return errorData.detail;
        } else if (Array.isArray(errorData.detail)) {
            // Erros de validação do Pydantic/FastAPI
            return errorData.detail.map(e => {
                const msg = e.msg || e.message || String(e);
                const field = e.loc ? e.loc[e.loc.length - 1] : null;
                
                // Se tem campo e mensagem, formata: "campo: mensagem"
                if (field && msg) {
                    // Traduz campos comuns
                    const fieldTranslations = {
                        'nome': 'Nome',
                        'username': 'Username',
                        'email': 'Email',
                        'password': 'Senha',
                        'senha': 'Senha',
                        'role': 'Função',
                        'area_id': 'Área',
                        'nivel_acesso': 'Nível de Acesso'
                    };
                    
                    const fieldName = fieldTranslations[field] || field;
                    
                    // Traduz mensagens comuns
                    const msgTranslations = {
                        'field required': 'campo obrigatório',
                        'Field required': 'campo obrigatório',
                        'value is not a valid email address': 'email inválido',
                        'ensure this value has at least': 'deve ter pelo menos',
                        'string does not match regex': 'formato inválido'
                    };
                    
                    let translatedMsg = msg;
                    for (const [en, pt] of Object.entries(msgTranslations)) {
                        if (msg.includes(en)) {
                            translatedMsg = msg.replace(en, pt);
                            break;
                        }
                    }
                    
                    return `${fieldName}: ${translatedMsg}`;
                }
                
                return msg;
            }).join(' | ');
        } else if (typeof errorData.detail === 'object') {
            return errorData.detail.msg || errorData.detail.message || JSON.stringify(errorData.detail);
        }
    }
    
    if (errorData.message) return errorData.message;
    if (errorData.msg) return errorData.msg;
    if (errorData.error) return errorData.error;
    
    // Se não encontrou nada, tenta stringify
    try {
        const str = JSON.stringify(errorData);
        if (str !== '{}') return str;
    } catch (e) {
        // Ignore
    }
    
    return defaultMessage;
}

// Converte a role da UI para o formato do backend
function normalizeRoleToApi(roleUiValue) {
    const v = String(roleUiValue || '').toLowerCase().trim();
    if (v.startsWith('admin')) {
        return 'admin';
    } else {
        return 'usuario';
    }
}

// Converte a role vinda da API para o valor esperado pelo select da UI
function normalizeRoleToSelect(roleValue) {
    const v = String(roleValue || '').toLowerCase().trim();
    if (v.startsWith('admin')) {
        return 'Administrador';
    }
    return 'Usuario';
}

// =============================================================================
// CARREGAR USUÁRIOS - ✅ CORRIGIDO COM AREA_ID
// =============================================================================

async function loadUsers() {
    try {
        showLoading(true);

        // ✅ Montar URL com area_id se disponível
        let url = `${API_BASE_URL}/api/usuarios`;
        
        // Adicionar area_id como query parameter
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
            console.log(`📋 Carregando usuários da área ${currentAreaId}`);
        } else {
            console.log('📋 Carregando todos os usuários permitidos');
        }

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = extractErrorMessage(errorData, `Erro ao carregar usuários (status ${response.status})`);
            throw new Error(errorMessage);
        }

        const raw = await response.json();
        // Garante array
        const arr = Array.isArray(raw) ? raw : (raw?.data || []);
        allUsers = arr.map(normalizeUserFromApi);

        console.log(`✅ ${allUsers.length} usuários carregados${currentAreaId ? ` (área ${currentAreaId})` : ''}`);
        renderUsers();
        updateSummaryCards();

    } catch (error) {
        console.error('❌ Erro ao carregar usuários:', error);
        showToast('error', '❌ Erro', error.message || 'Não foi possível carregar os usuários');
    } finally {
        showLoading(false);
    }
}

// =============================================================================
// RENDERIZAÇÃO
// =============================================================================

function renderUsers(filteredUsers = null) {
    const usersToRender = filteredUsers || allUsers;
    const tbody = document.getElementById('usersTableBody');

    if (!tbody) return;

    if (usersToRender.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">📭</div>
                    <div style="font-size: 16px; color: var(--text-secondary);">
                        ${filteredUsers 
                            ? 'Nenhum usuário encontrado com esses filtros' 
                            : 'Nenhum usuário cadastrado para esta área'}
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = usersToRender.map(user => {
        const createdDate = user.created_at 
            ? new Date(user.created_at).toLocaleDateString('pt-BR')
            : 'N/A';

        return `
            <tr>
                <td>
                    <span class="status-badge ${user.ativo ? 'active' : 'inactive'}">
                        ${user.ativo ? '✅ Ativo' : '⏸️ Inativo'}
                    </span>
                </td>
                <td><strong>${escapeHtml(user.nome)}</strong></td>
                <td><code>${escapeHtml(user.username)}</code></td>
                <td>${escapeHtml(user.email)}</td>
                <td>
                    <span class="role-badge ${user.role === 'Administrador' ? 'admin' : 'user'}">
                        ${user.role === 'Administrador' ? '🛡️ Admin' : '👤 Usuário'}
                    </span>
                </td>
                <td>${createdDate}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-icon btn-edit" onclick="editUser(${user.id})" title="Editar">
                            ✏️
                        </button>
                        <button class="btn-icon btn-toggle" onclick="toggleUserStatus(${user.id})" title="${user.ativo ? 'Desativar' : 'Ativar'}">
                            ${user.ativo ? '⏸️' : '▶️'}
                        </button>
                        <button class="btn-icon btn-delete" onclick="deleteUser(${user.id}, '${escapeHtml(user.nome)}')" title="Excluir">
                            🗑️
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}


function updateSummaryCards() {
    const total = allUsers.length;
    const active = allUsers.filter(u => u.ativo).length;
    const inactive = total - active;
    const admins = allUsers.filter(u => u.role === 'Administrador').length;

    const isDev = currentUser && String(currentUser.nivel_acesso || '').toLowerCase().trim() === 'dev';

    document.getElementById('totalUsers').textContent = total;
    document.getElementById('activeUsers').textContent = active;
    document.getElementById('inactiveUsers').textContent = inactive;

    const adminUsersEl = document.getElementById('adminUsers');
    const adminCard = document.querySelector('.summary-card.admin');

    if (isDev) {
        if (adminUsersEl) adminUsersEl.textContent = admins;
        if (adminCard) adminCard.style.display = '';
    } else {
        if (adminCard) adminCard.style.display = 'none';
    }
}


// =============================================================================
// FILTROS
// =============================================================================

function filterUsers() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();

    if (!searchTerm) {
        renderUsers();
        return;
    }

    const filtered = allUsers.filter(user => {
        return (
            user.nome.toLowerCase().includes(searchTerm) ||
            user.username.toLowerCase().includes(searchTerm) ||
            user.email.toLowerCase().includes(searchTerm)
        );
    });

    renderUsers(filtered);
}

// =============================================================================
// MODAL - ADICIONAR/EDITAR USUÁRIO
// =============================================================================

async function openAddUserModal() {
    editingUserId = null;
    
    // Resetar formulário
    document.getElementById('modalTitle').textContent = '➕ Adicionar Novo Usuário';
    document.getElementById('saveButtonIcon').textContent = '💾';
    document.getElementById('saveButtonText').textContent = 'Criar Usuário';
    
    document.getElementById('nome').value = '';
    document.getElementById('username').value = '';
    document.getElementById('email').value = '';
    document.getElementById('password').value = '';
    document.getElementById('password').placeholder = 'Mínimo 6 caracteres';
    document.getElementById('password').required = true;
    document.getElementById('passwordHint').textContent = 'A senha será criptografada';
    document.getElementById('role').value = 'Usuario';
    document.getElementById('ativo').value = '1';
    
    // ✅ Preencher opções de nível baseado em quem está logado
    populateNivelAcessoOptions();
    
    // ✅ Atualizar mensagem informativa
    const areaName = currentAreaId ? 'sua área' : 'o sistema';
    document.getElementById('infoMessage').textContent = 
        `Usuários inativos não podem fazer login. O usuário será vinculado automaticamente a ${areaName}.`;
    
    // Abrir modal
    document.getElementById('userModal').classList.add('show');
    
    setTimeout(() => {
        document.getElementById('nome').focus();
    }, 100);
}

async function editUser(userId) {
    editingUserId = userId;
    
    const user = allUsers.find(u => u.id === userId);
    if (!user) {
        showToast('error', '❌ Erro', 'Usuário não encontrado');
        return;
    }
    
    // Configurar modal para edição
    document.getElementById('modalTitle').textContent = '✏️ Editar Usuário';
    document.getElementById('saveButtonIcon').textContent = '💾';
    document.getElementById('saveButtonText').textContent = 'Atualizar Usuário';
    
    // Preencher campos básicos
    document.getElementById('nome').value = user.nome || '';
    document.getElementById('username').value = user.username || '';
    document.getElementById('email').value = user.email || '';
    document.getElementById('password').value = '';
    document.getElementById('password').placeholder = 'Deixe em branco para não alterar';
    document.getElementById('password').required = false;
    document.getElementById('passwordHint').textContent = 'Deixe em branco para manter a senha atual';
    document.getElementById('role').value = normalizeRoleToSelect(user.role);
    document.getElementById('ativo').value = user.ativo ? '1' : '0';
    
    // ✅ Preencher nível de acesso
    populateNivelAcessoOptions();
    
    const nivelAcessoSelect = document.getElementById('nivelAcesso');
    if (nivelAcessoSelect) {
        nivelAcessoSelect.value = user.nivel_acesso || 'usuario';
        
        // ✅ IMPORTANTE: Não permitir que coordenador/admin mude nível de usuário
        // que não foi criado por ele (exceto DEV que pode tudo)
        if (user.coordenador_id !== currentUser.id && currentUser.nivel_acesso !== 'dev') {
            nivelAcessoSelect.disabled = true;
            document.getElementById('nivelAcessoHint').textContent = 
                '⚠️ Você não pode alterar o nível de acesso deste usuário (não foi criado por você)';
        }
    }
    
    // ✅ Mensagem informativa
    document.getElementById('infoMessage').textContent = 
        'Altere apenas os campos que deseja atualizar. Deixe a senha em branco para mantê-la.';
    
    // Abrir modal
    document.getElementById('userModal').classList.add('show');
    
    setTimeout(() => {
        document.getElementById('nome').focus();
    }, 100);
}

function closeUserModal() {
    document.getElementById('userModal').classList.remove('show');
    editingUserId = null;
}

async function saveUser() {
    const nome = document.getElementById('nome').value.trim();
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;
    const ativo = document.getElementById('ativo').value === '1';
    const nivelAcesso = document.getElementById('nivelAcesso')?.value;

    // Validações
    if (!nome || !username || !email || !nivelAcesso) {
        showToast('warning', '⚠️ Atenção', 'Preencha todos os campos obrigatórios');
        return;
    }

    if (!editingUserId && (!password || password.length < 6)) {
        showToast('warning', '⚠️ Atenção', 'A senha deve ter pelo menos 6 caracteres');
        return;
    }

    try {
        const payload = {
            nome,
            username,
            email,
            role: normalizeRoleToApi(role),
            ativo,
            nivel_acesso: nivelAcesso,
            area_id: currentAreaId || currentUser.area_id,  // ✅ Área do criador
            coordenador_id: currentUser.id  // ✅ ID de quem está criando (AUTOMÁTICO)
        };

        // Só incluir senha se foi preenchida
        if (password) {
            payload.password = password;
        }

        console.log('📤 Payload sendo enviado:', payload);
        console.log('👤 Criador:', {
            nome: currentUser.nome,
            id: currentUser.id,
            nivel: currentUser.nivel_acesso,
            area: currentAreaId || currentUser.area_id
        });

        let response;
        if (editingUserId) {
            // Atualizar usuário existente
            response = await fetch(`${API_BASE_URL}/api/usuarios/${editingUserId}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
        } else {
            // Criar novo usuário
            payload.password = password; // Obrigatório para novo usuário
            response = await fetch(`${API_BASE_URL}/api/usuarios`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
        }

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            const errorMessage = extractErrorMessage(error, 'Erro ao salvar usuário');
            
            console.error('❌ Erro detalhado:', error);
            console.error('📄 Status:', response.status);
            console.error('💬 Mensagem:', errorMessage);
            
            throw new Error(errorMessage);
        }

        const result = await response.json();
        console.log('✅ Usuário salvo com sucesso:', result);

        showToast('success', '✅ Sucesso!', editingUserId ? 'Usuário atualizado com sucesso' : 'Usuário criado com sucesso');
        closeUserModal();
        await loadUsers();

    } catch (error) {
        console.error('❌ Erro ao salvar usuário:', error);
        showToast('error', '❌ Erro', error.message || 'Não foi possível salvar o usuário');
    }
} 


// =============================================================================
// ATIVAR/DESATIVAR USUÁRIO
// =============================================================================

let userToToggle = null;

function toggleUserStatus(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;

    userToToggle = {
        id: userId,
        ...user,
        newStatus: !user.ativo
    };

    const isActivating = userToToggle.newStatus;
    
    // Configurar modal baseado na ação
    document.getElementById('toggleModalIcon').textContent = isActivating ? '✅' : '⏸️';
    document.getElementById('toggleModalTitle').textContent = isActivating ? 'Ativar Usuário' : 'Desativar Usuário';
    
    // Alert box
    const alertBox = document.querySelector('#toggleStatusModal .alert-box');
    alertBox.className = `alert-box ${isActivating ? 'info' : 'warning'}`;
    document.getElementById('toggleAlertIcon').textContent = isActivating ? '✅' : '⚠️';
    document.getElementById('toggleActionText').textContent = isActivating ? 'ativar' : 'desativar';
    document.getElementById('toggleUserNameDisplay').textContent = user.nome;
    
    // Novo status
    document.getElementById('toggleNewStatusText').innerHTML = isActivating 
        ? '<span style="color: #10b981;">✅ ATIVO</span>'
        : '<span style="color: #f59e0b;">⏸️ INATIVO</span>';
    
    // Botão
    const confirmButton = document.getElementById('toggleConfirmButton');
    confirmButton.className = `btn ${isActivating ? 'btn-activate' : 'btn-deactivate'}`;
    document.getElementById('toggleConfirmIcon').textContent = isActivating ? '✅' : '⏸️';
    document.getElementById('toggleConfirmText').textContent = isActivating ? 'Sim, Ativar' : 'Sim, Desativar';
    
    // Mostrar modal
    document.getElementById('toggleStatusModal').classList.add('show');
}

function closeToggleModal() {
    document.getElementById('toggleStatusModal').classList.remove('show');
    userToToggle = null;
}

async function confirmToggleStatus() {
    if (!userToToggle) return;

    const action = userToToggle.newStatus ? 'ativar' : 'desativar';

    try {
        const payload = {
            nome: userToToggle.nome,
            username: userToToggle.username,
            email: userToToggle.email,
            role: normalizeRoleToApi(userToToggle.role),
            ativo: userToToggle.newStatus
        };

        console.log('🔄 Enviando payload para toggle status:', payload);

        const response = await fetch(`${API_BASE_URL}/api/usuarios/${userToToggle.id}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            const errorMessage = extractErrorMessage(error, `Erro ao ${action} usuário (status ${response.status})`);
            
            console.error('❌ Erro ao alterar status:', error);
            console.error('📄 Status HTTP:', response.status);
            
            throw new Error(errorMessage);
        }

        const result = await response.json();
        console.log(`✅ Usuário ${action}:`, result);

        showToast(
            'success', 
            '✅ Sucesso!', 
            `Usuário ${userToToggle.nome} foi ${action === 'ativar' ? 'ativado' : 'desativado'} com sucesso`
        );
        
        closeToggleModal();
        await loadUsers();

    } catch (error) {
        console.error(`❌ Erro ao ${action} usuário:`, error);
        showToast('error', '❌ Erro', error.message || `Não foi possível ${action} o usuário`);
        closeToggleModal();
    }
}

// =============================================================================
// EXCLUIR USUÁRIO
// =============================================================================

let userToDelete = null;

function deleteUser(userId, userName) {
    userToDelete = userId;
    document.getElementById('deleteUserName').textContent = userName;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    userToDelete = null;
}

async function confirmDeleteUser() {
    if (!userToDelete) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/usuarios/${userToDelete}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            const errorMessage = extractErrorMessage(error, 'Erro ao excluir usuário');
            
            console.error('❌ Erro ao excluir usuário:', error);
            console.error('📄 Status HTTP:', response.status);
            
            throw new Error(errorMessage);
        }

        showToast('success', '✅ Sucesso!', 'Usuário excluído com sucesso');
        closeDeleteModal();
        await loadUsers();

    } catch (error) {
        console.error('❌ Erro ao excluir usuário:', error);
        showToast('error', '❌ Erro', error.message || 'Não foi possível excluir o usuário');
    }
}

// =============================================================================
// TOAST
// =============================================================================

function showToast(type, title, message) {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    toastIcon.textContent = icons[type] || 'ℹ️';
    toastTitle.textContent = title;
    toastMessage.textContent = message;

    toast.className = `toast toast-${type}`;
    toast.classList.add('show');

    setTimeout(() => {
        hideToast();
    }, 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    toast.classList.remove('show');
}

// =============================================================================
// UTILITÁRIOS
// =============================================================================

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showLoading(show) {
    if (show) {
        console.log('⏳ Carregando...');
    } else {
        console.log('✅ Carregamento concluído');
    }
}

// =============================================================================
// EVENT LISTENERS
// =============================================================================

function setupEventListeners() {
    // Fechar modais ao pressionar ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeUserModal();
            closeDeleteModal();
            closeToggleModal();
        }
    });

    // Fechar modais ao clicar fora
    const userModal = document.getElementById('userModal');
    if (userModal) {
        userModal.addEventListener('click', (e) => {
            if (e.target.id === 'userModal') {
                closeUserModal();
            }
        });
    }

    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) {
        deleteModal.addEventListener('click', (e) => {
            if (e.target.id === 'deleteModal') {
                closeDeleteModal();
            }
        });
    }

    const toggleStatusModal = document.getElementById('toggleStatusModal');
    if (toggleStatusModal) {
        toggleStatusModal.addEventListener('click', (e) => {
            if (e.target.id === 'toggleStatusModal') {
                closeToggleModal();
            }
        });
    }
}

async function loadCoordinatorsList() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/usuarios`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (!response.ok) {
            throw new Error('Erro ao carregar coordenadores');
        }
        
        const data = await response.json();
        const usuarios = Array.isArray(data) ? data : (data.users || data.usuarios || []);
        
        // Filtrar apenas coordenadores ativos
        const coordenadores = usuarios.filter(u => 
            u.nivel_acesso === 'coordenador' && u.ativo
        );
        
        // Preencher select
        const coordenadorSelect = document.getElementById('coordenadorId');
        if (coordenadorSelect) {
            coordenadorSelect.innerHTML = '<option value="">Nenhum (usuário independente)</option>';
            
            coordenadores.forEach(coord => {
                const option = document.createElement('option');
                option.value = coord.id;
                option.textContent = `${coord.nome} (${coord.username})`;
                coordenadorSelect.appendChild(option);
            });
        }
        
        console.log(`✅ ${coordenadores.length} coordenadores carregados para seleção`);
        
    } catch (error) {
        console.error('❌ Erro ao carregar coordenadores:', error);
        // Não mostrar toast para não poluir a interface
    }
}

// =============================================================================
// ✅ NOVA FUNÇÃO: Mostrar/ocultar campo coordenador baseado no nível de acesso
// =============================================================================
// ADICIONAR ESTA FUNÇÃO NO ARQUIVO:

function toggleCoordinatorField() {
    const nivelAcessoSelect = document.getElementById('nivelAcesso');
    const coordenadorGroup = document.getElementById('coordenadorGroup');
    const coordenadorIdSelect = document.getElementById('coordenadorId');
    
    if (!nivelAcessoSelect || !coordenadorGroup) return;
    
    const nivelAcesso = nivelAcessoSelect.value;
    
    // Mostrar campo coordenador apenas para usuários comuns
    if (nivelAcesso === 'usuario') {
        coordenadorGroup.style.display = 'block';
    } else {
        coordenadorGroup.style.display = 'none';
        // Limpar seleção se ocultar
        if (coordenadorIdSelect) {
            coordenadorIdSelect.value = '';
        }
    }
}

function populateNivelAcessoOptions() {
    const nivelAcessoSelect = document.getElementById('nivelAcesso');
    if (!nivelAcessoSelect) return;
    
    const userNivel = (currentUser.nivel_acesso || '').toLowerCase();
    
    nivelAcessoSelect.innerHTML = ''; // Limpar opções
    nivelAcessoSelect.disabled = false; // Habilitar por padrão
    
    if (userNivel === 'dev') {
        // DEV pode criar tudo
        nivelAcessoSelect.innerHTML = `
            <option value="dev">💻 Dev (acesso total)</option>
            <option value="coordenador">👔 Coordenador (gestão de área)</option>
            <option value="admin">⚙️ Admin (gestão de usuários)</option>
            <option value="usuario" selected>👤 Usuário (acesso básico)</option>
        `;
        document.getElementById('nivelAcessoHint').textContent = 
            'Você pode criar usuários de qualquer nível';
            
    } else if (userNivel === 'coordenador') {
        // COORDENADOR pode criar Admin e Usuário
        nivelAcessoSelect.innerHTML = `
            <option value="admin">⚙️ Admin (gestão de usuários)</option>
            <option value="usuario" selected>👤 Usuário (acesso básico)</option>
        `;
        document.getElementById('nivelAcessoHint').textContent = 
            'Você pode criar Admins e Usuários para sua área';
            
    } else if (userNivel === 'admin') {
        // ADMIN pode criar apenas Usuário
        nivelAcessoSelect.innerHTML = `
            <option value="usuario">👤 Usuário (acesso básico)</option>
        `;
        document.getElementById('nivelAcessoHint').textContent = 
            'Você pode criar Usuários para sua área';
            
    } else {
        // Usuário comum não pode criar nada
        nivelAcessoSelect.innerHTML = `
            <option value="">❌ Sem permissão para criar usuários</option>
        `;
        nivelAcessoSelect.disabled = true;
        document.getElementById('nivelAcessoHint').textContent = 
            'Você não tem permissão para criar usuários';
    }
}
