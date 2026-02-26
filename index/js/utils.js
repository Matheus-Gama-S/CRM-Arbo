// =============================================================================
// UTILIDADES COMPARTILHADAS (Utils)
// =============================================================================

const Utils = {
    /**
     * Realiza requisições à API com tratamento de erro e autenticação
     */
    async fetchAPI(endpoint, options = {}) {
        const token = sessionStorage.getItem('authToken');
        const defaultOptions = {
            method: options.method || 'GET',
            headers: {
                'Authorization': token ? `Bearer ${token}` : '',
                'Content-Type': 'application/json',
                ...(options.headers || {})
            },
            body: options.body ?? undefined
        };

        try {
            let finalEndpoint = endpoint;

            // Lista de endpoints que NÃO devem receber area_id automaticamente
            const skipAreaId = [
                '/etiquetas/',
                '/usuarios',
                '/usuarios/',
                '/areas/',
                '/login',
                '/timers'
            ];

            const shouldSkipAreaId = skipAreaId.some(skip => endpoint.includes(skip));

            // Injeta area_id se necessário e disponível globalmente (window.currentAreaId)
            if (typeof currentAreaId !== 'undefined' && currentAreaId && !endpoint.includes('area_id=') && !shouldSkipAreaId) {
                const separator = endpoint.includes('?') ? '&' : '?';
                finalEndpoint = `${endpoint}${separator}area_id=${currentAreaId}`;
            }

            const resp = await fetch(`${CONFIG.API_BASE_URL}${finalEndpoint}`, defaultOptions);

            if (resp.status === 401) {
                console.warn('⚠️ Não autorizado (401). Limpando sessão...');
                sessionStorage.clear();
                window.location.href = 'LoginCRM.html';
                throw new Error('Não autorizado (401)');
            }

            return resp;
        } catch (err) {
            console.error('Erro na requisição:', err);
            throw err;
        }
    },

    /**
     * Escapa caracteres HTML para prevenir XSS
     */
    escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[m]));
    },

    /**
     * Formata data para o padrão brasileiro
     */
    formatDate(date) {
        if (!date) return 'N/A';
        const d = new Date(date);
        return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    },

    /**
     * Formata data simples (DD/MM/AAAA)
     */
    formatarData(value) {
        if (!value) return 'N/A';
        if (value instanceof Date) {
            return value.toLocaleDateString('pt-BR');
        }
        const str = String(value).trim();
        if (!str) return 'N/A';

        // Formato ISO sem hora: YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            const [y, m, d] = str.split('-');
            return `${d}/${m}/${y}`;
        }

        const d = new Date(str);
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString('pt-BR');
        }

        return str;
    },

    /**
     * Debounce para limitar frequência de chamadas
     */
    debounce(func, wait) {
        let timeout;
        return function (...args) {
            const context = this;
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(context, args), wait);
        };
    },

    /**
     * Exibe um toast de notificação
     * Suporta assinatura (title, message, type) ou objeto ({title, message, type, icon})
     */
    showToast(arg1, arg2, arg3) {
        let title, message, type, icon;

        if (typeof arg1 === 'object') {
            ({ title, message, type, icon } = arg1);
        } else {
            const typeValues = ['success', 'error', 'warning', 'info'];
            const arg1Lower = typeof arg1 === 'string' ? arg1.toLowerCase() : '';
            const arg3Lower = typeof arg3 === 'string' ? arg3.toLowerCase() : '';

            if (typeValues.includes(arg1Lower) && !typeValues.includes(arg3Lower)) {
                // Assinatura: (type, title, message)
                type = arg1Lower;
                title = arg2;
                message = arg3;
            } else {
                // Assinatura: (title, message, type)
                title = arg1;
                message = arg2;
                type = arg3 || 'success';
            }
        }

        const validTypes = ['success', 'error', 'warning', 'info'];
        if (!validTypes.includes(type)) {
            type = 'info';
        }

        if (typeof icon === 'string') {
            const iconTrim = icon.trim();
            if (!iconTrim || iconTrim.includes('?') || iconTrim.includes('�')) {
                icon = null;
            }
        }

        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toastIcon');
        const toastTitle = document.getElementById('toastTitle');
        const toastMessage = document.getElementById('toastMessage');

        if (!toast) return;

        const icons = {
            success: '\u2705',
            error: '\u274C',
            warning: '\u26A0\uFE0F',
            info: '\u2139\uFE0F'
        };

        if (toastIcon) toastIcon.textContent = icon || icons[type] || '\u2139\uFE0F';
        if (toastTitle) toastTitle.textContent = title || 'Aviso';
        if (toastMessage) toastMessage.textContent = message || '';

        // Remove classes anteriores
        toast.classList.remove('toast-success', 'toast-error', 'toast-warning', 'toast-info', 'show');

        // Adiciona classe do tipo
        toast.classList.add(`toast-${type}`);

        // Adiciona classe show para exibir
        toast.classList.add('show');

        // Auto-hide
        if (this.toastTimeout) clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 4000);
    },

    
     
    normalizeThemeValue(value) {
        const normalized = String(value || '').toLowerCase();
        return normalized === 'dark' ? 'dark' : 'light';
    },

    /**
     * Aplica o tema ao documento
     */
    applyTheme(theme) {
        const normalized = this.normalizeThemeValue(theme);
        document.documentElement.setAttribute('data-theme', normalized);
        document.body.classList.toggle('dark-theme', normalized === 'dark');

        // Atualiza botão de tema se existir
        const icon = document.getElementById('themeIcon');
        const text = document.getElementById('themeText');
        if (icon) icon.textContent = normalized === 'dark' ? '🌙' : '☀️';
        if (text) text.textContent = normalized === 'dark' ? 'Modo Escuro' : 'Modo Claro';
    },

    getTodayIsoDate() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
};

// Expor globalmente para compatibilidade com scripts legados
window.fetchAPI = Utils.fetchAPI;
window.escapeHtml = Utils.escapeHtml;
window.formatDate = Utils.formatDate;
window.formatarData = Utils.formatarData;
window.getTodayIsoDate = Utils.getTodayIsoDate;
window.showToast = Utils.showToast.bind(Utils);
window.normalizeThemeValue = Utils.normalizeThemeValue;
window.applyTheme = Utils.applyTheme.bind(Utils);
