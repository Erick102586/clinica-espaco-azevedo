// ===== GERENCIAMENTO DE ESTADO =====
let pacientes = JSON.parse(localStorage.getItem('pacientes')) || [];
let agendamentos = JSON.parse(localStorage.getItem('agendamentos')) || [];
let lembretes = JSON.parse(localStorage.getItem('lembretes')) || [];

// Variável para armazenar paciente atual sendo visualizado
let pacienteAtualId = null;

// ===== MIGRAÇÃO DE DADOS =====
function migrarDados() {
    pacientes = pacientes.map(paciente => {
        if (!paciente.ficha) {
            paciente.ficha = {
                altura: null,
                peso: null,
                tipoSanguineo: null,
                doencasClinicas: '',
                condicoesCinicas: [],
                alergias: [],
                medicamentos: [],
                vacinas: [],
                cirurgias: [],
                habitos: {
                    statusFumo: 'nunca',
                    cigarrosPorDia: 0,
                    bebidaAlcoolica: 'nao',
                    exercicio: 'nao',
                    dietaEspecial: '',
                    outrosHabitos: ''
                },
                historico: []
            };
        } else {
            // Adicionar campos faltantes aos pacientes já migrados
            if (!paciente.ficha.condicoesCinicas) paciente.ficha.condicoesCinicas = [];
            if (!paciente.ficha.vacinas) paciente.ficha.vacinas = [];
            if (!paciente.ficha.cirurgias) paciente.ficha.cirurgias = [];
            if (!paciente.ficha.habitos) {
                paciente.ficha.habitos = {
                    statusFumo: 'nunca',
                    cigarrosPorDia: 0,
                    bebidaAlcoolica: 'nao',
                    exercicio: 'nao',
                    dietaEspecial: '',
                    outrosHabitos: ''
                };
            }
        }
        return paciente;
    });
    salvarDados();
}

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
    migrarDados();
    initEventListeners();
    renderPacientes();
    renderAgendamentos();
    renderLembretes();
    atualizarEstatisticas();
    preencherSelectPacientes();
    verificarLembretesProximos();
});

// ===== EVENT LISTENERS =====
function initEventListeners() {
    // ABAS
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => alterarAba(e.target.dataset.tab));
    });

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

    document.getElementById('btnSalvarInfo').addEventListener('click', salvarInfoClinica);
    document.getElementById('btnAdicionarAlergia').addEventListener('click', adicionarAlergia);
    document.getElementById('btnAdicionarMedicamento').addEventListener('click', adicionarMedicamento);
    document.getElementById('btnAdicionarHistorico').addEventListener('click', adicionarHistoricoConsulta);
    document.getElementById('btnAdicionarVacina').addEventListener('click', () => adicionarVacina(pacienteAtualId));
    document.getElementById('btnAdicionarCirurgia').addEventListener('click', () => adicionarCirurgia(pacienteAtualId));
    document.getElementById('btnSalvarHabitos').addEventListener('click', () => salvarHabitos(pacienteAtualId));

    // MODAIS
    document.querySelectorAll('.close').forEach(btn => {
        btn.addEventListener('click', fecharModal);
    });

    document.getElementById('btnCancelarEdicao').addEventListener('click', () => {
        document.getElementById('modalEditarPaciente').classList.remove('active');
        abrirModalPaciente(pacienteAtualId);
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
    document.querySelector(`[data-tab="${abaId}"]`).classList.add('active');
}

// ===== PACIENTES =====
function adicionarPaciente(e) {
    e.preventDefault();

    const novoPaciente = {
        id: Date.now(),
        nome: document.getElementById('nomePaciente').value,
        cpf: document.getElementById('cpfPaciente').value,
        telefone: document.getElementById('telefonePaciente').value,
        email: document.getElementById('emailPaciente').value,
        dataNascimento: document.getElementById('dataNascimento').value,
        telefoneEmergencia: document.getElementById('telefoneEmergencia').value,
        notas: document.getElementById('descricaoPaciente').value,
        dataCadastro: new Date().toLocaleDateString('pt-BR'),
        // FICHA CLÍNICA COMPLETA
        ficha: {
            altura: null,
            peso: null,
            tipoSanguineo: null,
            doencasClinicas: '',
            condicoesCinicas: [],
            alergias: [],
            medicamentos: [],
            vacinas: [],
            cirurgias: [],
            habitos: {
                statusFumo: 'nunca',
                cigarrosPorDia: 0,
                bebidaAlcoolica: 'nao',
                exercicio: 'nao',
                dietaEspecial: '',
                outrosHabitos: ''
            },
            historico: []
        }
    };

    // Validar CPF duplicado
    if (pacientes.some(p => p.cpf === novoPaciente.cpf)) {
        alert('⚠️ CPF já cadastrado!');
        return;
    }

    pacientes.push(novoPaciente);
    salvarDados();
    document.getElementById('formPaciente').reset();
    renderPacientes();
    preencherSelectPacientes();

    mostrarNotificacao('✅ Paciente adicionado com sucesso!');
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
                <li><strong>Cadastrado:</strong> ${paciente.dataCadastro}</li>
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

function abrirModalPaciente(pacienteId) {
    // Converter para número para garantir compatibilidade
    pacienteId = parseInt(pacienteId);
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    console.log('Buscando paciente com ID:', pacienteId);
    console.log('Pacientes disponíveis:', pacientes.map(p => ({ id: p.id, nome: p.nome })));
    console.log('Paciente encontrado:', paciente);
    
    if (!paciente) {
        console.error('Paciente não encontrado!');
        return;
    }

    pacienteAtualId = pacienteId;

    const modal = document.getElementById('modalPaciente');
    document.getElementById('modalPacienteNome').textContent = `👤 ${paciente.nome}`;

    const detalhes = `
        <dl class="detalhes">
            <dt>CPF:</dt><dd>${formatarCPF(paciente.cpf)}</dd>
            <dt>Telefone:</dt><dd>${paciente.telefone}</dd>
            <dt>Email:</dt><dd>${paciente.email}</dd>
            <dt>Data de Nascimento:</dt><dd>${paciente.dataNascimento || 'Não informado'}</dd>
            <dt>Telefone Emergência:</dt><dd>${paciente.telefoneEmergencia || 'Não informado'}</dd>
            <dt>Notas:</dt><dd>${paciente.notas || 'Nenhuma nota'}</dd>
        </dl>
    `;

    document.getElementById('modalPacienteDetalhes').innerHTML = detalhes;

    document.getElementById('btnVerFicha').onclick = () => {
        modal.classList.remove('active');
        abrirModalFicha(pacienteId);
    };

    document.getElementById('btnEditarPaciente').onclick = () => {
        abrirModalEditar(pacienteId);
    };

    document.getElementById('btnDeletarPaciente').onclick = () => {
        if (confirm(`Tem certeza que deseja deletar ${paciente.nome}?`)) {
            pacientes = pacientes.filter(p => p.id !== pacienteId);
            agendamentos = agendamentos.filter(a => a.pacienteId !== pacienteId);
            salvarDados();
            modal.classList.remove('active');
            renderPacientes();
            preencherSelectPacientes();
            mostrarNotificacao('🗑️ Paciente deletado com sucesso!');
        }
    };

    document.getElementById('btnAgendar').onclick = () => {
        modal.classList.remove('active');
        alterarAba('agendamentos');
        document.getElementById('pacienteAgendamento').value = pacienteId;
    };

    modal.classList.add('active');
}

// ===== EDITAR PACIENTE =====
function abrirModalEditar(pacienteId) {
    // Converter para número para garantir compatibilidade
    pacienteId = parseInt(pacienteId);
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    if (!paciente) {
        console.error('Paciente não encontrado para edição!', pacienteId);
        return;
    }

    pacienteAtualId = pacienteId;

    // Preencher formulário com dados atuais
    document.getElementById('editNomePaciente').value = paciente.nome;
    document.getElementById('editCpfPaciente').value = formatarCPF(paciente.cpf);
    document.getElementById('editTelefonePaciente').value = paciente.telefone;
    document.getElementById('editEmailPaciente').value = paciente.email;
    document.getElementById('editDataNascimento').value = paciente.dataNascimento || '';
    document.getElementById('editTelefoneEmergencia').value = paciente.telefoneEmergencia || '';
    document.getElementById('editNotasPaciente').value = paciente.notas || '';

    // Fechar modal de detalhes e abrir modal de edição
    document.getElementById('modalPaciente').classList.remove('active');
    document.getElementById('modalEditarPaciente').classList.add('active');
}

function salvarEdicaoPaciente(pacienteId) {
    // Converter para número
    pacienteId = parseInt(pacienteId);
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    if (!paciente) {
        console.error('Paciente não encontrado para salvar!', pacienteId);
        return;
    }

    const novoNome = document.getElementById('editNomePaciente').value.trim();
    const novoTelefone = document.getElementById('editTelefonePaciente').value.trim();
    const novoEmail = document.getElementById('editEmailPaciente').value.trim();
    const novaDataNascimento = document.getElementById('editDataNascimento').value;
    const novoTelefoneEmergencia = document.getElementById('editTelefoneEmergencia').value.trim();
    const novasNotas = document.getElementById('editNotasPaciente').value.trim();

    // Validação básica
    if (!novoNome || !novoTelefone || !novoEmail) {
        alert('⚠️ Preencha nome, telefone e email!');
        return;
    }

    // Validar se email mudou e se já existe
    if (novoEmail !== paciente.email) {
        if (pacientes.some(p => p.email === novoEmail && p.id !== pacienteId)) {
            alert('⚠️ Esse email já está cadastrado!');
            return;
        }
    }

    // Atualizar dados do paciente
    paciente.nome = novoNome;
    paciente.telefone = novoTelefone;
    paciente.email = novoEmail;
    paciente.dataNascimento = novaDataNascimento;
    paciente.telefoneEmergencia = novoTelefoneEmergencia;
    paciente.notas = novasNotas;

    salvarDados();
    document.getElementById('modalEditarPaciente').classList.remove('active');
    renderPacientes();
    preencherSelectPacientes();
    mostrarNotificacao('✅ Paciente atualizado com sucesso!');
}

// ===== AGENDAMENTOS =====
function adicionarAgendamento(e) {
    e.preventDefault();

    const pacienteId = parseInt(document.getElementById('pacienteAgendamento').value);
    const paciente = pacientes.find(p => p.id === pacienteId);

    if (!paciente) {
        alert('⚠️ Selecione um paciente válido!');
        return;
    }

    const novoAgendamento = {
        id: Date.now(),
        pacienteId: pacienteId,
        dataCadastro: new Date().toLocaleDateString('pt-BR'),
        data: document.getElementById('dataConsulta').value,
        hora: document.getElementById('horaConsulta').value,
        tipo: document.getElementById('tipoConsulta').value,
        descricao: document.getElementById('descricaoAgendamento').value,
        enviarLembretes: document.getElementById('enviarLembretes').checked,
        status: 'agendado'
    };

    agendamentos.push(novoAgendamento);
    salvarDados();
    document.getElementById('formAgendamento').reset();
    renderAgendamentos();

    if (novoAgendamento.enviarLembretes) {
        agencarLembretesAutomaticos(novoAgendamento, paciente);
    }

    mostrarNotificacao('✅ Consulta agendada com sucesso!');
}

function renderAgendamentos() {
    const lista = document.getElementById('listaAgendamentos');

    if (agendamentos.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum agendamento registrado.</p>';
        return;
    }

    const agendamentosOrdenados = [...agendamentos].sort((a, b) => {
        const [diaA, mesA, anoA] = a.data.split('/');
        const [diaB, mesB, anoB] = b.data.split('/');
        return new Date(anoA, mesA - 1, diaA) - new Date(anoB, mesB - 1, diaB);
    });

    lista.innerHTML = agendamentosOrdenados.map(agendamento => {
        const paciente = pacientes.find(p => p.id === agendamento.pacienteId);
        const badgeClass = `badge-${agendamento.tipo}`;

        return `
            <div class="card" onclick="abrirModalAgendamento(${agendamento.id})">
                <div class="card-header">
                    <div class="card-title">📅 ${paciente?.nome || 'Paciente desconhecido'}</div>
                    <span class="card-badge ${badgeClass}">${agendamento.tipo}</span>
                </div>
                <ul class="card-info">
                    <li><strong>Data:</strong> ${formatarData(agendamento.data)}</li>
                    <li><strong>Hora:</strong> ${agendamento.hora}</li>
                    <li><strong>Status:</strong> <span style="color: #10b981;">✓ ${agendamento.status}</span></li>
                    <li><strong>Notas:</strong> ${agendamento.descricao || 'Nenhuma nota'}</li>
                </ul>
            </div>
        `;
    }).join('');
}

function filtrarAgendamentos(filtro) {
    let agendamentosFiltrados = [...agendamentos];
    const hoje = new Date();

    if (filtro === 'proxima-semana') {
        const proxemaSemana = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);
        agendamentosFiltrados = agendamentos.filter(a => {
            const dataConsulta = new Date(...a.data.split('-'));
            return dataConsulta <= proxemaSemana && dataConsulta >= hoje;
        });
    } else if (filtro === 'proxima-mes') {
        const proximoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
        agendamentosFiltrados = agendamentos.filter(a => {
            const dataConsulta = new Date(...a.data.split('-'));
            return dataConsulta <= proximoMes && dataConsulta >= hoje;
        });
    }

    const lista = document.getElementById('listaAgendamentos');

    if (agendamentosFiltrados.length === 0) {
        lista.innerHTML = '<p class="empty-state">Nenhum agendamento encontrado neste período.</p>';
        return;
    }

    lista.innerHTML = agendamentosFiltrados.map(agendamento => {
        const paciente = pacientes.find(p => p.id === agendamento.pacienteId);
        const badgeClass = `badge-${agendamento.tipo}`;

        return `
            <div class="card" onclick="abrirModalAgendamento(${agendamento.id})">
                <div class="card-header">
                    <div class="card-title">📅 ${paciente?.nome || 'Paciente desconhecido'}</div>
                    <span class="card-badge ${badgeClass}">${agendamento.tipo}</span>
                </div>
                <ul class="card-info">
                    <li><strong>Data:</strong> ${formatarData(agendamento.data)}</li>
                    <li><strong>Hora:</strong> ${agendamento.hora}</li>
                    <li><strong>Status:</strong> <span style="color: #10b981;">✓ ${agendamento.status}</span></li>
                </ul>
            </div>
        `;
    }).join('');
}

function abrirModalAgendamento(agendamentoId) {
    const agendamento = agendamentos.find(a => a.id === agendamentoId);
    const paciente = pacientes.find(p => p.id === agendamento.pacienteId);

    if (!agendamento || !paciente) return;

    const modal = document.getElementById('modalAgendamento');
    document.getElementById('modalAgendamentoTitulo').textContent = `📅 Consulta - ${paciente.nome}`;

    const detalhes = `
        <dl class="detalhes">
            <dt>Paciente:</dt><dd>${paciente.nome}</dd>
            <dt>Telefone:</dt><dd>${paciente.telefone}</dd>
            <dt>Email:</dt><dd>${paciente.email}</dd>
            <dt>Data:</dt><dd>${formatarData(agendamento.data)}</dd>
            <dt>Hora:</dt><dd>${agendamento.hora}</dd>
            <dt>Tipo:</dt><dd>${agendamento.tipo}</dd>
            <dt>Notas:</dt><dd>${agendamento.descricao || 'Nenhuma nota'}</dd>
            <dt>Lembretes:</dt><dd>${agendamento.enviarLembretes ? '✓ Ativado' : '✗ Desativado'}</dd>
        </dl>
    `;

    document.getElementById('modalAgendamentoDetalhes').innerHTML = detalhes;

    document.getElementById('btnEnviarLembrete').onclick = () => {
        enviarLembreteAgora(agendamento, paciente);
    };

    document.getElementById('btnCancelarAgendamento').onclick = () => {
        if (confirm('Tem certeza que deseja cancelar esta consulta?')) {
            agendamentos = agendamentos.filter(a => a.id !== agendamentoId);
            salvarDados();
            modal.classList.remove('active');
            renderAgendamentos();
            mostrarNotificacao('❌ Consulta cancelada com sucesso!');
        }
    };

    modal.classList.add('active');
}

// ===== LEMBRETES =====
function agencarLembretesAutomaticos(agendamento, paciente) {
    const dataConsulta = new Date(agendamento.data + 'T' + agendamento.hora);

    // Lembrete 24h antes
    const lembrete24h = new Date(dataConsulta.getTime() - 24 * 60 * 60 * 1000);
    agendarLembrete(lembrete24h, agendamento, paciente, '24 horas');

    // Lembrete 1h antes
    const lembrete1h = new Date(dataConsulta.getTime() - 1 * 60 * 60 * 1000);
    agendarLembrete(lembrete1h, agendamento, paciente, '1 hora');
}

function agendarLembrete(dataExecucao, agendamento, paciente, tipo) {
    const agora = new Date();
    const diferenca = dataExecucao - agora;

    if (diferenca > 0) {
        setTimeout(() => {
            enviarLembrete(agendamento, paciente, tipo);
        }, diferenca);
    }
}

function enviarLembrete(agendamento, paciente, tipo) {
    const mensagem = `
        Olá ${paciente.nome}!
        
        Lembrete: Você tem uma consulta em ${tipo}.
        
        📅 Data: ${formatarData(agendamento.data)}
        🕐 Hora: ${agendamento.hora}
        
        Compareça com 15 minutos de antecedência.
        
        Em caso de dúvidas, entre em contato conosco.
    `;

    const lembrete = {
        id: Date.now(),
        pacienteId: paciente.id,
        agendamentoId: agendamento.id,
        tipo: tipo,
        dataEnvio: new Date().toLocaleDateString('pt-BR'),
        horaEnvio: new Date().toLocaleTimeString('pt-BR'),
        statusSMS: '✓ Enviado',
        statusEmail: '✓ Enviado',
        mensagem: mensagem
    };

    lembretes.push(lembrete);
    salvarDados();
    renderLembretes();
    atualizarEstatisticas();

    // Simular envio SMS e Email
    console.log(`[SMS] Para ${paciente.telefone}: ${mensagem}`);
    console.log(`[EMAIL] Para ${paciente.email}: ${mensagem}`);

    mostrarNotificacao(`📢 Lembrete enviado para ${paciente.nome}!`);
}

function enviarLembreteAgora(agendamento, paciente) {
    const tiposDisponivel = ['24 horas', '1 hora', 'Imediato'];
    const tipo = prompt(`Qual tipo de lembrete deseja enviar?\n\n${tiposDisponivel.join('\n')}`);

    if (tipo && tiposDisponivel.includes(tipo)) {
        enviarLembrete(agendamento, paciente, tipo);
    }
}

function testarLembrete() {
    const mensagem = `
        🧪 TESTE DE LEMBRETE
        
        Olá! Este é um teste do sistema de lembretes.
        
        Você receberá mensagens similares antes de suas consultas.
        
        Dados de teste:
        📅 Data: ${new Date().toLocaleDateString('pt-BR')}
        🕐 Hora: ${new Date().toLocaleTimeString('pt-BR')}
    `;

    const lembrete = {
        id: Date.now(),
        pacienteId: null,
        agendamentoId: null,
        tipo: 'Teste',
        dataEnvio: new Date().toLocaleDateString('pt-BR'),
        horaEnvio: new Date().toLocaleTimeString('pt-BR'),
        statusSMS: '✓ Teste Enviado',
        statusEmail: '✓ Teste Enviado',
        mensagem: mensagem
    };

    lembretes.push(lembrete);
    salvarDados();
    renderLembretes();

    alert('✅ Teste de lembrete enviado com sucesso!\n\nVerifique a aba "Lembretes" para confirmação.');
}

function renderLembretes() {
    const tabela = document.getElementById('tabelaLembretes');

    if (lembretes.length === 0) {
        tabela.innerHTML = '<tr class="empty-state"><td colspan="5">Nenhum lembrete enviado ainda.</td></tr>';
        return;
    }

    tabela.innerHTML = lembretes.reverse().map(lembrete => {
        const paciente = pacientes.find(p => p.id === lembrete.pacienteId);

        return `
            <tr>
                <td>${paciente?.nome || 'Teste'}</td>
                <td>${lembrete.tipo}</td>
                <td>${lembrete.statusSMS}</td>
                <td>${lembrete.dataEnvio} ${lembrete.horaEnvio}</td>
                <td>✓ Completo</td>
            </tr>
        `;
    }).join('');
}

// ===== UTILITÁRIOS =====
function preencherSelectPacientes() {
    const select = document.getElementById('pacienteAgendamento');
    const opcaoAtual = select.value;

    select.innerHTML = '<option value="">-- Escolha um paciente --</option>' +
        pacientes.map(p => `<option value="${p.id}">${p.nome}</option>`).join('');

    if (opcaoAtual) {
        select.value = opcaoAtual;
    }
}

function atualizarEstatisticas() {
    document.getElementById('statLembretesEnviados').textContent = lembretes.length;
    document.getElementById('statLembretesPendentes').textContent = Math.max(0, agendamentos.length - lembretes.length);

    const taxaConfirmacao = agendamentos.length > 0
        ? Math.round((lembretes.length / agendamentos.length) * 100)
        : 0;
    document.getElementById('statTaxaConfirmacao').textContent = taxaConfirmacao + '%';
}

function verificarLembretesProximos() {
    const hoje = new Date();
    const agendamentosProximos = agendamentos.filter(a => {
        const dataConsulta = new Date(a.data + 'T' + a.hora);
        const diferenca = dataConsulta - hoje;
        return diferenca > 0 && diferenca < 24 * 60 * 60 * 1000;
    });

    if (agendamentosProximos.length > 0) {
        console.log(`⏰ ${agendamentosProximos.length} consulta(s) nos próximos 24h!`);
    }
}

function formatarCPF(cpf) {
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function formatarData(data) {
    if (!data) return '';

    // Se estiver em formato yyyy-mm-dd
    if (data.includes('-')) {
        const [ano, mes, dia] = data.split('-');
        return `${dia}/${mes}/${ano}`;
    }

    // Se estiver em formato dd/mm/yyyy
    return data;
}

function salvarDados() {
    localStorage.setItem('pacientes', JSON.stringify(pacientes));
    localStorage.setItem('agendamentos', JSON.stringify(agendamentos));
    localStorage.setItem('lembretes', JSON.stringify(lembretes));
}

function fecharModal(e) {
    e.target.closest('.modal').classList.remove('active');
}

function mostrarNotificacao(mensagem) {
    console.log(mensagem);
    // Você pode adicionar uma notificação visual aqui
    alert(mensagem);
}

// ===== FICHA CLÍNICA =====
function abrirModalFicha(pacienteId) {
    // Converter para número para garantir compatibilidade
    pacienteId = parseInt(pacienteId);
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    if (!paciente) {
        console.error('Paciente não encontrado na ficha!', pacienteId);
        return;
    }

    pacienteAtualId = pacienteId;

    const modal = document.getElementById('modalFicha');
    document.getElementById('modalFichaNome').textContent = paciente.nome;

    // Preencher informações clínicas
    document.getElementById('alturaPaciente').value = paciente.ficha.altura || '';
    document.getElementById('pesoPaciente').value = paciente.ficha.peso || '';
    document.getElementById('tipoSanguePaciente').value = paciente.ficha.tipoSanguineo || '';
    document.getElementById('doencasClinicasPaciente').value = paciente.ficha.doencasClinicas || '';

    // Preencher hábitos se existirem
    document.getElementById('statusFumo').value = paciente.ficha.habitos?.statusFumo || 'nunca';
    document.getElementById('cigarrosPorDia').value = paciente.ficha.habitos?.cigarrosPorDia || '';
    document.getElementById('bebidaAlcoolica').value = paciente.ficha.habitos?.bebidaAlcoolica || 'nao';
    document.getElementById('exercicio').value = paciente.ficha.habitos?.exercicio || 'nao';
    document.getElementById('dietaEspecial').value = paciente.ficha.habitos?.dietaEspecial || '';
    document.getElementById('outrosHabitos').value = paciente.ficha.habitos?.outrosHabitos || '';

    // Renderizar alergias, medicamentos e histórico
    renderAlergias();
    renderMedicamentos();
    renderHistorico();
    renderVacinas(pacienteId);
    renderCirurgias(pacienteId);
    atualizarResumo(pacienteId);

    // Resetar abas para primeira seção (Resumo)
    document.querySelectorAll('.nav-ficha-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.ficha-section').forEach(sec => sec.classList.remove('active'));
    const resumoBtn = document.querySelector('[data-section="resumo"]');
    const resumoSec = document.querySelector('.ficha-section[data-section="resumo"]');
    if (resumoBtn) resumoBtn.classList.add('active');
    if (resumoSec) resumoSec.classList.add('active');

    modal.classList.add('active');
}


function salvarInfoClinica() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    paciente.ficha.altura = document.getElementById('alturaPaciente').value || null;
    paciente.ficha.peso = document.getElementById('pesoPaciente').value || null;
    paciente.ficha.tipoSanguineo = document.getElementById('tipoSanguePaciente').value || null;
    paciente.ficha.doencasClinicas = document.getElementById('doencasClinicasPaciente').value || '';

    salvarDados();
    atualizarResumo(pacienteAtualId);
    mostrarNotificacao('✅ Informações clínicas salvas com sucesso!');
}

function adicionarAlergia() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    const nomeAlergia = document.getElementById('nomeAlergia').value.trim();
    const nivelAlergia = document.getElementById('nivelAlergia').value;
    const reagaoAlergia = document.getElementById('reagaoAlergia').value.trim();

    if (!nomeAlergia) {
        alert('⚠️ Digite o nome da alergia!');
        return;
    }

    const novaAlergia = {
        id: Date.now(),
        nome: nomeAlergia,
        nivel: nivelAlergia,
        reacao: reagaoAlergia
    };

    paciente.ficha.alergias.push(novaAlergia);
    salvarDados();

    document.getElementById('nomeAlergia').value = '';
    document.getElementById('reagaoAlergia').value = '';
    document.getElementById('nivelAlergia').value = 'moderado';

    renderAlergias();
    mostrarNotificacao('✅ Alergia adicionada com sucesso!');
}

function deletarAlergia(alergiaId) {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    paciente.ficha.alergias = paciente.ficha.alergias.filter(a => a.id !== alergiaId);
    salvarDados();
    renderAlergias();
    mostrarNotificacao('🗑️ Alergia removida!');
}

function renderAlergias() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    const listaAlergias = document.getElementById('listaAlergias');

    if (!paciente || paciente.ficha.alergias.length === 0) {
        listaAlergias.innerHTML = '<p class="empty-state">Nenhuma alergia registrada.</p>';
        return;
    }

    listaAlergias.innerHTML = paciente.ficha.alergias.map(alergia => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">🔴 ${alergia.nome}</span>
                <button type="button" class="item-delete" onclick="deletarAlergia(${alergia.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Nível:</strong> ${alergia.nivel}</p>
                <p><strong>Reação:</strong> ${alergia.reacao || 'Não especificada'}</p>
            </div>
        </div>
    `).join('');
}

function adicionarMedicamento() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    const nomeMedicamento = document.getElementById('nomeMedicamento').value.trim();
    const doseMedicamento = document.getElementById('doseMedicamento').value.trim();
    const frequenciaMedicamento = document.getElementById('frequenciaMedicamento').value;
    const motivoMedicamento = document.getElementById('motivoMedicamento').value.trim();

    if (!nomeMedicamento || !doseMedicamento) {
        alert('⚠️ Preencha nome e dose do medicamento!');
        return;
    }

    const novoMedicamento = {
        id: Date.now(),
        nome: nomeMedicamento,
        dose: doseMedicamento,
        frequencia: frequenciaMedicamento,
        motivo: motivoMedicamento
    };

    paciente.ficha.medicamentos.push(novoMedicamento);
    salvarDados();

    document.getElementById('nomeMedicamento').value = '';
    document.getElementById('doseMedicamento').value = '';
    document.getElementById('motivoMedicamento').value = '';
    document.getElementById('frequenciaMedicamento').value = '1x dia';

    renderMedicamentos();
    mostrarNotificacao('✅ Medicamento adicionado com sucesso!');
}

function deletarMedicamento(medicamentoId) {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    paciente.ficha.medicamentos = paciente.ficha.medicamentos.filter(m => m.id !== medicamentoId);
    salvarDados();
    renderMedicamentos();
    mostrarNotificacao('🗑️ Medicamento removido!');
}

function renderMedicamentos() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    const listaMedicamentos = document.getElementById('listaMedicamentos');

    if (!paciente || paciente.ficha.medicamentos.length === 0) {
        listaMedicamentos.innerHTML = '<p class="empty-state">Nenhum medicamento registrado.</p>';
        return;
    }

    listaMedicamentos.innerHTML = paciente.ficha.medicamentos.map(medicamento => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">💊 ${medicamento.nome}</span>
                <button type="button" class="item-delete" onclick="deletarMedicamento(${medicamento.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Dose:</strong> ${medicamento.dose}</p>
                <p><strong>Frequência:</strong> ${medicamento.frequencia}</p>
                <p><strong>Motivo:</strong> ${medicamento.motivo || 'Não especificado'}</p>
            </div>
        </div>
    `).join('');
}

function adicionarHistoricoConsulta() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    const dataAtendimento = document.getElementById('dataAtendimento').value;
    const medico = document.getElementById('medico').value.trim();
    const queixa = document.getElementById('queixa').value.trim();
    const diagnostico = document.getElementById('diagnostico').value.trim();
    const tratamento = document.getElementById('tratamento').value.trim();
    const observacoes = document.getElementById('observacoes').value.trim();

    if (!dataAtendimento || !medico || !diagnostico) {
        alert('⚠️ Preencha data, médico e diagnóstico!');
        return;
    }

    const novoHistorico = {
        id: Date.now(),
        data: dataAtendimento,
        medico: medico,
        queixa: queixa,
        diagnostico: diagnostico,
        tratamento: tratamento,
        observacoes: observacoes
    };

    paciente.ficha.historico.push(novoHistorico);
    salvarDados();

    document.getElementById('dataAtendimento').value = '';
    document.getElementById('medico').value = '';
    document.getElementById('queixa').value = '';
    document.getElementById('diagnostico').value = '';
    document.getElementById('tratamento').value = '';
    document.getElementById('observacoes').value = '';

    renderHistorico();
    mostrarNotificacao('✅ Consulta adicionada ao histórico!');
}

function deletarHistorico(historicoId) {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    if (!paciente) return;

    paciente.ficha.historico = paciente.ficha.historico.filter(h => h.id !== historicoId);
    salvarDados();
    renderHistorico();
    mostrarNotificacao('🗑️ Consulta removida do histórico!');
}

function renderHistorico() {
    if (pacienteAtualId === null) return;

    const paciente = pacientes.find(p => p.id === pacienteAtualId);
    const listaHistorico = document.getElementById('listaHistorico');

    if (!paciente || paciente.ficha.historico.length === 0) {
        listaHistorico.innerHTML = '<p class="empty-state">Nenhuma consulta registrada.</p>';
        return;
    }

    listaHistorico.innerHTML = paciente.ficha.historico.reverse().map(historico => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">📅 ${formatarData(historico.data)} - Dr(a). ${historico.medico}</span>
                <button type="button" class="item-delete" onclick="deletarHistorico(${historico.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Queixa:</strong> ${historico.queixa || 'Não informada'}</p>
                <p><strong>Diagnóstico:</strong> ${historico.diagnostico}</p>
                <p><strong>Tratamento:</strong> ${historico.tratamento || 'Não prescrito'}</p>
                <p><strong>Observações:</strong> ${historico.observacoes || 'Nenhuma'}</p>
            </div>
        </div>
    `).join('');
}

// ===== FUNÇÕES PARA VACINAS =====
function adicionarVacina(pacienteId) {
    const nomeVacina = document.getElementById('nomeVacina').value.trim();
    const dataVacina = document.getElementById('dataVacina').value;
    const doseVacina = document.getElementById('doseVacina').value.trim();
    const localVacina = document.getElementById('localVacina').value.trim();

    if (!nomeVacina || !dataVacina || !doseVacina) {
        alert('Preencha todos os campos obrigatórios!');
        return;
    }

    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente) {
        console.error('Paciente não encontrado');
        return;
    }

    if (!paciente.ficha.vacinas) paciente.ficha.vacinas = [];

    const vacina = {
        id: Date.now(),
        nomeVacina,
        dataVacina,
        doseVacina,
        localVacina
    };

    paciente.ficha.vacinas.push(vacina);
    salvarDados();
    renderVacinas(pacienteId);

    // Limpar formulário
    document.getElementById('nomeVacina').value = '';
    document.getElementById('dataVacina').value = '';
    document.getElementById('doseVacina').value = '';
    document.getElementById('localVacina').value = '';
}

function renderVacinas(pacienteId) {
    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente || !paciente.ficha.vacinas) return;

    const listaVacinas = document.getElementById('listaVacinas');
    if (!listaVacinas) return;

    if (paciente.ficha.vacinas.length === 0) {
        listaVacinas.innerHTML = '<p class="empty-message">Nenhuma vacina registrada</p>';
        return;
    }

    listaVacinas.innerHTML = paciente.ficha.vacinas.map(vacina => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">💉 ${vacina.nomeVacina}</span>
                <button type="button" class="item-delete" onclick="deletarVacina(${pacienteId}, ${vacina.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Data:</strong> ${formatarData(vacina.dataVacina)}</p>
                <p><strong>Dose:</strong> ${vacina.doseVacina}</p>
                <p><strong>Local:</strong> ${vacina.localVacina}</p>
            </div>
        </div>
    `).join('');
}

function deletarVacina(pacienteId, vacinaId) {
    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente || !paciente.ficha.vacinas) return;

    paciente.ficha.vacinas = paciente.ficha.vacinas.filter(v => v.id !== vacinaId);
    salvarDados();
    renderVacinas(pacienteId);
}

// ===== FUNÇÕES PARA CIRURGIAS =====
function adicionarCirurgia(pacienteId) {
    const nomeCirurgia = document.getElementById('nomeCirurgia').value.trim();
    const dataCirurgia = document.getElementById('dataCirurgia').value;
    const cirurgiao = document.getElementById('cirurgiaoCirurgiao').value.trim();
    const hospital = document.getElementById('hospitalCirurgia').value.trim();
    const complicacoes = document.getElementById('complicacoesCirurgia').value.trim();

    if (!nomeCirurgia || !dataCirurgia) {
        alert('Nome e data da cirurgia são obrigatórios!');
        return;
    }

    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente) {
        console.error('Paciente não encontrado');
        return;
    }

    if (!paciente.ficha.cirurgias) paciente.ficha.cirurgias = [];

    const cirurgia = {
        id: Date.now(),
        nomeCirurgia,
        dataCirurgia,
        cirurgiao,
        hospital,
        complicacoes
    };

    paciente.ficha.cirurgias.push(cirurgia);
    salvarDados();
    renderCirurgias(pacienteId);

    // Limpar formulário
    document.getElementById('nomeCirurgia').value = '';
    document.getElementById('dataCirurgia').value = '';
    document.getElementById('cirurgiaoCirurgiao').value = '';
    document.getElementById('hospitalCirurgia').value = '';
    document.getElementById('complicacoesCirurgia').value = '';
}

function renderCirurgias(pacienteId) {
    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente || !paciente.ficha.cirurgias) return;

    const listaCirurgias = document.getElementById('listaCirurgias');
    if (!listaCirurgias) return;

    if (paciente.ficha.cirurgias.length === 0) {
        listaCirurgias.innerHTML = '<p class="empty-message">Nenhuma cirurgia registrada</p>';
        return;
    }

    listaCirurgias.innerHTML = paciente.ficha.cirurgias.map(cirurgia => `
        <div class="item">
            <div class="item-header">
                <span class="item-title">🏥 ${cirurgia.nomeCirurgia}</span>
                <button type="button" class="item-delete" onclick="deletarCirurgia(${pacienteId}, ${cirurgia.id})">✕</button>
            </div>
            <div class="item-content">
                <p><strong>Data:</strong> ${formatarData(cirurgia.dataCirurgia)}</p>
                <p><strong>Cirurgião:</strong> ${cirurgia.cirurgiao || 'Não informado'}</p>
                <p><strong>Hospital:</strong> ${cirurgia.hospital || 'Não informado'}</p>
                <p><strong>Complicações:</strong> ${cirurgia.complicacoes || 'Nenhuma'}</p>
            </div>
        </div>
    `).join('');
}

function deletarCirurgia(pacienteId, cirurgiaId) {
    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente || !paciente.ficha.cirurgias) return;

    paciente.ficha.cirurgias = paciente.ficha.cirurgias.filter(c => c.id !== cirurgiaId);
    salvarDados();
    renderCirurgias(pacienteId);
}

// ===== FUNÇÕES PARA HÁBITOS =====
function salvarHabitos(pacienteId) {
    const statusFumo = document.getElementById('statusFumo').value;
    const cigarrosPorDia = document.getElementById('cigarrosPorDia').value || '0';
    const bebidaAlcoolica = document.getElementById('bebidaAlcoolica').value;
    const exercicio = document.getElementById('exercicio').value;
    const dietaEspecial = document.getElementById('dietaEspecial').value;
    const outrosHabitos = document.getElementById('outrosHabitos').value.trim();

    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente) {
        console.error('Paciente não encontrado');
        return;
    }

    if (!paciente.ficha.habitos) paciente.ficha.habitos = {};

    paciente.ficha.habitos = {
        statusFumo,
        cigarrosPorDia: parseInt(cigarrosPorDia),
        bebidaAlcoolica,
        exercicio,
        dietaEspecial,
        outrosHabitos
    };

    salvarDados();
    alert('Hábitos salvos com sucesso!');
}

// ===== FUNÇÕES PARA RESUMO DA FICHA =====
function calcularIMC(altura, peso) {
    // altura em centímetros, peso em kg
    if (!altura || !peso || altura <= 0 || peso <= 0) return null;
    const alturaMetros = altura / 100; // converter cm para metros
    const imc = peso / (alturaMetros * alturaMetros);
    return imc.toFixed(1);
}

function atualizarResumo(pacienteId) {
    const paciente = pacientes.find(p => p.id === parseInt(pacienteId));
    if (!paciente || !paciente.ficha) return;

    // Atualizar Altura
    const resumoAltura = document.getElementById('resumoAltura');
    if (resumoAltura) {
        resumoAltura.textContent = paciente.ficha.altura ? `${(paciente.ficha.altura / 100).toFixed(2)} m` : '—';
    }

    // Atualizar Peso
    const resumoPeso = document.getElementById('resumoPeso');
    if (resumoPeso) {
        resumoPeso.textContent = paciente.ficha.peso ? `${paciente.ficha.peso} kg` : '—';
    }

    // Atualizar IMC
    const resumoIMC = document.getElementById('resumoIMC');
    if (resumoIMC) {
        const imc = calcularIMC(parseFloat(paciente.ficha.altura), parseFloat(paciente.ficha.peso));
        resumoIMC.textContent = imc ? imc : '—';
    }

    // Atualizar Tipo Sanguíneo
    const resumoSangue = document.getElementById('resumoSangue');
    if (resumoSangue) {
        resumoSangue.textContent = paciente.ficha.tipoSanguineo || '—';
    }

    // Atualizar Doenças
    const resumoDoencas = document.getElementById('resumoDoencas');
    if (resumoDoencas) {
        if (!paciente.ficha.doencasClinicas || paciente.ficha.doencasClinicas.length === 0) {
            resumoDoencas.innerHTML = '<span class="resumo-list-item empty-message">Nenhuma doença registrada</span>';
        } else {
            resumoDoencas.innerHTML = paciente.ficha.doencasClinicas.map(doenca => 
                `<span class="resumo-list-item">• ${doenca}</span>`
            ).join('');
        }
    }

    // Atualizar Alertas
    const resumoAlertas = document.getElementById('resumoAlertas');
    if (resumoAlertas) {
        const alertas = [];
        
        // Alerta de alergias
        if (paciente.ficha.alergias && paciente.ficha.alergias.length > 0) {
            alertas.push('⚠️ Paciente com alergias conhecidas');
        }

        // Alerta de IMC alto
        const imc = calcularIMC(parseFloat(paciente.ficha.altura), parseFloat(paciente.ficha.peso));
        if (imc && imc > 30) {
            alertas.push('⚖️ IMC acima de 30 (Obeso)');
        }

        // Alerta de medicamentos contínuos
        if (paciente.ficha.medicamentos && paciente.ficha.medicamentos.length > 0) {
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

// Verificar lembretes a cada minuto
setInterval(verificarLembretesProximos, 60000);

