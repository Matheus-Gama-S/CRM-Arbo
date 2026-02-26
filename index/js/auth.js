// =============================================================================
// AUTENTICAÇÃO (Auth)
// =============================================================================

const Auth = {
    checkAuth(redirectOnFail = true) {
        const authToken = sessionStorage.getItem('authToken');
        const userDataString = sessionStorage.getItem('marketingCRMUser');

        if (!authToken || !userDataString) {
            console.log('❌ Não autenticado');
            if (redirectOnFail) {
                window.location.replace('LoginCRM.html');
            }
            return null;
        }

        try {
            return JSON.parse(userDataString);
        } catch (error) {
            console.error('Erro ao ler dados do usuário:', error);
            if (redirectOnFail) {
                window.location.replace('LoginCRM.html');
            }
            return null;
        }
    },

    getCurrentUser() {
        try {
            return JSON.parse(sessionStorage.getItem('marketingCRMUser'));
        } catch {
            return null;
        }
    },

    logout() {
        sessionStorage.clear();
        if (typeof showToast === 'function') {
            showToast({ icon: '\uD83D\uDC4B', type: 'info', title: 'At\u00E9 logo!', message: 'Voc\u00EA foi desconectado com sucesso' });
        }
        setTimeout(() => {
            window.location.href = 'LoginCRM.html';
        }, 1500);
    }
};

// Expor globalmente
window.checkAuth = Auth.checkAuth;
window.logout = Auth.logout;
