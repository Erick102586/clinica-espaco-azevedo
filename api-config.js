/**
 * Configuração da API REST
 * Comunica-se com o backend Node.js + Express
 *
 * LOCAL  (localhost / 127.0.0.1): usa http://localhost:3001/api
 * PRODUÇÃO (qualquer outro host)  : usa mesma origem/protocolo + /api
 *   ex.: https://espaco-azevedo.onrender.com/api
 */

const _apiHost     = (typeof window !== 'undefined' ? window.location.hostname : null) || 'localhost';
const _configUrl   = (typeof window !== 'undefined' && window.__MEUPROJETO_API_URL && window.__MEUPROJETO_API_URL.trim())
    ? window.__MEUPROJETO_API_URL.trim()
    : '';

const _isLocal = (_apiHost === 'localhost' || _apiHost === '127.0.0.1');
const _autoUrl = _isLocal
    ? `http://${_apiHost}:3001/api`
    : `${window.location.protocol}//${window.location.host}/api`;

const API_URL = _configUrl || _autoUrl;
const AUTH_TOKEN_KEY = 'espacoAzevedoAuthToken';

function obterTokenSalvo() {
    try {
        return localStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch (error) {
        return '';
    }
}

let authToken = obterTokenSalvo();

function salvarToken(token) {
    authToken = token || '';

    try {
        if (authToken) {
            localStorage.setItem(AUTH_TOKEN_KEY, authToken);
        } else {
            localStorage.removeItem(AUTH_TOKEN_KEY);
        }
    } catch (error) {
        console.warn('⚠️ Não foi possível persistir o token de autenticação.', error);
    }
}

/**
 * Função genérica para fazer chamadas HTTP à API
 * @param {string} endpoint - Caminho da API (/pacientes, /agendamentos, etc)
 * @param {string} method - Método HTTP (GET, POST, PUT, DELETE)
 * @param {object} data - Dados a enviar (opcional)
 * @returns {Promise} Resposta da API
 */
async function apiCall(endpoint, method = 'GET', data = null, config = {}) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    if (data) {
        options.body = JSON.stringify(data);
    }

    if (authToken && !config.skipAuth) {
        options.headers.Authorization = `Bearer ${authToken}`;
    }

    const url = `${API_URL}${endpoint}`;
    console.log(`📡 Requisição ${method}:`, url);
    console.log('📦 Dados:', data);

    try {
        console.log('⏳ Conectando a:', url);
        const response = await fetch(url, options);
        console.log('📬 Resposta recebida:', response.status, response.statusText);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const error = new Error(errorData.error || `Erro ${response.status}: ${response.statusText}`);
            error.status = response.status;

            if (response.status === 401 && !config.skipAuth) {
                error.code = 'AUTH_REQUIRED';
                salvarToken('');
                window.dispatchEvent(new CustomEvent('auth:unauthorized'));
            }

            throw error;
        }
        
        const data = await response.json();
        console.log('✅ Dados recebidos:', data);
        return data;
    } catch (error) {
        console.error('❌ Erro na requisição:', endpoint, error.message);
        console.error('❌ Stack:', error);
        throw error;
    }
}

/**
 * Objeto com todas as funções da API organizadas por recurso
 */
const api = {
    auth: {
        configurar: () => apiCall('/auth/config', 'GET', null, { skipAuth: true }),
        registrar: (dados) => apiCall('/auth/register', 'POST', dados, { skipAuth: true }),
        login: (dados) => apiCall('/auth/login', 'POST', dados, { skipAuth: true }),
        perfil: () => apiCall('/auth/me'),
        trocarSenha: (dados) => apiCall('/auth/change-password', 'POST', dados),
        salvarToken,
        limparToken: () => salvarToken(''),
        obterToken: () => authToken
    },

    // ===== PACIENTES =====
    pacientes: {
        listarTodos: () => apiCall('/pacientes'),
        obter: (id) => apiCall(`/pacientes/${id}`),
        criar: (dados) => apiCall('/pacientes', 'POST', dados),
        atualizar: (id, dados) => apiCall(`/pacientes/${id}`, 'PUT', dados),
        deletar: (id) => apiCall(`/pacientes/${id}`, 'DELETE')
    },

    // ===== FICHA CLÍNICA =====
    ficha: {
        obter: (pacienteId) => apiCall(`/pacientes/${pacienteId}/ficha`),
        atualizarInfo: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/ficha`, 'PUT', dados)
    },

    // ===== ALERGIAS =====
    alergias: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/alergias`, 'POST', dados),
        deletar: (alergiId) => apiCall(`/alergias/${alergiId}`, 'DELETE')
    },

    // ===== MEDICAMENTOS =====
    medicamentos: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/medicamentos`, 'POST', dados),
        deletar: (medId) => apiCall(`/medicamentos/${medId}`, 'DELETE')
    },

    // ===== VACINAS =====
    vacinas: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/vacinas`, 'POST', dados),
        deletar: (vacinaId) => apiCall(`/vacinas/${vacinaId}`, 'DELETE')
    },

    // ===== CIRURGIAS =====
    cirurgias: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/cirurgias`, 'POST', dados),
        deletar: (cirurgiaId) => apiCall(`/cirurgias/${cirurgiaId}`, 'DELETE')
    },

    // ===== HÁBITOS =====
    habitos: {
        atualizar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/habitos`, 'PUT', dados)
    },

    // ===== HISTÓRICO DE CONSULTAS =====
    historico: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/historico`, 'POST', dados),
        deletar: (consultaId) => apiCall(`/historico/${consultaId}`, 'DELETE')
    },

    // ===== AGENDAMENTOS =====
    agendamentos: {
        listarTodos: () => apiCall('/agendamentos'),
        criar: (dados) => apiCall('/agendamentos', 'POST', dados),
        deletar: (id) => apiCall(`/agendamentos/${id}`, 'DELETE')
    },

    // ===== LEMBRETES =====
    lembretes: {
        listarTodos: () => apiCall('/lembretes'),
        criar: (dados) => apiCall('/lembretes', 'POST', dados),
        deletar: (id) => apiCall(`/lembretes/${id}`, 'DELETE'),
        enviarTeste: (dados) => apiCall('/lembretes/teste', 'POST', dados)
    },

    // ===== VERIFICAÇÃO DE SAÚDE =====
    health: {
        verificar: () => apiCall('/health')
    }
};

console.log('✅ API Config carregado. Servidor: ' + API_URL);
