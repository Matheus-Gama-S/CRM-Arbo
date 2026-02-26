
// ========================================================================
// ADMIN AREAS - JAVASCRIPT v3.0 (Colunas padrão: Novo e Finalizados)
// ========================================================================

const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';
let allAreas = [];
let allCoordinators = [];
let currentEditingAreaId = null;
let currentDeletingAreaId = null;
let currentUser = null;
let currentAreaTheme = null;
let currentThemeAreaId = null;

// ========================================================================
// COLUNAS PADRÃO PARA NOVAS ÁREAS
// ========================================================================
const DEFAULT_AREA_COLUMNS = [
    { titulo: 'Novo', cor: '#0079bf', ordem: 1 },
    { titulo: 'Finalizados', cor: '#61bd4f', ordem: 999 }
];

// ========================================================================
// HELPER PARA REQUISIÇÕES AUTENTICADAS
// ========================================================================

async function fetchWithAuth(url, options = {}) {
    const token = sessionStorage.getItem('authToken');
    const allowStatus = Array.isArray(options.allowStatus) ? options.allowStatus : [];
    const fetchOptions = { ...options };
    delete fetchOptions.allowStatus;
    
    if (!token) {
        console.error('❌ Token não encontrado');
        window.location.href = 'LoginCRM.html';
        return null;
    }
    
    try {
        const response = await fetch(url, {
            ...fetchOptions,
            headers: {
                ...fetchOptions.headers,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            let errorData = {};
            const contentType = response.headers.get('content-type');
            
            // Log detalhado para debug
            console.error('❌ Erro na resposta:', {
                status: response.status,
                statusText: response.statusText,
                contentType: contentType,
                url: url
            });
            
            // Tenta fazer parse do JSON
            try {
                errorData = await response.json();
                console.error('📄 Dados do erro:', errorData);
            } catch (e) {
                console.error('⚠️ Resposta não é JSON válido');
                // Tenta ler como texto
                try {
                    const textError = await response.text();
                    console.error('📝 Resposta como texto:', textError);
                    errorData = { message: textError };
                } catch (e2) {
                    console.error('⚠️ Não foi possível ler a resposta');
                }
            }
            
            if (response.status === 401 || response.status === 403) {
                console.warn('⚠️ Token inválido ou expirado');
                sessionStorage.clear();
                showToast('Erro', 'Sessão expirada. Faça login novamente.', 'error');
                setTimeout(() => {
                    window.location.href = 'LoginCRM.html';
                }, 2000);
                return null;
            }

            if (allowStatus.includes(response.status)) {
                return response;
            }
            
            // Constrói mensagem de erro com todas as possibilidades
            let errorMessage = 
                errorData.detail || 
                errorData.message || 
                errorData.error ||
                errorData.msg ||
                (typeof errorData === 'string' ? errorData : null) ||
                `Erro ${response.status}: ${response.statusText}`;
            
            // Melhora mensagem para erros 500 genéricos
            if (response.status === 500 && errorMessage === 'Erro ao excluir área') {
                errorMessage = 'Não foi possível excluir a área. Ela pode ter registros vinculados (unidades, coordenadores ou colunas). Verifique as dependências antes de excluir.';
            }
            
            console.error('🔴 Mensagem de erro final:', errorMessage);
            throw new Error(errorMessage);
        }
        
        return response;
        
    } catch (error) {
        console.error('❌ Erro na requisição:', error);
        
        // Re-lança o erro para ser tratado pela função chamadora
        throw error;
    }
}

// ========================================================================
// INICIALIZAÇÃO
// ========================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await loadUserInfo();
    await loadCoordinators();
    await loadAreas();
    await loadTheme();
});

async function loadUserInfo() {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios/me`);
        if (!response) return;

        currentUser = await response.json();
        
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
        
        console.log('👤 Usuário logado:', currentUser.nome, '| Nível:', currentUser.nivel_acesso);
        
    } catch (error) {
        console.error('Erro ao carregar info do usuário:', error);
    }
}

// ========================================================================
// CARREGAR COORDENADORES
// ========================================================================

async function loadCoordinators() {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/api/usuarios`);
        if (!response) return;

        const allUsers = await response.json();

        // Filtrar apenas coordenadores
        allCoordinators = allUsers.filter(u => u.nivel_acesso === 'coordenador');

        console.log(`✅ ${allCoordinators.length} coordenadores encontrados`);

    } catch (error) {
        console.error('Erro ao carregar coordenadores:', error);
    }
}

// ========================================================================
// CARREGAR ÁREAS
// ========================================================================

async function loadAreas() {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/api/areas`);
        if (!response) return;

        allAreas = await response.json();
        
        // Se for coordenador, mostra apenas as áreas dele
        if (currentUser && currentUser.nivel_acesso === 'coordenador') {
            allAreas = allAreas.filter(a => a.coordenador_id === currentUser.id);
        }
        
        updateStatistics();
        renderAreasTable();
        
    } catch (error) {
        console.error('Erro ao carregar áreas:', error);
        showToast('Erro', 'Erro ao carregar áreas', 'error');
    }
}

function updateStatistics() {
    const totalAreas = allAreas.length;
    const activeAreas = allAreas.filter(a => a.ativo === 1 || a.ativo === true).length;
    const areasWithCoordinator = allAreas.filter(a => a.coordenador_id !== null).length;
    
    document.getElementById('totalAreas').textContent = totalAreas;
    document.getElementById('activeAreas').textContent = activeAreas;
    document.getElementById('areasWithCoordinator').textContent = areasWithCoordinator;
}

function renderAreasTable() {
    const tbody = document.getElementById('areasTableBody');
    
    if (allAreas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-secondary);">
                    <div style="font-size: 48px; margin-bottom: 10px;">🏢</div>
                    <div style="font-size: 16px; font-weight: 600;">Nenhuma área cadastrada</div>
                    <div style="font-size: 14px; margin-top: 5px;">Clique em "Adicionar Nova Área" para começar</div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = allAreas.map(area => `
        <tr>
            <td>
                <span class="status-badge ${area.ativo ? 'active' : 'inactive'}">
                    ${area.ativo ? '✅ Ativo' : '⏸️ Inativo'}
                </span>
            </td>
            <td style="font-weight: 600;">${area.nome}</td>
            <td><code>${area.codigo}</code></td>
            <td>${area.coordenador_nome || '<span style="color: var(--text-secondary);">Sem coordenador</span>'}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 24px; height: 24px; background: ${area.cor_tema}; border-radius: 4px; border: 2px solid var(--border-color);"></div>
                    <code>${area.cor_tema}</code>
                </div>
            </td>
            
            <!-- ✅ REMOVIDO: Coluna de E-MAIL -->
            
            <td>${formatDate(area.criado_em)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="openEditAreaModal(${area.id})" title="Editar">
                        ✏️
                    </button>
                    
                    <!-- ✅ REMOVIDO: Botão de E-MAIL -->
                    
                    <button class="btn-icon btn-delete" onclick="openDeleteModal(${area.id})" title="Excluir">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

// ========================================================================
// MODAL DE ADICIONAR/EDITAR ÁREA
// ========================================================================

function openAddAreaModal() {
    currentEditingAreaId = null;
    
    document.getElementById('modalTitle').textContent = 'Adicionar Nova Área';
    document.getElementById('saveButtonText').textContent = 'Criar Área';
    document.getElementById('saveButtonIcon').textContent = '💾';
    
    // Limpar formulário
    document.getElementById('nome').value = '';
    document.getElementById('codigo').value = '';
    document.getElementById('descricao').value = '';
    document.getElementById('cor_tema').value = '#6366f1';
    if (document.getElementById('cor_tema_hex')) {
        document.getElementById('cor_tema_hex').value = '#6366f1';
    }
    // ✅ REMOVIDO: Campo logo_url foi removido do HTML
    // document.getElementById('logo_url').value = '';
    document.getElementById('ativo').value = '1';
    
    // Preencher select de coordenadores
    populateCoordinatorSelect();
    
    // Se for coordenador logado, pré-seleciona ele
    if (currentUser && currentUser.nivel_acesso === 'coordenador') {
        document.getElementById('coordenador_id').value = currentUser.id;
        document.getElementById('coordenador_id').disabled = true;
    } else {
        document.getElementById('coordenador_id').value = '';
        document.getElementById('coordenador_id').disabled = false;
    }
    
    document.getElementById('areaModal').classList.add('show');
}

async function openEditAreaModal(areaId) {
    currentEditingAreaId = areaId;
    
    const area = allAreas.find(a => a.id === areaId);
    if (!area) {
        showToast('Erro', 'Área não encontrada', 'error');
        return;
    }
    
    document.getElementById('modalTitle').textContent = 'Editar Área';
    document.getElementById('saveButtonText').textContent = 'Salvar Alterações';
    document.getElementById('saveButtonIcon').textContent = '💾';
    
    // Preencher formulário
    document.getElementById('nome').value = area.nome || '';
    document.getElementById('codigo').value = area.codigo || '';
    document.getElementById('descricao').value = area.descricao || '';
    document.getElementById('cor_tema').value = area.cor_tema || '#6366f1';
    if (document.getElementById('cor_tema_hex')) {
        document.getElementById('cor_tema_hex').value = area.cor_tema || '#6366f1';
    }
    // ✅ REMOVIDO: Campo logo_url foi removido do HTML
    // document.getElementById('logo_url').value = area.logo_url || '';
    document.getElementById('ativo').value = area.ativo ? '1' : '0';
    
    // Preencher select de coordenadores
    populateCoordinatorSelect();
    document.getElementById('coordenador_id').value = area.coordenador_id || '';
    
    // Se for coordenador logado, trava no próprio
    if (currentUser && currentUser.nivel_acesso === 'coordenador') {
        document.getElementById('coordenador_id').disabled = true;
    } else {
        document.getElementById('coordenador_id').disabled = false;
    }
    
    document.getElementById('areaModal').classList.add('show');
}

function populateCoordinatorSelect() {
    const select = document.getElementById('coordenador_id');
    if (!select) return;
    
    // ✅ Se for coordenador logado, esconder o select (ele é automaticamente o coordenador)
    const selectGroup = select.closest('.form-group');
    
    if (currentUser?.nivel_acesso === 'coordenador') {
        if (selectGroup) selectGroup.style.display = 'none';
        select.innerHTML = `<option value="${currentUser.id}">${currentUser.nome}</option>`;
        select.value = currentUser.id;
        return;
    }
    
    // Para DEV, mostrar todos os coordenadores
    if (selectGroup) selectGroup.style.display = 'block';
    
    select.innerHTML = '<option value="">Sem coordenador</option>';
    
    allCoordinators.forEach(coord => {
        const option = document.createElement('option');
        option.value = coord.id;
        option.textContent = coord.nome;
        select.appendChild(option);
    });
}

function closeAreaModal() {
    document.getElementById('areaModal').classList.remove('show');
    currentEditingAreaId = null;
}

// ========================================================================
// ✅ CRIAR COLUNAS PADRÃO PARA ÁREA
// ========================================================================

async function createDefaultColumnsForArea(areaId) {
    console.log(`📋 Verificando e criando colunas padrão para área ${areaId}...`);
    
    try {
        // Primeiro, buscar colunas existentes da área
        const checkResponse = await fetchWithAuth(`${API_BASE_URL}/api/areas/${areaId}/colunas`, {
            method: 'GET'
        });
        
        let existingColumns = [];
        if (checkResponse && checkResponse.ok) {
            existingColumns = await checkResponse.json();
            console.log(`📊 Colunas existentes encontradas:`, existingColumns);
        }
        
        // Verificar quais colunas padrão já existem
        const existingTitles = existingColumns.map(col => col.titulo.toLowerCase());
        
        for (const col of DEFAULT_AREA_COLUMNS) {
            const tituloLower = col.titulo.toLowerCase();
            
            // Verificar se já existe uma coluna com esse título
            if (existingTitles.includes(tituloLower)) {
                console.log(`ℹ️ Coluna "${col.titulo}" já existe, pulando...`);
                continue;
            }
            
            // Criar apenas se não existir
            try {
                const response = await fetchWithAuth(`${API_BASE_URL}/api/colunas`, {
                    method: 'POST',
                    body: JSON.stringify({
                        titulo: col.titulo,
                        cor: col.cor,
                        ordem: col.ordem,
                        area_id: areaId
                    })
                });
                
                if (response && response.ok) {
                    console.log(`✅ Coluna "${col.titulo}" criada para área ${areaId}`);
                } else {
                    console.warn(`⚠️ Erro ao criar coluna "${col.titulo}"`);
                }
            } catch (error) {
                console.error(`❌ Erro ao criar coluna "${col.titulo}":`, error);
            }
        }
        
        console.log(`✅ Processo de criação de colunas concluído para área ${areaId}`);
    } catch (error) {
        console.error(`❌ Erro ao verificar/criar colunas:`, error);
    }
}

// ========================================================================
// SALVAR ÁREA - COM CRIAÇÃO DE COLUNAS PADRÃO
// ========================================================================

async function saveArea() {
    const nome = document.getElementById('nome')?.value.trim();
    const codigo = document.getElementById('codigo')?.value.trim();
    const descricao = document.getElementById('descricao')?.value.trim() || '';
    const coordenadorSelect = document.getElementById('coordenador_id');
    const corTema = document.getElementById('cor_tema')?.value || '#6366f1';
    // ✅ REMOVIDO: Campo logo_url foi removido do HTML
    // const logoUrl = document.getElementById('logo_url')?.value.trim() || '';
    const ativo = document.getElementById('ativo')?.value === '1';
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

    // Validações
    if (!nome || !codigo) {
        showToast('Erro', 'Nome e código são obrigatórios', 'error');
        return;
    }

    // ✅ CORREÇÃO: Se for coordenador, forçar coordenador_id = próprio ID
    let coordenadorId = null;
    
    if (currentUser?.nivel_acesso === 'coordenador') {
        // Coordenador sempre é o coordenador da área que ele cria
        coordenadorId = currentUser.id;
        console.log('📌 Coordenador criando área - coordenador_id forçado para:', coordenadorId);
    } else {
        // DEV pode escolher o coordenador
        coordenadorId = coordenadorSelect?.value ? parseInt(coordenadorSelect.value) : null;
    }

    const areaData = {
        nome: nome,
        codigo: codigo,
        descricao: descricao,
        coordenador_id: coordenadorId,
        cor_tema: corTema,
        // ✅ REMOVIDO: Campo logo_url foi removido do HTML
        // logo_url: logoUrl,
        ativo: ativo
    }

    if (!currentEditingAreaId) {
        areaData.tema = currentTheme;
    }

    console.log('📤 Enviando dados da área:', areaData);

    try {
        const isNewArea = !currentEditingAreaId;
        let response;
        
        if (currentEditingAreaId) {
            response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${currentEditingAreaId}`, {
                method: 'PUT',
                body: JSON.stringify(areaData)
            });
        } else {
            response = await fetchWithAuth(`${API_BASE_URL}/api/areas`, {
                method: 'POST',
                body: JSON.stringify(areaData)
            });
        }
        
        if (!response) return;
        
        const result = await response.json();
        console.log('✅ Resposta do servidor:', result);
        
        // Se for nova área, criar colunas padrão
        if (isNewArea && result.area_id) {
            await createDefaultColumnsForArea(result.area_id);
        }
        
        showToast(
            'Sucesso',
            currentEditingAreaId ? 'Área atualizada com sucesso!' : 'Área criada com sucesso!',
            'success'
        );
        
        closeAreaModal();
        await loadAreas();
        
    } catch (error) {
        console.error('❌ Erro ao salvar área:', error);
        showToast('Erro', error.message || 'Erro ao salvar área', 'error');
    }
}

// ========================================================================
// EXCLUIR ÁREA
// ========================================================================

function openDeleteModal(areaId) {
    currentDeletingAreaId = areaId;
    const area = allAreas.find(a => a.id === areaId);
    
    if (!area) {
        showToast('Erro', 'Área não encontrada', 'error');
        return;
    }
    
    document.getElementById('deleteAreaName').textContent = area.nome;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    currentDeletingAreaId = null;
}

async function confirmDeleteArea() {
    if (!currentDeletingAreaId) return;
    
    try {
        console.log('🗑️ Excluindo área...');
        
        const response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${currentDeletingAreaId}`, {
            method: 'DELETE'
        });
        
        if (!response) {
            showToast('Erro', 'Falha ao comunicar com o servidor', 'error');
            return;
        }
        
        showToast('Sucesso', 'Área excluída com sucesso!', 'success');
        
        closeDeleteModal();
        await loadAreas();
        
    } catch (error) {
        console.error('Erro ao excluir área:', error);
        
        closeDeleteModal();
        
        // Trata diferentes tipos de erro
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            showToast('Erro', 'Servidor offline ou sem conexão. Verifique sua rede.', 'error');
        } else {
            showToast('Erro', error.message || 'Erro ao excluir área', 'error');
        }
    }
}

// ========================================================================
// FILTRO DE ÁREAS
// ========================================================================

function filterAreas() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    const filteredAreas = allAreas.filter(area => {
        return area.nome.toLowerCase().includes(searchTerm) ||
               area.codigo.toLowerCase().includes(searchTerm) ||
               (area.coordenador_nome && area.coordenador_nome.toLowerCase().includes(searchTerm));
    });
    
    const tbody = document.getElementById('areasTableBody');
    
    if (filteredAreas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-secondary);">
                    <div style="font-size: 48px; margin-bottom: 10px;">🔍</div>
                    <div style="font-size: 16px; font-weight: 600;">Nenhuma área encontrada</div>
                    <div style="font-size: 14px; margin-top: 5px;">Tente buscar por outro termo</div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = filteredAreas.map(area => `
        <tr>
            <td>
                <span class="status-badge ${area.ativo ? 'active' : 'inactive'}">
                    ${area.ativo ? '✅ Ativo' : '⏸️ Inativo'}
                </span>
            </td>
            <td style="font-weight: 600;">${area.nome}</td>
            <td><code>${area.codigo}</code></td>
            <td>${area.coordenador_nome || '<span style="color: var(--text-secondary);">Sem coordenador</span>'}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 24px; height: 24px; background: ${area.cor_tema}; border-radius: 4px; border: 2px solid var(--border-color);"></div>
                    <code>${area.cor_tema}</code>
                </div>
            </td>
            <td>${formatDate(area.criado_em)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="openEditAreaModal(${area.id})" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" onclick="openDeleteModal(${area.id})" title="Excluir">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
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
            body: JSON.stringify({ tema: normalized }),
            allowStatus: [404]
        });

        if (response && response.status === 404) {
            response = await fetchWithAuth(`${API_BASE_URL}/api/areas/${currentThemeAreaId}`, {
                method: 'PUT',
                body: JSON.stringify({ tema: normalized }),
                allowStatus: [404]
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
// MENU DO USUÁRIO
// ========================================================================

function toggleUserMenu(event) {
    event.stopPropagation();
    const dropdown = document.getElementById('userDropdown');
    dropdown.classList.toggle('show');
}

document.addEventListener('click', (event) => {
    const dropdown = document.getElementById('userDropdown');
    const userMenu = document.querySelector('.user-menu');
    
    if (dropdown && userMenu && !userMenu.contains(event.target) && !dropdown.contains(event.target)) {
        dropdown.classList.remove('show');
    }
});

// ========================================================================
// LOGOUT
// ========================================================================

function logout() {
    sessionStorage.clear();
    showToast('Sucesso', 'Logout realizado com sucesso!', 'success');
    setTimeout(() => {
        window.location.href = 'LoginCRM.html';
    }, 1000);
}

// ========================================================================
// TOAST
// ========================================================================

function showToast(title, message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');

    const icons = {
        success: '✔',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    if (toastIcon) toastIcon.textContent = icons[type] || 'ℹ';
    if (toastTitle) toastTitle.textContent = title || 'Aviso';
    if (toastMessage) toastMessage.textContent = message || '';

    toast.classList.remove('toast-success', 'toast-error', 'toast-warning', 'toast-info');
    toast.classList.add(`toast-${type}`);
    toast.classList.add('show');

    setTimeout(() => hideToast(), 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    toast.classList.remove('show');
}

console.log('🚀 Admin Areas v3.0 - Colunas padrão: Novo e Finalizados');
console.log('📋 Ao criar área, serão criadas automaticamente as colunas Novo e Finalizados');

// ========================================================================
// NAVEGAÇÃO
// ========================================================================

function goToAccessControl() {
    // Volta para a tela de controle de acesso
    window.location.href = 'access-control.html';
}

/* ========================================================================
   CONFIGURAÇÃO DE E-MAIL - ADMIN/DEV
   ======================================================================== */

   let currentAdminAreaId = null;
   let currentAdminAreaName = null;

   const API_URL = API_BASE_URL;
   
   // ========================================================================
   // ABRIR/FECHAR MODAIS
   // ========================================================================
   function openEmailConfigAdmin(areaId, areaNome) {
       currentAdminAreaId = areaId;
       currentAdminAreaName = areaNome;
       
       document.getElementById('adminConfigAreaName').textContent = areaNome;
       document.getElementById('emailConfigModalAdmin').style.display = 'flex';
       
       switchTabAdmin('config');
       loadEmailConfigAdmin();
   }
   
   function closeEmailConfigAdmin() {
       document.getElementById('emailConfigModalAdmin').style.display = 'none';
   }
   
   function openCreateRuleAdmin() {
       document.getElementById('createRuleModalAdmin').style.display = 'flex';
   }
   
   function closeCreateRuleAdmin() {
       document.getElementById('createRuleModalAdmin').style.display = 'none';
   }
   
   // ========================================================================
   // ABAS
   // ========================================================================
   function switchTabAdmin(tabName) {
       document.querySelectorAll('.tab-btn-admin').forEach(btn => {
           btn.classList.remove('active');
       });
       document.querySelectorAll('.tab-content-admin').forEach(content => {
           content.style.display = 'none';
       });
       
       document.querySelector(`.tab-btn-admin[data-tab="${tabName}"]`).classList.add('active');
       document.getElementById(`tab${capitalize(tabName)}Admin`).style.display = 'block';
       
       if (tabName === 'rules') {
           loadEmailRulesAdmin();
       } else if (tabName === 'logs') {
           loadEmailLogsAdmin();
       }
   }
   
   function capitalize(str) {
       return str.charAt(0).toUpperCase() + str.slice(1);
   }
   
   // ========================================================================
   // CARREGAR CONFIGURAÇÃO
   // ========================================================================
   async function loadEmailConfigAdmin() {
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/config`, {
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               const data = await response.json();
               const config = data.config;
               
               if (config.email_solicitacoes) {
                   document.getElementById('emailAddressAdmin').value = config.email_solicitacoes || '';
                   document.getElementById('emailProviderAdmin').value = config.email_provedor || 'gmail';
                   document.getElementById('checkIntervalAdmin').value = config.email_check_interval || 300;
                   document.getElementById('emailEnabledAdmin').checked = config.email_habilitado || false;
                   
                   if (config.email_provedor === 'imap') {
                       document.getElementById('imapHostAdmin').value = config.email_imap_host || '';
                       document.getElementById('imapPortAdmin').value = config.email_imap_port || 993;
                       document.getElementById('imapSettingsAdmin').style.display = 'block';
                   }
                   
                   showToast('success', 'Carregado', 'Configuração carregada');
               }
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   // ========================================================================
   // SALVAR CONFIGURAÇÃO
   // ========================================================================
   async function saveEmailConfigAdmin(event) {
       event.preventDefault();
       
       const emailAddress = document.getElementById('emailAddressAdmin').value;
       const provider = document.getElementById('emailProviderAdmin').value;
       const appPassword = document.getElementById('emailAppPasswordAdmin').value;
       const checkInterval = parseInt(document.getElementById('checkIntervalAdmin').value);
       const enabled = document.getElementById('emailEnabledAdmin').checked;
       
       if (!appPassword) {
           showToast('warning', 'Atenção', 'Senha de app é obrigatória');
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
           configData.imap_host = document.getElementById('imapHostAdmin').value;
           configData.imap_port = parseInt(document.getElementById('imapPortAdmin').value);
           configData.use_ssl = true;
       }
       
       try {
           const existingConfig = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/config`, {
               headers: { 'Authorization': `Bearer ${getToken()}` }
           }).then(r => r.json());
           
           const method = existingConfig.config?.email_solicitacoes ? 'PUT' : 'POST';
           
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/config`, {
               method: method,
               headers: {
                   'Authorization': `Bearer ${getToken()}`,
                   'Content-Type': 'application/json'
               },
               body: JSON.stringify(configData)
           });
           
           if (response.ok) {
               showToast('success', 'Salvo!', 'Configuração salva com sucesso');
               document.getElementById('emailAppPasswordAdmin').value = '';
               loadAreas(); // Recarregar lista de áreas
           } else {
               const error = await response.json();
               throw new Error(error.detail || 'Erro ao salvar');
           }
       } catch (error) {
           console.error('Erro:', error);
           showToast('error', 'Erro', error.message);
       }
   }
   
   // ========================================================================
   // TESTAR CONEXÃO
   // ========================================================================
   async function testEmailConnectionAdmin() {
       try {
           const statusDiv = document.getElementById('connectionStatusAdmin');
           statusDiv.style.display = 'block';
           statusDiv.className = 'connection-status testing';
           statusDiv.innerHTML = `
               <span class="status-icon">🔄</span>
               <div class="status-content">
                   <h4>Testando conexão...</h4>
                   <p>Conectando ao servidor...</p>
               </div>
           `;
           
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/test`, {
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
                       <p><strong>Total:</strong> ${data.total_emails} e-mails | <strong>Não lidos:</strong> ${data.unread_emails}</p>
                   </div>
               `;
               showToast('success', 'Conectado!', 'Servidor OK');
           } else {
               statusDiv.className = 'connection-status error';
               statusDiv.innerHTML = `
                   <span class="status-icon">❌</span>
                   <div class="status-content">
                       <h4>Falha na conexão</h4>
                       <p>${data.error || data.message}</p>
                   </div>
               `;
               showToast('error', 'Erro', 'Falha ao conectar');
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   // ========================================================================
   // HANDLERS
   // ========================================================================
   function handleProviderChangeAdmin() {
       const provider = document.getElementById('emailProviderAdmin').value;
       document.getElementById('imapSettingsAdmin').style.display = provider === 'imap' ? 'block' : 'none';
   }
   
   function togglePasswordAdmin() {
       const input = document.getElementById('emailAppPasswordAdmin');
       input.type = input.type === 'password' ? 'text' : 'password';
   }
   
   // ========================================================================
   // REGRAS
   // ========================================================================
   async function loadEmailRulesAdmin() {
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/rules`, {
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               const data = await response.json();
               displayRulesAdmin(data.rules);
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   function displayRulesAdmin(rules) {
       const container = document.getElementById('rulesListAdmin');
       
       if (!rules || rules.length === 0) {
           container.innerHTML = `
               <div class="empty-state">
                   <span style="font-size: 48px;">📋</span>
                   <p>Nenhuma regra criada</p>
               </div>
           `;
           return;
       }
       
       container.innerHTML = rules.map(rule => `
           <div style="padding: 16px; background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 8px; margin-bottom: 12px;">
               <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                   <strong>${rule.rule_name}</strong>
                   <span style="padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; ${rule.is_active ? 'background: rgba(34, 197, 94, 0.2); color: #22c55e;' : 'background: rgba(107, 114, 128, 0.2); color: #6b7280;'}">
                       ${rule.is_active ? 'Ativa' : 'Inativa'}
                   </span>
               </div>
               <div style="font-size: 13px; color: var(--text-secondary);">
                   <p><strong>Prioridade:</strong> ${rule.default_priority}</p>
                   ${rule.subject_contains ? `<p><strong>Assunto:</strong> ${rule.subject_contains.join(', ')}</p>` : ''}
               </div>
               <button class="btn btn-danger btn-sm" onclick="deleteRuleAdmin(${rule.id})" style="margin-top: 10px; padding: 6px 12px; font-size: 12px;">
                   🗑️ Excluir
               </button>
           </div>
       `).join('');
   }
   
   async function saveRuleAdmin(event) {
       event.preventDefault();
       
       const ruleName = document.getElementById('ruleNameAdmin').value;
       const subjectText = document.getElementById('ruleSubjectAdmin').value;
       const priority = document.getElementById('rulePriorityAdmin').value;
       
       const ruleData = {
           rule_name: ruleName,
           is_active: true,
           priority: 0,
           subject_contains: subjectText ? subjectText.split(',').map(s => s.trim()) : null,
           field_mappings: {
               "titulo": "subject",
               "descricao": "body",
               "nome_cliente": "from_name",
               "email_cliente": "from_email"
           },
           default_priority: priority,
           default_coluna: "NOVO"
       };
       
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/rules`, {
               method: 'POST',
               headers: {
                   'Authorization': `Bearer ${getToken()}`,
                   'Content-Type': 'application/json'
               },
               body: JSON.stringify(ruleData)
           });
           
           if (response.ok) {
               showToast('success', 'Criado!', 'Regra criada');
               closeCreateRuleAdmin();
               loadEmailRulesAdmin();
               document.getElementById('createRuleFormAdmin').reset();
           } else {
               const error = await response.json();
               throw new Error(error.detail || 'Erro');
           }
       } catch (error) {
           console.error('Erro:', error);
           showToast('error', 'Erro', error.message);
       }
   }
   
   async function deleteRuleAdmin(ruleId) {
       if (!confirm('Excluir esta regra?')) return;
       
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/rules/${ruleId}`, {
               method: 'DELETE',
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               showToast('success', 'Excluído!', 'Regra removida');
               loadEmailRulesAdmin();
           } else {
               throw new Error('Erro ao excluir');
           }
       } catch (error) {
           showToast('error', 'Erro', error.message);
       }
   }
   
   // ========================================================================
   // LOGS
   // ========================================================================
   async function loadEmailLogsAdmin() {
       try {
           const response = await fetch(`${API_URL}/api/areas/${currentAdminAreaId}/email/logs?limit=20`, {
               headers: {
                   'Authorization': `Bearer ${getToken()}`
               }
           });
           
           if (response.ok) {
               const data = await response.json();
               displayLogsAdmin(data.logs);
           }
       } catch (error) {
           console.error('Erro:', error);
       }
   }
   
   function displayLogsAdmin(logs) {
       const container = document.getElementById('emailLogsListAdmin');
       
       if (!logs || logs.length === 0) {
           container.innerHTML = `
               <div class="empty-state">
                   <span style="font-size: 48px;">📊</span>
                   <p>Nenhum e-mail processado</p>
               </div>
           `;
           return;
       }
       
       container.innerHTML = logs.map(log => `
           <div style="padding: 16px; background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 8px; margin-bottom: 12px;">
               <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                   <strong>${log.subject || 'Sem assunto'}</strong>
                   <span style="padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; ${log.status === 'processed' ? 'background: rgba(34, 197, 94, 0.2); color: #22c55e;' : 'background: rgba(239, 68, 68, 0.2); color: #ef4444;'}">
                       ${log.status === 'processed' ? '✅ Processado' : '❌ Erro'}
                   </span>
               </div>
               <div style="font-size: 13px; color: var(--text-secondary);">
                   <p><strong>De:</strong> ${log.from_email}</p>
                   <p><strong>Data:</strong> ${new Date(log.created_at).toLocaleString('pt-BR')}</p>
                   ${log.tarefa_titulo ? `<p><strong>Card:</strong> ${log.tarefa_titulo}</p>` : ''}
                   ${log.error_message ? `<p style="color: #ef4444;"><strong>Erro:</strong> ${log.error_message}</p>` : ''}
               </div>
           </div>
       `).join('');
   }
   
   // ========================================================================
   // HELPER
   // ========================================================================
   function getToken() {
       return localStorage.getItem('token') || sessionStorage.getItem('token');
   }
   
   console.log('✅ Sistema de E-mail Admin carregado!');