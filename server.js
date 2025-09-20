const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Importar rotas
app.get('/api/oracle-status', require('./api/oracle-status'));
app.get('/api/contract-data', require('./api/contract-data'));
app.post('/api/trigger-oracle', require('./api/trigger-oracle'));

module.exports = app;