/**
 * Crea la base de datos y las tablas necesarias ejecutando schema.sql.
 * Uso: npm run setup-db
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    console.log('Conectado a MySQL. Ejecutando schema.sql...');
    await connection.query(schemaSql);
    console.log('Base de datos y tablas listas: ' + (process.env.DB_NAME || 'ferromax_db'));

    await connection.end();
}

main().catch((err) => {
    console.error('Error al preparar la base de datos:');
    console.error(err.message);
    process.exit(1);
});
