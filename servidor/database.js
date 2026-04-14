// Banco de dados com suporte a PostgreSQL (nuvem) e modo de memória (local)
// Quando DATABASE_URL estiver configurado: usa PostgreSQL (Neon/Render)
// Caso contrário: usa arrays em memória (modo local, dados perdem ao reiniciar)

const pool = require('./db-pool');
const usePostgres = !!pool;

// ─── MODO MEMÓRIA (fallback local) ───────────────────────────────────────────
let _pacientes = [];
let _agendamentos = [];
let _lembretes = [];
let _fichaClinica = [];
let _alergias = [];
let _medicamentos = [];
let _vacinas = [];
let _cirurgias = [];
let _habitos = [];
let _historicoConsultas = [];
let _nextId = { pacientes:1,agendamentos:1,lembretes:1,fichaClinica:1,alergias:1,medicamentos:1,vacinas:1,cirurgias:1,habitos:1,historicoConsultas:1 };

// ─── OBJETO DB ────────────────────────────────────────────────────────────────
const db = {
        // PACIENTES
        async getAllPacientes() {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM pacientes ORDER BY created_at DESC');
                return rows;
            }
            return [..._pacientes];
        },

        async getPacienteById(id) {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM pacientes WHERE id=$1', [parseInt(id)]);
                return rows[0] || null;
            }
            return _pacientes.find(p => p.id === parseInt(id)) || null;
        },

        async createPaciente(data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO pacientes (nome,cpf,email,telefone,data_nascimento,telefone_emergencia,notas,endereco)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
                    [data.nome, data.cpf||'', data.email||'', data.telefone||'',
                     data.data_nascimento||null, data.telefone_emergencia||null,
                     data.notas||'', data.endereco||'']
                );
                return rows[0];
            }
            const p = { id:_nextId.pacientes++, ...data, created_at:new Date().toISOString() };
            _pacientes.push(p);
            return p;
        },

        async updatePaciente(id, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `UPDATE pacientes SET nome=$1,cpf=$2,email=$3,telefone=$4,
                     data_nascimento=$5,telefone_emergencia=$6,notas=$7,endereco=$8,
                     updated_at=CURRENT_TIMESTAMP WHERE id=$9 RETURNING *`,
                    [data.nome, data.cpf||'', data.email||'', data.telefone||'',
                     data.data_nascimento||null, data.telefone_emergencia||null,
                     data.notas||'', data.endereco||'', parseInt(id)]
                );
                return rows[0] || null;
            }
            const i = _pacientes.findIndex(p => p.id===parseInt(id));
            if (i===-1) return null;
            _pacientes[i] = { ..._pacientes[i], ...data, updated_at:new Date().toISOString() };
            return _pacientes[i];
        },

        async deletePaciente(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM pacientes WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _pacientes.findIndex(p => p.id===parseInt(id));
            if (i===-1) return false;
            _pacientes.splice(i,1);
            return true;
        },

        // FICHA CLÍNICA
        async getFichaByPacienteId(pacienteId) {
            const pid = parseInt(pacienteId);
            if (usePostgres) {
                const sel = await pool.query('SELECT * FROM ficha_clinica WHERE paciente_id=$1', [pid]);
                if (sel.rows[0]) return sel.rows[0];
                const ins = await pool.query(
                    `INSERT INTO ficha_clinica (paciente_id) VALUES ($1)
                     ON CONFLICT (paciente_id) DO UPDATE SET paciente_id=EXCLUDED.paciente_id
                     RETURNING *`, [pid]
                );
                return ins.rows[0];
            }
            let f = _fichaClinica.find(f => f.paciente_id===pid);
            if (!f) {
                f = { id:_nextId.fichaClinica++, paciente_id:pid, altura:null, peso:null, tipo_sanguineo:'', doencas_clinicas:'', tipo_lesao:'' };
                _fichaClinica.push(f);
            }
            return f;
        },

        async updateFichaByPacienteId(pacienteId, data) {
            const pid = parseInt(pacienteId);
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO ficha_clinica (paciente_id,altura,peso,tipo_sanguineo,doencas_clinicas,tipo_lesao)
                     VALUES ($1,$2,$3,$4,$5,$6)
                     ON CONFLICT (paciente_id) DO UPDATE SET
                       altura=EXCLUDED.altura, peso=EXCLUDED.peso,
                       tipo_sanguineo=EXCLUDED.tipo_sanguineo,
                       doencas_clinicas=EXCLUDED.doencas_clinicas,
                       tipo_lesao=EXCLUDED.tipo_lesao,
                       updated_at=CURRENT_TIMESTAMP
                     RETURNING *`,
                    [pid, data.altura||null, data.peso||null,
                     data.tipo_sanguineo||'', data.doencas_clinicas||'', data.tipo_lesao||'']
                );
                return rows[0];
            }
            let f = await this.getFichaByPacienteId(pid);
            f = { ...f, ...data };
            const i = _fichaClinica.findIndex(x => x.id===f.id);
            _fichaClinica[i] = f;
            return f;
        },

        // ALERGIAS
        async getAlergiasByPacienteId(pacienteId) {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM alergias WHERE paciente_id=$1 ORDER BY created_at', [parseInt(pacienteId)]);
                return rows;
            }
            return _alergias.filter(a => a.paciente_id===parseInt(pacienteId));
        },

        async createAlergia(pacienteId, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO alergias (paciente_id,nome_alergia,nivel_alergia,descricao)
                     VALUES ($1,$2,$3,$4) RETURNING *`,
                    [parseInt(pacienteId), data.nome_alergia, data.nivel_alergia||null, data.descricao||null]
                );
                return rows[0];
            }
            const a = { id:_nextId.alergias++, paciente_id:parseInt(pacienteId), ...data, created_at:new Date().toISOString() };
            _alergias.push(a);
            return a;
        },

        async deleteAlergia(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM alergias WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _alergias.findIndex(a => a.id===parseInt(id));
            if (i===-1) return false;
            _alergias.splice(i,1);
            return true;
        },

        // MEDICAMENTOS
        async getMedicamentosByPacienteId(pacienteId) {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM medicamentos WHERE paciente_id=$1 ORDER BY created_at', [parseInt(pacienteId)]);
                return rows;
            }
            return _medicamentos.filter(m => m.paciente_id===parseInt(pacienteId));
        },

        async createMedicamento(pacienteId, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO medicamentos (paciente_id,nome_medicamento,dosagem,frequencia,motivo)
                     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
                    [parseInt(pacienteId), data.nome_medicamento, data.dosagem||null, data.frequencia||null, data.motivo||null]
                );
                return rows[0];
            }
            const m = { id:_nextId.medicamentos++, paciente_id:parseInt(pacienteId), ...data, created_at:new Date().toISOString() };
            _medicamentos.push(m);
            return m;
        },

        async deleteMedicamento(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM medicamentos WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _medicamentos.findIndex(m => m.id===parseInt(id));
            if (i===-1) return false;
            _medicamentos.splice(i,1);
            return true;
        },

        // VACINAS
        async getVacinasByPacienteId(pacienteId) {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM vacinas WHERE paciente_id=$1 ORDER BY created_at', [parseInt(pacienteId)]);
                return rows;
            }
            return _vacinas.filter(v => v.paciente_id===parseInt(pacienteId));
        },

        async createVacina(pacienteId, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO vacinas (paciente_id,nome_vacina,data_vacina,dose,local_vacina)
                     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
                    [parseInt(pacienteId), data.nome_vacina, data.data_vacina||null, data.dose||null, data.local_vacina||null]
                );
                return rows[0];
            }
            const v = { id:_nextId.vacinas++, paciente_id:parseInt(pacienteId), ...data, created_at:new Date().toISOString() };
            _vacinas.push(v);
            return v;
        },

        async deleteVacina(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM vacinas WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _vacinas.findIndex(v => v.id===parseInt(id));
            if (i===-1) return false;
            _vacinas.splice(i,1);
            return true;
        },

        // CIRURGIAS
        async getCirurgiasByPacienteId(pacienteId) {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM cirurgias WHERE paciente_id=$1 ORDER BY created_at', [parseInt(pacienteId)]);
                return rows;
            }
            return _cirurgias.filter(c => c.paciente_id===parseInt(pacienteId));
        },

        async createCirurgia(pacienteId, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO cirurgias (paciente_id,nome_cirurgia,data_cirurgia,cirurgiao,hospital,complicacoes)
                     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
                    [parseInt(pacienteId), data.nome_cirurgia, data.data_cirurgia||null,
                     data.cirurgiao||null, data.hospital||null, data.complicacoes||null]
                );
                return rows[0];
            }
            const c = { id:_nextId.cirurgias++, paciente_id:parseInt(pacienteId), ...data, created_at:new Date().toISOString() };
            _cirurgias.push(c);
            return c;
        },

        async deleteCirurgia(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM cirurgias WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _cirurgias.findIndex(c => c.id===parseInt(id));
            if (i===-1) return false;
            _cirurgias.splice(i,1);
            return true;
        },

        // HÁBITOS
        async getHabitosByPacienteId(pacienteId) {
            const pid = parseInt(pacienteId);
            if (usePostgres) {
                const sel = await pool.query('SELECT * FROM habitos WHERE paciente_id=$1', [pid]);
                if (sel.rows[0]) return sel.rows[0];
                const ins = await pool.query(
                    `INSERT INTO habitos (paciente_id) VALUES ($1)
                     ON CONFLICT (paciente_id) DO UPDATE SET paciente_id=EXCLUDED.paciente_id
                     RETURNING *`, [pid]
                );
                return ins.rows[0];
            }
            let h = _habitos.find(h => h.paciente_id===pid);
            if (!h) {
                h = { id:_nextId.habitos++, paciente_id:pid, status_fumo:'nao', cigarros_por_dia:'', bebida_alcoolica:'nao', exercicio:'nao', dieta_especial:'', outros_habitos:'' };
                _habitos.push(h);
            }
            return h;
        },

        async updateHabitosByPacienteId(pacienteId, data) {
            const pid = parseInt(pacienteId);
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO habitos (paciente_id,status_fumo,cigarros_por_dia,bebida_alcoolica,exercicio,dieta_especial,outros_habitos)
                     VALUES ($1,$2,$3,$4,$5,$6,$7)
                     ON CONFLICT (paciente_id) DO UPDATE SET
                       status_fumo=EXCLUDED.status_fumo,
                       cigarros_por_dia=EXCLUDED.cigarros_por_dia,
                       bebida_alcoolica=EXCLUDED.bebida_alcoolica,
                       exercicio=EXCLUDED.exercicio,
                       dieta_especial=EXCLUDED.dieta_especial,
                       outros_habitos=EXCLUDED.outros_habitos,
                       updated_at=CURRENT_TIMESTAMP
                     RETURNING *`,
                    [pid, data.status_fumo||'nao', data.cigarros_por_dia||0,
                     data.bebida_alcoolica||'nao', data.exercicio||'nao',
                     data.dieta_especial||'', data.outros_habitos||'']
                );
                return rows[0];
            }
            let h = await this.getHabitosByPacienteId(pid);
            h = { ...h, ...data };
            const i = _habitos.findIndex(x => x.id===h.id);
            _habitos[i] = h;
            return h;
        },

        // HISTÓRICO
        async getHistoricoByPacienteId(pacienteId) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    'SELECT * FROM historico_consultas WHERE paciente_id=$1 ORDER BY data_consulta DESC',
                    [parseInt(pacienteId)]
                );
                return rows;
            }
            return _historicoConsultas.filter(h => h.paciente_id===parseInt(pacienteId));
        },

        async createHistoricoConsulta(pacienteId, data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO historico_consultas (paciente_id,data_consulta,medico,queixa,diagnostico,tratamento,observacoes)
                     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
                    [parseInt(pacienteId), data.data_consulta, data.medico||'',
                     data.queixa||null, data.diagnostico||'', data.tratamento||null, data.observacoes||null]
                );
                return rows[0];
            }
            const c = { id:_nextId.historicoConsultas++, paciente_id:parseInt(pacienteId), ...data, created_at:new Date().toISOString() };
            _historicoConsultas.push(c);
            return c;
        },

        async deleteHistoricoConsulta(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM historico_consultas WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _historicoConsultas.findIndex(h => h.id===parseInt(id));
            if (i===-1) return false;
            _historicoConsultas.splice(i,1);
            return true;
        },

        // AGENDAMENTOS
        async getAllAgendamentos() {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM agendamentos ORDER BY data_agendamento ASC, hora ASC');
                return rows;
            }
            return [..._agendamentos];
        },

        async createAgendamento(data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO agendamentos (paciente_id,data_agendamento,hora,tipo_agendamento,observacoes)
                     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
                    [data.paciente_id, data.data_agendamento, data.hora||'09:00',
                     data.tipo_agendamento||'', data.observacoes||'']
                );
                return rows[0];
            }
            const a = { id:_nextId.agendamentos++, ...data, created_at:new Date().toISOString() };
            _agendamentos.push(a);
            return a;
        },

        async deleteAgendamento(id) {
            if (usePostgres) {
                const { rowCount } = await pool.query('DELETE FROM agendamentos WHERE id=$1', [parseInt(id)]);
                return rowCount > 0;
            }
            const i = _agendamentos.findIndex(a => a.id===parseInt(id));
            if (i===-1) return false;
            _agendamentos.splice(i,1);
            return true;
        },

        // LEMBRETES
        async getAllLembretes() {
            if (usePostgres) {
                const { rows } = await pool.query('SELECT * FROM lembretes ORDER BY created_at DESC');
                return rows;
            }
            return [..._lembretes];
        },

        async createLembrete(data) {
            if (usePostgres) {
                const { rows } = await pool.query(
                    `INSERT INTO lembretes (paciente_id,tipo,tipo_lembrete,metodo_envio,assunto,mensagem,data_envio,data_lembrete,status,provider_id,erro)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
                    [data.paciente_id,
                     data.tipo||data.tipo_lembrete||'manual',
                     data.tipo_lembrete||data.tipo||'manual',
                     data.metodo_envio||'email',
                     data.assunto||'Lembrete',
                     data.mensagem||'',
                     data.data_envio||data.data_lembrete||null,
                     data.data_lembrete||data.data_envio||new Date().toISOString(),
                     data.status||'enviado',
                     data.provider_id||null,
                     data.erro||null]
                );
                return rows[0];
            }
            const l = {
                id:_nextId.lembretes++,
                tipo: data.tipo||data.tipo_lembrete||'manual',
                tipo_lembrete: data.tipo_lembrete||data.tipo||'manual',
                metodo_envio: data.metodo_envio||'email',
                assunto: data.assunto||'Lembrete',
                mensagem: data.mensagem,
                data_envio: data.data_envio||data.data_lembrete,
                data_lembrete: data.data_lembrete||data.data_envio||new Date().toISOString(),
                status: data.status||'enviado',
                provider_id: data.provider_id||null,
                erro: data.erro||null,
                created_at: new Date().toISOString(),
                ...data
            };
            _lembretes.push(l);
            return l;
        }
    };

    module.exports = db;
