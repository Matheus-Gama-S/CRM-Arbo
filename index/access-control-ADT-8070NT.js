// ======================================================================
// 🎯 ACCESS CONTROL - VERSÃO 3.0 (Correções de isolamento por área)
// ======================================================================

const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';
let currentUser = null;
let currentAreaTheme = null;
let currentThemeAreaId = null;
let allAreas = [];
let allUsers = [];
let allCoordinators = [];
let currentModalArea = null;

// ======================================================================
// ✅ HELPER PARA REQUISIÇÕES AUTENTICADAS
// ======================================================================

async function fetchWithAuth(url, options = {}) {
    const token = sessionStorage.getItem('authToken');
    
    if (!token) {
        console.error('❌ Token não encontrado');
        window.location.href = 'LoginCRM.html';
        return null;
    }
    
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        const response = await fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        // ✅ CORREÇÃO: Retornar a response mesmo se não for ok
        // Deixar o chamador decidir como tratar o erro
        if (!response.ok) {
            // Apenas tratar casos especiais (401/403)
            if (response.status === 401 || response.status === 403) {
                sessionStorage.clear();
                showToast('Sessão expirada', 'Faça login novamente', 'error');
                setTimeout(() => window.location.href = 'LoginCRM.html', 2000);
                return null;
            }
            
            // Para outros erros, retornar a response para o chamador tratar
            // Isso permite que cada função mostre sua própria mensagem de erro
            return response;
        }
        
        return response;
        
    } catch (error) {
        console.error('❌ Erro na requisição:', error);
        
        if (error.name === 'AbortError') {
            showToast('Timeout', 'Servidor demorou muito para responder', 'error');
        } else if (error.message.includes('Failed to fetch')) {
            showToast('Erro de conexão', 'Não foi possível conectar ao servidor', 'error');
        }
        // ✅ CORREÇÃO: Não mostrar toast genérico aqui
        // Deixar o chamador tratar
        
        return null;
    }
}

// ======================================================================
// ✅ INICIALIZAÇÃO
// ======================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initializeAccessControl();
    await loadTheme();
});

async function initializeAccessControl() {
    try {
        const token = sessionStorage.getItem('authToken');
        if (!token) {
            showToast('Erro', 'Sessão expirada', 'error');
            setTimeout(() => window.location.href = 'LoginCRM.html', 2000);
            return;
        }

        // 1. Carregar dados do usuário
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios/me`);
        if (!response) return;

        currentUser = await response.json();
        
        console.log('✅ Usuário:', currentUser.nome, '| Nível:', currentUser.nivel_acesso);
        
        // 2. Atualizar informações do usuário na tela
        updateUserInfo();
        
        // 3. Carregar estatísticas
        await loadStatistics();
        
        // 4. Mostrar seções apropriadas
        showAccessSection();

    } catch (error) {
        console.error('❌ Erro na inicialização:', error);
        showToast('Erro', 'Erro ao carregar dados', 'error');
        setTimeout(() => window.location.href = 'LoginCRM.html', 2000);
    }
}

// ======================================================================
// ✅ CONTROLE DE SEÇÕES
// ======================================================================

function showAccessSection() {
    document.getElementById('devSection').style.display = 'none';
    document.getElementById('coordinatorSection').style.display = 'none';
    document.getElementById('adminSection').style.display = 'none';
    document.getElementById('noAccessSection').style.display = 'none';

    if (currentUser.nivel_acesso === 'dev') {
        document.getElementById('devSection').style.display = 'block';
        loadDevAreas();
        
    } else if (currentUser.nivel_acesso === 'coordenador') {
        document.getElementById('coordinatorSection').style.display = 'block';
        loadCoordinatorAreas();
        updateCoordinatorSummary();
        
    } else if (currentUser.role === 'admin' && currentUser.nivel_acesso === 'admin') {
        document.getElementById('adminSection').style.display = 'block';
        
    } else if (currentUser.role === 'usuario') {
        window.location.href = 'CRM.html';
        
    } else {
        document.getElementById('noAccessSection').style.display = 'block';
    }
}

function updateUserInfo() {
    document.getElementById('userName').textContent = currentUser.nome;
    
    const initials = currentUser.nome
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    document.getElementById('userAvatar').textContent = initials;

    let roleText = '';
    if (currentUser.nivel_acesso === 'dev') {
        roleText = '🔧 Desenvolvedor';
    } else if (currentUser.nivel_acesso === 'coordenador') {
        roleText = '👨‍💼 Coordenador';
    } else if (currentUser.role === 'admin') {
        roleText = '🛡️ Administrador';
    } else {
        roleText = '👤 Usuário';
    }
    document.getElementById('userRoleBadge').textContent = roleText;
}

// ======================================================================
// ✅ CARREGAR ESTATÍSTICAS
// ======================================================================

async function loadStatistics() {
    try {
        console.log('📊 Carregando estatísticas...');
        
        // Carregar todas as áreas
        const areasResponse = await fetchWithAuth(`${API_BASE_URL}/api/areas`);
        if (areasResponse) {
            allAreas = await areasResponse.json();
            console.log(`✅ ${allAreas.length} áreas carregadas`);
        }

        // Carregar todos os usuários
        const usersResponse = await fetchWithAuth(`${API_BASE_URL}/api/usuarios`);
        if (usersResponse) {
            allUsers = await usersResponse.json();
            allCoordinators = allUsers.filter(u => u.nivel_acesso === 'coordenador');
            console.log(`✅ ${allUsers.length} usuários carregados (${allCoordinators.length} coordenadores)`);
        }

        // ✅ REMOVIDO: Atualização de estatísticas de coordenadores no DEV
        // Agora apenas mostra o total de áreas
        const totalAreasEl = document.getElementById('totalAreas');
        if (totalAreasEl) totalAreasEl.textContent = allAreas.length;

    } catch (error) {
        console.error('❌ Erro ao carregar estatísticas:', error);
    }
}

// ======================================================================
// ✅ CARREGAR ÁREAS DO DEV (Acesso rápido - sem lista de coordenadores)
// ======================================================================

function loadDevAreas() {
    const container = document.getElementById('devAreasContainer');
    const emptyState = document.getElementById('emptyDevAreas');

    if (!container) {
        console.error('❌ Container devAreasContainer não encontrado');
        return;
    }

    console.log(`🏢 Renderizando ${allAreas.length} áreas para DEV (layout novo)`);

    try {
        if (!allAreas || allAreas.length === 0) {
            container.style.display = 'none';
            if (emptyState) emptyState.style.display = 'block';
            container.innerHTML = '';
            return;
        }

        container.style.display = 'grid';
        if (emptyState) emptyState.style.display = 'none';

        container.innerHTML = allAreas.map(area => {
            const areaUsers = allUsers.filter(u => u.area_id === area.id);
            const admins = areaUsers.filter(u => u.role === 'admin');
            const coordinator = (typeof allCoordinators !== 'undefined')
                ? allCoordinators.find(c => c.id === area.coordenador_id)
                : null;

            return `
                <div class="area-card area-card--dev" style="--area-color: ${area.cor_tema || '#2563eb'}" onclick="openAreaModal(${area.id})">
                    <div class="area-card-header">
                        <div class="area-header-content">
                            <h3 class="area-title">${area.nome}</h3>
                            <div class="area-meta-line">
                                <span class="area-code">${area.codigo}</span>
                                ${
                                    coordinator
                                        ? `<span class="area-coord">👨‍💼 ${coordinator.nome}</span>`
                                        : '<span class="area-coord area-coord--empty">Sem coordenador</span>'
                                }
                            </div>
                        </div>
                        <span class="area-status ${area.ativo ? 'active' : 'inactive'}">
                            ${area.ativo ? 'Ativa' : 'Inativa'}
                        </span>
                    </div>

                    <div class="area-card-body">
                        ${area.descricao ? `<p class="area-description">${area.descricao}</p>` : ''}
                        <div class="area-stats-grid">
                            <div class="area-stat">
                                <span class="stat-icon">👥</span>
                                <div class="stat-info">
                                    <span class="stat-value">${areaUsers.length}</span>
                                    <span class="stat-label">Usuários</span>
                                </div>
                            </div>
                            <div class="area-stat">
                                <span class="stat-icon">🛡️</span>
                                <div class="stat-info">
                                    <span class="stat-value">${admins.length}</span>
                                    <span class="stat-label">Admins</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="area-card-footer">
                        <button class="area-btn primary" onclick="event.stopPropagation(); goToAreaCRM(${area.id})">
                            📊 Acessar CRM
                        </button>
                        <button class="area-btn secondary" onclick="event.stopPropagation(); openAreaModal(${area.id})">
                            ⚙️ Configurar
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('❌ Erro ao renderizar áreas DEV:', error);
    }
}


// ======================================================================
// ✅ PAINEL COORDENADOR - ATUALIZAR RESUMO
// ======================================================================

function updateCoordinatorSummary() {
    if (currentUser.nivel_acesso !== 'coordenador') return;
    
    // Áreas do coordenador
    const myAreas = allAreas.filter(a => a.coordenador_id === currentUser.id);
    const myAreasIds = myAreas.map(a => a.id);
    
    // Usuários das áreas do coordenador
    const myUsers = allUsers.filter(u => myAreasIds.includes(u.area_id));
    const myAdmins = myUsers.filter(u => u.role === 'admin');
    
    // Atualizar contadores
    const areasEl = document.getElementById('coordSummaryAreas');
    const usersEl = document.getElementById('coordSummaryUsers');
    const adminsEl = document.getElementById('coordSummaryAdmins');
    
    if (areasEl) areasEl.textContent = myAreas.length;
    if (usersEl) usersEl.textContent = myUsers.length;
    if (adminsEl) adminsEl.textContent = myAdmins.length;
}

// ======================================================================
// ✅ CARREGAR ÁREAS DO COORDENADOR
// ======================================================================

async function loadCoordinatorAreas() {
    const container = document.getElementById('coordinatorAreasContainer');
    const emptyState = document.getElementById('emptyCoordinatorAreas');

    if (!container) return;

    // Áreas do coordenador logado
    const myAreas = allAreas.filter(a => a.coordenador_id === currentUser.id);
    console.log(`🏢 Coordenador tem ${myAreas.length} áreas (layout novo)`);

    // Atualizar contador
    const countEl = document.getElementById('coordAreasCount');
    if (countEl) countEl.textContent = myAreas.length;

    if (myAreas.length === 0) {
        container.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        container.innerHTML = '';
        return;
    }

    container.style.display = 'grid';
    if (emptyState) emptyState.style.display = 'none';

    container.innerHTML = myAreas.map(area => {
        const areaUsers = allUsers.filter(u => u.area_id === area.id);
        const admins = areaUsers.filter(u => u.role === 'admin');

        return `
            <div class="area-card area-card--coordinator" style="--area-color: ${area.cor_tema || '#2563eb'}" onclick="openAreaModal(${area.id})">
                <div class="area-card-header">
                    <div class="area-header-content">
                        <h3 class="area-title">${area.nome}</h3>
                        <div class="area-meta-line">
                            <span class="area-code">${area.codigo}</span>
                        </div>
                    </div>
                    <span class="area-status ${area.ativo ? 'active' : 'inactive'}">
                        ${area.ativo ? 'Ativa' : 'Inativa'}
                    </span>
                </div>

                <div class="area-card-body">
                    ${area.descricao ? `<p class="area-description">${area.descricao}</p>` : ''}
                    <div class="area-stats-grid">
                        <div class="area-stat">
                            <span class="stat-icon">👥</span>
                            <div class="stat-info">
                                <span class="stat-value">${areaUsers.length}</span>
                                <span class="stat-label">Usuários</span>
                            </div>
                        </div>
                        <div class="area-stat">
                            <span class="stat-icon">🛡️</span>
                            <div class="stat-info">
                                <span class="stat-value">${admins.length}</span>
                                <span class="stat-label">Admins</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="area-card-footer">
                    <button class="area-btn primary" onclick="event.stopPropagation(); goToAreaCRM(${area.id})">
                        📊 Acessar CRM
                    </button>
                    <button class="area-btn secondary" onclick="event.stopPropagation(); manageAreaAdmins(${area.id}, '${area.nome.replace(/'/g, "\\'")}')">
                        👥 Gerenciar
                    </button>
                </div>
            </div>
        `;
    }).join('');
}


function renderAreaCards(areas) {
    const container = document.getElementById('coordinatorAreasContainer');
    if (!container) return;
    
    container.innerHTML = areas.map(area => {
        const areaUsers = allUsers.filter(u => u.area_id === area.id);
        const admins = areaUsers.filter(u => u.role === 'admin');
        
        return `
            <div class="area-card" onclick="openAreaModal(${area.id})">
                <div class="area-card-header" style="border-color: ${area.cor_tema};">
                    <div class="area-color-bar" style="background: ${area.cor_tema};"></div>
                    <div class="area-header-content">
                        <h3 class="area-title">${area.nome}</h3>
                        <span class="area-code">${area.codigo}</span>
                    </div>
                    <span class="area-status ${area.ativo ? 'active' : 'inactive'}">
                        ${area.ativo ? 'Ativa' : 'Inativa'}
                    </span>
                </div>
                
                <div class="area-card-body">
                    ${area.descricao ? `<p class="area-description">${area.descricao}</p>` : ''}
                    
                    <div class="area-stats-grid">
                        <div class="area-stat">
                            <span class="stat-icon">👥</span>
                            <div class="stat-info">
                                <span class="stat-value">${areaUsers.length}</span>
                                <span class="stat-label">Usuários</span>
                            </div>
                        </div>
                        <div class="area-stat">
                            <span class="stat-icon">🛡️</span>
                            <div class="stat-info">
                                <span class="stat-value">${admins.length}</span>
                                <span class="stat-label">Admins</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="area-card-footer">
                    <button class="area-btn primary" onclick="event.stopPropagation(); goToAreaCRM(${area.id})">
                        📊 Acessar CRM
                    </button>
                    <button class="area-btn secondary" onclick="event.stopPropagation(); manageAreaAdmins(${area.id}, '${area.nome.replace(/'/g, "\\'")}')">
                        👥 Gerenciar
                    </button>
                    
                    <!-- ✅ NOVO: BOTÃO DE CONFIGURAR E-MAIL -->
                    <button class="area-btn email-btn" onclick="event.stopPropagation(); openEmailConfigForArea(${area.id}, '${area.nome.replace(/'/g, "\\'")}')">
                        📧 Configurar E-mail
                    </button>
                </div>
            </div>
        `;
    }).join('');
}
// ======================================================================
// ✅ MODAL DE ÁREA
// ======================================================================

function openAreaModal(areaId) {
    const area = allAreas.find(a => a.id === areaId);
    if (!area) {
        console.error('❌ Área não encontrada:', areaId);
        return;
    }
    
    currentModalArea = area;
    
    // Preencher dados do modal
    document.getElementById('modalAreaName').textContent = area.nome;
    document.getElementById('modalAreaCode').textContent = area.codigo;
    
    // Carregar membros
    const areaUsers = allUsers.filter(u => u.area_id === areaId);
    const admins = areaUsers.filter(u => u.role === 'admin');
    const users = areaUsers.filter(u => u.role !== 'admin');
    
    // Atualizar contadores nas tabs
    const tabAdminsCount = document.getElementById('tabAdminsCount');
    const tabUsersCount = document.getElementById('tabUsersCount');
    if (tabAdminsCount) tabAdminsCount.textContent = admins.length;
    if (tabUsersCount) tabUsersCount.textContent = users.length;
    
    // Renderizar listas
    renderMembersList(admins, 'adminsList');
    renderMembersList(users, 'usersList');
    
    // Carregar configurações
    loadAreaConfig(area);
    
    // Abrir modal
    const modal = document.getElementById('areaModal');
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    
    // Ativar primeira tab
    switchModalTab('users');
}

function closeAreaModal() {
    const modal = document.getElementById('areaModal');
    modal.classList.remove('show');
    document.body.style.overflow = '';
    currentModalArea = null;
}

function switchModalTab(tabName) {
    document.querySelectorAll('.modal-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.modal-tab-content').forEach(c => c.classList.remove('active'));
    
    const tab = document.querySelector(`.modal-tab[onclick*="${tabName}"]`);
    if (tab) tab.classList.add('active');
    
    const tabId = `modalTab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`;
    const content = document.getElementById(tabId);
    if (content) content.classList.add('active');
}

function renderMembersList(members, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    if (members.length === 0) {
        container.innerHTML = `
            <div class="empty-members">
                <p>Nenhum membro nesta categoria</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = members.map(member => {
        const initials = member.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
        return `
            <div class="member-item">
                <div class="member-avatar-large">${initials}</div>
                <div class="member-info">
                    <div class="member-name">${member.nome}</div>
                    <div class="member-email">${member.email}</div>
                </div>
                <span class="member-status ${member.ativo ? 'active' : 'inactive'}">
                    ${member.ativo ? 'Ativo' : 'Inativo'}
                </span>
            </div>
        `;
    }).join('');
}

function loadAreaConfig(area) {
    const configNome = document.getElementById('configNome');
    const configCodigo = document.getElementById('configCodigo');
    const configDescricao = document.getElementById('configDescricao');
    const configCor = document.getElementById('configCor');
    const configCorText = document.getElementById('configCorText');
    const configStatus = document.getElementById('configStatus');
    
    if (configNome) configNome.value = area.nome;
    if (configCodigo) configCodigo.value = area.codigo;
    if (configDescricao) configDescricao.value = area.descricao || '';
    if (configCor) configCor.value = area.cor_tema;
    if (configCorText) configCorText.value = area.cor_tema;
    if (configStatus) configStatus.value = area.ativo ? 'true' : 'false';
}

// ======================================================================
// ✅ SALVAR CONFIGURAÇÃO DA ÁREA
// ======================================================================

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('areaConfigForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveAreaConfig();
        });
    }
});

async function saveAreaConfig() {
    if (!currentModalArea) return;
    
    const configNome = document.getElementById('configNome');
    const configCodigo = document.getElementById('configCodigo');
    const configDescricao = document.getElementById('configDescricao');
    const configCor = document.getElementById('configCor');
    const configStatus = document.getElementById('configStatus');
    
    const updatedData = {
        nome: configNome ? configNome.value : currentModalArea.nome,
        codigo: configCodigo ? configCodigo.value.toUpperCase() : currentModalArea.codigo,
        descricao: configDescricao ? configDescricao.value : currentModalArea.descricao,
        cor_tema: configCor ? configCor.value : currentModalArea.cor_tema,
        ativo: configStatus ? configStatus.value === 'true' : currentModalArea.ativo
    };
    
    try {
        const response = await fetchWithAuth(
            `${API_BASE_URL}/api/areas/${currentModalArea.id}`,
            {
                method: 'PUT',
                body: JSON.stringify(updatedData)
            }
        );
        
        if (response && response.ok) {
            showToast('Sucesso', 'Área atualizada com sucesso!', 'success');
            closeAreaModal();
            
            // Recarregar dados
            await loadStatistics();
            if (currentUser.nivel_acesso === 'coordenador') {
                loadCoordinatorAreas();
                updateCoordinatorSummary();
            } else if (currentUser.nivel_acesso === 'dev') {
                loadDevAreas();
            }
        }
    } catch (error) {
        console.error('❌ Erro ao salvar:', error);
        showToast('Erro', 'Não foi possível salvar as alterações', 'error');
    }
}

// ======================================================================
// ✅ COORDENADOR - CRIAR NOVA ÁREA
// ======================================================================

function openCreateAreaModal() {
    // Verificar se é coordenador
    if (currentUser.nivel_acesso !== 'coordenador' && currentUser.nivel_acesso !== 'dev') {
        showToast('Erro', 'Sem permissão para criar áreas', 'error');
        return;
    }
    
    const modal = document.getElementById('createAreaModal');
    if (modal) {
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }
}

function closeCreateAreaModal() {
    const modal = document.getElementById('createAreaModal');
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
    }
}

async function createNewArea() {
    const nome = document.getElementById('newAreaNome')?.value.trim();
    const codigo = document.getElementById('newAreaCodigo')?.value.trim().toUpperCase();
    const descricao = document.getElementById('newAreaDescricao')?.value.trim();
    const corTema = document.getElementById('newAreaCor')?.value || '#6366f1';
    
    if (!nome || !codigo) {
        showToast('Erro', 'Nome e código são obrigatórios', 'error');
        return;
    }
    
    try {
        // ✅ DEBUG: Mostrar dados do usuário atual
        console.log('👤 Usuário atual:', {
            id: currentUser?.id,
            nome: currentUser?.nome,
            nivel_acesso: currentUser?.nivel_acesso,
            role: currentUser?.role
        });
        
        const areaData = {
            nome,
            codigo,
            descricao: descricao || null,
            cor_tema: corTema,
            tema: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
            coordenador_id: currentUser.id,
            ativo: true
        };
        
        // ✅ DEBUG: Mostrar payload completo
        console.log('📤 Criando área:', JSON.stringify(areaData, null, 2));
        
        // ✅ CORREÇÃO: Usar fetch direto para ter controle total da resposta
        const response = await fetch(`${API_BASE_URL}/api/areas`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${sessionStorage.getItem('authToken')}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(areaData)
        });
        
        // ✅ DEBUG: Mostrar resposta
        console.log('📥 Response status:', response.status);
        
        // Ler resposta como texto primeiro
        const responseText = await response.text();
        console.log('📥 Response body:', responseText);
        
        // Tentar parsear como JSON
        let responseData;
        try {
            responseData = JSON.parse(responseText);
        } catch (e) {
            responseData = { detail: responseText || 'Erro desconhecido' };
        }
        
        if (response.ok) {
            console.log('✅ Área criada com sucesso:', responseData);
            showToast('Sucesso', 'Área criada com sucesso!', 'success');
            closeCreateAreaModal();
            
            // Recarregar dados
            await loadStatistics();
            loadCoordinatorAreas();
            updateCoordinatorSummary();
        } else {
            // ✅ CORREÇÃO: Tratar erros específicos
            console.error('❌ Erro ao criar área:', {
                status: response.status,
                detail: responseData.detail,
                full: responseData
            });
            
            let errorMessage = 'Erro ao criar área';
            
            if (response.status === 400) {
                // Erro de validação (código duplicado, dados inválidos, etc)
                errorMessage = responseData.detail || 'Dados inválidos';
            } else if (response.status === 403) {
                errorMessage = 'Sem permissão para criar área';
            } else if (response.status === 500) {
                errorMessage = responseData.detail || 'Erro interno do servidor';
            }
            
            showToast('Erro', errorMessage, 'error');
        }
        
    } catch (error) {
        console.error('❌ Erro de conexão:', error);
        showToast('Erro', 'Erro de conexão com o servidor', 'error');
    }
}

// ======================================================================
// ✅ COORDENADOR - CRIAR ADMIN PARA ÁREA
// ======================================================================

function openAddAdminModal(areaId, areaName) {
    const modal = document.getElementById('addAdminModal');
    if (!modal) return;
    
    document.getElementById('addAdminAreaId').value = areaId;
    document.getElementById('addAdminAreaName').textContent = areaName;
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeAddAdminModal() {
    const modal = document.getElementById('addAdminModal');
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
    }
}

async function createAdminForArea() {
    const areaId = document.getElementById('addAdminAreaId')?.value;
    const nome = document.getElementById('adminNome')?.value.trim();
    const email = document.getElementById('adminEmail')?.value.trim();
    const username = document.getElementById('adminUsername')?.value.trim();
    const password = document.getElementById('adminPassword')?.value;
    
    if (!nome || !email || !username || !password) {
        showToast('Erro', 'Todos os campos são obrigatórios', 'error');
        return;
    }
    
    if (password.length < 6) {
        showToast('Erro', 'A senha deve ter no mínimo 6 caracteres', 'error');
        return;
    }
    
    try {
        const userData = {
            nome,
            email,
            username,
            password,
            role: 'admin',
            nivel_acesso: 'admin',
            area_id: parseInt(areaId),
            ativo: true
        };
        
        console.log('📤 Criando admin:', { ...userData, password: '***' });
        
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios`, {
            method: 'POST',
            body: JSON.stringify(userData)
        });
        
        // ✅ CORREÇÃO: Verificar se response existe
        if (!response) {
            console.log('⚠️ Requisição falhou');
            return;
        }
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ Admin criado:', data);
            
            showToast('Sucesso', 'Administrador criado com sucesso!', 'success');
            closeAddAdminModal();
            
            // Limpar formulário
            document.getElementById('adminNome').value = '';
            document.getElementById('adminEmail').value = '';
            document.getElementById('adminUsername').value = '';
            document.getElementById('adminPassword').value = '';
            
            // Recarregar dados
            await loadStatistics();
            
        } else {
            const error = await response.json().catch(() => ({}));
            console.error('❌ Erro da API:', error);
            showToast('Erro', error.detail || 'Erro ao criar administrador', 'error');
        }
        
    } catch (error) {
        console.error('❌ Erro ao criar admin:', error);
        showToast('Erro', 'Erro inesperado ao criar administrador', 'error');
    }
}

// ======================================================================
// ✅ NAVEGAÇÃO
// ======================================================================

function goToAreaManagement() {
    window.location.href = 'admin-areas.html';
}

function goToCoordinatorCreation() {
    window.location.href = 'admin-coordinators.html';
}

function goToCRM() {
    if (currentUser && currentUser.area_id) {
        window.location.href = `CRM.html?area_id=${currentUser.area_id}`;
    } else {
        window.location.href = 'CRM.html';
    }
}

function goToAreaCRM(areaId) {
    window.location.href = `CRM.html?area_id=${areaId}`;
}

function manageAreaAdmins(areaId, areaName) {
    // ✅ Manter sessionStorage para compatibilidade
    sessionStorage.setItem('selectedAreaId', areaId);
    sessionStorage.setItem('selectedAreaName', areaName);
    window.location.href = `admin-users.html?area_id=${areaId}`;
}

function openAreaCRM(areaId, areaName) {
    sessionStorage.setItem('selectedAreaId', areaId);
    sessionStorage.setItem('selectedAreaName', areaName);
    
    // ✅ Passar area_id na URL
    window.location.href = `CRM.html?area_id=${areaId}`;
}

function filterAreas() {
    const searchInput = document.getElementById('areaSearchInput');
    if (!searchInput) return;
    
    const searchTerm = searchInput.value.toLowerCase();
    const coordAreas = allAreas.filter(a => a.coordenador_id === currentUser.id);
    
    const filtered = coordAreas.filter(area => 
        area.nome.toLowerCase().includes(searchTerm) ||
        area.codigo.toLowerCase().includes(searchTerm)
    );
    
    renderAreaCards(filtered);
}

function changeView(viewType) {
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.querySelector(`.toggle-btn[data-view="${viewType}"]`);
    if (activeBtn) activeBtn.classList.add('active');
    
    const container = document.getElementById('coordinatorAreasContainer');
    if (container) {
        container.className = viewType === 'list' ? 'areas-list' : 'areas-grid';
    }
}

// ======================================================================
// ? TEMA
// ======================================================================

function normalizeThemeValue(value) {
    const normalized = String(value || '').toLowerCase();
    return normalized === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
    const normalized = normalizeThemeValue(theme);
    document.documentElement.setAttribute('data-theme', normalized);
    document.body.classList.toggle('dark-theme', normalized === 'dark');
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

// ======================================================================
// ✅ MENU DO USUÁRIO
// ======================================================================

function toggleUserMenu(event) {
    event.stopPropagation();
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) dropdown.classList.toggle('show');
}

document.addEventListener('click', (event) => {
    const dropdown = document.getElementById('userDropdown');
    const userMenu = document.querySelector('.user-menu');
    
    if (!userMenu || !dropdown) return;

    if (!userMenu.contains(event.target) && !dropdown.contains(event.target)) {
        dropdown.classList.remove('show');
    }
});

// ======================================================================
// ✅ LOGOUT
// ======================================================================

function logout() {
    sessionStorage.clear();
    showToast('Sucesso', 'Você foi desconectado', 'success');
    setTimeout(() => window.location.href = 'LoginCRM.html', 1000);
}

// ======================================================================
// ✅ TOAST
// ======================================================================

function showToast(title, message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');

    if (!toast || !toastTitle || !toastMessage) return;

    toastTitle.textContent = title;
    toastMessage.textContent = message;

    toast.classList.add('show');

    setTimeout(() => hideToast(), 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    if (toast) toast.classList.remove('show');

    
}

function goToPipeline() {
    const params = new URLSearchParams(window.location.search);
    const areaId = params.get('area_id') || sessionStorage.getItem('selectedAreaId');
    
    if (areaId) {
        console.log('🔄 Redirecionando para CRM da área:', areaId);
        window.location.href = `CRM.html?area_id=${areaId}`;
    } else {
        window.location.href = 'CRM.html';
    }
}
console.log('🚀 Access Control v3.0 - Isolamento por área');
console.log('📝 Mudanças: Removida lista de coordenadores do DEV, adicionado criar área/admin para coordenador');

/* ========================================================================
   CONFIGURAÇÃO DE E-MAIL - COORDENADORES
   ======================================================================== */

   let currentConfigAreaId = null;
   let currentConfigAreaName = null;
   
   function openEmailConfigForArea(areaId, areaNome) {
       currentConfigAreaId = areaId;
       currentConfigAreaName = areaNome;
       
       document.getElementById('configAreaName').textContent = areaNome;
       document.getElementById('emailConfigModalCoord').style.display = 'flex';
       
       loadEmailConfigCoord();
   }
   
   function closeEmailConfigModalCoord() {
       document.getElementById('emailConfigModalCoord').style.display = 'none';
   }
   
   function switchEmailTabCoord(tabName) {
       document.querySelectorAll('#emailConfigModalCoord .email-tab').forEach(tab => {
           tab.classList.remove('active');
       });
       document.querySelectorAll('#emailConfigModalCoord .email-tab-content').forEach(content => {
           content.classList.remove('active');
       });
       
       document.querySelector(`#emailConfigModalCoord [data-tab="${tabName}"]`).classList.add('active');
       document.getElementById(`emailTab${capitalize(tabName)}Coord`).classList.add('active');
       
       if (tabName === 'logs') {
           loadEmailLogsCoord();
       }
   }
   
   async function loadEmailConfigCoord() {
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentConfigAreaId}/email/config`, {
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               const data = await response.json();
               const config = data.config;
               
               if (config.email_solicitacoes) {
                   document.getElementById('emailAddressCoord').value = config.email_solicitacoes || '';
                   document.getElementById('emailProviderCoord').value = config.email_provedor || 'gmail';
                   document.getElementById('checkIntervalCoord').value = config.email_check_interval || 300;
                   document.getElementById('emailEnabledCoord').checked = config.email_habilitado || false;
                   
                   if (config.email_provedor === 'imap') {
                       document.getElementById('imapHostCoord').value = config.email_imap_host || '';
                       document.getElementById('imapPortCoord').value = config.email_imap_port || 993;
                       document.getElementById('imapSettingsCoord').style.display = 'block';
                   }
               }
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   async function saveEmailConfigCoord(event) {
       event.preventDefault();
       
       const emailAddress = document.getElementById('emailAddressCoord').value;
       const provider = document.getElementById('emailProviderCoord').value;
       const appPassword = document.getElementById('emailAppPasswordCoord').value;
       const checkInterval = parseInt(document.getElementById('checkIntervalCoord').value);
       const enabled = document.getElementById('emailEnabledCoord').checked;
       
       if (!appPassword) {
           alert('Senha de app é obrigatória');
           return;
       }
       
       const configData = {
           email_address: emailAddress,
           password: appPassword,
           app_password: appPassword,
           provedor: provider,
           habilitado: enabled,
           check_interval: checkInterval
       };
       
       if (provider === 'imap') {
           configData.imap_host = document.getElementById('imapHostCoord').value;
           configData.imap_port = parseInt(document.getElementById('imapPortCoord').value);
           configData.use_ssl = true;
       }
       
       try {
           const existingConfig = await fetch(`${API_URL}/api/areas/${currentConfigAreaId}/email/config`, {
               headers: { 'Authorization': `Bearer ${getToken()}` }
           }).then(r => r.json());
           
           const method = existingConfig.config?.email_solicitacoes ? 'PUT' : 'POST';
           
           const response = await fetch(`${API_URL}/api/areas/${currentConfigAreaId}/email/config`, {
               method: method,
               headers: {
                   'Authorization': `Bearer ${getToken()}`,
                   'Content-Type': 'application/json'
               },
               body: JSON.stringify(configData)
           });
           
           if (response.ok) {
               alert('✅ Configuração salva com sucesso!');
               document.getElementById('emailAppPasswordCoord').value = '';
           } else {
               const error = await response.json();
               throw new Error(error.detail || 'Erro ao salvar');
           }
       } catch (error) {
           console.error('Erro:', error);
           alert('❌ Erro: ' + error.message);
       }
   }
   
   async function testEmailConnectionCoord() {
       try {
           const statusDiv = document.getElementById('connectionStatusCoord');
           statusDiv.style.display = 'block';
           statusDiv.className = 'connection-status testing';
           statusDiv.innerHTML = `
               <span class="status-icon">🔄</span>
               <div class="status-content">
                   <h4>Testando conexão...</h4>
                   <p>Aguarde...</p>
               </div>
           `;
           
           const response = await fetch(`${API_URL}/api/areas/${currentConfigAreaId}/email/test`, {
               method: 'POST',
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           const data = await response.json();
           
           if (data.connected) {
               statusDiv.className = 'connection-status success';
               statusDiv.innerHTML = `
                   <span class="status-icon">✅</span>
                   <div class="status-content">
                       <h4>Conexão bem-sucedida!</h4>
                       <p><strong>Total:</strong> ${data.total_emails} | <strong>Não lidos:</strong> ${data.unread_emails}</p>
                   </div>
               `;
           } else {
               statusDiv.className = 'connection-status error';
               statusDiv.innerHTML = `
                   <span class="status-icon">❌</span>
                   <div class="status-content">
                       <h4>Falha</h4>
                       <p>${data.error || data.message}</p>
                   </div>
               `;
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   function handleProviderChangeCoord() {
       const provider = document.getElementById('emailProviderCoord').value;
       document.getElementById('imapSettingsCoord').style.display = provider === 'imap' ? 'block' : 'none';
   }
   
   function togglePasswordVisibilityCoord(inputId) {
       const input = document.getElementById(inputId);
       input.type = input.type === 'password' ? 'text' : 'password';
   }
   
   async function loadEmailLogsCoord() {
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentConfigAreaId}/email/logs?limit=20`, {
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               const data = await response.json();
               displayLogsCoord(data.logs);
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   function displayLogsCoord(logs) {
       const container = document.getElementById('emailLogsListCoord');
       
       if (!logs || logs.length === 0) {
           container.innerHTML = `
               <div class="empty-state">
                   <span style="font-size: 48px;">📊</span>
                   <p>Nenhum e-mail processado ainda</p>
               </div>
           `;
           return;
       }
       
       container.innerHTML = logs.map(log => `
           <div class="log-item">
               <div class="log-header">
                   <span class="log-subject">${log.subject || 'Sem assunto'}</span>
                   <span class="log-badge ${log.status === 'processed' ? 'badge-success' : 'badge-error'}">
                       ${log.status === 'processed' ? '✅' : '❌'}
                   </span>
               </div>
               <div class="log-details">
                   <p><strong>De:</strong> ${log.from_email}</p>
                   <p><strong>Data:</strong> ${new Date(log.created_at).toLocaleString('pt-BR')}</p>
               </div>
           </div>
       `).join('');
   }
   
   function capitalize(str) {
       return str.charAt(0).toUpperCase() + str.slice(1);
   }
   
   function getToken() {
       return localStorage.getItem('token') || sessionStorage.getItem('token');
   }
   
   console.log('✅ Sistema de E-mail Coordenadores carregado!');