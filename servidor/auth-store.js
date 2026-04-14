// Gerenciamento de usuarios com suporte a PostgreSQL (nuvem) e arquivo JSON (local)
// Quando DATABASE_URL estiver configurado: usa tabela auth_users no PostgreSQL
// Caso contrario: usa servidor/data/auth-users.json (modo local)

const crypto = require('crypto');
const pool = require('./db-pool');
const usePostgres = !!pool;

// Helpers modo arquivo (fallback local)
const fs = require('fs');
const path = require('path');
const dataDir = path.join(__dirname, 'data');
const usersFile = path.join(dataDir, 'auth-users.json');

function ensureStore() {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(usersFile))
        fs.writeFileSync(usersFile, JSON.stringify({ nextId: 1, users: [] }, null, 2), 'utf8');
}
function loadStore() {
    ensureStore();
    try {
        const parsed = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
        return { nextId: parsed.nextId || 1, users: Array.isArray(parsed.users) ? parsed.users : [] };
    } catch (e) { return { nextId: 1, users: [] }; }
}
function saveStore(store) {
    ensureStore();
    fs.writeFileSync(usersFile, JSON.stringify(store, null, 2), 'utf8');
}

function normalizeLogin(login) {
    return String(login || '').trim().toLowerCase();
}

function hashPassword(password, salt) {
    salt = salt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return salt + ':' + hash;
}

function comparePassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const parts = storedHash.split(':');
    const salt = parts[0];
    const originalHash = parts[1];
    const candidateHash = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(originalHash, 'hex'), Buffer.from(candidateHash, 'hex'));
}

function sanitizeUser(user) {
    return { id: user.id, nome: user.nome, login: user.login, created_at: user.created_at, updated_at: user.updated_at || user.created_at };
}

const authStore = {
    async hasUsers() {
        if (usePostgres) {
            const { rows } = await pool.query('SELECT COUNT(*) AS c FROM auth_users');
            return parseInt(rows[0].c) > 0;
        }
        return loadStore().users.length > 0;
    },

    async getUserById(id) {
        if (usePostgres) {
            const { rows } = await pool.query('SELECT * FROM auth_users WHERE id=$1', [parseInt(id)]);
            return rows[0] || null;
        }
        return loadStore().users.find(function(u) { return u.id === parseInt(id, 10); }) || null;
    },

    async getUserByLogin(login) {
        const nl = normalizeLogin(login);
        if (usePostgres) {
            const { rows } = await pool.query('SELECT * FROM auth_users WHERE login=$1', [nl]);
            return rows[0] || null;
        }
        return loadStore().users.find(function(u) { return u.login === nl; }) || null;
    },

    async createUser(opts) {
        const nome = opts.nome;
        const login = opts.login;
        const password = opts.password;
        const nl = normalizeLogin(login);
        const cleanName = String(nome || '').trim();
        const cleanPwd = String(password || '');

        if (!cleanName) throw new Error('Nome e obrigatorio');
        if (!nl) throw new Error('Login e obrigatorio');
        if (cleanPwd.length < 6) throw new Error('A senha deve ter pelo menos 6 caracteres');

        if (usePostgres) {
            try {
                const { rows } = await pool.query(
                    'INSERT INTO auth_users (nome,login,password_hash) VALUES ($1,$2,$3) RETURNING *',
                    [cleanName, nl, hashPassword(cleanPwd)]
                );
                return sanitizeUser(rows[0]);
            } catch (err) {
                if (err.code === '23505') throw new Error('Este login ja esta em uso');
                throw err;
            }
        }

        const store = loadStore();
        if (store.users.some(function(u) { return u.login === nl; })) throw new Error('Este login ja esta em uso');
        const now = new Date().toISOString();
        const user = { id: store.nextId++, nome: cleanName, login: nl, password_hash: hashPassword(cleanPwd), created_at: now, updated_at: now };
        store.users.push(user);
        saveStore(store);
        return sanitizeUser(user);
    },

    async verifyCredentials(login, password) {
        const user = await this.getUserByLogin(login);
        if (!user) return null;
        if (!comparePassword(password, user.password_hash)) return null;
        return sanitizeUser(user);
    },

    async changePassword(userId, currentPassword, newPassword) {
        const cleanCurrent = String(currentPassword || '');
        const cleanNew = String(newPassword || '');

        if (!cleanCurrent) throw new Error('Informe a senha atual');
        if (cleanNew.length < 6) throw new Error('A nova senha deve ter pelo menos 6 caracteres');

        if (usePostgres) {
            const { rows } = await pool.query('SELECT * FROM auth_users WHERE id=$1', [parseInt(userId)]);
            if (!rows[0]) throw new Error('Usuario nao encontrado');
            if (!comparePassword(cleanCurrent, rows[0].password_hash)) throw new Error('Senha atual incorreta');
            const { rows: updated } = await pool.query(
                'UPDATE auth_users SET password_hash=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2 RETURNING *',
                [hashPassword(cleanNew), parseInt(userId)]
            );
            return sanitizeUser(updated[0]);
        }

        const store = loadStore();
        const idx = store.users.findIndex(function(u) { return u.id === parseInt(userId, 10); });
        if (idx === -1) throw new Error('Usuario nao encontrado');
        if (!comparePassword(cleanCurrent, store.users[idx].password_hash)) throw new Error('Senha atual incorreta');
        store.users[idx].password_hash = hashPassword(cleanNew);
        store.users[idx].updated_at = new Date().toISOString();
        saveStore(store);
        return sanitizeUser(store.users[idx]);
    }
};

module.exports = authStore;
