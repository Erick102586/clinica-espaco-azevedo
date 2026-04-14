// Pool de conexão PostgreSQL compartilhado
// Utilizado por database.js e auth-store.js
// Retorna null se DATABASE_URL não estiver configurado (modo local/memória)

if (!process.env.DATABASE_URL) {
    module.exports = null;
} else {
    const { Pool } = require('pg');
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000
    });

    pool.on('error', (err) => {
        console.error('❌ Erro inesperado no pool PostgreSQL:', err.message);
    });

    module.exports = pool;
}
