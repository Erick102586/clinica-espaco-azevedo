// Inicializa todas as tabelas no PostgreSQL (CREATE TABLE IF NOT EXISTS)
// Executado uma vez na inicialização do servidor quando DATABASE_URL está configurado

const pool = require('./db-pool');

async function initDB() {
    if (!pool) {
        console.log('📝 Banco de dados: Memória (modo local — DATABASE_URL não configurado)');
        return;
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        await client.query(`
            CREATE TABLE IF NOT EXISTS auth_users (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(120) NOT NULL,
                login VARCHAR(100) UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS pacientes (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(120) NOT NULL,
                cpf VARCHAR(14) NOT NULL DEFAULT '',
                telefone VARCHAR(20) NOT NULL DEFAULT '',
                email VARCHAR(100) NOT NULL DEFAULT '',
                data_nascimento DATE,
                telefone_emergencia VARCHAR(20),
                notas TEXT,
                endereco TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS ficha_clinica (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL UNIQUE,
                altura DECIMAL(5,2),
                peso DECIMAL(5,2),
                tipo_sanguineo VARCHAR(5) DEFAULT '',
                doencas_clinicas TEXT DEFAULT '',
                tipo_lesao TEXT DEFAULT '',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_ficha_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS alergias (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                nome_alergia VARCHAR(100) NOT NULL,
                nivel_alergia VARCHAR(20),
                descricao TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_alergias_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS medicamentos (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                nome_medicamento VARCHAR(100) NOT NULL,
                dosagem VARCHAR(50),
                frequencia VARCHAR(100),
                motivo TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_medicamentos_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS vacinas (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                nome_vacina VARCHAR(100) NOT NULL,
                data_vacina DATE,
                dose VARCHAR(50),
                local_vacina VARCHAR(100),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_vacinas_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS cirurgias (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                nome_cirurgia VARCHAR(150) NOT NULL,
                data_cirurgia DATE,
                cirurgiao VARCHAR(100),
                hospital VARCHAR(100),
                complicacoes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_cirurgias_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS habitos (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL UNIQUE,
                status_fumo VARCHAR(20) DEFAULT 'nao',
                cigarros_por_dia INTEGER DEFAULT 0,
                bebida_alcoolica VARCHAR(20) DEFAULT 'nao',
                exercicio VARCHAR(20) DEFAULT 'nao',
                dieta_especial TEXT DEFAULT '',
                outros_habitos TEXT DEFAULT '',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_habitos_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS historico_consultas (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                data_consulta DATE NOT NULL,
                medico VARCHAR(100) NOT NULL DEFAULT '',
                queixa TEXT,
                diagnostico TEXT NOT NULL DEFAULT '',
                tratamento TEXT,
                observacoes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_historico_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS agendamentos (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                data_agendamento DATE NOT NULL,
                hora VARCHAR(5) NOT NULL DEFAULT '09:00',
                tipo_agendamento VARCHAR(50) DEFAULT '',
                observacoes TEXT DEFAULT '',
                status VARCHAR(20) DEFAULT 'agendado',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_agendamentos_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query(`
            CREATE TABLE IF NOT EXISTS lembretes (
                id SERIAL PRIMARY KEY,
                paciente_id INTEGER NOT NULL,
                tipo VARCHAR(20) DEFAULT 'manual',
                tipo_lembrete VARCHAR(20) DEFAULT 'manual',
                metodo_envio VARCHAR(20) DEFAULT 'email',
                assunto VARCHAR(150) NOT NULL DEFAULT 'Lembrete',
                mensagem TEXT DEFAULT '',
                data_envio TIMESTAMP,
                data_lembrete TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                status VARCHAR(20) DEFAULT 'enviado',
                provider_id TEXT,
                erro TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_lembretes_paciente FOREIGN KEY (paciente_id)
                    REFERENCES pacientes(id) ON DELETE CASCADE
            )
        `);

        await client.query('COMMIT');
        console.log('✅ Banco de dados PostgreSQL iniciado com sucesso.');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Erro ao inicializar banco de dados:', error.message);
        throw error;
    } finally {
        client.release();
    }
}

module.exports = initDB;
