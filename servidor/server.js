require('dotenv').config();
const path = require('path');
const initDB = require('./init-db');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const crypto = require('crypto');
const db = require('./database');
const notifier = require('./notification-service');
const authStore = require('./auth-store');

// Diretório raiz do projeto (um nível acima de /servidor)
const ROOT_DIR = path.join(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3001;
const AUTH_SECRET = process.env.AUTH_SECRET || 'espaco-azevedo-auth-secret';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

function encodeBase64Url(input) {
    return Buffer.from(input)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
}

function decodeBase64Url(input) {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    return Buffer.from(`${normalized}${padding}`, 'base64').toString('utf8');
}

function sanitizeAuthUser(user) {
    return {
        id: user.id,
        nome: user.nome,
        login: user.login,
        created_at: user.created_at,
        updated_at: user.updated_at || user.created_at
    };
}

function createToken(user) {
    const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = encodeBase64Url(JSON.stringify({
        sub: user.id,
        login: user.login,
        nome: user.nome,
        iat: Date.now(),
        exp: Date.now() + TOKEN_TTL_MS
    }));
    const signature = encodeBase64Url(
        crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
    );

    return `${header}.${payload}.${signature}`;
}

function verifyToken(token) {
    try {
        const [header, payload, signature] = String(token || '').split('.');
        if (!header || !payload || !signature) {
            return null;
        }

        const expectedSignature = encodeBase64Url(
            crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
        );

        if (signature.length !== expectedSignature.length) {
            return null;
        }

        const isValid = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
        if (!isValid) {
            return null;
        }

        const decodedPayload = JSON.parse(decodeBase64Url(payload));
        if (!decodedPayload.exp || decodedPayload.exp < Date.now()) {
            return null;
        }

        return decodedPayload;
    } catch (error) {
        return null;
    }
}

async function requireAuth(req, res, next) {
    try {
        const authorization = req.headers.authorization || '';
        const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;

        if (!token) {
            return res.status(401).json({ error: 'Acesso não autorizado' });
        }

        const payload = verifyToken(token);
        if (!payload) {
            return res.status(401).json({ error: 'Sessão inválida ou expirada' });
        }

        const user = await authStore.getUserById(payload.sub);
        if (!user) {
            return res.status(401).json({ error: 'Usuário não encontrado' });
        }

        req.authUser = sanitizeAuthUser(user);
        next();
    } catch (error) {
        res.status(401).json({ error: 'Falha ao autenticar acesso' });
    }
}

// ===== MIDDLEWARES =====

/**
 * Retorna true se a origem for de uma rede local (localhost, 192.168.x.x,
 * 10.x.x.x, 172.16–31.x.x) ou se a variável CORS_ORIGIN bater exato.
 * Isso permite acesso via IP local no celular/tablet sem precisar
 * atualizar configuração a cada mudança de IP.
 */
function isOrigemPermitida(origin) {
    if (!origin) return true; // requisições sem origem (curl, Postman, server-side)

    try {
        const hostname = new URL(origin).hostname;
        if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
        if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
        if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
        if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
    } catch (_) {
        return false;
    }

    const origemConfigurada = process.env.CORS_ORIGIN || '';
    return origemConfigurada.split(',').map(s => s.trim()).includes(origin);
}

app.use(cors({
    origin: (origin, callback) => {
        if (isOrigemPermitida(origin)) {
            callback(null, true);
        } else {
            callback(new Error('CORS origin not allowed'));
        }
    }
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ===== TESTE DE CONEXÃO =====
app.get('/api/health', async (req, res) => {
    try {
        res.json({ status: 'ok', message: 'Servidor funcionando (banco em memória)' });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
});

app.get('/api/auth/config', async (req, res) => {
    try {
        const hasUsers = await authStore.hasUsers();
        res.json({ hasUsers });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/auth/register', async (req, res) => {
    try {
        const { nome, login, password } = req.body;
        const user = await authStore.createUser({ nome, login, password });
        const token = createToken(user);

        res.status(201).json({
            token,
            user: sanitizeAuthUser(user)
        });
    } catch (error) {
        const status = error.message === 'Este login já está em uso' ? 409 : 400;
        res.status(status).json({ error: error.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { login, password } = req.body;
        const user = await authStore.verifyCredentials(login, password);

        if (!user) {
            return res.status(401).json({ error: 'Login ou senha inválidos' });
        }

        const token = createToken(user);
        res.json({ token, user: sanitizeAuthUser(user) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.use('/api', (req, res, next) => {
    const publicPaths = new Set([
        '/health',
        '/auth/config',
        '/auth/register',
        '/auth/login'
    ]);

    if (publicPaths.has(req.path)) {
        return next();
    }

    return requireAuth(req, res, next);
});

app.get('/api/auth/me', async (req, res) => {
    res.json({ user: req.authUser });
});

app.post('/api/auth/change-password', async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await authStore.changePassword(req.authUser.id, currentPassword, newPassword);
        const token = createToken(user);

        res.json({
            message: 'Senha alterada com sucesso',
            token,
            user: sanitizeAuthUser(user)
        });
    } catch (error) {
        const status = error.message === 'Senha atual incorreta' ? 401 : 400;
        res.status(status).json({ error: error.message });
    }
});

// ===== PACIENTES =====

// GET - Listar todos os pacientes
app.get('/api/pacientes', async (req, res) => {
    try {
        const pacientes = await db.getAllPacientes();
        res.json(pacientes);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET - Buscar paciente por ID
app.get('/api/pacientes/:id', async (req, res) => {
    try {
        const paciente = await db.getPacienteById(req.params.id);
        if (!paciente) {
            return res.status(404).json({ error: 'Paciente não encontrado' });
        }
        res.json(paciente);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Criar novo paciente
app.post('/api/pacientes', async (req, res) => {
    try {
        const paciente = await db.createPaciente(req.body);
        res.status(201).json(paciente);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PUT - Atualizar paciente
app.put('/api/pacientes/:id', async (req, res) => {
    try {
        const paciente = await db.updatePaciente(req.params.id, req.body);
        if (!paciente) {
            return res.status(404).json({ error: 'Paciente não encontrado' });
        }
        res.json(paciente);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover paciente
app.delete('/api/pacientes/:id', async (req, res) => {
    try {
        const deleted = await db.deletePaciente(req.params.id);
        if (!deleted) {
            return res.status(404).json({ error: 'Paciente não encontrado' });
        }
        res.json({ message: 'Paciente removido com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ===== AGENDAMENTOS =====

// GET - Listar todos os agendamentos
app.get('/api/agendamentos', async (req, res) => {
    try {
        const agendamentos = await db.getAllAgendamentos();
        res.json(agendamentos);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Criar novo agendamento
app.post('/api/agendamentos', async (req, res) => {
    try {
        const agendamento = await db.createAgendamento(req.body);
        res.status(201).json(agendamento);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover agendamento
app.delete('/api/agendamentos/:id', async (req, res) => {
    try {
        const deleted = await db.deleteAgendamento(req.params.id);
        if (!deleted) {
            return res.status(404).json({ error: 'Agendamento não encontrado' });
        }
        res.json({ message: 'Agendamento removido com sucesso' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ===== LEMBRETES =====

// GET - Listar todos os lembretes
app.get('/api/lembretes', async (req, res) => {
    try {
        const lembretes = await db.getAllLembretes();
        res.json(lembretes);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Criar novo lembrete
app.post('/api/lembretes', async (req, res) => {
    try {
        const lembrete = await db.createLembrete(req.body);
        res.status(201).json(lembrete);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Enviar lembrete de teste (WhatsApp, SMS e/ou E-mail)
app.post('/api/lembretes/teste', async (req, res) => {
    try {
        const { paciente_id, canais = [], mensagem } = req.body;

        if (!paciente_id) {
            return res.status(400).json({ error: 'paciente_id é obrigatório' });
        }

        if (!Array.isArray(canais) || canais.length === 0) {
            return res.status(400).json({ error: 'Informe ao menos um canal em canais[]' });
        }

        const paciente = await db.getPacienteById(paciente_id);
        if (!paciente) {
            return res.status(404).json({ error: 'Paciente não encontrado' });
        }

        const conteudo = mensagem || `Olá ${paciente.nome}, este é um lembrete de teste da clínica.`;
        const assunto = 'Lembrete de consulta (teste)';
        const resultados = [];

        for (const canal of canais) {
            let status = 'enviado';
            let provider_id = null;
            let erro = null;

            try {
                if (canal === 'whatsapp') {
                    const info = await notifier.sendWhatsApp({ to: paciente.telefone, message: conteudo });
                    provider_id = info.providerId;
                    status = info.status || 'enviado';
                } else if (canal === 'sms') {
                    const info = await notifier.sendSMS({ to: paciente.telefone, message: conteudo });
                    provider_id = info.providerId;
                    status = info.status || 'enviado';
                } else if (canal === 'email') {
                    const info = await notifier.sendEmail({ to: paciente.email, subject: assunto, message: conteudo });
                    provider_id = info.providerId;
                    status = info.status || 'enviado';
                } else {
                    throw new Error(`Canal inválido: ${canal}`);
                }
            } catch (sendError) {
                status = 'falhou';
                erro = sendError.message;
            }

            const lembreteSalvo = await db.createLembrete({
                paciente_id: parseInt(paciente_id, 10),
                tipo_lembrete: 'teste',
                metodo_envio: canal,
                assunto,
                mensagem: conteudo,
                data_lembrete: new Date().toISOString(),
                status,
                provider_id,
                erro
            });

            resultados.push(lembreteSalvo);
        }

        res.status(201).json({ lembretes: resultados });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ===== FICHA CLÍNICA =====

// GET - Buscar ficha clínica por paciente
app.get('/api/pacientes/:id/ficha', async (req, res) => {
    try {
        const paciente = await db.getPacienteById(req.params.id);
        if (!paciente) {
            return res.status(404).json({ error: 'Paciente não encontrado' });
        }

        const ficha = await db.getFichaByPacienteId(req.params.id);
        const alergias = await db.getAlergiasByPacienteId(req.params.id);
        const medicamentos = await db.getMedicamentosByPacienteId(req.params.id);
        const vacinas = await db.getVacinasByPacienteId(req.params.id);
        const cirurgias = await db.getCirurgiasByPacienteId(req.params.id);
        const habitos = await db.getHabitosByPacienteId(req.params.id);
        const historico = await db.getHistoricoByPacienteId(req.params.id);

        res.json({
            paciente_id: req.params.id,
            ficha,
            alergias,
            medicamentos,
            vacinas,
            cirurgias,
            habitos,
            historico
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PUT - Atualizar ficha clínica
app.put('/api/pacientes/:id/ficha', async (req, res) => {
    try {
        const ficha = await db.updateFichaByPacienteId(req.params.id, req.body);
        res.json(ficha);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Adicionar alergia
app.post('/api/pacientes/:id/alergias', async (req, res) => {
    try {
        const alergia = await db.createAlergia(req.params.id, req.body);
        res.status(201).json(alergia);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover alergia
app.delete('/api/alergias/:id', async (req, res) => {
    try {
        const removed = await db.deleteAlergia(req.params.id);
        if (!removed) return res.status(404).json({ error: 'Alergia não encontrada' });
        res.json({ message: 'Alergia removida' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Adicionar medicamento
app.post('/api/pacientes/:id/medicamentos', async (req, res) => {
    try {
        const medicamento = await db.createMedicamento(req.params.id, req.body);
        res.status(201).json(medicamento);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover medicamento
app.delete('/api/medicamentos/:id', async (req, res) => {
    try {
        const removed = await db.deleteMedicamento(req.params.id);
        if (!removed) return res.status(404).json({ error: 'Medicamento não encontrado' });
        res.json({ message: 'Medicamento removido' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Adicionar vacina
app.post('/api/pacientes/:id/vacinas', async (req, res) => {
    try {
        const vacina = await db.createVacina(req.params.id, req.body);
        res.status(201).json(vacina);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover vacina
app.delete('/api/vacinas/:id', async (req, res) => {
    try {
        const removed = await db.deleteVacina(req.params.id);
        if (!removed) return res.status(404).json({ error: 'Vacina não encontrada' });
        res.json({ message: 'Vacina removida' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Adicionar cirurgia
app.post('/api/pacientes/:id/cirurgias', async (req, res) => {
    try {
        const cirurgia = await db.createCirurgia(req.params.id, req.body);
        res.status(201).json(cirurgia);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover cirurgia
app.delete('/api/cirurgias/:id', async (req, res) => {
    try {
        const removed = await db.deleteCirurgia(req.params.id);
        if (!removed) return res.status(404).json({ error: 'Cirurgia não encontrada' });
        res.json({ message: 'Cirurgia removida' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PUT - Atualizar hábitos
app.put('/api/pacientes/:id/habitos', async (req, res) => {
    try {
        const habito = await db.updateHabitosByPacienteId(req.params.id, req.body);
        res.json(habito);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST - Adicionar histórico de consulta
app.post('/api/pacientes/:id/historico', async (req, res) => {
    try {
        const consulta = await db.createHistoricoConsulta(req.params.id, req.body);
        res.status(201).json(consulta);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE - Remover histórico de consulta
app.delete('/api/historico/:id', async (req, res) => {
    try {
        const removed = await db.deleteHistoricoConsulta(req.params.id);
        if (!removed) return res.status(404).json({ error: 'Consulta não encontrada' });
        res.json({ message: 'Consulta removida' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ===== FRONTEND ESTÁTICO =====
// Serve os arquivos do frontend quando o backend e o frontend estão no mesmo serviço (produção).
// Arquivos permitidos explicitamente para não expor código-fonte do servidor.
const FRONTEND_STATICS = ['index.html', 'app.js', 'app-old.js', 'api-config.js', 'config.js', 'estilo.css'];

FRONTEND_STATICS.forEach(file => {
    app.get(`/${file}`, (_req, res) => res.sendFile(path.join(ROOT_DIR, file)));
});

app.use('/Imagens', express.static(path.join(ROOT_DIR, 'Imagens'), { dotfiles: 'deny' }));

// Rota raiz → abre o sistema
app.get('/', (_req, res) => res.sendFile(path.join(ROOT_DIR, 'index.html')));

// ===== INICIAR SERVIDOR =====
async function startServer() {
    try {
        await initDB();
    } catch (err) {
        console.error('❌ Falha ao inicializar banco de dados:', err.message);
        process.exit(1);
    }
    app.listen(PORT, () => {
        const dbMode = process.env.DATABASE_URL ? 'PostgreSQL (nuvem)' : 'Memória (modo local)';
        console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
        console.log(`📊 Banco de dados: ${dbMode}`);
        console.log(`🌐 Frontend: http://localhost:8000`);
    });
}
startServer();