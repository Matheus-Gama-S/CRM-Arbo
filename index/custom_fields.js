// =============================================================================
// SISTEMA DE TEMPLATES PERSONALIZADOS E CAMPOS DINÂMICOS
// =============================================================================

// Armazena o template personalizado sendo editado/criado
let currentCustomTemplate = null;
let customFieldCounter = 0;

/**
 * Adicionar um novo campo personalizado ao formulário de template
 */
function addCustomField() {
    customFieldCounter++;
    const fieldId = `customField_${customFieldCounter}`;
    const container = document.getElementById('customFieldsList');

    if (!container) return;

    const fieldHtml = `
        <div class="custom-field-item" data-field-id="${fieldId}">
            <div style="display: grid; grid-template-columns: 2fr 2fr 1fr auto; gap: 12px; align-items: start;">
                <div>
                    <label style="font-size: 12px; color: var(--text-secondary); display: block; margin-bottom: 4px;">
                        Nome do Campo
                    </label>
                    <input type="text" 
                           class="info-input" 
                           data-field-name
                           placeholder="Ex: Orçamento, Cliente, Data de Entrega"
                           style="width: 100%;">
                </div>
                <div>
                    <label style="font-size: 12px; color: var(--text-secondary); display: block; margin-bottom: 4px;">
                        Tipo
                    </label>
                    <select class="info-input" data-field-type style="width: 100%;">
                        <option value="text">Texto</option>
                        <option value="number">Número</option>
                        <option value="tel">Telefone</option>
                        <option value="email">E-mail</option>
                        <option value="date">Data</option>
                        <option value="currency">Valor (R$)</option>
                        <option value="textarea">Texto Longo</option>
                        <option value="select">Lista de Opções</option>
                        <option value="checkbox">Sim/Não</option>
                    </select>
                </div>
                <div>
                    <label style="font-size: 12px; color: var(--text-secondary); display: block; margin-bottom: 4px;">
                        Obrigatório
                    </label>
                    <input type="checkbox" data-field-required style="margin-top: 8px;">
                </div>
                <div>
                    <button type="button" 
                            class="btn btn-danger btn-small" 
                            onclick="removeCustomField('${fieldId}')"
                            style="margin-top: 20px;">
                        🗑️
                    </button>
                </div>
            </div>
            <div data-field-options style="display: none; margin-top: 8px;">
                <label style="font-size: 12px; color: var(--text-secondary); display: block; margin-bottom: 4px;">
                    Opções (uma por linha)
                </label>
                <textarea class="info-input" 
                          data-field-options-text
                          placeholder="Opção 1\nOpção 2\nOpção 3"
                          rows="3"
                          style="width: 100%; font-family: monospace; font-size: 12px;"></textarea>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', fieldHtml);

    // Mostrar campo de opções quando select for escolhido
    const fieldItem = container.querySelector(`[data-field-id="${fieldId}"]`);
    const typeSelect = fieldItem.querySelector('[data-field-type]');
    const optionsContainer = fieldItem.querySelector('[data-field-options]');

    typeSelect.addEventListener('change', () => {
        if (typeSelect.value === 'select') {
            optionsContainer.style.display = 'block';
        } else {
            optionsContainer.style.display = 'none';
        }
    });
}

/**
 * Remover campo personalizado
 */
function removeCustomField(fieldId) {
    const fieldItem = document.querySelector(`[data-field-id="${fieldId}"]`);
    if (fieldItem) {
        fieldItem.remove();
    }
}

/**
 * Coletar configuração de campos personalizados do formulário
 */
function getCustomFieldsConfig() {
    const container = document.getElementById('customFieldsList');
    if (!container) return [];

    const fields = [];
    container.querySelectorAll('.custom-field-item').forEach((item, index) => {
        const name = item.querySelector('[data-field-name]').value.trim();
        const type = item.querySelector('[data-field-type]').value;
        const required = item.querySelector('[data-field-required]').checked;

        if (!name) return; // Pular campos sem nome

        const field = {
            id: `field_${index}`,
            name: name,
            type: type,
            required: required
        };

        // Se for select, pegar as opções
        if (type === 'select') {
            const optionsText = item.querySelector('[data-field-options-text]').value;
            field.options = optionsText
                .split('\n')
                .map(opt => opt.trim())
                .filter(opt => opt.length > 0);
        }

        fields.push(field);
    });

    return fields;
}

/**
 * Salvar template personalizado e abrir modal de criação de tarefa
 */
async function saveAndUseCustomTemplate() {
    const templateName = document.getElementById('customTemplateName').value.trim();

    if (!templateName) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Nome obrigatório',
            message: 'Por favor, dê um nome ao template'
        });
        document.getElementById('customTemplateName').focus();
        return;
    }

    const fields = getCustomFieldsConfig();

    if (fields.length === 0) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Campos necessários',
            message: 'Adicione pelo menos um campo personalizado'
        });
        return;
    }

    // Coletar módulos habilitados
    const modules = {
        subtarefas: document.getElementById('module_subtarefas')?.checked || false,
        timer: document.getElementById('module_timer')?.checked || false,
        comentarios: document.getElementById('module_comentarios')?.checked || false,
        imagens: document.getElementById('module_imagens')?.checked || false
    };

    // Criar template
    currentCustomTemplate = {
        id: Date.now(),
        name: templateName,
        area_id: currentAreaId,
        modules: modules,
        customFields: fields,
        created_at: new Date().toISOString()
    };

    // Salvar template (pode ser localStorage por enquanto, depois backend)
    try {
        const templates = JSON.parse(localStorage.getItem('crm_custom_templates') || '[]');
        templates.push(currentCustomTemplate);
        localStorage.setItem('crm_custom_templates', JSON.stringify(templates));

        // ✅ NOVO: Definir este template como padrão da área
        const areaDefaults = JSON.parse(localStorage.getItem('crm_area_default_templates') || '{}');
        areaDefaults[currentAreaId] = currentCustomTemplate.id;
        localStorage.setItem('crm_area_default_templates', JSON.stringify(areaDefaults));

        showToast({
            icon: '✅',
            type: 'success',
            title: 'Template criado!',
            message: `"${templateName}" é agora o padrão desta área`
        });

        // Fechar modal de template e abrir modal de criação
        closeCustomTemplateModal();
        openCreateTaskModal(currentCustomTemplate);

    } catch (error) {
        console.error('Erro ao salvar template:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível salvar o template'
        });
    }
}


/**
 * Renderizar campos personalizados no modal de criação de tarefa
 */
function renderCustomFieldsForTask(template) {
    const container = document.getElementById('customFieldsContainer');
    if (!container || !template || !template.customFields) return;

    container.innerHTML = '';

    const sectionHtml = `
        <div class="modal-section">
            <div class="section-header">
                <span class="section-icon">📋</span>
                <h3 class="section-title">Campos Personalizados</h3>
            </div>
            <div id="customFieldsGrid" class="info-grid"></div>
        </div>
    `;

    container.innerHTML = sectionHtml;

    const grid = container.querySelector('#customFieldsGrid');

    template.customFields.forEach(field => {
        const fieldHtml = renderCustomFieldInput(field);
        grid.insertAdjacentHTML('beforeend', fieldHtml);
    });

    // Aplicar máscaras e validações
    setupEmailValidation(container);
    applyDateConstraints(container);

    container.querySelectorAll('input[type="tel"]').forEach(input => {
        input.addEventListener('input', () => aplicarMascaraTelefone(input));
    });

    container.querySelectorAll('.currency-input').forEach(input => {
        input.addEventListener('input', () => aplicarMascaraValor(input));
    });
}

/**
 * Renderizar input de campo personalizado baseado no tipo
 */
function renderCustomFieldInput(field) {
    const requiredStar = field.required ? '<span style="color: #ef4444;">*</span>' : '';
    const requiredAttr = field.required ? 'required' : '';

    let inputHtml = '';

    switch (field.type) {
        case 'textarea':
            inputHtml = `
                <textarea 
                    id="custom_${field.id}" 
                    class="info-input" 
                    data-custom-field="${field.id}"
                    data-field-type="${field.type}"
                    rows="4"
                    ${requiredAttr}
                    placeholder="Digite aqui..."></textarea>
            `;
            break;

        case 'select':
            const options = (field.options || []).map(opt =>
                `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
            ).join('');
            inputHtml = `
                <select 
                    id="custom_${field.id}" 
                    class="info-input" 
                    data-custom-field="${field.id}"
                    data-field-type="${field.type}"
                    ${requiredAttr}>
                    <option value="">Selecione...</option>
                    ${options}
                </select>
            `;
            break;

        case 'checkbox':
            inputHtml = `
                <div style="display: flex; align-items: center; gap: 8px;">
                    <input 
                        type="checkbox" 
                        id="custom_${field.id}" 
                        data-custom-field="${field.id}"
                        data-field-type="${field.type}">
                    <label for="custom_${field.id}" style="margin: 0; cursor: pointer;">Sim</label>
                </div>
            `;
            break;

        case 'currency':
            inputHtml = `
                <input 
                    type="text" 
                    id="custom_${field.id}" 
                    class="info-input currency-input" 
                    data-custom-field="${field.id}"
                    data-field-type="${field.type}"
                    ${requiredAttr}
                    placeholder="R$ 0,00">
            `;
            break;

        default:
            inputHtml = `
                <input 
                    type="${field.type}" 
                    id="custom_${field.id}" 
                    class="info-input" 
                    data-custom-field="${field.id}"
                    data-field-type="${field.type}"
                    ${requiredAttr}
                    placeholder="${field.type === 'date' ? '' : 'Digite aqui...'}">
            `;
    }

    return `
        <div class="info-item">
            <label class="info-label">${escapeHtml(field.name)} ${requiredStar}</label>
            ${inputHtml}
        </div>
    `;
}

/**
 * Coletar valores dos campos personalizados
 */
function getCustomFieldsValues() {
    const container = document.getElementById('customFieldsContainer');
    if (!container) return {};

    const values = {};

    container.querySelectorAll('[data-custom-field]').forEach(input => {
        const fieldId = input.getAttribute('data-custom-field');
        const fieldType = input.getAttribute('data-field-type');
        let value = null;

        switch (fieldType) {
            case 'checkbox':
                value = input.checked;
                break;
            case 'tel':
                value = removerMascaraTelefone(input.value);
                break;
            case 'currency':
                value = removerMascaraValor(input.value);
                break;
            case 'number':
                value = input.value ? parseFloat(input.value) : null;
                break;
            default:
                value = input.value.trim() || null;
        }

        if (value !== null && value !== '') {
            values[fieldId] = value;
        }
    });

    return values;
}

/**
 * Submeter nova tarefa com campos personalizados
 */
async function submitNewTask() {
    // Validar campos obrigatórios padrão
    const title = document.getElementById('newCardTitle')?.value.trim();
    const columnId = document.getElementById('newCardColumn')?.value;

    if (!title) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Título obrigatório',
            message: 'Por favor, preencha o título da tarefa'
        });
        document.getElementById('newCardTitle')?.focus();
        return;
    }

    if (!columnId) {
        showToast({
            icon: '⚠️',
            type: 'warning',
            title: 'Coluna obrigatória',
            message: 'Por favor, selecione uma coluna'
        });
        return;
    }

    // Validar campos personalizados obrigatórios
    const container = document.getElementById('customFieldsContainer');
    if (container) {
        const requiredFields = container.querySelectorAll('[data-custom-field][required]');
        for (const field of requiredFields) {
            if (!field.value || (field.type === 'checkbox' && !field.checked)) {
                const label = field.closest('.info-item')?.querySelector('.info-label')?.textContent || 'Este campo';
                showToast({
                    icon: '⚠️',
                    type: 'warning',
                    title: 'Campo obrigatório',
                    message: `${label} é obrigatório`
                });
                field.focus();
                return;
            }
        }
    }

    // Validar emails e datas
    if (!validateEmailInputs(container)) return;
    if (!validateDateInputs(container)) return;

    // Coletar dados da tarefa
    const taskData = {
        title: title,
        column_id: columnId,
        description: document.getElementById('newCardDesc')?.value.trim() || '',
        priority: document.getElementById('newCardPriority')?.value || 'media',
        area_id: currentAreaId
    };

    // Adicionar campos personalizados
    const customFieldsValues = getCustomFieldsValues();
    if (Object.keys(customFieldsValues).length > 0) {
        taskData.custom_fields = customFieldsValues;
        taskData.template_id = currentCustomTemplate?.id;
    }

    // Enviar para o backend
    try {
        const response = await fetchAPI('/api/tarefas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(taskData)
        });

        if (!response.ok) {
            throw new Error('Erro ao criar tarefa');
        }

        const result = await response.json();

        showToast({
            icon: '✨',
            type: 'success',
            title: 'Tarefa criada!',
            message: `"${title}" foi adicionada com sucesso`
        });

        closeCreateTaskModal();
        await loadTasks();

    } catch (error) {
        console.error('Erro ao criar tarefa:', error);
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Não foi possível criar a tarefa'
        });
    }
}

/**
 * Abrir modal de criação de tarefa (com ou sem template)
 */
function openCreateTaskModal(template = null) {
    const modal = document.getElementById('createTaskModal');
    if (!modal) return;

    // ✅ NOVO: Se não foi passado template, carregar o padrão da área
    if (!template && currentAreaId) {
        const areaDefaults = JSON.parse(localStorage.getItem('crm_area_default_templates') || '{}');
        const defaultTemplateId = areaDefaults[currentAreaId];

        if (defaultTemplateId) {
            const templates = loadSavedTemplates();
            const defaultTemplate = templates.find(t => t.id === defaultTemplateId);
            if (defaultTemplate) {
                template = defaultTemplate;
                console.log('✅ Usando template padrão da área:', template.name);
            }
        }
    }

    currentCustomTemplate = template;

    // Renderizar formulário base
    const body = document.getElementById('createTaskBody');
    if (!body) return;

    body.innerHTML = `
        <div class="modal-section">
            <div class="section-header">
                <span class="section-icon">📝</span>
                <h3 class="section-title">Informações Básicas</h3>
            </div>
            <div class="info-grid">
                <div class="info-item">
                    <label class="info-label">Título <span style="color: #ef4444;">*</span></label>
                    <input type="text" id="newCardTitle" class="info-input" placeholder="Nome da tarefa" required>
                </div>
                <div class="info-item">
                    <label class="info-label">Coluna <span style="color: #ef4444;">*</span></label>
                    <select id="newCardColumn" class="info-input" required>
                        <option value="">Selecione a coluna</option>
                    </select>
                </div>
                <div class="info-item">
                    <label class="info-label">Prioridade</label>
                    <select id="newCardPriority" class="info-input">
                        <option value="baixa">Baixa</option>
                        <option value="media" selected>Média</option>
                        <option value="alta">Alta</option>
                        <option value="urgente">Urgente</option>
                    </select>
                </div>
                <div class="info-item" style="grid-column: 1 / -1;">
                    <label class="info-label">Descrição</label>
                    <textarea id="newCardDesc" class="info-input" rows="4" placeholder="Descrição detalhada da tarefa"></textarea>
                </div>
            </div>
        </div>
    `;

    // Preencher opções de colunas
    const columnSelect = document.getElementById('newCardColumn');
    if (columnSelect && Array.isArray(columns)) {
        columns.forEach(col => {
            const option = document.createElement('option');
            option.value = col.id;
            option.textContent = col.name;
            columnSelect.appendChild(option);
        });
    }

    // Renderizar campos personalizados se houver template
    if (template && template.customFields) {
        renderCustomFieldsForTask(template);
    }

    modal.style.display = 'flex';
}

/**
 * Fechar modal de criação de tarefa
 */
function closeCreateTaskModal() {
    const modal = document.getElementById('createTaskModal');
    if (modal) {
        modal.style.display = 'none';
    }
    currentCustomTemplate = null;
}

/**
 * Abrir modal de criação de template personalizado
 */
function createCustomTaskTemplate() {
    // Verificar se é admin
    if (!isDevOrCoordinator()) {
        showToast({
            icon: '🔒',
            type: 'warning',
            title: 'Sem permissão',
            message: 'Apenas administradores podem criar templates personalizados'
        });
        return;
    }

    const modal = document.getElementById('customTemplateModal');
    if (modal) {
        // Limpar formulário
        document.getElementById('customTemplateName').value = '';
        document.getElementById('customFieldsList').innerHTML = '';
        customFieldCounter = 0;

        // Resetar checkboxes
        document.getElementById('module_subtarefas').checked = true;
        document.getElementById('module_timer').checked = true;
        document.getElementById('module_comentarios').checked = true;
        document.getElementById('module_imagens').checked = true;

        modal.style.display = 'flex';
        closeTaskCreationMode();
    }
}

/**
 * Fechar modal de template personalizado
 */
function closeCustomTemplateModal() {
    const modal = document.getElementById('customTemplateModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

/**
 * Usar template padrão da área
 */
function useStandardTemplate() {
    closeTaskCreationMode();
    openCreateTaskModal();
}

/**
 * Fechar modal de seleção de modo de criação
 */
function closeTaskCreationMode() {
    const modal = document.getElementById('taskCreationModeModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

/**
 * Abrir modal de seleção de modo de criação
 */
function showTaskCreationModeModal() {
    const modal = document.getElementById('taskCreationModeModal');
    if (!modal) {
        // Se não existir o modal, abrir direto o template padrão
        openCreateTaskModal();
        return;
    }

    // Verificar se há templates salvos para mostrar opção de usar templates existentes
    console.log('📋 Abrindo seleção de modo de criação de tarefa');
    modal.style.display = 'flex';
}

/**
 * Carregar templates salvos da área atual
 */
function loadSavedTemplates() {
    if (!currentAreaId) return [];

    try {
        const templates = JSON.parse(localStorage.getItem('crm_custom_templates') || '[]');
        return templates.filter(t => t.area_id === currentAreaId);
    } catch (error) {
        console.error('Erro ao carregar templates:', error);
        return [];
    }
}

/**
 * Mostrar lista de templates salvos para escolher
 */
function showSavedTemplatesModal() {
    const templates = loadSavedTemplates();

    if (templates.length === 0) {
        showToast({
            icon: 'ℹ️',
            type: 'info',
            title: 'Sem templates',
            message: 'Nenhum template personalizado criado ainda. Crie um agora!'
        });
        createCustomTaskTemplate();
        return;
    }

    // Criar modal simples para selecionar template
    const templatesHtml = templates.map(t => `
        <div class="creation-mode-card" onclick="useExistingTemplate(${t.id})" 
             style="cursor: pointer; padding: 20px; border: 1px solid var(--border); border-radius: 12px; transition: all 0.2s;">
            <div style="font-size: 32px; margin-bottom: 8px;">📋</div>
            <div style="font-size: 16px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px;">
                ${t.name || 'Template sem nome'}
            </div>
            <div style="font-size: 12px; color: var(--text-secondary);">
                ${t.customFields?.length || 0} campos personalizados
            </div>
        </div>
    `).join('');

    showToast({
        icon: '📋',
        type: 'info',
        title: 'Selecione um template',
        message: 'Clique em um template salvo ou crie um novo'
    });

    // Por enquanto, usar o primeiro template automaticamente
    // TODO: Implementar modal de seleção visual
    useExistingTemplate(templates[0].id);
}

/**
 * Usar template existente salvo
 */
function useExistingTemplate(templateId) {
    const templates = loadSavedTemplates();
    const template = templates.find(t => t.id === templateId);

    if (!template) {
        showToast({
            icon: '❌',
            type: 'error',
            title: 'Erro',
            message: 'Template não encontrado'
        });
        return;
    }

    console.log('✅ Usando template:', template.name);
    closeTaskCreationMode();
    openCreateTaskModal(template);
}


// Tornar funções globais para que os onclick do HTML funcionem
if (typeof window !== 'undefined') {
    window.addCustomField = addCustomField;
    window.removeCustomField = removeCustomField;
    window.saveAndUseCustomTemplate = saveAndUseCustomTemplate;
    window.submitNewTask = submitNewTask;
    window.createCustomTaskTemplate = createCustomTaskTemplate;
    window.closeCustomTemplateModal = closeCustomTemplateModal;
    window.useStandardTemplate = useStandardTemplate;
    window.closeTaskCreationMode = closeTaskCreationMode;
    window.closeCreateTaskModal = closeCreateTaskModal;
    window.showTaskCreationModeModal = showTaskCreationModeModal;
    window.loadSavedTemplates = loadSavedTemplates;
    window.showSavedTemplatesModal = showSavedTemplatesModal;
    window.useExistingTemplate = useExistingTemplate;
}
