# 📱 Guia de Integração Frontend com API

Este documento explica como atualizar o frontend (HTML/CSS/JS) para usar a API Node.js em vez do localStorage.

## 🏗️ Arquitetura Atual

### Antes (localStorage)
```
Frontend (HTML/CSS/JS) → [localStorage no navegador]
```

### Depois (com API)
```
Frontend (HTML/CSS/JS) → API Node.js (porta 3001) → MySQL
                      ↑                        ↓
                 Requisições HTTP    Dados persistentes
```

## 🔄 Mudanças Necessárias

### 1. Criar arquivo de configuração da API

Arquivo: `api-config.js` (na pasta raiz, junto com app.js)

```javascript
// Configuração da API
const API_URL = 'http://localhost:3001/api';

// Funções auxiliares para chamadas HTTP
async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    if (data) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, options);
        if (!response.ok) {
            throw new Error(`Erro ${response.status}: ${response.statusText}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Erro na requisição:', error);
        throw error;
    }
}

// Funções específicas para cada recurso
const api = {
    // PACIENTES
    pacientes: {
        listarTodos: () => apiCall('/pacientes'),
        obter: (id) => apiCall(`/pacientes/${id}`),
        criar: (dados) => apiCall('/pacientes', 'POST', dados),
        atualizar: (id, dados) => apiCall(`/pacientes/${id}`, 'PUT', dados),
        deletar: (id) => apiCall(`/pacientes/${id}`, 'DELETE')
    },

    // FICHA CLÍNICA
    ficha: {
        obter: (pacienteId) => apiCall(`/pacientes/${pacienteId}/ficha`),
        atualizar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/ficha`, 'PUT', dados)
    },

    // ALERGIAS
    alergias: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/alergias`, 'POST', dados),
        deletar: (alergiId) => apiCall(`/alergias/${alergiId}`, 'DELETE')
    },

    // MEDICAMENTOS
    medicamentos: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/medicamentos`, 'POST', dados),
        deletar: (medId) => apiCall(`/medicamentos/${medId}`, 'DELETE')
    },

    // VACINAS
    vacinas: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/vacinas`, 'POST', dados),
        deletar: (vacinaId) => apiCall(`/vacinas/${vacinaId}`, 'DELETE')
    },

    // CIRURGIAS
    cirurgias: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/cirurgias`, 'POST', dados),
        deletar: (cirurgiaId) => apiCall(`/cirurgias/${cirurgiaId}`, 'DELETE')
    },

    // HÁBITOS
    habitos: {
        atualizar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/habitos`, 'PUT', dados)
    },

    // HISTÓRICO DE CONSULTAS
    historico: {
        adicionar: (pacienteId, dados) => apiCall(`/pacientes/${pacienteId}/historico`, 'POST', dados),
        deletar: (consultaId) => apiCall(`/historico/${consultaId}`, 'DELETE')
    },

    // AGENDAMENTOS
    agendamentos: {
        listarTodos: () => apiCall('/agendamentos'),
        criar: (dados) => apiCall('/agendamentos', 'POST', dados),
        deletar: (id) => apiCall(`/agendamentos/${id}`, 'DELETE')
    },

    // LEMBRETES
    lembretes: {
        listarTodos: () => apiCall('/lembretes'),
        criar: (dados) => apiCall('/lembretes', 'POST', dados),
        deletar: (id) => apiCall(`/lembretes/${id}`, 'DELETE')
    }
};
```

### 2. Atualizar index.html

Adicione esta linha ANTES de `<script src="app.js"></script>`:

```html
<script src="api-config.js"></script>
```

### 3. Atualizar app.js

Substitua as funções para usar a API em vez de localStorage.

**Exemplo 1: Função adicionarPaciente**

**Antes (localStorage):**
```javascript
function adicionarPaciente(e) {
    e.preventDefault();
    const novoPaciente = { /* ... */ };
    pacientes.push(novoPaciente);
    salvarDados(); // localStorage
}
```

**Depois (API):**
```javascript
async function adicionarPaciente(e) {
    e.preventDefault();
    
    const novoPaciente = {
        nome: document.getElementById('nomePaciente').value,
        cpf: document.getElementById('cpfPaciente').value,
        telefone: document.getElementById('telefonePaciente').value,
        email: document.getElementById('emailPaciente').value,
        data_nascimento: document.getElementById('dataNascimento').value,
        telefone_emergencia: document.getElementById('telefoneEmergencia').value,
        notas: document.getElementById('descricaoPaciente').value
    };

    try {
        const resultado = await api.pacientes.criar(novoPaciente);
        document.getElementById('formPaciente').reset();
        
        // Recarregar lista
        await renderPacientes();
        mostrarNotificacao('✅ Paciente adicionado com sucesso!');
    } catch (error) {
        alert('Erro ao adicionar paciente: ' + error.message);
    }
}
```

**Exemplo 2: Função renderPacientes**

**Antes:**
```javascript
function renderPacientes() {
    const lista = document.getElementById('listaPacientes');
    // Usa array 'pacientes' global em memória
    lista.innerHTML = pacientes.map(/* ... */).join('');
}
```

**Depois:**
```javascript
async function renderPacientes() {
    const lista = document.getElementById('listaPacientes');
    
    try {
        const pacientes = await api.pacientes.listarTodos();
        
        if (pacientes.length === 0) {
            lista.innerHTML = '<p class="empty-state">Nenhum paciente registrado ainda.</p>';
            return;
        }
        
        lista.innerHTML = pacientes.map(paciente => `
            <div class="card" onclick="abrirModalPaciente(${paciente.id})">
                <!-- ... -->
            </div>
        `).join('');
    } catch (error) {
        console.error('Erro ao carregar pacientes:', error);
        lista.innerHTML = '<p class="error">Erro ao carregar pacientes</p>';
    }
}
```

## 📋 Checklist de Integração

### Funções a Atualizar

#### Pacientes
- [ ] `adicionarPaciente()` - usar `api.pacientes.criar()`
- [ ] `renderPacientes()` - usar `api.pacientes.listarTodos()`
- [ ] `filtrarPacientes()` - usar `api.pacientes.listarTodos()`
- [ ] `abrirModalPaciente()` - usar `api.pacientes.obter(id)`
- [ ] `abrirModalEditar()` - usar `api.pacientes.obter(id)`
- [ ] `salvarEdicaoPaciente()` - usar `api.pacientes.atualizar()`

#### Ficha Clínica
- [ ] `abrirModalFicha()` - usar `api.ficha.obter()`
- [ ] `salvarInfoClinica()` - usar `api.ficha.atualizar()` e `api.ficha.obter()`
- [ ] `adicionarAlergia()` - usar `api.alergias.adicionar()`
- [ ] `renderAlergias()` - usar `api.ficha.obter()`
- [ ] `deletarAlergia()` - usar `api.alergias.deletar()`
- [ ] `adicionarMedicamento()` - usar `api.medicamentos.adicionar()`
- [ ] `renderMedicamentos()` - usar `api.ficha.obter()`
- [ ] `deletarMedicamento()` - usar `api.medicamentos.deletar()`
- [ ] `adicionarVacina()` - usar `api.vacinas.adicionar()`
- [ ] `renderVacinas()` - usar `api.ficha.obter()`
- [ ] `deletarVacina()` - usar `api.vacinas.deletar()`
- [ ] `adicionarCirurgia()` - usar `api.cirurgias.adicionar()`
- [ ] `renderCirurgias()` - usar `api.ficha.obter()`
- [ ] `deletarCirurgia()` - usar `api.cirurgias.deletar()`
- [ ] `salvarHabitos()` - usar `api.habitos.atualizar()`
- [ ] `atualizarResumo()` - usar `api.ficha.obter()`
- [ ] `adicionarHistoricoConsulta()` - usar `api.historico.adicionar()`
- [ ] `renderHistorico()` - usar `api.ficha.obter()`
- [ ] `deletarHistorico()` - usar `api.historico.deletar()`

#### Agendamentos
- [ ] `adicionarAgendamento()` - usar `api.agendamentos.criar()`
- [ ] `renderAgendamentos()` - usar `api.agendamentos.listarTodos()`
- [ ] `cancelarAgendamento()` - usar `api.agendamentos.deletar()`

#### Lembretes
- [ ] `enviarLembrete()` - usar `api.lembretes.criar()`
- [ ] `renderLembretes()` - usar `api.lembretes.listarTodos()`

#### Inicialização
- [ ] Remover `migrarDados()` (já não necessário)
- [ ] Remover `salvarDados()` (já não necessário)
- [ ] Remover `carregarDados()` (já não necessário)

## 🔧 Padrão de Atualização

Todas as funções que modificam dados devem seguir este padrão:

```javascript
async function minhaFuncao() {
    try {
        // Validar dados
        if (/* validação */) {
            alert('Erro de validação');
            return;
        }

        // Chamar API
        const resultado = await api.recurso.acao(dados);

        // Recarregar dados relacionados
        await renderFuncaoRelacionada();

        // Mostrar feedback
        mostrarNotificacao('✅ Operação realizada com sucesso!');
    } catch (error) {
        console.error('Erro:', error);
        alert('Erro: ' + error.message);
    }
}
```

## 🧪 Testes

Após atualizar uma função:

1. Abra `http://localhost:8000` no navegador
2. Abra DevTools (F12)
3. Verifique a aba "Network" para ver requisições
4. Teste a funcionalidade
5. Verifique se os dados aparecem no MySQL

## 📊 Verificar Dados no MySQL

```powershell
# Verificar pacientes criados
mysql -u root -p -D clinica_db -e "SELECT id, nome, email FROM pacientes;"

# Verificar ficha clínica
mysql -u root -p -D clinica_db -e "SELECT * FROM ficha_clinica;"

# Verificar alergias
mysql -u root -p -D clinica_db -e "SELECT * FROM alergias;"
```

## ⚠️ Importante

- Mantenha o servidor rodando (`npm start` em outro terminal)
- O frontend deve acessar `http://localhost:8000`
- A API estará em `http://localhost:3001`
- CORS está configurado para aceitar requisições do frontend
