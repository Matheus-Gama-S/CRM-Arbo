// =============================================================================
// ADMIN TIME TRACKING - CONTROLE DE TEMPO - VERSÃO CORRIGIDA
// =============================================================================

const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';
let authToken = null;
let currentUser = null;
let timeRecords = [];
let auditLogs = [];
let users = [];
let tasks = [];
let editingRecord = null;
let autoRefreshInterval = null;
let currentAreaId = null;
let currentAreaTheme = null;
let baseTitle = document.title;

// =============================================================================
// INICIALIZAÇÃO - ✅ CORRIGIDA
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    // ✅ Ler area_id da URL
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
    
    console.log('🌍 Área corrente em timetracking:', currentAreaId || 'Todas');

    await checkAuth();

    // ✅ Atualizar título/tema se tiver área
    if (currentAreaId) {
        await updateAreaIndicator();
    }

    loadTheme();

    baseTitle = document.title;

    await loadInitialData();
    applyFilters();
    setupDateFilter();
    startAutoRefresh();
});


async function updateAreaIndicator() {
    if (!currentAreaId) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/areas/${currentAreaId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            const area = await response.json();
            applyAreaThemeColor(area);
            const areaTheme = area?.tema || area?.theme || area?.modo_tema || area?.modoTema;
            if (areaTheme !== undefined && areaTheme !== null) {
                currentAreaTheme = normalizeThemeValue(areaTheme);
                applyTheme(currentAreaTheme);
            }
            
            // Atualizar título da página
            const logoSpan = document.querySelector('.logo span:last-child');
            if (logoSpan) {
                logoSpan.textContent = `Controle de Tempo - ${area.nome}`;
            }
            
            document.title = `Controle de Tempo: ${area.nome} | Arbo CRM`;
            baseTitle = document.title;
        }
    } catch (error) {
        console.warn('⚠️ Não foi possível carregar nome da área:', error);
    }
}

function normalizeHexColor(value) {
    if (!value) return null;
    let hex = String(value).trim();
    if (!hex) return null;
    if (hex[0] !== '#') {
        hex = `#${hex}`;
    }
    if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
        hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
    return hex.toLowerCase();
}

function lightenHexColor(hex, amount = 28) {
    if (!hex) return null;
    const clean = String(hex).replace('#', '');
    if (clean.length != 6) return null;
    const num = parseInt(clean, 16);
    if (Number.isNaN(num)) return null;
    const r = Math.min(255, (num >> 16) + amount);
    const g = Math.min(255, ((num >> 8) & 255) + amount);
    const b = Math.min(255, (num & 255) + amount);
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function applyAreaThemeColor(area) {
    const hex = normalizeHexColor(area?.cor_tema || area?.corTema || area?.theme_color);
    if (!hex) return;

    const root = document.documentElement;
    root.style.setProperty('--area-accent', hex);
    document.body?.style.setProperty('--tt-accent', hex);

    const accent = lightenHexColor(hex, 28) || hex;
    root.style.setProperty('--primary-color', hex);
    root.style.setProperty('--accent-color', accent);

    const header = document.querySelector('.header');
    if (header) {
        header.classList.add('area-themed');
    }
}


// =============================================================================
// ATUALIZAÇÃO AUTOMÁTICA - ✅ CORRIGIDA
// =============================================================================

function startAutoRefresh() {
    // Parar qualquer intervalo existente
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
    }
    
    // Atualizar a cada 30 segundos
    autoRefreshInterval = setInterval(async () => {
        console.log('🔄 Atualizando dados automaticamente...');
        await loadTimeRecords();
        await refreshActiveTimersSystem();
        
        // ✅ Detectar inconsistências automaticamente
        const inconsistencies = detectInconsistencies();
        if (inconsistencies.length > 0) {
            console.warn(`⚠️ ${inconsistencies.length} inconsistência(s) detectada(s) no auto-refresh`);
        }
        
        applyFilters();
    }, 30000);
    
    console.log('✅ Auto-refresh iniciado (30s)');
}

function stopAutoRefresh() {
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
        autoRefreshInterval = null;
    }
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopAutoRefresh();
    } else {
        // ✅ Ao voltar à página, recarregar dados imediatamente
        loadTimeRecords().then(() => {
            applyFilters();
            refreshActiveTimersSystem();
        });
        startAutoRefresh();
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
        window.location.href = 'LoginCRM.html';
        return null;
    }

    try {
        currentUser = JSON.parse(userDataString);
        
        console.log('👤 Dados do usuário carregados:', currentUser);
        
        // Verificação mais robusta de admin
        const userRole = (currentUser.role || '').toLowerCase().trim();
        const nivelAcesso = (currentUser.nivel_acesso || '').toLowerCase().trim();
        const isAdmin = userRole === 'administrador' || 
                       userRole === 'admin' || 
                       userRole === 'adm' ||
                       nivelAcesso === 'dev' ||
                       nivelAcesso === 'admin';
        
        console.log('🔑 Role:', currentUser.role);
        console.log('👑 É Admin?', isAdmin);
        
        if (!isAdmin) {
            console.log('🚫 Acesso negado: usuário não é administrador');
            showToast({
                icon: '🚫',
                type: 'error',
                title: 'Acesso Negado',
                message: 'Apenas administradores podem acessar esta página'
            });
            setTimeout(() => {
                window.location.href = 'CRM.html';
            }, 2000);
            return null;
        }

        // Marcar como admin
        currentUser.isAdmin = isAdmin;

        // Atualizar UI
        const userName = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');

        if (userName) {
            userName.textContent = currentUser.nome || 'Administrador';
        }
        
        if (userAvatar) {
            const name = currentUser.nome || 'ADM';
            const initials = name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
            userAvatar.textContent = initials;
        }

        // ✅ Mostrar menu admin
        const adminItems = document.getElementById('adminMenuItems');
        if (adminItems) {
            adminItems.style.display = 'block';
        }

        console.log('✅ Administrador autenticado:', currentUser.nome);
        return currentUser;
        
    } catch (error) {
        console.error('❌ Erro ao verificar autenticação:', error);
        sessionStorage.clear();
        window.location.href = 'LoginCRM.html';
        return null;
    }
}

// =============================================================================
// CARREGAMENTO DE DADOS - ✅ CORRIGIDO COM AREA_ID
// =============================================================================

async function loadInitialData() {
    try {
        await loadUsers();
        await loadTasks();
        await loadTimeRecords();
        await loadAuditLogs();
        await refreshActiveTimersSystem();
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível carregar os dados'
        });
    }
}

async function loadUsers() {
    try {
        // ✅ Adicionar area_id na requisição
        let url = `${API_BASE_URL}/api/usuarios`;
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
        }
        
        console.log('👥 Carregando usuários:', url);
        
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Erro ao carregar usuários');

        users = await response.json();
        console.log(`✅ ${users.length} usuários carregados`);
        populateUserFilter();
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
        users = [];
    }
}

async function loadTasks() {
    try {
        // ✅ Adicionar area_id na requisição
        let url = `${API_BASE_URL}/api/tarefas`;
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
        }
        
        console.log('📋 Carregando tarefas:', url);
        
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Erro ao carregar tarefas');

        const data = await response.json();
        tasks = data.tarefas || [];
        console.log(`✅ ${tasks.length} tarefas carregadas`);
    } catch (error) {
        console.error('Erro ao carregar tarefas:', error);
        tasks = [];
    }
}


// ========== FUNÇÃO PRINCIPAL: Carregar Registros de Tempo - ✅ CORRIGIDA ==========
async function loadTimeRecords() {
    try {
        console.log('📊 ========== CARREGANDO REGISTROS DE TEMPO ==========');
        console.log('🔑 Token:', authToken ? 'Presente' : 'Ausente');
        console.log('👤 Usuário:', currentUser?.nome);
        console.log('🌍 Área:', currentAreaId || 'Todas');

        // ✅ Construir URL com area_id se necessário
        let url = `${API_BASE_URL}/api/admin/time-records`;
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
        }

        console.log('🌐 Endpoint:', url);

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        console.log('📡 Status da resposta:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Erro na resposta:', errorText);
            throw new Error(`Erro ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        console.log('📥 Dados recebidos do backend:', data);
        console.log('📊 Total de registros brutos:', data.length);

        // ========== PROCESSAR REGISTROS COM VALIDAÇÃO ROBUSTA ==========
        timeRecords = data.map((record, index) => {
            let durationSeconds = 0;

            // ✅ MELHORADO: Priorizar duracao_segundos do banco se disponível
            if (record.duracao_segundos !== null && record.duracao_segundos !== undefined) {
                durationSeconds = record.duracao_segundos;
                console.log(`  ✅ Usando duracao_segundos do banco: ${durationSeconds}s`);
            }
            // ✅ Se não tem duracao_segundos mas tem fim, calcular
            else if (record.fim) {
                const inicio = new Date(record.inicio).getTime();
                const fim = new Date(record.fim).getTime();
                durationSeconds = Math.floor((fim - inicio) / 1000);
                console.log(`  📊 Calculado por fim-inicio: ${durationSeconds}s`);
            }
            // ✅ Se não tem fim e está ativo, calcular tempo desde início
            else if (record.inicio && record.ativo) {
                const inicio = new Date(record.inicio).getTime();
                const agora = Date.now();
                durationSeconds = Math.floor((agora - inicio) / 1000);
                console.log(`  ▶️ Timer ATIVO - tempo desde início: ${durationSeconds}s`);
            }

            // ✅ Validação: tempo_segundos alternativo (se o backend mandar)
            if (record.tempo_segundos && record.tempo_segundos > durationSeconds) {
                console.log(`  ⚠️ tempo_segundos (${record.tempo_segundos}s) > calculado (${durationSeconds}s), usando tempo_segundos`);
                durationSeconds = record.tempo_segundos;
            }

            // 🚫 CRÍTICO: Nunca permitir valores inválidos
            if (!Number.isFinite(durationSeconds) || durationSeconds < 0) {
                console.warn(`  ⚠️ Duração inválida (${durationSeconds}), ajustando para 0`);
                durationSeconds = 0;
            }

            // ⚠️ Detectar timers suspeitos (mais de 12 horas)
            const isSuspicious = durationSeconds > 43200;
            if (isSuspicious) {
                console.warn(`  ⚠️ Timer suspeito detectado: ${formatHoursMinutes(durationSeconds)} (>12h)`);
            }

            // ✅ Detectar timer ativo (sem fim E ativo=TRUE)
            const isActive = !record.fim && record.ativo === true;

            const processedRecord = {
                id: record.id,
                index: index + 1,

                // ✅ Nomes padronizados
                task_id: record.tarefa_id,
                task_title: record.tarefa_titulo || 'Tarefa sem título',

                user_id: record.usuario_id,
                user_name: record.usuario_nome || 'Usuário desconhecido',

                column_id: record.coluna_id,
                column_name: record.coluna_nome || 'N/A',
                column_color: record.coluna_cor || '#6366f1',

                area_id: record.area_id,
                area_name: record.area_nome,

                start_time: record.inicio,
                end_time: record.fim,
                duration_seconds: durationSeconds,

                is_active: isActive,
                is_suspicious: isSuspicious,
                comentario: record.comentario,
                
                // ✅ Campos extras úteis
                ativo_db: record.ativo, // valor original do banco
                duracao_db: record.duracao_segundos // valor original do banco
            };

            // Log detalhado dos primeiros registros
            if (index < 5) {
                console.log(`\n📋 Registro #${index + 1}:`);
                console.log('  👤 Usuário:', processedRecord.user_name);
                console.log('  📝 Tarefa:', processedRecord.task_title);
                console.log('  ⏱️ Início:', processedRecord.start_time);
                console.log('  🏁 Fim:', processedRecord.end_time || '❌ SEM FIM');
                console.log('  🎚️ Ativo (DB):', processedRecord.ativo_db);
                console.log('  ⏳ Duração (DB):', processedRecord.duracao_db);
                console.log('  ⏳ Duração (calc):', `${durationSeconds}s (${formatHoursMinutes(durationSeconds)})`);
                console.log('  ▶️ Status:', isActive ? '🟢 ATIVO' : '⏸️ PARADO');
            }

            return processedRecord;
        });

        console.log('\n📊 ========== ESTATÍSTICAS FINAIS ==========');
        console.log('✅ Total de registros processados:', timeRecords.length);
        console.log('⏱️ Timers ATIVOS:', timeRecords.filter(r => r.is_active).length);
        console.log('⚠️ Registros suspeitos (>12h):', timeRecords.filter(r => r.is_suspicious).length);
        console.log('📊 Tempo total:', formatHoursMinutes(
            timeRecords.reduce((sum, r) => sum + r.duration_seconds, 0)
        ));

        return timeRecords;
    } catch (error) {
        console.error('❌ ========== ERRO AO CARREGAR REGISTROS ==========');
        console.error('Mensagem:', error.message);
        console.error('Stack:', error.stack);

        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro ao carregar dados',
            message: error.message
        });

        timeRecords = [];
        return [];
    }
}

function updatePageTitle(activeCount) {
    if (activeCount > 0) {
        document.title = `(${activeCount}) ${baseTitle}`;
    } else {
        document.title = baseTitle;
    }
}

// =============================================================================
// SINCRONIZAÇÃO DE TIMERS ATIVOS (SISTEMA) - igual ao CRM
// =============================================================================

async function refreshActiveTimersSystem() {
    if (!authToken) return;
    try {
        let url = `${API_BASE_URL}/api/timers/ativos`;
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
        }

        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            throw new Error(errorText || `Erro ${response.status}`);
        }

        const data = await response.json();
        let timers = Array.isArray(data.timers) ? data.timers : [];

        if (currentAreaId) {
            timers = timers.filter(t => String(t.area_id) === String(currentAreaId));
        }

        const userIds = new Set();
        timers.forEach(t => {
            const uid = t.usuario_id ?? t.user_id ?? t.userId ?? t.usuarioId;
            if (uid !== null && uid !== undefined && uid !== '') {
                userIds.add(String(uid));
            }
        });

        updateActiveTimersIndicator(timers.length, userIds.size);
    } catch (error) {
        console.warn('⚠️ Não foi possível sincronizar timers ativos:', error);
    }
}


async function loadAuditLogs() {
    try {
        console.log('📋 Carregando logs de auditoria...');
        
        // ✅ Adicionar area_id na requisição
        let url = `${API_BASE_URL}/api/admin/audit-logs`;
        if (currentAreaId) {
            url += `?area_id=${currentAreaId}`;
        }
        
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) {
            console.warn('⚠️ Não foi possível carregar logs de auditoria');
            auditLogs = [];
            return;
        }

        auditLogs = await response.json();
        console.log(`✅ ${auditLogs.length} logs de auditoria carregados`);

    } catch (error) {
        console.error('Erro ao carregar audit logs:', error);
        auditLogs = [];
    }
}

function updateActiveTimersIndicator(count, usersCount = 0) {
    const alertsElement = document.getElementById('alertsCount');
    if (alertsElement) {
        alertsElement.textContent = count;
    }

    const sublabel = document.getElementById('alertsSublabel');
    if (sublabel) {
        if (count > 0) {
            sublabel.textContent = usersCount === 1
                ? '1 funcionário trabalhando'
                : `${usersCount} funcionários trabalhando`;
        } else {
            sublabel.textContent = 'Nenhum funcionário trabalhando';
        }
    }

    const alertCard = document.getElementById('alertCard');
    if (alertCard) {
        alertCard.classList.toggle('alert-active', count > 0);
    }

    updateHeaderActiveCount(count);
    updatePageTitle(count);
}



function detectInconsistencies() {
    const inconsistencies = [];
    
    timeRecords.forEach(record => {
        // ✅ Inconsistência 1: ativo=TRUE mas tem fim
        if (record.ativo_db === true && record.end_time) {
            inconsistencies.push({
                id: record.id,
                type: 'ativo_com_fim',
                message: `Timer #${record.id}: ativo=TRUE mas tem fim`,
                record: record
            });
        }
        
        // ✅ Inconsistência 2: ativo=FALSE mas não tem fim
        if (record.ativo_db === false && !record.end_time) {
            inconsistencies.push({
                id: record.id,
                type: 'inativo_sem_fim',
                message: `Timer #${record.id}: ativo=FALSE mas não tem fim`,
                record: record
            });
        }
        
        // ✅ Inconsistência 3: ativo=FALSE mas não tem duracao_segundos
        if (record.ativo_db === false && !record.duracao_db) {
            inconsistencies.push({
                id: record.id,
                type: 'inativo_sem_duracao',
                message: `Timer #${record.id}: ativo=FALSE mas não tem duração`,
                record: record
            });
        }
        
        // ✅ Inconsistência 4: duração muito longa (>24h)
        if (record.duration_seconds > 86400) {
            inconsistencies.push({
                id: record.id,
                type: 'duracao_excessiva',
                message: `Timer #${record.id}: duração > 24h (${formatHoursMinutes(record.duration_seconds)})`,
                record: record
            });
        }
    });
    
    if (inconsistencies.length > 0) {
        console.warn('⚠️ ========== INCONSISTÊNCIAS DETECTADAS ==========');
        inconsistencies.forEach(inc => {
            console.warn(`  ⚠️ ${inc.message}`);
        });
        console.warn(`Total: ${inconsistencies.length} inconsistência(s)`);
    } else {
        console.log('✅ Nenhuma inconsistência detectada nos registros');
    }
    
    return inconsistencies;
}


async function forceSyncWithBackend() {
    console.log('🔄 Forçando sincronização com backend...');
    
    showToast({
        icon: '🔄',
        type: 'info',
        title: 'Sincronizando...',
        message: 'Atualizando dados do servidor'
    });
    
    try {
        await loadTimeRecords();
        await refreshActiveTimersSystem();
        applyFilters();
        
        // Detectar inconsistências após carregar
        const inconsistencies = detectInconsistencies();
        
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Sincronizado!',
            message: `${timeRecords.length} registros carregados${
                inconsistencies.length > 0 ? ` (${inconsistencies.length} alertas)` : ''
            }`
        });
    } catch (error) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro na sincronização',
            message: error.message
        });
    }
}

function renderOverviewTab() {
    const container = document.getElementById('overviewContent');
    if (!container) return;

    const filteredRecords = getFilteredRecords();
    
    // ✅ Detectar inconsistências primeiro
    const inconsistencies = detectInconsistencies();

    // Agregar por usuário
    const userStats = {};
    filteredRecords.forEach(record => {
        if (!userStats[record.user_id]) {
            userStats[record.user_id] = {
                user_id: record.user_id,
                user_name: record.user_name,
                total_seconds: 0,
                task_count: new Set(),
                active_timers: 0,
                suspicious_timers: 0
            };
        }
        
        userStats[record.user_id].total_seconds += record.duration_seconds;
        userStats[record.user_id].task_count.add(record.task_id);
        
        if (record.is_active) {
            userStats[record.user_id].active_timers++;
        }
        
        if (record.is_suspicious) {
            userStats[record.user_id].suspicious_timers++;
        }
    });

    // Converter para array e ordenar por tempo total
    const sortedUsers = Object.values(userStats).sort((a, b) => 
        b.total_seconds - a.total_seconds
    );

    if (sortedUsers.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📊</div>
                <div class="empty-text">Nenhum registro encontrado para o período selecionado</div>
            </div>
        `;
        return;
    }

    // ✅ Adicionar alerta de inconsistências se houver
    let alertHTML = '';
    if (inconsistencies.length > 0) {
        alertHTML = `
            <div class="alert-box warning" style="margin-bottom: 20px;">
                <strong>⚠️ ${inconsistencies.length} Inconsistência(s) Detectada(s)</strong>
                <p>Alguns registros podem estar com dados incorretos. 
                   <button class="btn btn-small btn-warning" onclick="showInconsistenciesModal()">
                       Ver Detalhes
                   </button>
                </p>
            </div>
        `;
    }

    container.innerHTML = alertHTML + sortedUsers.map(user => `
        <div class="user-stats-card">
            <div class="user-stats-header">
                <div class="user-stats-avatar">
                    ${user.user_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                </div>
                <div class="user-stats-info">
                    <div class="user-stats-name">${escapeHtml(user.user_name)}</div>
                    <div class="user-stats-meta">
                        ${user.task_count.size} tarefa(s)
                        ${user.active_timers > 0 ? `• <span class="badge badge-success">▶️ ${user.active_timers} ativo(s)</span>` : ''}
                        ${user.suspicious_timers > 0 ? `• <span class="badge badge-warning">⚠️ ${user.suspicious_timers} suspeito(s)</span>` : ''}
                    </div>
                </div>
            </div>
            <div class="user-stats-time">
                <div class="stats-time-large">${formatHoursMinutes(user.total_seconds)}</div>
                <div class="stats-time-detail">${formatDetailed(user.total_seconds)}</div>
            </div>
            <button class="btn btn-small btn-primary" onclick="filterByUser(${user.user_id})">
                Ver Detalhes
            </button>
        </div>
    `).join('');
}


function showInconsistenciesModal() {
    const inconsistencies = detectInconsistencies();
    
    if (inconsistencies.length === 0) {
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Tudo OK!',
            message: 'Nenhuma inconsistência detectada'
        });
        return;
    }
    
    // Agrupar por tipo
    const byType = {};
    inconsistencies.forEach(inc => {
        if (!byType[inc.type]) {
            byType[inc.type] = [];
        }
        byType[inc.type].push(inc);
    });
    
    const typeLabels = {
        'ativo_com_fim': '🔴 Ativos com Fim',
        'inativo_sem_fim': '🟡 Inativos sem Fim',
        'inativo_sem_duracao': '🟠 Inativos sem Duração',
        'duracao_excessiva': '⚠️ Duração Excessiva (>24h)'
    };
    
    let html = '<div style="max-height: 400px; overflow-y: auto;">';
    
    Object.keys(byType).forEach(type => {
        const items = byType[type];
        html += `
            <div style="margin-bottom: 20px;">
                <h4 style="margin-bottom: 10px;">${typeLabels[type]} (${items.length})</h4>
                <ul style="list-style: none; padding: 0;">
                    ${items.map(inc => `
                        <li style="padding: 8px; background: var(--bg-secondary); margin-bottom: 5px; border-radius: 4px;">
                            <strong>Timer #${inc.record.id}</strong> - ${escapeHtml(inc.record.task_title)}
                            <br>
                            <small>
                                Usuário: ${escapeHtml(inc.record.user_name)} | 
                                Duração: ${formatHoursMinutes(inc.record.duration_seconds)}
                            </small>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `;
    });
    
    html += '</div>';
    
    // Criar modal simples
    const modalHTML = `
        <div class="modal-overlay show" id="inconsistenciesModal" style="display: flex;">
            <div class="modal" style="max-width: 600px;">
                <div class="modal-header">
                    <div class="modal-title-row">
                        <span class="modal-icon">⚠️</span>
                        <div class="modal-title-content">
                            <div class="modal-title">Inconsistências Detectadas</div>
                            <div class="modal-subtitle">${inconsistencies.length} problema(s) encontrado(s)</div>
                        </div>
                        <button class="close-modal" onclick="closeInconsistenciesModal()">✕</button>
                    </div>
                </div>
                <div class="modal-body">
                    ${html}
                    <div class="alert-box info" style="margin-top: 20px;">
                        <strong>💡 Sugestão:</strong> Execute o script de limpeza SQL (fix_timers.sql) 
                        ou use o endpoint de limpeza para corrigir automaticamente.
                    </div>
                </div>
                <div class="modal-actions">
                    <button class="btn btn-warning" onclick="cleanupInconsistenciesAPI()">
                        🧹 Limpar Automaticamente
                    </button>
                    <button class="btn btn-secondary" onclick="closeInconsistenciesModal()">
                        Fechar
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Remover modal anterior se existir
    const existing = document.getElementById('inconsistenciesModal');
    if (existing) existing.remove();
    
    // Adicionar novo modal
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeInconsistenciesModal() {
    const modal = document.getElementById('inconsistenciesModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
    }
}

async function cleanupInconsistenciesAPI() {
    if (!confirm('Deseja executar a limpeza automática de inconsistências?\n\nIsso irá:\n- Finalizar timers órfãos\n- Corrigir registros incompletos\n- Registrar no log de auditoria')) {
        return;
    }
    
    try {
        showToast({
            icon: '🧹',
            type: 'info',
            title: 'Limpando...',
            message: 'Processando limpeza de inconsistências'
        });
        
        const response = await fetch(`${API_BASE_URL}/api/tarefas/timers/cleanup`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Erro ao executar limpeza');
        }
        
        const result = await response.json();
        
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Limpeza concluída!',
            message: `${result.orphan_timers_fixed || 0} órfãos + ${result.incomplete_timers_fixed || 0} incompletos corrigidos`
        });
        
        // Fechar modal
        closeInconsistenciesModal();
        
        // Recarregar dados
        await loadTimeRecords();
        applyFilters();
        
    } catch (error) {
        console.error('Erro na limpeza:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro na limpeza',
            message: error.message
        });
    }
}



// =============================================================================
// FILTROS - ✅ CORRIGIDOS
// =============================================================================

function populateUserFilter() {
    const userFilter = document.getElementById('userFilter');
    if (!userFilter) return;
    
    // Limpar opções existentes (mantendo a primeira)
    while (userFilter.options.length > 1) {
        userFilter.remove(1);
    }
    
    // Adicionar usuários
    users.forEach(user => {
        const option = document.createElement('option');
        option.value = user.id;
        option.textContent = user.nome || user.username;
        userFilter.appendChild(option);
    });
}

function setupDateFilter() {
    const periodFilter = document.getElementById('periodFilter');
    const customDateGroup = document.getElementById('customDateGroup');
    
    periodFilter.addEventListener('change', (e) => {
        if (e.target.value === 'custom') {
            customDateGroup.style.display = 'flex';
        } else {
            customDateGroup.style.display = 'none';
        }
        applyFilters();
    });
}

function getDateRange() {
    const period = document.getElementById('periodFilter').value;
    const now = new Date();
    let startDate, endDate;

    switch (period) {
        case 'current_month':
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
            break;
        
        case 'last_month':
            startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
            break;
        
        case 'current_year':
            startDate = new Date(now.getFullYear(), 0, 1);
            endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
            break;
        
        case 'custom':
            const start = document.getElementById('startDate').value;
            const end = document.getElementById('endDate').value;
            startDate = start ? new Date(start) : new Date(0);
            endDate = end ? new Date(end + 'T23:59:59') : new Date();
            break;
        
        default:
            startDate = new Date(0);
            endDate = new Date();
    }

    return { startDate, endDate };
}

function applyFilters() {
    const { startDate, endDate } = getDateRange();
    const selectedUser = document.getElementById('userFilter').value;
    const taskSearch = document.getElementById('taskFilter').value.toLowerCase();

    console.log('🔍 Aplicando filtros:', {
        período: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
        usuário: selectedUser || 'Todos',
        tarefa: taskSearch || 'Todas',
        área: currentAreaId || 'Todas'
    });

    const filteredRecords = timeRecords.filter(record => {
        const recordDate = new Date(record.start_time);
        const matchesDate = recordDate >= startDate && recordDate <= endDate;
        const matchesUser = !selectedUser || record.user_id == selectedUser;
        const matchesTask = !taskSearch || 
            (record.task_title && record.task_title.toLowerCase().includes(taskSearch));

        return matchesDate && matchesUser && matchesTask;
    });

    console.log('✅ Registros filtrados:', filteredRecords.length, 'de', timeRecords.length);

    updateSummaryCards(filteredRecords);
    renderOverview(filteredRecords);
    renderUserDetails(filteredRecords);
    renderTaskDetails(filteredRecords);
    renderTimeline(filteredRecords);
    renderAuditTab();
}

// =============================================================================
// CARDS DE RESUMO
// =============================================================================

function setSummaryText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function updateSummaryCards(records) {
    const { startDate, endDate } = getDateRange();

    const totalSeconds = records.reduce((sum, r) => sum + (r.duration_seconds || 0), 0);
    const totalDays = Math.max(1, Math.round((endDate - startDate) / 86400000) + 1);
    const avgPerDay = Math.round(totalSeconds / totalDays);

    const uniqueUsers = new Set(records.map(r => r.user_id));
    const avgPerUser = uniqueUsers.size ? Math.round(totalSeconds / uniqueUsers.size) : 0;

    const uniqueTasks = new Set(records.map(r => r.task_id));
    const avgPerTask = uniqueTasks.size ? Math.round(totalSeconds / uniqueTasks.size) : 0;

    setSummaryText('totalHours', formatHoursMinutes(totalSeconds));
    setSummaryText('totalHoursSublabel', `${formatHoursMinutes(avgPerDay)} por dia (${totalDays}d)`);

    setSummaryText('activeUsers', uniqueUsers.size);
    setSummaryText('activeUsersSublabel', uniqueUsers.size ? `${formatHoursMinutes(avgPerUser)} por usuário` : 'Sem registros no período');

    setSummaryText('tasksWorked', uniqueTasks.size);
    setSummaryText('tasksWorkedSublabel', uniqueTasks.size ? `${formatHoursMinutes(avgPerTask)} por tarefa` : 'Sem tarefas no período');

}


// =============================================================================
// RENDERIZAÇÃO DAS TABS
// =============================================================================

function switchTab(tabId) {
    // Esconder todas as tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remover active de todos os botões
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Mostrar tab selecionada
    document.getElementById(`tab-${tabId}`).classList.add('active');
    
    // Ativar botão
    event.target.classList.add('active');
}

function renderOverview(records) {
    const container = document.getElementById('overviewContent');
    if (!container) return;

    const totalSeconds = records.reduce((sum, r) => sum + (r.duration_seconds || 0), 0);

    const userGroups = {};
    records.forEach(record => {
        if (!userGroups[record.user_id]) {
            userGroups[record.user_id] = {
                user_id: record.user_id,
                name: record.user_name,
                totalSeconds: 0,
                taskCount: new Set(),
                records: []
            };
        }
        userGroups[record.user_id].totalSeconds += record.duration_seconds || 0;
        userGroups[record.user_id].taskCount.add(record.task_id);
        userGroups[record.user_id].records.push(record);
    });

    const sortedUsers = Object.values(userGroups).sort((a, b) => b.totalSeconds - a.totalSeconds);

    if (sortedUsers.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-secondary);">
                <div style="font-size: 48px; margin-bottom: 16px;">??</div>
                <div style="font-size: 16px;">Nenhum registro encontrado para o período selecionado</div>
            </div>
        `;
        return;
    }

    container.innerHTML = sortedUsers.map(user => {
        const totalTimers = user.records.length;
        const activeTimers = user.records.filter(r => r.is_active).length;
        const isActive = activeTimers > 0;
        const initials = user.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
        const avgPerTask = user.taskCount.size ? Math.round(user.totalSeconds / user.taskCount.size) : 0;
        const share = totalSeconds ? Math.min(100, Math.round((user.totalSeconds / totalSeconds) * 1000) / 10) : 0;

        return `
            <div class="user-overview-card ${isActive ? 'is-active' : ''}">
                <div class="user-overview-header">
                    <div class="user-info">
                        <div class="user-avatar-large">${initials}</div>
                        <div class="user-details">
                            <h3>${escapeHtml(user.name)}</h3>
                            </span>
                        </div>
                    </div>
                    <div class="user-time-badge">${formatHoursMinutes(user.totalSeconds)}</div>
                </div>
                <div class="user-stats">
                    <div class="stat-item">
                        <div class="stat-label">Tarefas</div>
                        <div class="stat-value">${user.taskCount.size}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Tempo/tarefa</div>
                        <div class="stat-value">${formatHoursMinutes(avgPerTask)}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Timers</div>
                        <div class="stat-value">${totalTimers}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Ativos</div>
                        <div class="stat-value">${activeTimers}</div>
                    </div>
                </div>
                <div class="user-progress">
                    <div class="user-progress-track">
                        <div class="user-progress-fill" style="width:${share}%"></div>
                    </div>
                    <div class="user-progress-caption">${share.toFixed(1)}% do total no período</div>
                </div>
            </div>
        `;
    }).join('');
}


function renderUserDetails(records) {
    const container = document.getElementById('usersContent');
    if (!container) return;
    
    // Agrupar por usuário
    const userGroups = {};
    records.forEach(record => {
        if (!userGroups[record.user_id]) {
            userGroups[record.user_id] = {
                user_id: record.user_id,
                name: record.user_name,
                records: []
            };
        }
        userGroups[record.user_id].records.push(record);
    });
    
    if (Object.keys(userGroups).length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-secondary);">
                <div style="font-size: 48px; margin-bottom: 16px;">👥</div>
                <div style="font-size: 16px;">Nenhum usuário encontrado para o período selecionado</div>
            </div>
        `;
        return;
    }
    
      container.innerHTML = Object.values(userGroups).map(user => {
          const totalSeconds = user.records.reduce((sum, r) => sum + (r.duration_seconds || 0), 0);
          const timerCount = user.records.length;
          const taskCount = new Set(user.records.map(r => r.task_id)).size;
          const activeCount = user.records.filter(r => r.is_active).length;
          const isOpen = false;
          
          return `
              <div class="user-detail-card" data-user-id="${user.user_id}" data-open="${isOpen ? 'true' : 'false'}">
                  <div class="user-detail-header">
                      <div>
                          <h3>👤 ${escapeHtml(user.name)}</h3>
                          <div class="user-detail-meta">
                              <span>${timerCount} ${timerCount === 1 ? 'timer' : 'timers'}</span>
                              <span>${taskCount} ${taskCount === 1 ? 'tarefa' : 'tarefas'}</span>
                              ${activeCount > 0 ? `<span>🟢 ${activeCount} ativo(s)</span>` : ''}
                          </div>
                      </div>
                      <div class="user-detail-actions">
                          <span class="total-time">${formatHoursMinutes(totalSeconds)}</span>
                        <button class="user-detail-toggle" onclick="toggleUserDetails(${user.user_id})" title="${isOpen ? 'Ocultar detalhes' : 'Mostrar detalhes'}" aria-expanded="${isOpen ? 'true' : 'false'}">
                            <span class="chevron">▾</span>
                        </button>
                      </div>
                  </div>
                  <div class="user-records ${isOpen ? '' : 'collapsed'}">
                      ${user.records.map(record => `
                          <div class="record-item ${record.is_active ? 'active' : ''} ${record.comentario_ajuste ? 'adjusted' : ''}">
                              <div class="record-task">
                                  ${escapeHtml(record.task_title)}
                                  ${record.comentario_ajuste ? `<span class="adjusted-badge" title="Ajustado: ${escapeHtml(record.comentario_ajuste)}">📝</span>` : ''}
                            </div>
                            <div class="record-time">${formatHoursMinutes(record.duration_seconds)}</div>
                            <div class="record-date">${formatDateTime(record.start_time)}</div>
                            <div class="record-actions">
                                ${record.is_active ? '<span class="active-indicator">●</span>' : ''}
                                ${getEditButton(record.id)}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function toggleUserDetails(userId) {
    const card = document.querySelector(`.user-detail-card[data-user-id=\"${userId}\"]`);
    if (!card) return;
    const records = card.querySelector('.user-records');
    const toggle = card.querySelector('.user-detail-toggle');

    const isOpen = card.getAttribute('data-open') === 'true';
    const nextOpen = !isOpen;

    card.setAttribute('data-open', nextOpen ? 'true' : 'false');
  if (records) {
      records.classList.toggle('collapsed', !nextOpen);
  }
  if (toggle) {
      toggle.setAttribute('aria-expanded', String(nextOpen));
      toggle.setAttribute('title', nextOpen ? 'Ocultar detalhes' : 'Mostrar detalhes');
  }
}


function renderTaskDetails(records) {
    const container = document.getElementById('tasksContent');
    if (!container) return;
    
    // Agrupar por tarefa
    const taskGroups = {};
    records.forEach(record => {
        if (!taskGroups[record.task_id]) {
            taskGroups[record.task_id] = {
                title: record.task_title,
                column: record.column_name,
                columnColor: record.column_color,
                totalSeconds: 0,
                users: {},
                records: []
            };
        }
        taskGroups[record.task_id].totalSeconds += record.duration_seconds || 0;
        taskGroups[record.task_id].records.push(record);
        
        const userKey = record.user_id || 'sem_usuario';
        if (!taskGroups[record.task_id].users[userKey]) {
            taskGroups[record.task_id].users[userKey] = {
                user_id: record.user_id,
                user_name: record.user_name || 'Usuário desconhecido',
                totalSeconds: 0,
                is_active: false
            };
        }
        taskGroups[record.task_id].users[userKey].totalSeconds += record.duration_seconds || 0;
        if (record.is_active) {
            taskGroups[record.task_id].users[userKey].is_active = true;
        }
    });
    
    const sortedTasks = Object.values(taskGroups).sort((a, b) => b.totalSeconds - a.totalSeconds);
    
    if (sortedTasks.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-secondary);">
                <div style="font-size: 48px; margin-bottom: 16px;">📋</div>
                <div style="font-size: 16px;">Nenhuma tarefa encontrada para o período selecionado</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = sortedTasks.map(task => {
        const usersArray = Object.values(task.users).sort((a, b) => b.totalSeconds - a.totalSeconds);
        const usersCount = usersArray.length;
        
        return `
            <div class="task-detail-card">
                <div class="task-detail-header">
                    <div class="task-info">
                        <h3>📋 ${escapeHtml(task.title)}</h3>
                        <span class="column-badge" style="background: ${task.columnColor}20; color: ${task.columnColor}; border: 1px solid ${task.columnColor}">
                            ${escapeHtml(task.column || 'Sem coluna')}
                        </span>
                    </div>
                    <span class="total-time">${formatHoursMinutes(task.totalSeconds)}</span>
                </div>
                <div class="task-users">
                    <strong>Usuários envolvidos (${usersCount}):</strong>
                    <div class="task-user-list">
                        ${usersArray.map(user => `
                            <div class="task-user-row ${user.is_active ? 'active' : ''}">
                                <div class="task-user-name">${escapeHtml(user.user_name)}</div>
                                <div class="task-user-time">${formatHoursMinutes(user.totalSeconds)}</div>
                                <div class="task-user-status ${user.is_active ? 'active' : ''}">
                                    ${user.is_active ? 'Em uso' : 'Finalizado'}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderTimeline(records) {
    const container = document.getElementById('timelineContent');
    if (!container) return;
    
    if (records.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-secondary);">
                <div style="font-size: 48px; margin-bottom: 16px;">📅</div>
                <div style="font-size: 16px;">Nenhum registro encontrado para o período selecionado</div>
            </div>
        `;
        return;
    }
    
    // Agrupar por tarefa
    const taskGroups = {};
    records.forEach(record => {
        const key = record.task_id || 'sem_tarefa';
        if (!taskGroups[key]) {
            taskGroups[key] = {
                title: record.task_title || 'Tarefa sem título',
                column: record.column_name || 'Sem coluna',
                columnColor: record.column_color || '#6366f1',
                records: []
            };
        }
        taskGroups[key].records.push(record);
    });

    const sortedGroups = Object.values(taskGroups).sort((a, b) => {
        const aLatest = a.records.reduce((max, r) => Math.max(max, new Date(r.start_time).getTime()), 0);
        const bLatest = b.records.reduce((max, r) => Math.max(max, new Date(r.start_time).getTime()), 0);
        return bLatest - aLatest;
    });

    container.innerHTML = sortedGroups.map((group, index) => {
        const sortedRecords = [...group.records].sort((a, b) => 
            new Date(b.start_time) - new Date(a.start_time)
        );
        const groupId = index + 1;
        const isOpen = false;
        
        return `
            <div class="timeline-group" data-group-id="${groupId}" data-open="${isOpen ? 'true' : 'false'}">
                <div class="timeline-group-header">
                    <div class="timeline-group-title">📋 ${escapeHtml(group.title)}</div>
                    <div class="timeline-group-actions">
                        <span class="column-badge" style="background: ${group.columnColor}20; color: ${group.columnColor}; border: 1px solid ${group.columnColor}">
                            ${escapeHtml(group.column)}
                        </span>
                        <button class="timeline-group-toggle" onclick="toggleTimelineGroup(${groupId})" title="${isOpen ? 'Ocultar' : 'Mostrar'}" aria-expanded="${isOpen ? 'true' : 'false'}">
                            <span class="chevron">▾</span>
                        </button>
                    </div>
                </div>
                <div class="timeline ${isOpen ? '' : 'collapsed'}">
                    ${sortedRecords.map(record => `
                        <div class="timeline-item ${record.is_active ? 'active' : ''} ${record.comentario_ajuste ? 'adjusted' : ''}">
                            <div class="timeline-marker ${record.is_active ? 'active' : ''}"></div>
                            <div class="timeline-content">
                                <div class="timeline-header">
                                    <span class="timeline-user">${escapeHtml(record.user_name)}</span>
                                    <div class="timeline-header-right">
                                        <span class="timeline-date">${formatDateTime(record.start_time)}</span>
                                        ${getEditButton(record.id)}
                                    </div>
                                </div>
                                <div class="timeline-task">
                                    ${escapeHtml(record.task_title)}
                                    ${record.comentario_ajuste ? `<span class="adjusted-badge" title="Ajustado: ${escapeHtml(record.comentario_ajuste)}">📝 Ajustado</span>` : ''}
                                </div>
                                <div class="timeline-duration">
                                    ⏱️ ${formatHoursMinutes(record.duration_seconds)}
                                    ${record.is_active ? '<span class="active-badge">Em andamento</span>' : ''}
                                </div>
                                ${record.comentario_ajuste ? `
                                    <div class="adjustment-note">
                                        <small>💬 ${escapeHtml(record.comentario_ajuste)}</small>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
      }).join('');
  }

function toggleTimelineGroup(groupId) {
    const group = document.querySelector(`.timeline-group[data-group-id="${groupId}"]`);
    if (!group) return;
    const timeline = group.querySelector('.timeline');
    const toggle = group.querySelector('.timeline-group-toggle');

    const isOpen = group.getAttribute('data-open') === 'true';
    const nextOpen = !isOpen;

    group.setAttribute('data-open', nextOpen ? 'true' : 'false');
    if (timeline) {
        timeline.classList.toggle('collapsed', !nextOpen);
    }
    if (toggle) {
        toggle.setAttribute('aria-expanded', String(nextOpen));
        toggle.setAttribute('title', nextOpen ? 'Ocultar' : 'Mostrar');
    }
}

function renderAuditTab() {
    const container = document.getElementById('auditContent');
    if (!container) return;
    
    if (auditLogs.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-secondary);">
                <div style="font-size: 48px; margin-bottom: 16px;">🔍</div>
                <div style="font-size: 16px;">Nenhum log de auditoria encontrado</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="audit-list">
            ${auditLogs.slice(0, 100).map(log => `
                <div class="audit-item">
                    <div class="audit-icon">${getAuditIcon(log.acao)}</div>
                    <div class="audit-content">
                        <div class="audit-action">${escapeHtml(log.descricao || log.acao)}</div>
                        <div class="audit-meta">
                            <span>👤 ${escapeHtml(log.usuario_nome || 'Sistema')}</span>
                            <span>📅 ${formatDateTime(log.criado_em)}</span>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function getAuditIcon(action) {
    const icons = {
        'timer_start': '▶️',
        'timer_stop': '⏸️',
        'timer_edit': '✏️',
        'user_create': '👤',
        'user_update': '🔄',
        'user_delete': '🗑️',
        'task_create': '📋',
        'task_update': '📝',
        'task_delete': '🗑️'
    };
    return icons[action] || '📌';
}

// =============================================================================
// EXPORTAR EXCEL
// =============================================================================

async function exportToExcel() {
    try {
        showToast({
            icon: '⏳',
            type: 'info',
            title: 'Exportando...',
            message: 'Gerando arquivo Excel'
        });
        
        const { startDate, endDate } = getDateRange();
        const selectedUser = document.getElementById('userFilter').value;
        
        // Filtrar registros
        const recordsToExport = timeRecords.filter(record => {
            const recordDate = new Date(record.start_time);
            const matchesDate = recordDate >= startDate && recordDate <= endDate;
            const matchesUser = !selectedUser || record.user_id == selectedUser;
            return matchesDate && matchesUser;
        });
        
        // Criar CSV
        const headers = ['Usuário', 'Tarefa', 'Coluna', 'Início', 'Fim', 'Duração (min)', 'Status'];
        const rows = recordsToExport.map(r => [
            r.user_name,
            r.task_title,
            r.column_name,
            formatDateTime(r.start_time),
            r.end_time ? formatDateTime(r.end_time) : 'Em andamento',
            Math.round(r.duration_seconds / 60),
            r.is_active ? 'Ativo' : 'Finalizado'
        ]);
        
        const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
        
        // Download
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `controle_tempo_${currentAreaId ? `area_${currentAreaId}_` : ''}${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Exportado!',
            message: 'Arquivo CSV gerado com sucesso'
        });
        
    } catch (error) {
        console.error('Erro ao exportar:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível exportar os dados'
        });
    }
}

// =============================================================================
// UTILITÁRIOS
// =============================================================================

function formatHoursMinutes(seconds) {
    if (!seconds || seconds === 0) return '0h 00m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m.toString().padStart(2, '0')}m`;
}

function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// =============================================================================
// NAVEGAÇÃO (MANTENDO ÁREA)
// =============================================================================

function goBackToCRM() {
    let url = 'CRM.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
}

function goToPipeline() {
    goBackToCRM();
}

function goToTimeTracking() {
    // Já está na página
    window.location.reload();
}

function goToUserManagement() {
    let url = 'admin-users.html';
    if (currentAreaId) {
        url += `?area_id=${currentAreaId}`;
    }
    window.location.href = url;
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

// =============================================================================
// TOAST
// =============================================================================

let toastTimeout = null;

function showToast(config) {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');

    if (toastTimeout) clearTimeout(toastTimeout);
    toast.className = 'toast';

    toastIcon.textContent = config.icon;
    toastTitle.textContent = config.title;
    toastMessage.textContent = config.message;
    toast.classList.add(`toast-${config.type}`, 'show');

    const progressBar = toast.querySelector('.toast-progress');
    if (progressBar) {
        progressBar.style.animation = 'none';
        setTimeout(() => {
            progressBar.style.animation = 'progressBar 3s linear forwards';
        }, 10);
    }

    toastTimeout = setTimeout(() => hideToast(), 3000);
}

function hideToast() {
    const toast = document.getElementById('toast');
    toast.classList.add('hide');
    setTimeout(() => toast.classList.remove('show', 'hide'), 300);
}

// =============================================================================
// LOGOUT
// =============================================================================

function logout() {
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
        stopAutoRefresh();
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

// =============================================================================
// USER MENU DROPDOWN
// =============================================================================

function toggleUserMenu(event) {
    event.stopPropagation();
    const menu = document.querySelector('.user-menu');
    const dropdown = document.getElementById('userDropdown');
    
    menu.classList.toggle('active');
    dropdown.classList.toggle('show');
}

// Fechar dropdown ao clicar fora
document.addEventListener('click', function(event) {
    const container = document.querySelector('.user-menu-container');
    const dropdown = document.getElementById('userDropdown');
    const menu = document.querySelector('.user-menu');
    
    if (container && !container.contains(event.target)) {
        dropdown?.classList.remove('show');
        menu?.classList.remove('active');
    }
});

function viewProfile() {
    showToast({
        icon: 'ℹ️',
        type: 'info',
        title: 'Em Desenvolvimento',
        message: 'Funcionalidade de perfil será implementada em breve'
    });
}

function updateUserMenu() {
    const adminItems = document.getElementById('adminMenuItems');
    
    if (currentUser && currentUser.isAdmin) {
        if (adminItems) adminItems.style.display = 'block';
    } else {
        if (adminItems) adminItems.style.display = 'none';
    }
}

// =============================================================================
// EDIÇÃO DE TEMPO (APENAS ADMIN)
// =============================================================================

/**
 * Verifica se o usuário atual pode editar registros de tempo
 */
function canEditTimeRecords() {
    if (!currentUser) return false;
    
    const userRole = (currentUser.papel || currentUser.role || '').toLowerCase();
    return currentUser.isAdmin || 
           userRole === 'administrador' || 
           userRole === 'admin' ||
           userRole === 'dev';
}

/**
 * Abre o modal de edição de tempo
 */
function openEditTimeModal(recordId) {
    if (!canEditTimeRecords()) {
        showToast({
            icon: '🔒',
            type: 'error',
            title: 'Sem Permissão',
            message: 'Apenas administradores podem editar registros de tempo'
        });
        return;
    }
    
    // Encontrar o registro
    const record = timeRecords.find(r => r.id === recordId);
    if (!record) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Registro não encontrado'
        });
        return;
    }
    
    // Guardar referência do registro sendo editado
    editingRecord = record;
    
    // Preencher informações do modal
    const subtitle = document.getElementById('editModalSubtitle');
    if (subtitle) {
        subtitle.innerHTML = `
            <strong>${escapeHtml(record.user_name)}</strong> - ${escapeHtml(record.task_title)}
            <br><small>${formatDateTime(record.start_time)}</small>
        `;
    }
    
    // Tempo original
    const originalTime = document.getElementById('originalTime');
    if (originalTime) {
        originalTime.textContent = formatHoursMinutesSeconds(record.duration_seconds);
    }
    
    // Preencher inputs com tempo atual
    const hours = Math.floor(record.duration_seconds / 3600);
    const minutes = Math.floor((record.duration_seconds % 3600) / 60);
    const seconds = record.duration_seconds % 60;
    
    document.getElementById('newHours').value = hours;
    document.getElementById('newMinutes').value = minutes;
    document.getElementById('newSeconds').value = seconds;
    document.getElementById('editReason').value = '';
    
    // Mostrar modal
    document.getElementById('editTimeModal').classList.add('show');
}

/**
 * Fecha o modal de edição
 */
function closeEditTimeModal() {
    document.getElementById('editTimeModal').classList.remove('show');
    editingRecord = null;
    
    // Limpar campos
    document.getElementById('newHours').value = '';
    document.getElementById('newMinutes').value = '';
    document.getElementById('newSeconds').value = '';
    document.getElementById('editReason').value = '';
}

/**
 * Salva a alteração de tempo
 */
async function saveTimeEdit() {
    if (!editingRecord) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Nenhum registro selecionado'
        });
        return;
    }
    
    const reason = document.getElementById('editReason').value.trim();
    if (!reason) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campo Obrigatório',
            message: 'Informe o motivo da alteração'
        });
        document.getElementById('editReason').focus();
        return;
    }
    
    // Calcular novo tempo em segundos
    const hours = parseInt(document.getElementById('newHours').value) || 0;
    const minutes = parseInt(document.getElementById('newMinutes').value) || 0;
    const seconds = parseInt(document.getElementById('newSeconds').value) || 0;
    const newDurationSeconds = (hours * 3600) + (minutes * 60) + seconds;
    
    // Validar tempo
    if (newDurationSeconds < 0) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Tempo Inválido',
            message: 'O tempo não pode ser negativo'
        });
        return;
    }
    
    // Calcular diferença
    const oldDuration = editingRecord.duration_seconds;
    const difference = newDurationSeconds - oldDuration;
    const differenceStr = difference >= 0 ? `+${formatHoursMinutesSeconds(difference)}` : `-${formatHoursMinutesSeconds(Math.abs(difference))}`;
    
    try {
        showToast({
            icon: '⏳',
            type: 'info',
            title: 'Salvando...',
            message: 'Atualizando registro de tempo'
        });
        
        // Chamar API para atualizar o tempo (endpoint correto do backend)
        const response = await fetch(`${API_BASE_URL}/api/admin/time-records/${editingRecord.id}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                new_duration_seconds: newDurationSeconds,
                reason: reason
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            throw new Error(errorText || 'Falha ao atualizar registro');
        }
        
        // Registrar no log de auditoria
        await logTimeAdjustment(editingRecord, oldDuration, newDurationSeconds, reason);
        
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Tempo Ajustado',
            message: `${escapeHtml(editingRecord.user_name)}: ${formatHoursMinutesSeconds(oldDuration)} → ${formatHoursMinutesSeconds(newDurationSeconds)} (${differenceStr})`
        });
        
        closeEditTimeModal();
        
        // Recarregar dados
        await loadTimeRecords();
        await refreshActiveTimersSystem();
        await loadAuditLogs();
        applyFilters();
        
    } catch (error) {
        console.error('Erro ao salvar ajuste de tempo:', error);
        
        // Fallback: atualizar localmente e mostrar instrução
        editingRecord.duration_seconds = newDurationSeconds;
        editingRecord.comentario_ajuste = reason;
        editingRecord.ajustado_em = new Date().toISOString();
        editingRecord.ajustado_por = currentUser.nome;
        
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Ajuste Local',
            message: 'Registro atualizado localmente. Verifique se o backend suporta ajustes de tempo.'
        });
        
        closeEditTimeModal();
        applyFilters();
    }
}

/**
 * Registra ajuste de tempo no log de auditoria
 */
async function logTimeAdjustment(record, oldDuration, newDuration, reason) {
    try {
        const logEntry = {
            acao: 'timer_adjust',
            descricao: `Ajuste de tempo: ${record.user_name} - ${record.task_title} | De ${formatHoursMinutesSeconds(oldDuration)} para ${formatHoursMinutesSeconds(newDuration)} | Motivo: ${reason}`,
            usuario_id: currentUser.id,
            usuario_nome: currentUser.nome,
            tarefa_id: record.task_id,
            registro_id: record.id,
            dados_anteriores: { tempo_segundos: oldDuration },
            dados_novos: { tempo_segundos: newDuration },
            motivo: reason
        };
        
        await fetch(`${API_BASE_URL}/api/admin/audit-logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(logEntry)
        });
        
        // Adicionar ao array local
        auditLogs.unshift({
            ...logEntry,
            criado_em: new Date().toISOString()
        });
        
    } catch (error) {
        console.warn('Não foi possível registrar no log de auditoria:', error);
    }
}

/**
 * Formata segundos em HH:MM:SS
 */
function formatHoursMinutesSeconds(seconds) {
    if (!seconds || seconds === 0) return '0h 00m 00s';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
}

/**
 * Gera o botão de edição para registros (apenas admin)
 */
function getEditButton(recordId) {
    if (!canEditTimeRecords()) return '';
    
    return `
        <button class="btn-edit-time" onclick="openEditTimeModal(${recordId})" title="Ajustar tempo">
            ✏️
        </button>
    `;
}

// ============================================================================
// SCRIPTS AUXILIARES PARA TIME TRACKING
// ============================================================================

// Atualizar contador visual no header
function updateHeaderActiveCount(count) {
    const headerLeft = document.querySelector('.header-left');
    if (headerLeft) {
        headerLeft.setAttribute('data-active-count', count);
    }
}

// Mostrar/ocultar overlay de loading
function showSyncingOverlay() {
    const overlay = document.getElementById('syncingOverlay');
    if (overlay) {
        overlay.classList.add('active');
    }
}

function hideSyncingOverlay() {
    const overlay = document.getElementById('syncingOverlay');
    if (overlay) {
        overlay.classList.remove('active');
    }
}

// Melhorar forceSyncWithBackend para usar overlay
async function forceSyncWithBackend() {
    console.log('🔄 Forçando sincronização com backend...');
    
    showSyncingOverlay();
    
    // Adicionar classe syncing no botão
    const btn = event?.target;
    if (btn) {
        btn.classList.add('syncing');
        btn.disabled = true;
    }
    
      try {
          await loadTimeRecords();
          await refreshActiveTimersSystem();
          applyFilters();
        
        // Detectar inconsistências após carregar
        const inconsistencies = detectInconsistencies();
        
        hideSyncingOverlay();
        if (btn) {
            btn.classList.remove('syncing');
            btn.disabled = false;
        }
        
        showToast({
            icon: '✅',
            type: 'success',
            title: 'Sincronizado!',
            message: `${timeRecords.length} registros carregados${
                inconsistencies.length > 0 ? ` (${inconsistencies.length} alertas)` : ''
            }`
        });
    } catch (error) {
        hideSyncingOverlay();
        if (btn) {
            btn.classList.remove('syncing');
            btn.disabled = false;
        }
        
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro na sincronização',
            message: error.message
        });
    }
}

// Atualizar indicador no header quando mudar contagem
function updateActiveTimersIndicator(count, usersCount = 0) {
    const alertsElement = document.getElementById('alertsCount');
    if (alertsElement) {
        alertsElement.textContent = count;
    }

    const sublabel = document.getElementById('alertsSublabel');
    if (sublabel) {
        if (count > 0) {
            sublabel.textContent = usersCount === 1
                ? '1 funcionário trabalhando'
                : `${usersCount} funcionários trabalhando`;
        } else {
            sublabel.textContent = 'Nenhum funcionário trabalhando';
        }
    }

    const alertCard = document.getElementById('alertCard');
    if (alertCard) {
        alertCard.classList.toggle('alert-active', count > 0);
    }

    updateHeaderActiveCount(count);
    updatePageTitle(count);
}
