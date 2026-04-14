// ===== GERENCIAMENTO DE ESTADO (Cache Local) =====
let pacientes = [];
let agendamentos = [];
let lembretes = [];
let pacienteAtualId = null;
let origemEdicao = null;
let appInicializado = false;
let usuarioAutenticado = null;
let configAutenticacao = { hasUsers: false };
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'espacoAzevedoLastActivity';
const ACTIVITY_THROTTLE_MS = 1000;
let inactivityTimer = null;
let lastActivityUpdate = 0;
let activityMonitoringStarted = false;

const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];

// ===== MODO NOTURNO =====
const DARK_MODE_KEY = 'espacoAzevedoDarkMode';

function aplicarModoNoturno(ativo) {
    document.body.classList.toggle('dark-mode', ativo);

    // Botão do header (dentro do app)
    const btn = document.getElementById('btnDarkMode');
    if (btn) {
        const icon = btn.querySelector('.dm-icon');
        const label = btn.querySelector('#dmLabel');
        if (ativo) {
            if (icon) icon.textContent = '🌙';
            if (label) label.textContent = 'Modo noturno';
        } else {
            if (icon) icon.textContent = '☀️';
            if (label) label.textContent = 'Modo claro';
        }
    }

    // Botão da tela de login
    const btnLogin = document.getElementById('btnDarkModeLogin');
    if (btnLogin) {
        const iconLogin = btnLogin.querySelector('.dm-icon-login');
        if (iconLogin) iconLogin.textContent = ativo ? '🌙' : '☀️';
    }
}

function iniciarModoNoturno() {
    const salvo = localStorage.getItem(DARK_MODE_KEY);
    const ativo = salvo === 'on' || (salvo === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
    aplicarModoNoturno(ativo);

    function toggleDark() {
        const novoEstado = !document.body.classList.contains('dark-mode');
        aplicarModoNoturno(novoEstado);
        localStorage.setItem(DARK_MODE_KEY, novoEstado ? 'on' : 'off');
    }

    const btn = document.getElementById('btnDarkMode');
    if (btn) btn.addEventListener('click', toggleDark);

    const btnLogin = document.getElementById('btnDarkModeLogin');
    if (btnLogin) btnLogin.addEventListener('click', toggleDark);
}

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', async () => {
    iniciarModoNoturno();
    initAuthEventListeners();

    window.addEventListener('auth:unauthorized', async () => {
        usuarioAutenticado = null;
        api.auth.limparToken();
        bloquearAplicacao();
        mostrarTelaAutenticacao(configAutenticacao.hasUsers);
        mostrarNotificacao('ℹ️ Sua sessão expirou. Faça login novamente para continuar.', 'info');
    });

    window.addEventListener('storage', sincronizarSessaoEntreAbas);

    await iniciarFluxoAutenticacao();
});

async function iniciarFluxoAutenticacao() {
    bloquearAplicacao();

    try {
        configAutenticacao = await api.auth.configurar();
    } catch (error) {
        console.error('Erro ao consultar configuração de acesso:', error);
        mostrarTelaAutenticacao(false);
        mostrarNotificacao('ℹ️ Não foi possível validar o acesso agora. Verifique o backend.', 'info');
        return;
    }

    const tokenSalvo = api.auth.obterToken();

    if (tokenSalvo) {
        if (sessaoExpiradaPorInatividade()) {
            api.auth.limparToken();
            limparUltimaAtividade();
            mostrarTelaAutenticacao(configAutenticacao.hasUsers);
            mostrarNotificacao('ℹ️ Sua sessão foi encerrada por inatividade.', 'info');
            return;
        }

        try {
            const resposta = await api.auth.perfil();
            usuarioAutenticado = resposta.user;
            await liberarAplicacao();
            return;
        } catch (error) {
            api.auth.limparToken();
        }
    }

    mostrarTelaAutenticacao(configAutenticacao.hasUsers);
}

async function liberarAplicacao() {
    document.body.classList.remove('auth-locked');
    atualizarPainelUsuario();
    iniciarMonitoramentoInatividade();

    try {
        if (!appInicializado) {
            initEventListeners();
            initFichaObserver();
            appInicializado = true;
        }

        await migrarDadosAntigos();
        await carregarDados();
        atualizarEstatisticas();
    } catch (error) {
        console.error('Erro ao inicializar:', error);

        if (error && error.code === 'AUTH_REQUIRED') {
            return;
        }

        ativarModoLocal(error);
    }
}

function bloquearAplicacao() {
    document.body.classList.add('auth-locked');
    pararMonitoramentoInatividade();
    atualizarPainelUsuario();
}

function atualizarPainelUsuario() {
    const userPanel = document.getElementById('authUserPanel');
    const userName = document.getElementById('authUserName');

    if (!userPanel || !userName) {
        return;
    }

    if (usuarioAutenticado) {
        userPanel.classList.add('active');
        userName.textContent = `${usuarioAutenticado.nome} (${usuarioAutenticado.login})`;
    } else {
        userPanel.classList.remove('active');
        userName.textContent = '';
    }
}

function mostrarTelaAutenticacao(hasUsers) {
    const subtitle = document.getElementById('authSubtitle');
    const loginTabButton = document.querySelector('[data-auth-tab="login"]');

    if (subtitle) {
        subtitle.textContent = hasUsers
            ? 'Faça login para acessar o sistema principal.'
            : 'Crie o primeiro acesso para liberar o sistema principal.';
    }

    if (loginTabButton) {
        loginTabButton.disabled = !hasUsers;
    }

    abrirAbaAutenticacao(hasUsers ? 'login' : 'register');
}

function abrirAbaAutenticacao(abaId) {
    document.querySelectorAll('.auth-tab-btn').forEach(button => {
        button.classList.toggle('active', button.dataset.authTab === abaId);
    });

    document.querySelectorAll('.auth-panel').forEach(panel => {
        const panelAtivo = panel.id === (abaId === 'login' ? 'formLogin' : 'formRegistro');
        panel.classList.toggle('active', panelAtivo);
    });
}

function initAuthEventListeners() {
    document.querySelectorAll('.auth-tab-btn').forEach(button => {
        button.addEventListener('click', () => {
            if (button.disabled) {
                return;
            }

            abrirAbaAutenticacao(button.dataset.authTab);
        });
    });

    const formLogin = document.getElementById('formLogin');
    const formRegistro = document.getElementById('formRegistro');
    const btnLogout = document.getElementById('btnLogout');
    const btnAbrirTrocaSenha = document.getElementById('btnAbrirTrocaSenha');
    const formTrocaSenha = document.getElementById('formTrocaSenha');
    const btnCancelarTrocaSenha = document.getElementById('btnCancelarTrocaSenha');

    if (formLogin) {
        formLogin.addEventListener('submit', autenticarUsuario);
    }

    if (formRegistro) {
        formRegistro.addEventListener('submit', registrarUsuario);
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', encerrarSessao);
    }

    if (btnAbrirTrocaSenha) {
        btnAbrirTrocaSenha.addEventListener('click', abrirModalTrocaSenha);
    }

    if (formTrocaSenha) {
        formTrocaSenha.addEventListener('submit', trocarSenhaUsuario);
    }

    if (btnCancelarTrocaSenha) {
        btnCancelarTrocaSenha.addEventListener('click', () => {
            document.getElementById('modalTrocaSenha').classList.remove('active');
        });
    }
}

async function autenticarUsuario(event) {
    event.preventDefault();

    const login = document.getElementById('loginUsuario').value.trim();
    const password = document.getElementById('senhaUsuario').value;

    try {
        const resposta = await api.auth.login({ login, password });
        api.auth.salvarToken(resposta.token);
        usuarioAutenticado = resposta.user;
        document.getElementById('formLogin').reset();
        await liberarAplicacao();
        mostrarNotificacao('✅ Acesso liberado com sucesso.', 'success');
    } catch (error) {
        mostrarNotificacao(`❌ ${error.message}`, 'error');
    }
}

async function registrarUsuario(event) {
    event.preventDefault();

    const nome = document.getElementById('nomeAcesso').value.trim();
    const login = document.getElementById('novoLoginUsuario').value.trim();
    const password = document.getElementById('novaSenhaUsuario').value;
    const confirmPassword = document.getElementById('confirmarSenhaUsuario').value;

    if (password !== confirmPassword) {
        mostrarNotificacao('❌ A confirmação de senha não confere.', 'error');
        return;
    }

    try {
        const resposta = await api.auth.registrar({ nome, login, password });
        api.auth.salvarToken(resposta.token);
        usuarioAutenticado = resposta.user;
        configAutenticacao.hasUsers = true;
        document.getElementById('formRegistro').reset();
        await liberarAplicacao();
        mostrarNotificacao('✅ Primeiro acesso criado com sucesso.', 'success');
    } catch (error) {
        mostrarNotificacao(`❌ ${error.message}`, 'error');
    }
}

function encerrarSessao(motivo = 'manual') {
    api.auth.limparToken();
    usuarioAutenticado = null;
    pacientes = [];
    agendamentos = [];
    lembretes = [];
    limparUltimaAtividade();
    document.querySelectorAll('.modal').forEach(modal => modal.classList.remove('active'));
    bloquearAplicacao();
    mostrarTelaAutenticacao(true);
    const mensagem = motivo === 'inatividade'
        ? 'ℹ️ Sessão encerrada automaticamente por inatividade.'
        : 'ℹ️ Sessão encerrada com segurança.';
    mostrarNotificacao(mensagem, 'info');
}

function obterUltimaAtividade() {
    try {
        const value = localStorage.getItem(LAST_ACTIVITY_KEY);
        return value ? parseInt(value, 10) : null;
    } catch (error) {
        return null;
    }
}

function registrarAtividade(force = false) {
    if (!usuarioAutenticado) {
        return;
    }

    const now = Date.now();
    if (!force && now - lastActivityUpdate < ACTIVITY_THROTTLE_MS) {
        return;
    }

    lastActivityUpdate = now;

    try {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    } catch (error) {
        console.warn('⚠️ Não foi possível registrar a atividade da sessão.', error);
    }

    reiniciarTemporizadorInatividade();
}

function limparUltimaAtividade() {
    try {
        localStorage.removeItem(LAST_ACTIVITY_KEY);
    } catch (error) {
        console.warn('⚠️ Não foi possível limpar o registro de atividade.', error);
    }
}

function reiniciarTemporizadorInatividade() {
    if (inactivityTimer) {
        clearTimeout(inactivityTimer);
        inactivityTimer = null;
    }

    if (!usuarioAutenticado) {
        return;
    }

    const lastActivity = obterUltimaAtividade() || Date.now();
    const remainingTime = INACTIVITY_TIMEOUT_MS - (Date.now() - lastActivity);

    if (remainingTime <= 0) {
        encerrarSessao('inatividade');
        return;
    }

    inactivityTimer = setTimeout(() => {
        encerrarSessao('inatividade');
    }, remainingTime);
}

function iniciarMonitoramentoInatividade() {
    if (!activityMonitoringStarted) {
        activityEvents.forEach(eventName => {
            window.addEventListener(eventName, registrarAtividade, { passive: true });
        });
        activityMonitoringStarted = true;
    }

    registrarAtividade(true);
}

function pararMonitoramentoInatividade() {
    if (inactivityTimer) {
        clearTimeout(inactivityTimer);
        inactivityTimer = null;
    }
}

function sessaoExpiradaPorInatividade() {
    const lastActivity = obterUltimaAtividade();

    if (!lastActivity) {
        return false;
    }

    return Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS;
}

function sincronizarSessaoEntreAbas(event) {
    if (event.key === LAST_ACTIVITY_KEY && usuarioAutenticado) {
        reiniciarTemporizadorInatividade();
    }

    if (event.key === 'espacoAzevedoAuthToken' && !event.newValue && usuarioAutenticado) {
        usuarioAutenticado = null;
        bloquearAplicacao();
        mostrarTelaAutenticacao(true);
        mostrarNotificacao('ℹ️ A sessão foi encerrada em outra aba.', 'info');
    }
}

function abrirModalTrocaSenha() {
    const modal = document.getElementById('modalTrocaSenha');
    const form = document.getElementById('formTrocaSenha');

    if (form) {
        form.reset();
    }

    if (modal) {
        modal.classList.add('active');
    }
}

async function trocarSenhaUsuario(event) {
    event.preventDefault();

    const currentPassword = document.getElementById('senhaAtual').value;
    const newPassword = document.getElementById('novaSenha').value;
    const confirmPassword = document.getElementById('confirmarNovaSenha').value;

    if (newPassword !== confirmPassword) {
        mostrarNotificacao('❌ A confirmação da nova senha não confere.', 'error');
        return;
    }

    try {
        const resposta = await api.auth.trocarSenha({ currentPassword, newPassword });
        api.auth.salvarToken(resposta.token);
        usuarioAutenticado = resposta.user;
        atualizarPainelUsuario();
        document.getElementById('modalTrocaSenha').classList.remove('active');
        document.getElementById('formTrocaSenha').reset();
        mostrarNotificacao('✅ Senha alterada com sucesso.', 'success');
    } catch (error) {
        mostrarNotificacao(`❌ ${error.message}`, 'error');
    }
}

function ativarModoLocal(error) {
    if (error) {
        console.warn('⚠️ API indisponível. Iniciando em modo local.', error.message || error);
    }

    pacientes = Array.isArray(pacientes) ? pacientes : [];
    agendamentos = Array.isArray(agendamentos) ? agendamentos : [];
    lembretes = Array.isArray(lembretes) ? lembretes : [];

    renderPacientes();
    renderAgendamentos();
    renderLembretes();
    preencherSelectPacientes();
    atualizarEstatisticas();

    mostrarNotificacao('ℹ️ Servidor indisponível no momento. Interface carregada em modo local.', 'info');
}

/**
 * Migra dados antigos do localStorage para a API
 */
async function migrarDadosAntigos() {
    try {
        const pacientesStorage = localStorage.getItem('pacientes');
        const agendamentosStorage = localStorage.getItem('agendamentos');
        const lembreteStorage = localStorage.getItem('lembretes');
        
        if (!pacientesStorage) {
            return; // Nenhum dado antigo para migrar
        }

        const pacientesAntigos = JSON.parse(pacientesStorage) || [];
        const agendamentosAntigos = JSON.parse(agendamentosStorage) || [];
        const lembretesAntigos = JSON.parse(lembreteStorage) || [];

        if (pacientesAntigos.length === 0) {
            return; // Nenhum paciente para migrar
        }

        console.log('🔄 Iniciando migração de dados antigos...');
        mostrarNotificacao('⏳ Importando dados antigos...', 'info');

        // Migrar pacientes
        for (const paciente of pacientesAntigos) {
            try {
                await api.pacientes.criar({
                    nome: paciente.nome || '',
                    email: paciente.email || '',
                    telefone: paciente.telefone || '',
                    data_nascimento: paciente.dataNascimento || null,
                    endereco: paciente.endereco || ''
                });
            } catch (error) {
                console.warn('⚠️ Erro ao migrar paciente:', paciente.nome, error);
            }
        }

        // Migrar agendamentos
        for (const agendamento of agendamentosAntigos) {
            try {
                await api.agendamentos.criar({
                    paciente_id: agendamento.pacienteId || 1,
                    data_agendamento: agendamento.dataAgendamento || new Date().toISOString(),
                    hora: agendamento.hora || '09:00',
                    observacoes: agendamento.observacoes || ''
                });
            } catch (error) {
                console.warn('⚠️ Erro ao migrar agendamento:', error);
            }
        }

        console.log('✅ Migração concluída!');
        mostrarNotificacao('✅ Dados antigos importados com sucesso!', 'success');

        // Marcar como migrado
        localStorage.setItem('dadosMigrados', 'true');
    } catch (error) {
        console.error('❌ Erro durante migração:', error);
    }
}

/**
 * Carrega todos os dados do servidor
 */
async function carregarDados() {
    try {
        pacientes = await api.pacientes.listarTodos();
        agendamentos = await api.agendamentos.listarTodos();
        lembretes = await api.lembretes.listarTodos();
        
        renderPacientes();
        renderAgendamentos();
        renderLembretes();
        preencherSelectPacientes();
    } catch (error) {
        console.error('Erro ao carregar dados:', error);

        if (error && error.code === 'AUTH_REQUIRED') {
            throw error;
        }

        ativarModoLocal(error);
    }
}

// ===== EVENT LISTENERS =====
function initEventListeners() {
    // ABAS
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => alterarAba(e.target.dataset.tab));
    });

    const btnMenuDocs = document.getElementById('btnMenuDocs');
    const menuDocsDropdown = document.getElementById('menuDocsDropdown');
    if (btnMenuDocs && menuDocsDropdown) {
        btnMenuDocs.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = menuDocsDropdown.classList.toggle('active');
            btnMenuDocs.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });

        document.querySelectorAll('.menu-docs-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const tabId = e.target.dataset.tab;
                alterarAba(tabId);
                menuDocsDropdown.classList.remove('active');
                btnMenuDocs.setAttribute('aria-expanded', 'false');
            });
        });

        document.addEventListener('click', (e) => {
            if (!menuDocsDropdown.contains(e.target) && e.target !== btnMenuDocs && !btnMenuDocs.contains(e.target)) {
                menuDocsDropdown.classList.remove('active');
                btnMenuDocs.setAttribute('aria-expanded', 'false');
            }
        });
    }

    // FORMULÁRIOS
    document.getElementById('formPaciente').addEventListener('submit', adicionarPaciente);
    document.getElementById('formAgendamento').addEventListener('submit', adicionarAgendamento);
    document.getElementById('formEditarPaciente').addEventListener('submit', (e) => {
        e.preventDefault();
        salvarEdicaoPaciente(pacienteAtualId);
    });

    // BUSCA E FILTROS
    document.getElementById('buscarPaciente').addEventListener('input', filtrarPacientes);
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            filtrarAgendamentos(e.target.dataset.filter);
        });
    });

    // LEMBRETES
    document.getElementById('btnTesteLembrete').addEventListener('click', testarLembrete);

    // FICHA CLÍNICA
    document.querySelectorAll('.nav-ficha-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-ficha-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.ficha-section').forEach(s => s.classList.remove('active'));
            e.target.classList.add('active');
            document.querySelector(`[data-section="${e.target.dataset.section}"]`).classList.add('active');
        });
    });

    document.querySelectorAll('.nav-info-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-info-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.info-subsection').forEach(s => s.classList.remove('active'));
            e.target.classList.add('active');
            const target = document.querySelector(`.info-subsection[data-subsection="${e.target.dataset.subsection}"]`);
            if (target) target.classList.add('active');
        });
    });

    document.querySelectorAll('.nav-docs-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-docs-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.docs-subsection').forEach(s => s.classList.remove('active'));
            e.target.classList.add('active');
            const target = document.querySelector(`.docs-subsection[data-docsection="${e.target.dataset.docsection}"]`);
            if (target) target.classList.add('active');
        });
    });

    const btnSalvarInfo = document.getElementById('btnSalvarInfo');
    if (btnSalvarInfo) {
        btnSalvarInfo.addEventListener('click', salvarInfoClinica);
    }
    document.getElementById('btnAdicionarAlergia').addEventListener('click', adicionarAlergia);
    document.getElementById('btnAdicionarMedicamento').addEventListener('click', adicionarMedicamento);
    document.getElementById('btnAdicionarHistorico').addEventListener('click', adicionarHistoricoConsulta);

    const btnSalvarAlturaResumo = document.getElementById('btnSalvarAlturaResumo');
    if (btnSalvarAlturaResumo) {
        btnSalvarAlturaResumo.addEventListener('click', () => salvarCampoClinico('altura', 'alturaPacienteResumo'));
    }

    const btnSalvarPesoResumo = document.getElementById('btnSalvarPesoResumo');
    if (btnSalvarPesoResumo) {
        btnSalvarPesoResumo.addEventListener('click', () => salvarCampoClinico('peso', 'pesoPacienteResumo'));
    }

    const btnSalvarTipoSangueResumo = document.getElementById('btnSalvarTipoSangueResumo');
    if (btnSalvarTipoSangueResumo) {
        btnSalvarTipoSangueResumo.addEventListener('click', () => salvarCampoClinico('tipo_sanguineo', 'tipoSanguePacienteResumo'));
    }

    document.querySelectorAll('.resumo-card[data-target]').forEach(card => {
        card.addEventListener('click', () => {
            const section = card.dataset.target;
            const tab = document.querySelector(`.nav-ficha-btn[data-section="${section}"]`);
            if (tab) tab.click();
            setTimeout(() => {
                const sectionEl = document.querySelector(`.ficha-section[data-section="${section}"]`);
                if (!sectionEl) return;
                const field = sectionEl.querySelector('input, select');
                if (field) field.focus();
            }, 50);
        });
    });

    const btnAdicionarVacina = document.getElementById('btnAdicionarVacina');
    if (btnAdicionarVacina) {
        btnAdicionarVacina.addEventListener('click', () => adicionarVacina(pacienteAtualId));
    }

    const btnSalvarHabitos = document.getElementById('btnSalvarHabitos');
    if (btnSalvarHabitos) {
        btnSalvarHabitos.addEventListener('click', () => salvarHabitos(pacienteAtualId));
    }

    document.getElementById('btnAdicionarCirurgia').addEventListener('click', () => adicionarCirurgia(pacienteAtualId));

    // DOCUMENTOS (RELATÓRIO, ATESTADOS, CONTRATO)
    const formAtestado = document.getElementById('formAtestado');
    if (formAtestado) {
        formAtestado.addEventListener('submit', (e) => {
            e.preventDefault();
            salvarAtestado();
        });
    }

    const formContrato = document.getElementById('formContrato');
    if (formContrato) {
        formContrato.addEventListener('submit', (e) => {
            e.preventDefault();
            salvarContrato();
        });
    }

    const btnGerarRelatorio = document.getElementById('btnGerarRelatorio');
    if (btnGerarRelatorio) {
        btnGerarRelatorio.addEventListener('click', gerarRelatorio);
    }

    // MODAIS
    document.querySelectorAll('.close').forEach(btn => {
        btn.addEventListener('click', fecharModal);
    });

    document.getElementById('btnCancelarEdicao').addEventListener('click', () => {
        document.getElementById('modalEditarPaciente').classList.remove('active');
        if (origemEdicao === 'ficha') {
            abrirModalFicha(pacienteAtualId);
        } else {
            abrirModalPaciente(pacienteAtualId);
        }
        origemEdicao = null;
    });

    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    });
}

// ===== ABAS =====
function alterarAba(abaId) {
    document.querySelectorAll('.tab-content').forEach(aba => {
        aba.classList.remove('active');
    });
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    document.getElementById(abaId).classList.add('active');
    const btn = document.querySelector(`[data-tab="${abaId}"]`);
    if (btn) btn.classList.add('active');

    // Carregar dados específicos das abas de documentação
    if (abaId === 'atestados') {
        renderizarAtestados();
    } else if (abaId === 'contrato') {
        renderizarContratos();
    } else if (abaId === 'relatorio-comparecimento') {
        // Inicializar dados do relatório
    }
}

function mostrarAba(id) {
    const abas = document.querySelectorAll('.aba');
    abas.forEach(aba => {
        aba.classList.remove('ativa');
    });
    document.getElementById(id).classList.add('ativa');
}

function exibirInfoPaciente(paciente) {
    if (!paciente) return;

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    const setValue = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.value = value;
    };

    setText('displayHistoricoMedico', paciente.historico_medico || 'Nenhum');
    setText('displayMedicamentos', paciente.medicamentos || 'Nenhum');
    setText('displayCirurgias', paciente.cirurgias || 'Nenhuma');
    setText('displayPeso', paciente.peso || '-');
    setText('displayAltura', paciente.altura || '-');
    setText('displayTipoSanguineo', paciente.tipo_sanguineo || '-');
    setText('displayTratamento', paciente.tratamento || 'Nenhum');

    setValue('alturaPaciente', paciente.altura || '');
    setValue('pesoPaciente', paciente.peso || '');
    setValue('tipoSanguePaciente', paciente.tipo_sanguineo || '');
    setValue('doencasClinicasPaciente', paciente.doencas_clinicas || '');
    setValue('tipoLesaoPaciente', paciente.tipo_lesao || '');
    setValue('tratamentoPaciente', paciente.tratamento || '');
    setValue('historicoMedicoPaciente', paciente.historico_medico || '');
    setValue('medicamentosPaciente', paciente.medicamentos || '');
    setValue('cirurgiasPaciente', paciente.cirurgias || '');
}

function salvarInfoClinica() {
    if (!pacienteAtualId) {
        mostrarNotificacao('❌ Selecione um paciente antes de salvar.', 'error');
        return;
    }

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    paciente.altura = document.getElementById('alturaPaciente').value || paciente.altura || '';
    paciente.peso = document.getElementById('pesoPaciente').value || paciente.peso || '';
    paciente.tipo_sanguineo = document.getElementById('tipoSanguePaciente').value || paciente.tipo_sanguineo || '';
    paciente.doencas_clinicas = document.getElementById('doencasClinicasPaciente').value || paciente.doencas_clinicas || '';
    paciente.tipo_lesao = document.getElementById('tipoLesaoPaciente').value || paciente.tipo_lesao || '';
    paciente.tratamento = document.getElementById('tratamentoPaciente').value || paciente.tratamento || '';
    paciente.historico_medico = document.getElementById('historicoMedicoPaciente').value || paciente.historico_medico || '';
    paciente.medicamentos = document.getElementById('medicamentosPaciente').value || paciente.medicamentos || '';
    paciente.cirurgias = document.getElementById('cirurgiasPaciente').value || paciente.cirurgias || '';

    exibirInfoPaciente(paciente);
    atualizarPacienteCard(paciente);
    mostrarNotificacao('✅ Informações salvas com sucesso.', 'success');
}

function initFichaObserver() {
    const modalFicha = document.getElementById('modalFicha');
    if (!modalFicha) return;

    const observer = new MutationObserver(() => {
        if (modalFicha.classList.contains('active') && pacienteAtualId) {
            const paciente = pacientes.find(p => p.id === pacienteAtualId);
            if (paciente) exibirInfoPaciente(paciente);
        }
    });

    observer.observe(modalFicha, { attributes: true, attributeFilter: ['class'] });
}

function mostrarAba(id) {
  const abas = document.querySelectorAll('.aba');
  
  abas.forEach(aba => {
    aba.classList.remove('ativa');
  });

  document.getElementById(id).classList.add('ativa');
}

// ===== PACIENTES =====

async function adicionarPaciente(e) {
    e.preventDefault();

    const novoPaciente = {
        nome: document.getElementById('nomePaciente').value.trim(),
        cpf: document.getElementById('cpfPaciente').value.replace(/\D/g, ''),
        email: document.getElementById('emailPaciente').value.trim(),
        telefone: document.getElementById('telefonePaciente').value.trim(),
        data_nascimento: document.getElementById('dataNascimento').value || null,
        endereco: document.getElementById('descricaoPaciente').value.trim() || ''
    };

    // Validação básica
    if (!novoPaciente.nome || !novoPaciente.email || !novoPaciente.telefone || !novoPaciente.cpf) {
        mostrarNotificacao('❌ Preencha todos os campos obrigatórios (Nome, CPF, Email, Telefone)', 'error');
        return;
    }

    try {
        console.log('Tentando adicionar paciente', novoPaciente);
        await api.pacientes.criar(novoPaciente);
        document.getElementById('formPaciente').reset();
        await carregarDados();
        mostrarNotificacao('✅ Paciente adicionado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao adicionar paciente:', error);
        const mensagem = error.message.includes('Failed to fetch')
            ? '❌ Não foi possível conectar com o servidor. Verifique se o backend está em http://localhost:3001'
            : '❌ Erro ao adicionar paciente: ' + error.message;
        mostrarNotificacao(mensagem, 'error');
        alert(mensagem);
    }
}

function renderPacientes() {
    const lista = document.getElementById('listaPacientes');

    if (pacientes.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum paciente registrado ainda.</p>';
        return;
    }

    lista.innerHTML = pacientes.map(paciente => `
        <div class="card" onclick="abrirModalPaciente(${paciente.id})">
            <div class="card-header">
                <div class="card-title">👤 ${paciente.nome}</div>
            </div>
            <ul class="card-info">
                <li><strong>CPF:</strong> ${formatarCPF(paciente.cpf)}</li>
                <li><strong>Telefone:</strong> ${paciente.telefone}</li>
                <li><strong>Email:</strong> ${paciente.email}</li>
                <li><strong>Cadastrado:</strong> ${new Date(paciente.data_cadastro).toLocaleDateString('pt-BR')}</li>
            </ul>
        </div>
    `).join('');
}

function filtrarPacientes() {
    const busca = document.getElementById('buscarPaciente').value.toLowerCase();
    const lista = document.getElementById('listaPacientes');

    const filtrado = pacientes.filter(p =>
        p.nome.toLowerCase().includes(busca) ||
        p.cpf.includes(busca)
    );

    if (filtrado.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum paciente encontrado.</p>';
        return;
    }

    lista.innerHTML = filtrado.map(paciente => `
        <div class="card" onclick="abrirModalPaciente(${paciente.id})">
            <div class="card-header">
                <div class="card-title">👤 ${paciente.nome}</div>
            </div>
            <ul class="card-info">
                <li><strong>CPF:</strong> ${formatarCPF(paciente.cpf)}</li>
                <li><strong>Telefone:</strong> ${paciente.telefone}</li>
                <li><strong>Email:</strong> ${paciente.email}</li>
            </ul>
        </div>
    `).join('');
}

async function abrirModalPaciente(pacienteId) {
    pacienteId = parseInt(pacienteId);
    const paciente = pacientes.find(p => p.id === pacienteId);

    if (!paciente) {
        console.error('Paciente não encontrado');
        return;
    }

    pacienteAtualId = pacienteId;

    const modal = document.getElementById('modalPaciente');
    const modalTitle = document.getElementById('modalPacienteNome');
    const modalDetails = document.getElementById('modalPacienteDetalhes');

    modalTitle.textContent = paciente.nome;

    modalDetails.innerHTML = `
        <div class="modal-info">
            <p><strong>CPF:</strong> ${formatarCPF(paciente.cpf)}</p>
            <p><strong>Telefone:</strong> ${paciente.telefone}</p>
            <p><strong>Email:</strong> ${paciente.email}</p>
            <p><strong>Data Nascimento:</strong> ${paciente.data_nascimento ? formatarDataNascimento(paciente.data_nascimento) : 'Não informada'}</p>
            <p><strong>Telefone Emergência:</strong> ${paciente.telefone_emergencia || 'Não informado'}</p>
        </div>
    `;

    document.getElementById('btnEditarPaciente').onclick = () => abrirModalEditar(pacienteId);
    document.getElementById('btnVerFicha').onclick = () => abrirModalFicha(pacienteId);
    document.getElementById('btnDeletarPaciente').onclick = () => deletarPaciente(pacienteId);
    document.getElementById('btnAgendar').onclick = () => {
        alterarAba('agendamentos');
        document.getElementById('pacienteAgendamento').value = pacienteId;
    };

    modal.classList.add('active');
}

async function deletarPaciente(pacienteId) {
    if (!confirm('⚠️ Tem certeza que deseja deletar este paciente?')) return;

    try {
        await api.pacientes.deletar(pacienteId);
        document.getElementById('modalPaciente').classList.remove('active');
        await carregarDados();
        mostrarNotificacao('✅ Paciente deletado com sucesso!');
    } catch (error) {
        alert('Erro ao deletar paciente: ' + error.message);
    }
}

function abrirModalEditar(pacienteId) {
    const paciente = pacientes.find(p => p.id === pacienteId);
    if (!paciente) return;

    origemEdicao = document.getElementById('modalFicha').classList.contains('active') ? 'ficha' : 'paciente';

    document.getElementById('editNomePaciente').value = paciente.nome;
    document.getElementById('editTelefonePaciente').value = paciente.telefone;
    document.getElementById('editEmailPaciente').value = paciente.email;
    document.getElementById('editDataNascimento').value = paciente.data_nascimento || '';
    document.getElementById('editTelefoneEmergencia').value = paciente.telefone_emergencia || '';
    document.getElementById('editNotasPaciente').value = paciente.notas || '';
    document.getElementById('editCpfPaciente').value = formatarCPF(paciente.cpf);

    document.getElementById('modalPaciente').classList.remove('active');
    document.getElementById('modalFicha').classList.remove('active');
    document.getElementById('modalEditarPaciente').classList.add('active');
}

async function salvarEdicaoPaciente(pacienteId) {
    const nome = document.getElementById('editNomePaciente').value;
    const cpf = document.getElementById('editCpfPaciente').value.replace(/\D/g, '');
    const telefone = document.getElementById('editTelefonePaciente').value;
    const email = document.getElementById('editEmailPaciente').value;
    const data_nascimento = document.getElementById('editDataNascimento').value;
    const telefone_emergencia = document.getElementById('editTelefoneEmergencia').value;
    const notas = document.getElementById('editNotasPaciente').value;

    if (!nome || !cpf || !email) {
        alert('Nome, CPF e Email são obrigatórios!');
        return;
    }

    try {
        await api.pacientes.atualizar(pacienteId, {
            nome,
            cpf,
            telefone,
            email,
            data_nascimento,
            telefone_emergencia,
            notas
        });

        document.getElementById('modalEditarPaciente').classList.remove('active');
        await carregarDados();
        if (origemEdicao === 'ficha') {
            await abrirModalFicha(pacienteId);
        } else {
            await abrirModalPaciente(pacienteId);
        }
        origemEdicao = null;
        mostrarNotificacao('✅ Paciente atualizado com sucesso!');
    } catch (error) {
        alert('Erro ao atualizar paciente: ' + error.message);
    }
}

function preencherSelectPacientes() {
    const selects = document.querySelectorAll('#pacienteAgendamento, #pacienteLembrete, #filtroPacienteRelatorio, #pacienteAtestado, #pacienteContrato');
    selects.forEach(select => {
        select.innerHTML = '<option value="">-- Selecione um paciente --</option>' +
            pacientes.map(p => `<option value="${p.id}">${p.nome}</option>`).join('');
    });
}

// ===== FICHA CLÍNICA =====

async function abrirModalFicha(pacienteId) {
    pacienteId = parseInt(pacienteId);

    try {
        const ficha = await api.ficha.obter(pacienteId);
        const paciente = pacientes.find(p => p.id === pacienteId);

        if (!paciente) {
            console.error('Paciente não encontrado');
            return;
        }

        pacienteAtualId = pacienteId;

        const modal = document.getElementById('modalFicha');
        document.getElementById('modalFichaNome').textContent = paciente.nome;

        const fichaPacienteInfo = document.getElementById('modalFichaPacienteInfo');
        if (fichaPacienteInfo) {
            fichaPacienteInfo.innerHTML = `
                <div class="ficha-paciente-info-card">
                    <p><strong>CPF:</strong> ${formatarCPF(paciente.cpf)}</p>
                    <p><strong>Telefone:</strong> ${paciente.telefone}</p>
                    <p><strong>Email:</strong> ${paciente.email}</p>
                    <p><strong>Data Nascimento:</strong> ${paciente.data_nascimento ? formatarDataNascimento(paciente.data_nascimento) : 'Não informada'}</p>
                    <p><strong>Telefone Emergência:</strong> ${paciente.telefone_emergencia || 'Não informado'}</p>
                </div>
            `;
        }

        if (ficha.ficha) {
            document.getElementById('alturaPaciente').value = ficha.ficha.altura || '';
            document.getElementById('pesoPaciente').value = ficha.ficha.peso || '';
            document.getElementById('tipoSanguePaciente').value = ficha.ficha.tipo_sanguineo || '';
            document.getElementById('doencasClinicasPaciente').value = ficha.ficha.doencas_clinicas || '';
            document.getElementById('tipoLesaoPaciente').value = ficha.ficha.tipo_lesao || '';

            const alturaResumo = document.getElementById('alturaPacienteResumo');
            if (alturaResumo) alturaResumo.value = ficha.ficha.altura || '';

            const pesoResumo = document.getElementById('pesoPacienteResumo');
            if (pesoResumo) pesoResumo.value = ficha.ficha.peso || '';

            const tipoSangueResumo = document.getElementById('tipoSanguePacienteResumo');
            if (tipoSangueResumo) tipoSangueResumo.value = ficha.ficha.tipo_sanguineo || '';

            const imcValor = document.getElementById('resumoImcValor');
            if (imcValor) {
                const imc = calcularIMC(ficha.ficha.altura, ficha.ficha.peso);
                imcValor.textContent = imc ? imc : '-';
            }

            const imcAviso = document.getElementById('imcAviso');
            if (imcAviso) {
                imcAviso.textContent = ficha.ficha.altura && ficha.ficha.peso
                    ? 'IMC atualizado com base na altura e no peso atuais.'
                    : 'Atualize a altura e o peso para calcular o IMC.';
            }
        }

        await renderAlergias(pacienteId, ficha.alergias || []);
        await renderMedicamentos(pacienteId, ficha.medicamentos || []);
        await renderVacinas(pacienteId, ficha.vacinas || []);
        await renderCirurgias(pacienteId, ficha.cirurgias || []);
        await renderHistorico(pacienteId, ficha.historico || []);
        atualizarResumo(ficha);

        document.querySelectorAll('.nav-ficha-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.ficha-section').forEach(sec => sec.classList.remove('active'));
        const resumoBtn = document.querySelector('[data-section="resumo"]');
        const resumoSec = document.querySelector('.ficha-section[data-section="resumo"]');
        if (resumoBtn) resumoBtn.classList.add('active');
        if (resumoSec) resumoSec.classList.add('active');

        const infoButtons = document.querySelectorAll('.nav-info-btn');
        const infoSections = document.querySelectorAll('.info-subsection');
        if (infoButtons.length > 0) {
            infoButtons.forEach(btn => btn.classList.remove('active'));
            infoSections.forEach(sec => sec.classList.remove('active'));
            const defaultInfoBtn = document.querySelector('.nav-info-btn[data-subsection="alergias-info"]');
            const defaultInfoSec = document.querySelector('.info-subsection[data-subsection="alergias-info"]');
            if (defaultInfoBtn) defaultInfoBtn.classList.add('active');
            if (defaultInfoSec) defaultInfoSec.classList.add('active');
        }

        const btnEditarCadastroFicha = document.getElementById('btnEditarCadastroFicha');
        if (btnEditarCadastroFicha) btnEditarCadastroFicha.onclick = () => abrirModalEditar(pacienteId);
        modal.classList.add('active');
    } catch (error) {
        console.error('Erro ao abrir ficha:', error);
        alert('Erro ao carregar ficha clínica: ' + (error.message || 'Erro desconhecido'));
    }
}

async function salvarInfoClinica() {
    if (pacienteAtualId === null) return;

    const altura = document.getElementById('alturaPaciente').value;
    const peso = document.getElementById('pesoPaciente').value;
    const tipo_sanguineo = document.getElementById('tipoSanguePaciente').value;
    const doencas_clinicas = document.getElementById('doencasClinicasPaciente').value;
    const tipo_lesao = document.getElementById('tipoLesaoPaciente').value.trim();

    try {
        await api.ficha.atualizarInfo(pacienteAtualId, {
            altura: altura ? parseFloat(altura) : null,
            peso: peso ? parseFloat(peso) : null,
            tipo_sanguineo,
            doencas_clinicas,
            tipo_lesao
        });

        await abrirModalFicha(pacienteAtualId);
        mostrarNotificacao('✅ Informações clínicas salvas com sucesso!');
    } catch (error) {
        alert('Erro ao salvar: ' + error.message);
    }
}

async function salvarCampoClinico(campo, inputId) {
    if (pacienteAtualId === null) return;

    const input = document.getElementById(inputId);
    if (!input) return;

    const valor = input.value;
    const dados = {};
    if (campo === 'altura' || campo === 'peso') {
        dados[campo] = valor ? parseFloat(valor) : null;
    } else {
        dados[campo] = valor;
    }

    try {
        await api.ficha.atualizarInfo(pacienteAtualId, dados);
        await abrirModalFicha(pacienteAtualId);
        const tab = document.querySelector(`.nav-ficha-btn[data-section="${campo}"]`);
        if (tab) tab.click();
        mostrarNotificacao('✅ Campo atualizado com sucesso!');
    } catch (error) {
        alert('Erro ao salvar: ' + error.message);
    }
}

// ===== ALERGIAS =====

async function adicionarAlergia() {
    if (pacienteAtualId === null) return;

    const nome_alergia = document.getElementById('nomeAlergia').value.trim();
    const nivel_alergia = document.getElementById('nivelAlergia').value;
    const descricao = document.getElementById('reagaoAlergia').value.trim();

    if (!nome_alergia) {
        alert('Digite o nome da alergia!');
        return;
    }

    try {
        await api.alergias.adicionar(pacienteAtualId, {
            nome_alergia,
            nivel_alergia,
            descricao
        });

        document.getElementById('nomeAlergia').value = '';
        document.getElementById('nivelAlergia').value = 'leve';
        document.getElementById('reagaoAlergia').value = '';

        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderAlergias(pacienteAtualId, ficha.alergias);
        mostrarNotificacao('✅ Alergia adicionada!');
    } catch (error) {
        if (error.message.includes('404') || error.message.includes('Cannot POST')) {
            const paciente = pacientes.find(p => p.id === pacienteAtualId);
            if (paciente) {
                paciente.ficha = paciente.ficha || {};
                paciente.ficha.alergias = paciente.ficha.alergias || [];
                const novaAlergia = {
                    id: Date.now(),
                    nome_alergia,
                    nivel_alergia,
                    descricao
                };
                paciente.ficha.alergias.push(novaAlergia);
                await renderAlergias(pacienteAtualId, paciente.ficha.alergias);
                mostrarNotificacao('✅ Alergia adicionada localmente. Reinicie o servidor para persistir no backend.');
                document.getElementById('nomeAlergia').value = '';
                document.getElementById('nivelAlergia').value = 'leve';
                document.getElementById('reagaoAlergia').value = '';
                return;
            }
        }
        alert('Erro: ' + error.message);
    }
}

async function renderAlergias(pacienteId, alergias = []) {
    const listaAlergias = document.getElementById('listaAlergias');
    if (!listaAlergias) return;

    if (alergias.length === 0) {
        listaAlergias.innerHTML = '<p class="empty-message">Nenhuma alergia registrada</p>';
        return;
    }

    listaAlergias.innerHTML = alergias.map(alergia => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">🔴 ${alergia.nome_alergia}</span>
                <button type="button" class="item-delete" onclick="deletarAlergia(${alergia.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Nível:</strong> ${alergia.nivel_alergia || 'Não especificado'}</p>
                <p><strong>Descrição:</strong> ${alergia.descricao || 'Sem descrição'}</p>
            </div>
        </div>
    `).join('');
}

async function deletarAlergia(alergiId) {
    if (!confirm('Remover esta alergia?')) return;

    try {
        await api.alergias.deletar(alergiId);
        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderAlergias(pacienteAtualId, ficha.alergias);
        mostrarNotificacao('✅ Alergia removida!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== MEDICAMENTOS =====

async function adicionarMedicamento() {
    if (pacienteAtualId === null) return;

    const nome_medicamento = document.getElementById('nomeMedicamento').value.trim();
    const dosagem = document.getElementById('doseMedicamento').value.trim();
    const frequencia = document.getElementById('frequenciaMedicamento').value;
    const motivo = document.getElementById('motivoMedicamento').value.trim();

    if (!nome_medicamento) {
        alert('Nome do medicamento é obrigatório!');
        return;
    }

    try {
        await api.medicamentos.adicionar(pacienteAtualId, {
            nome_medicamento,
            dosagem,
            frequencia,
            motivo
        });

        document.getElementById('nomeMedicamento').value = '';
        document.getElementById('doseMedicamento').value = '';
        document.getElementById('frequenciaMedicamento').value = '';
        document.getElementById('motivoMedicamento').value = '';

        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderMedicamentos(pacienteAtualId, ficha.medicamentos);
        mostrarNotificacao('✅ Medicamento adicionado!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

async function renderMedicamentos(pacienteId, medicamentos = []) {
    const listaMedicamentos = document.getElementById('listaMedicamentos');
    if (!listaMedicamentos) return;

    if (medicamentos.length === 0) {
        listaMedicamentos.innerHTML = '<p class="empty-message">Nenhum medicamento registrado</p>';
        return;
    }

    listaMedicamentos.innerHTML = medicamentos.map(med => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">💊 ${med.nome_medicamento}</span>
                <button type="button" class="item-delete" onclick="deletarMedicamento(${med.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Dosagem:</strong> ${med.dosagem || 'Não especificada'}</p>
                <p><strong>Frequência:</strong> ${med.frequencia || 'Não especificada'}</p>
                <p><strong>Motivo:</strong> ${med.motivo || 'Não informado'}</p>
            </div>
        </div>
    `).join('');
}

async function deletarMedicamento(medId) {
    if (!confirm('Remover este medicamento?')) return;

    try {
        await api.medicamentos.deletar(medId);
        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderMedicamentos(pacienteAtualId, ficha.medicamentos);
        mostrarNotificacao('✅ Medicamento removido!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== VACINAS =====

async function adicionarVacina(pacienteId) {
    const nomeVacina = document.getElementById('nomeVacina').value.trim();
    const dataVacina = document.getElementById('dataVacina').value;
    const doseVacina = document.getElementById('doseVacina').value.trim();
    const localVacina = document.getElementById('localVacina').value.trim();

    if (!nomeVacina || !dataVacina || !doseVacina) {
        alert('Preencha todos os campos obrigatórios!');
        return;
    }

    try {
        await api.vacinas.adicionar(pacienteId, {
            nome_vacina: nomeVacina,
            data_vacina: dataVacina,
            dose: doseVacina,
            local_vacina: localVacina
        });

        document.getElementById('nomeVacina').value = '';
        document.getElementById('dataVacina').value = '';
        document.getElementById('doseVacina').value = '';
        document.getElementById('localVacina').value = '';

        const ficha = await api.ficha.obter(pacienteId);
        await renderVacinas(pacienteId, ficha.vacinas);
        mostrarNotificacao('✅ Vacina adicionada!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

async function renderVacinas(pacienteId, vacinas = []) {
    const listaVacinas = document.getElementById('listaVacinas');
    if (!listaVacinas) return;

    if (vacinas.length === 0) {
        listaVacinas.innerHTML = '<p class="empty-message">Nenhuma vacina registrada</p>';
        return;
    }

    listaVacinas.innerHTML = vacinas.map(vacina => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">💉 ${vacina.nome_vacina}</span>
                <button type="button" class="item-delete" onclick="deletarVacina(${vacina.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Data:</strong> ${formatarData(vacina.data_vacina)}</p>
                <p><strong>Dose:</strong> ${vacina.dose}</p>
                <p><strong>Local:</strong> ${vacina.local_vacina}</p>
            </div>
        </div>
    `).join('');
}

async function deletarVacina(vacinaId) {
    if (!confirm('Remover esta vacina?')) return;

    try {
        await api.vacinas.deletar(vacinaId);
        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderVacinas(pacienteAtualId, ficha.vacinas);
        mostrarNotificacao('✅ Vacina removida!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== CIRURGIAS =====

async function adicionarCirurgia(pacienteId) {
    const nomeCirurgia = document.getElementById('nomeCirurgia').value.trim();
    const complicacoes = document.getElementById('complicacoesCirurgia').value.trim();

    if (!nomeCirurgia) {
        alert('Nome da cirurgia é obrigatório!');
        return;
    }

    try {
        await api.cirurgias.adicionar(pacienteId, {
            nome_cirurgia: nomeCirurgia,
            data_cirurgia: null,
            cirurgiao: '',
            hospital: '',
            complicacoes
        });

        document.getElementById('nomeCirurgia').value = '';
        document.getElementById('complicacoesCirurgia').value = '';

        const ficha = await api.ficha.obter(pacienteId);
        await renderCirurgias(pacienteId, ficha.cirurgias);
        mostrarNotificacao('✅ Cirurgia adicionada!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

async function renderCirurgias(pacienteId, cirurgias = []) {
    const listaCirurgias = document.getElementById('listaCirurgias');
    if (!listaCirurgias) return;

    if (cirurgias.length === 0) {
        listaCirurgias.innerHTML = '<p class="empty-message">Nenhuma cirurgia registrada</p>';
        return;
    }

    listaCirurgias.innerHTML = cirurgias.map(cirurgia => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">🏥 ${cirurgia.nome_cirurgia}</span>
                <button type="button" class="item-delete" onclick="deletarCirurgia(${cirurgia.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Data:</strong> ${formatarData(cirurgia.data_cirurgia)}</p>
                <p><strong>Cirurgião:</strong> ${cirurgia.cirurgiao || 'Não informado'}</p>
                <p><strong>Hospital:</strong> ${cirurgia.hospital || 'Não informado'}</p>
                <p><strong>Complicações:</strong> ${cirurgia.complicacoes || 'Nenhuma'}</p>
            </div>
        </div>
    `).join('');
}

async function deletarCirurgia(cirurgiaId) {
    if (!confirm('Remover esta cirurgia?')) return;

    try {
        await api.cirurgias.deletar(cirurgiaId);
        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderCirurgias(pacienteAtualId, ficha.cirurgias);
        mostrarNotificacao('✅ Cirurgia removida!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== HÁBITOS =====

async function salvarHabitos(pacienteId) {
    if (!pacienteId && pacienteAtualId === null) {
        alert('Selecione um paciente antes de salvar os hábitos.');
        return;
    }

    const atualId = pacienteId || pacienteAtualId;
    const status_fumo = document.getElementById('statusFumo').value;
    const cigarros_por_dia = document.getElementById('cigarrosPorDia').value || '0';
    const bebida_alcoolica = document.getElementById('bebidaAlcoolica').value;
    const exercicio = document.getElementById('exercicio').value;
    const dieta_especial = document.getElementById('dietaEspecial').value;
    const outros_habitos = document.getElementById('outrosHabitos').value.trim();

    try {
        await api.habitos.atualizar(atualId, {
            status_fumo,
            cigarros_por_dia: parseInt(cigarros_por_dia),
            bebida_alcoolica,
            exercicio,
            dieta_especial,
            outros_habitos
        });

        mostrarNotificacao('✅ Hábitos salvos com sucesso!');
    } catch (error) {
        alert('Erro ao salvar: ' + error.message);
    }
}

// ===== HISTÓRICO DE CONSULTAS =====

async function adicionarHistoricoConsulta() {
    if (pacienteAtualId === null) return;

    const data_consulta = document.getElementById('dataAtendimento').value;
    const medicoInput = document.getElementById('medico');
    const medico = medicoInput ? medicoInput.value.trim() : '';
    const queixa = document.getElementById('queixa').value.trim();
    const diagnostico = document.getElementById('diagnostico').value.trim();
    const tratamento = document.getElementById('tratamento').value.trim();
    const observacoes = document.getElementById('observacoes').value.trim();

    if (!data_consulta || !diagnostico) {
        alert('Data e Diagnóstico são obrigatórios!');
        return;
    }

    try {
        await api.historico.adicionar(pacienteAtualId, {
            data_consulta,
            medico,
            queixa,
            diagnostico,
            tratamento,
            observacoes
        });

        document.getElementById('dataAtendimento').value = '';
        if (medicoInput) medicoInput.value = '';
        document.getElementById('queixa').value = '';
        document.getElementById('diagnostico').value = '';
        document.getElementById('tratamento').value = '';
        document.getElementById('observacoes').value = '';

        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderHistorico(pacienteAtualId, ficha.historico);
        mostrarNotificacao('✅ Consulta adicionada ao histórico!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

async function renderHistorico(pacienteId, historico = []) {
    const listaHistorico = document.getElementById('listaHistorico');
    if (!listaHistorico) return;

    historico = historico.reverse ? historico.reverse() : historico;

    if (historico.length === 0) {
        listaHistorico.innerHTML = '<p class="empty-message">Nenhuma consulta registrada</p>';
        return;
    }

    listaHistorico.innerHTML = historico.map(consulta => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">📅 ${formatarData(consulta.data_consulta)}${consulta.medico ? ` - Dr(a). ${consulta.medico}` : ''}</span>
                <button type="button" class="item-delete" onclick="deletarHistorico(${consulta.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Queixa:</strong> ${consulta.queixa || 'Não informada'}</p>
                <p><strong>Diagnóstico:</strong> ${consulta.diagnostico}</p>
                <p><strong>Tratamento:</strong> ${consulta.tratamento || 'Não prescrito'}</p>
                <p><strong>Observações:</strong> ${consulta.observacoes || 'Nenhuma'}</p>
            </div>
        </div>
    `).join('');
}

async function deletarHistorico(consultaId) {
    if (!confirm('Remover esta consulta do histórico?')) return;

    try {
        await api.historico.deletar(consultaId);
        const ficha = await api.ficha.obter(pacienteAtualId);
        await renderHistorico(pacienteAtualId, ficha.historico);
        mostrarNotificacao('✅ Consulta removida!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== RESUMO DA FICHA =====

function calcularIMC(altura, peso) {
    if (!altura || !peso || altura <= 0 || peso <= 0) return null;
    const alturaMetros = altura / 100;
    const imc = peso / (alturaMetros * alturaMetros);
    return imc.toFixed(1);
}

function atualizarResumo(ficha) {
    // Atualizar Altura
    const resumoAltura = document.getElementById('resumoAltura');
    if (resumoAltura) {
        resumoAltura.textContent = ficha.ficha?.altura ? `${(ficha.ficha.altura / 100).toFixed(2)} m` : '—';
    }

    // Atualizar Peso
    const resumoPeso = document.getElementById('resumoPeso');
    if (resumoPeso) {
        resumoPeso.textContent = ficha.ficha?.peso ? `${ficha.ficha.peso} kg` : '—';
    }

    // Atualizar IMC
    const resumoIMC = document.getElementById('resumoIMC');
    if (resumoIMC) {
        const imc = calcularIMC(ficha.ficha?.altura, ficha.ficha?.peso);
        resumoIMC.textContent = imc ? imc : '—';
    }

    // Atualizar Tipo Sanguíneo
    const resumoSangue = document.getElementById('resumoSangue');
    if (resumoSangue) {
        resumoSangue.textContent = ficha.ficha?.tipo_sanguineo || '—';
    }

    // Atualizar Doenças
    const resumoDoencas = document.getElementById('resumoDoencas');
    if (resumoDoencas) {
        const doencas = ficha.ficha?.doencas_clinicas || '';
        if (!doencas) {
            resumoDoencas.innerHTML = '<span class="resumo-list-item empty-message">Nenhuma doença registrada</span>';
        } else {
            resumoDoencas.innerHTML = doencas.split(',').map(d => 
                `<span class="resumo-list-item">• ${d.trim()}</span>`
            ).join('');
        }
    }

    // Atualizar Alertas
    const resumoAlertas = document.getElementById('resumoAlertas');
    if (resumoAlertas) {
        const alertas = [];

        if (ficha.alergias?.length > 0) {
            alertas.push('⚠️ Paciente com alergias conhecidas');
        }

        const imc = calcularIMC(ficha.ficha?.altura, ficha.ficha?.peso);
        if (imc && imc > 30) {
            alertas.push('⚖️ IMC acima de 30 (Obeso)');
        }

        if (ficha.medicamentos?.length > 0) {
            alertas.push('💊 Em uso de medicamentos contínuos');
        }

        if (alertas.length === 0) {
            resumoAlertas.innerHTML = '<span class="resumo-list-item empty-message">Nenhum alerta importante</span>';
        } else {
            resumoAlertas.innerHTML = alertas.map(alerta => 
                `<span class="resumo-list-item">${alerta}</span>`
            ).join('');
        }
    }
}

// ===== AGENDAMENTOS =====

async function adicionarAgendamento(e) {
    e.preventDefault();

    const paciente_id = document.getElementById('pacienteAgendamento').value;
    const data_agendamento = document.getElementById('dataConsulta').value;
    const hora_agendamento = document.getElementById('horaConsulta').value;
    const tipo_agendamento = document.getElementById('tipoConsulta').value;
    const descricao = document.getElementById('descricaoAgendamento').value;

    if (!paciente_id || !data_agendamento || !hora_agendamento) {
        alert('Preencha os campos obrigatórios!');
        return;
    }

    try {
        await api.agendamentos.criar({
            paciente_id: parseInt(paciente_id),
            data_agendamento,
            hora: hora_agendamento,
            tipo_agendamento,
            observacoes: descricao
        });

        document.getElementById('formAgendamento').reset();
        await carregarDados();
        mostrarNotificacao('✅ Agendamento criado com sucesso!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

function renderAgendamentos() {
    const lista = document.getElementById('listaAgendamentos');

    if (agendamentos.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum agendamento registrado.</p>';
        return;
    }

    const agendamentosOrdenados = [...agendamentos].sort((a, b) => 
        new Date(a.data_agendamento) - new Date(b.data_agendamento)
    );

    lista.innerHTML = agendamentosOrdenados.map(agendamento => {
        const paciente = pacientes.find(p => p.id === agendamento.paciente_id);
        const data = new Date(`${agendamento.data_agendamento}T${agendamento.hora}`);
        const ehProximo = data > new Date();

        return `
            <div class="card ${!ehProximo ? 'past' : ''}">
                <div class="card-header">
                    <span class="card-title">📅 ${agendamento.tipo_agendamento || 'Agendamento'}</span>
                    <span class="card-badge ${ehProximo ? 'badge-geral' : 'badge-retorno'}">
                        ${ehProximo ? 'Pendente' : 'Realizado'}
                    </span>
                </div>
                <ul class="card-info">
                    <li><strong>Paciente:</strong> ${paciente?.nome || 'Desconhecido'}</li>
                    <li><strong>Data:</strong> ${formatarData(agendamento.data_agendamento)}</li>
                    <li><strong>Hora:</strong> ${agendamento.hora || 'Não informado'}</li>
                    <li><strong>Descrição:</strong> ${agendamento.observacoes || 'Sem detalhes'}</li>
                </ul>
                <button class="btn-danger" onclick="cancelarAgendamento(${agendamento.id})">❌ Cancelar</button>
            </div>
        `;
    }).join('');
}

function filtrarAgendamentos(filtro) {
    const lista = document.getElementById('listaAgendamentos');
    const agora = new Date();

    let filtrados = agendamentos;

    if (filtro === 'proxima-semana') {
        const seteDias = new Date();
        seteDias.setDate(seteDias.getDate() + 7);
        filtrados = agendamentos.filter(a => {
            const dataHora = new Date(`${a.data_agendamento}T${a.hora}`);
            return dataHora > agora && dataHora <= seteDias;
        });
    } else if (filtro === 'proxima-mes') {
        const trintaDias = new Date();
        trintaDias.setDate(trintaDias.getDate() + 30);
        filtrados = agendamentos.filter(a => {
            const dataHora = new Date(`${a.data_agendamento}T${a.hora}`);
            return dataHora > agora && dataHora <= trintaDias;
        });
    }

    if (filtrados.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum agendamento nesta categoria.</p>';
        return;
    }

    lista.innerHTML = filtrados.map(agendamento => {
        const paciente = pacientes.find(p => p.id === agendamento.paciente_id);
        return `
            <div class="card">
                <div class="card-header">
                    <span class="card-title">📅 ${agendamento.tipo_agendamento || 'Agendamento'}</span>
                </div>
                <ul class="card-info">
                    <li><strong>Paciente:</strong> ${paciente?.nome || 'Desconhecido'}</li>
                    <li><strong>Data:</strong> ${formatarData(agendamento.data_agendamento)}</li>
                    <li><strong>Hora:</strong> ${agendamento.hora || 'Não informado'}</li>
                </ul>
                <button class="btn-danger" onclick="cancelarAgendamento(${agendamento.id})">❌ Cancelar</button>
            </div>
        `;
    }).join('');
}

async function cancelarAgendamento(agendamentoId) {
    if (!confirm('Cancelar este agendamento?')) return;

    try {
        await api.agendamentos.deletar(agendamentoId);
        await carregarDados();
        mostrarNotificacao('✅ Agendamento cancelado!');
    } catch (error) {
        alert('Erro: ' + error.message);
    }
}

// ===== LEMBRETES =====

async function testarLembrete() {
    const paciente_id = document.getElementById('pacienteLembrete').value;
    const canais = [];
    if (document.getElementById('lembreteWhatsapp')?.checked) canais.push('whatsapp');
    if (document.getElementById('lembreteSMS')?.checked) canais.push('sms');
    if (document.getElementById('lembreteEmail')?.checked) canais.push('email');

    if (!paciente_id) {
        alert('Selecione um paciente!');
        return;
    }

    if (canais.length === 0) {
        alert('Selecione ao menos um canal de envio (WhatsApp, SMS ou E-mail).');
        return;
    }

    const paciente = pacientes.find(p => p.id === parseInt(paciente_id));

    try {
        const enviarTeste = typeof api?.lembretes?.enviarTeste === 'function'
            ? api.lembretes.enviarTeste
            : (dados) => apiCall('/lembretes/teste', 'POST', dados);

        const resposta = await enviarTeste({
            paciente_id: parseInt(paciente_id),
            canais,
            mensagem: `Lembrete de teste para ${paciente?.nome || 'Paciente'}`
        });

        if (Array.isArray(resposta?.lembretes)) {
            lembretes = [...resposta.lembretes, ...lembretes];
        }

        renderLembretes();
        atualizarEstatisticas();
        mostrarNotificacao(`✅ Lembrete enviado para ${paciente?.nome || 'paciente'} (${canais.join(', ')})`, 'success');
    } catch (error) {
        alert(`Erro ao enviar lembrete: ${error.message}`);
    }
}

function renderLembretes() {
    const tabela = document.getElementById('tabelaLembretes');
    if (!tabela) return;

    if (lembretes.length === 0) {
        tabela.innerHTML = '<tr class="empty-state"><td colspan="5">Nenhum lembrete enviado ainda.</td></tr>';
        return;
    }

    tabela.innerHTML = [...lembretes].reverse().map(lembrete => {
        const paciente = pacientes.find(p => p.id === lembrete.paciente_id);
        const consulta = lembrete.data_lembrete
            ? `${formatarData(lembrete.data_lembrete)}`
            : 'Teste manual';

        const tipo = (lembrete.metodo_envio || lembrete.tipo || 'email').toUpperCase();
        const enviadoEm = lembrete.created_at ? new Date(lembrete.created_at).toLocaleString('pt-BR') : '-';
        const status = lembrete.status || 'enviado';

        return `
            <tr>
                <td>${paciente?.nome || 'Desconhecido'}</td>
                <td>${consulta}</td>
                <td>${tipo}</td>
                <td>${enviadoEm}</td>
                <td>${status}</td>
            </tr>
        `;
    }).join('');
}

// ===== UTILITÁRIOS =====

function formatarCPF(cpf) {
    if (!cpf) return '';
    cpf = cpf.replace(/\D/g, '');
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function formatarData(data) {
    if (!data) return '';
    return new Date(data).toLocaleDateString('pt-BR');
}

function formatarDataNascimento(data) {
    if (!data) return '';

    const isoDate = String(data).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
        const [ano, mes, dia] = isoDate.split('-');
        return `${dia}/${mes}/${ano}`;
    }

    return formatarData(data);
}

function fecharModal(e) {
    if (e) e.target.closest('.modal').classList.remove('active');
}

function atualizarEstatisticas() {
    const totalPacientes = document.getElementById('totalPacientes');
    const totalAgendamentos = document.getElementById('totalAgendamentos');
    const totalLembretes = document.getElementById('totalLembretes');

    if (totalPacientes) totalPacientes.textContent = pacientes.length;
    if (totalAgendamentos) totalAgendamentos.textContent = agendamentos.length;
    if (totalLembretes) totalLembretes.textContent = lembretes.length;
}

function mostrarNotificacao(mensagem, tipo = 'success') {
    const authLocked = document.body.classList.contains('auth-locked');
    const notif = authLocked
        ? document.getElementById('authNotificacao') || document.getElementById('notificacao')
        : document.getElementById('notificacao') || document.getElementById('authNotificacao');

    if (notif) {
        notif.textContent = mensagem;
        notif.className = `notificacao ${tipo}`;
        notif.style.display = 'block';
        setTimeout(() => notif.style.display = 'none', 3000);
    } else {
        console.log(mensagem);
    }
}

// ===== DOCUMENTOS: ATESTADOS =====

async function salvarAtestado() {
    const paciente_id = document.getElementById('pacienteAtestado').value;
    const dataAtestado = document.getElementById('dataAtestado').value;
    const diasAfastamento = document.getElementById('diasAfastamento').value;
    const motivo = document.getElementById('motivoAtestado').value;
    const descricao = document.getElementById('descricaoAtestado').value;

    if (!paciente_id || !dataAtestado || !diasAfastamento || !motivo) {
        mostrarNotificacao('❌ Preencha os campos obrigatórios!', 'error');
        return;
    }

    try {
        const paciente = pacientes.find(p => p.id === parseInt(paciente_id));
        const atestado = {
            id: Date.now(),
            paciente_id: parseInt(paciente_id),
            paciente_nome: paciente?.nome || '',
            data_atestado: dataAtestado,
            dias_afastamento: parseInt(diasAfastamento),
            motivo,
            descricao,
            created_at: new Date().toISOString()
        };

        // Salvar no localStorage (dados locais)
        let atestados = JSON.parse(localStorage.getItem('atestados') || '[]');
        atestados.push(atestado);
        localStorage.setItem('atestados', JSON.stringify(atestados));

        document.getElementById('formAtestado').reset();
        await renderizarAtestados();
        mostrarNotificacao('✅ Atestado gerado com sucesso!', 'success');
    } catch (error) {
        mostrarNotificacao('❌ Erro ao gerar atestado: ' + error.message, 'error');
    }
}

async function renderizarAtestados() {
    const lista = document.getElementById('listaAtestados');
    const atestados = JSON.parse(localStorage.getItem('atestados') || '[]');

    if (atestados.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum atestado gerado ainda.</p>';
        return;
    }

    lista.innerHTML = atestados.map(atestado => `
        <div class="card">
            <div class="card-header">
                <span class="card-title">📜 Atestado - ${atestado.paciente_nome}</span>
                <button class="btn-danger btn-small" onclick="deletarAtestado(${atestado.id})">🗑️</button>
            </div>
            <ul class="card-info">
                <li><strong>Motivo:</strong> ${atestado.motivo}</li>
                <li><strong>Período:</strong> ${formatarData(atestado.data_atestado)} (${atestado.dias_afastamento} dias)</li>
                <li><strong>Data de Emissão:</strong> ${new Date(atestado.created_at).toLocaleDateString('pt-BR')}</li>
                ${atestado.descricao ? `<li><strong>Observações:</strong> ${atestado.descricao}</li>` : ''}
            </ul>
        </div>
    `).join('');
}

function deletarAtestado(atestadoId) {
    if (!confirm('Deletar este atestado?')) return;

    let atestados = JSON.parse(localStorage.getItem('atestados') || '[]');
    atestados = atestados.filter(a => a.id !== atestadoId);
    localStorage.setItem('atestados', JSON.stringify(atestados));
    renderizarAtestados();
    mostrarNotificacao('✅ Atestado deletado!', 'success');
}

// ===== DOCUMENTOS: CONTRATOS =====

async function salvarContrato() {
    const paciente_id = document.getElementById('pacienteContrato').value;
    const tipo = document.getElementById('tipoContrato').value;
    const dataAssinado = document.getElementById('dataContratoAssinado').value;
    const status = document.getElementById('statusContrato').value;
    const descricao = document.getElementById('descricaoContrato').value;

    if (!paciente_id || !tipo || !dataAssinado || !status) {
        mostrarNotificacao('❌ Preencha os campos obrigatórios!', 'error');
        return;
    }

    try {
        const paciente = pacientes.find(p => p.id === parseInt(paciente_id));
        const contrato = {
            id: Date.now(),
            paciente_id: parseInt(paciente_id),
            paciente_nome: paciente?.nome || '',
            tipo,
            data_assinado: dataAssinado,
            status,
            descricao,
            created_at: new Date().toISOString()
        };

        // Salvar no localStorage
        let contratos = JSON.parse(localStorage.getItem('contratos') || '[]');
        contratos.push(contrato);
        localStorage.setItem('contratos', JSON.stringify(contratos));

        document.getElementById('formContrato').reset();
        await renderizarContratos();
        mostrarNotificacao('✅ Contrato registrado com sucesso!', 'success');
    } catch (error) {
        mostrarNotificacao('❌ Erro ao registrar contrato: ' + error.message, 'error');
    }
}

async function renderizarContratos() {
    const lista = document.getElementById('listaContratos');
    const contratos = JSON.parse(localStorage.getItem('contratos') || '[]');

    if (contratos.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum contrato registrado ainda.</p>';
        return;
    }

    const tiposContrato = {
        'consentimento': 'Termo de Consentimento',
        'prestacao-servico': 'Prestação de Serviço',
        'confidencialidade': 'Confidencialidade',
        'outro': 'Outro'
    };

    const statusContrato = {
        'assinado': '✅ Assinado',
        'pendente': '⏳ Pendente',
        'expirado': '❌ Expirado'
    };

    lista.innerHTML = contratos.map(contrato => `
        <div class="card">
            <div class="card-header">
                <span class="card-title">📋 ${tiposContrato[contrato.tipo] || contrato.tipo} - ${contrato.paciente_nome}</span>
                <button class="btn-danger btn-small" onclick="deletarContrato(${contrato.id})">🗑️</button>
            </div>
            <ul class="card-info">
                <li><strong>Tipo:</strong> ${tiposContrato[contrato.tipo] || contrato.tipo}</li>
                <li><strong>Status:</strong> ${statusContrato[contrato.status] || contrato.status}</li>
                <li><strong>Data de Assinatura:</strong> ${formatarData(contrato.data_assinado)}</li>
                ${contrato.descricao ? `<li><strong>Observações:</strong> ${contrato.descricao}</li>` : ''}
            </ul>
        </div>
    `).join('');
}

function deletarContrato(contratoId) {
    if (!confirm('Deletar este contrato?')) return;

    let contratos = JSON.parse(localStorage.getItem('contratos') || '[]');
    contratos = contratos.filter(c => c.id !== contratoId);
    localStorage.setItem('contratos', JSON.stringify(contratos));
    renderizarContratos();
    mostrarNotificacao('✅ Contrato deletado!', 'success');
}

// ===== DOCUMENTOS: RELATÓRIO DE COMPARECIMENTO =====

async function gerarRelatorio() {
    const meses = document.getElementById('filtroDataRelatorio').value;
    const paciente_id = document.getElementById('filtroPacienteRelatorio').value;

    if (!meses) {
        mostrarNotificacao('❌ Selecione um período!', 'error');
        return;
    }

    const [ano, mes] = meses.split('-').map(Number);
    const filtrados = agendamentos.filter(agendamento => {
        const [a, m] = agendamento.data_agendamento.split('-').map(Number);
        const mesMatch = a === ano && m === mes;
        const pacienteMatch = !paciente_id || agendamento.paciente_id === parseInt(paciente_id);
        return mesMatch && pacienteMatch;
    });

    const tabela = document.querySelector('#tabelaRelatorioComparecimento tbody');
    
    if (filtrados.length === 0) {
        tabela.innerHTML = '<tr class="empty-state"><td colspan="5">Nenhum agendamento neste período.</td></tr>';
        return;
    }

    tabela.innerHTML = filtrados.map(agendamento => {
        const paciente = pacientes.find(p => p.id === agendamento.paciente_id);
        const statusComparecimento = localStorage.getItem(`comparecimento_${agendamento.id}`) || 'pendente';
        
        const statusDisplay = {
            'compareceu': '✅ Compareceu',
            'nao-compareceu': '❌ Não Compareceu',
            'pendente': '⏳ Pendente'
        };

        return `
            <tr>
                <td>${formatarData(agendamento.data_agendamento)}</td>
                <td>${paciente?.nome || 'Desconhecido'}</td>
                <td>${agendamento.hora}</td>
                <td>
                    <select onchange="atualizarStatusComparecimento(${agendamento.id}, this.value)" class="select-status">
                        <option value="pendente" ${statusComparecimento === 'pendente' ? 'selected' : ''}>Pendente</option>
                        <option value="compareceu" ${statusComparecimento === 'compareceu' ? 'selected' : ''}>Compareceu</option>
                        <option value="nao-compareceu" ${statusComparecimento === 'nao-compareceu' ? 'selected' : ''}>Não Compareceu</option>
                    </select>
                </td>
                <td>
                    <input type="text" placeholder="Observações..." class="obs-input" id="obs_${agendamento.id}" 
                           value="${localStorage.getItem(`obs_${agendamento.id}`) || ''}"
                           onchange="atualizarObservacoes(${agendamento.id}, this.value)">
                </td>
            </tr>
        `;
    }).join('');
}

function atualizarStatusComparecimento(agendamentoId, status) {
    localStorage.setItem(`comparecimento_${agendamentoId}`, status);
    mostrarNotificacao('✅ Status atualizado!', 'success');
}

function atualizarObservacoes(agendamentoId, observacao) {
    localStorage.setItem(`obs_${agendamentoId}`, observacao);
    mostrarNotificacao('✅ Observação salva!', 'success');
}
