// ======================================================================
// 🔧 LOGIN CRM - JAVASCRIPT COM ROTEAMENTO HIERÁRQUICO CORRETO
// ======================================================================

const API_BASE_URL = 'https://endpointmktarbo-150241466148.us-central1.run.app';

// ======================================================================
// ✅ VERIFICAR STATUS DO SERVIDOR
// ======================================================================

async function checkServerStatus() {
    const statusElement = document.getElementById('serverStatus');
    const statusText = document.getElementById('statusText');

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(`${API_BASE_URL}/api/health`, {
            method: 'GET',
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (response.ok) {
            const data = await response.json();
            
            if (data.database === "connected") {
                statusElement.classList.remove('offline');
                statusText.textContent = 'Servidor Online';
                console.log('✅ Servidor online e banco conectado');
            } else {
                statusElement.classList.add('offline');
                statusText.textContent = 'Banco de Dados Offline ⚠️';
                console.warn('⚠️ Servidor online mas banco offline:', data.database_error);
            }
        } else {
            throw new Error('Servidor retornou erro');
        }
    } catch (error) {
        statusElement.classList.add('offline');
        statusText.textContent = 'Servidor Offline ❌';
        console.error('❌ Erro ao conectar ao servidor:', error.message);
    }
}

// ======================================================================
// ✅ LOGIN COM ROTEAMENTO HIERÁRQUICO
// ======================================================================

async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const button = document.getElementById('loginBtn');
    const errorElement = document.getElementById('loginError');

    if (!username || !password) {
        showError(errorElement, 'Preencha todos os campos');
        return;
    }

    button.innerHTML = '<span class="loading-spinner"></span> Autenticando...';
    button.disabled = true;
    hideAllMessages();

    try {
        console.log('🔍 Tentando login:', username);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        const response = await fetch(`${API_BASE_URL}/api/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            let errorMessage = 'Erro ao fazer login';
            
            try {
                const errorData = await response.json();
                errorMessage = errorData.detail || errorMessage;
            } catch (e) {
                if (response.status === 401) {
                    errorMessage = 'Usuário ou senha incorretos';
                } else if (response.status === 404) {
                    errorMessage = 'Endpoint não encontrado. Verifique a URL da API.';
                } else if (response.status >= 500) {
                    errorMessage = 'Erro no servidor. Tente novamente.';
                }
            }
            
            showError(errorElement, errorMessage);
            button.innerHTML = 'Entrar no Sistema';
            button.disabled = false;
            return;
        }

        const data = await response.json();

        console.log('✅ Login bem-sucedido:', data);

        // Salvar dados na sessionStorage
        sessionStorage.setItem('authToken', data.access_token);
        sessionStorage.setItem('marketingCRMUser', JSON.stringify(data.user));
        sessionStorage.setItem('isAuthenticated', 'true');

        button.innerHTML = 'Sucesso! Redirecionando...';
        button.style.background = 'linear-gradient(135deg, #16a34a 0%, #22c55e 100%)';

        // ✅ ROTEAMENTO BASEADO EM NÍVEL DE ACESSO
        const user = data.user;

        console.log('👤 Dados do usuário:', {
            nome: user.nome,
            nivel_acesso: user.nivel_acesso,
            role: user.role,
            area_id: user.area_id
        });

        await new Promise(resolve => setTimeout(resolve, 1000));

        // 🎯 ROTEAMENTO HIERÁRQUICO
        if (user.nivel_acesso === 'dev') {
            // DEV → access-control (painel completo)
            console.log('🎯 DEV: Redirecionando para access-control');
            window.location.replace('access-control.html');
            
        } else if (user.nivel_acesso === 'coordenador') {
            // Coordenador → access-control (painel de coordenador)
            console.log('🎯 Coordenador: Redirecionando para access-control');
            window.location.replace('access-control.html');
            
        } else if (user.nivel_acesso === 'admin' || user.role === 'admin') {
            // Admin → access-control (painel administrativo)
            console.log('🎯 Admin: Redirecionando para access-control');
            window.location.replace('access-control.html');
            
        } else {
            // Usuário comum → CRM direto (da sua área)
            console.log('🎯 Usuário: Redirecionando para CRM');
            if (user.area_id) {
                window.location.replace(`CRM.html?area_id=${user.area_id}`);
            } else {
                window.location.replace('CRM.html');
            }
        }

    } catch (error) {
        console.error('❌ Erro na requisição de login:', error);
        
        let errorMessage = 'Erro ao conectar com o servidor';
        
        if (error.name === 'AbortError') {
            errorMessage = 'Timeout: O servidor demorou muito para responder. Tente novamente.';
        } else if (error.message.includes('Failed to fetch')) {
            errorMessage = 'Não foi possível conectar ao servidor. Verifique sua conexão.';
        }
        
        showError(errorElement, errorMessage);
        button.innerHTML = 'Entrar no Sistema';
        button.disabled = false;
    }
}

// ======================================================================
// ✅ VERIFICAR SE JÁ ESTÁ LOGADO
// ======================================================================

window.addEventListener('DOMContentLoaded', async function () {
    const isAuthenticated = sessionStorage.getItem('isAuthenticated');
    const authToken = sessionStorage.getItem('authToken');

    if (isAuthenticated === 'true' && authToken) {
        console.log('🔍 Token encontrado, verificando validade...');
        
        try {
            const response = await fetch(`${API_BASE_URL}/api/usuarios/me`, {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });

            if (response.ok) {
                const user = await response.json();
                
                console.log('✅ Token válido, redirecionando...');
                
                // Redirecionar baseado no nível de acesso
                if (user.nivel_acesso === 'dev' ||
                    user.nivel_acesso === 'coordenador' ||
                    user.nivel_acesso === 'admin' ||
                    user.role === 'admin') {
                    window.location.href = 'access-control.html';
                } else {
                    // Usuário comum
                    if (user.area_id) {
                        window.location.href = `CRM.html?area_id=${user.area_id}`;
                    } else {
                        window.location.href = 'CRM.html';
                    }
                }
            } else {
                console.log('⚠️ Token inválido, necessário novo login');
                sessionStorage.clear();
            }
        } catch (error) {
            console.log('⚠️ Erro ao verificar token:', error.message);
            sessionStorage.clear();
        }
    }

    checkServerStatus();
});

// ======================================================================
// FUNÇÕES AUXILIARES
// ======================================================================

function showError(element, message) {
    element.textContent = message;
    element.classList.add('show');
}

function hideAllMessages() {
    document.querySelectorAll('.error-message, .success-message').forEach(el => {
        el.classList.remove('show');
    });
}

// ======================================================================
// LOG DE INICIALIZAÇÃO
// ======================================================================

console.log('🚀 Sistema CRM Marketing carregado com hierarquia');
console.log('🔗 API URL:', API_BASE_URL);
console.log('🏢 Ambiente:', window.location.hostname);