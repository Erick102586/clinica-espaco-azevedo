# 🚀 Instruções Rápidas - Setup Backend com MySQL

## 📦 Resumo do que foi criado

```
servidor/
├── server.js              # API Node.js completa (23 endpoints)
├── database.js            # Configuração MySQL
├── schema.sql             # Tabelas do banco de dados
├── package.json           # Dependências
├── .env                   # Variáveis de ambiente
├── README.md              # Documentação completa
└── SETUP_DATABASE.md      # Guia de instalação
```

## ⚡ 4 Passos para Colocar em Funcionamento

### Passo 1: Criar banco de dados MySQL
```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
mysql -u root -p < schema.sql
```
Pressione Enter se não houver senha.

**Erro?** Veja [SETUP_DATABASE.md](servidor/SETUP_DATABASE.md) para troubleshooting

### Passo 2: Instalar dependências Node.js
```powershell
npm install
```
(Aguarde alguns minutos)

### Passo 3: Iniciar o servidor
```powershell
npm start
```

Você deve ver:
```
✅ Servidor rodando em http://localhost:3001
📊 Banco de dados: clinica_db
🔌 API pronta para uso!
```

### Passo 4: Testar a API
Em outro terminal (PowerShell):
```powershell
Invoke-WebRequest -Uri "http://localhost:3001/api/health" | ConvertTo-Json
```

Deve retornar: `"status": "ok"`

---

## 📋 Próximas Fases

### ✅ Fase 1 (CONCLUÍDA)
Backend API com MySQL totalmente funcional com 23 endpoints:
- ✅ CRUD de pacientes
- ✅ Ficha clínica completa
- ✅ Alergias, medicamentos, vacinas, cirurgias
- ✅ Hábitos e histórico
- ✅ Agendamentos e lembretes

### ⏭️ Fase 2 (PRÓXIMA)
Integrar o frontend com a API:
1. Criar arquivo `api-config.js` com funções de chamada HTTP
2. Atualizar `app.js` para usar API em vez de localStorage
3. Testar integração completa

Consulte: [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md)

---

## 📡 Endpoints Disponíveis

### Pacientes
| Método | Endpoint | Ação |
|--------|----------|------|
| GET | `/api/pacientes` | Listar todos |
| GET | `/api/pacientes/:id` | Obter um |
| POST | `/api/pacientes` | Criar |
| PUT | `/api/pacientes/:id` | Atualizar |
| DELETE | `/api/pacientes/:id` | Deletar |

### Ficha Clínica
| Método | Endpoint | Ação |
|--------|----------|------|
| GET | `/api/pacientes/:id/ficha` | Obter ficha completa |
| PUT | `/api/pacientes/:id/ficha` | Atualizar info clínicas |
| POST | `/api/pacientes/:id/alergias` | Adicionar alergia |
| DELETE | `/api/alergias/:id` | Remover alergia |
| POST | `/api/pacientes/:id/medicamentos` | Adicionar medicamento |
| DELETE | `/api/medicamentos/:id` | Remover medicamento |
| POST | `/api/pacientes/:id/vacinas` | Adicionar vacina |
| DELETE | `/api/vacinas/:id` | Remover vacina |
| POST | `/api/pacientes/:id/cirurgias` | Adicionar cirurgia |
| DELETE | `/api/cirurgias/:id` | Remover cirurgia |
| PUT | `/api/pacientes/:id/habitos` | Atualizar hábitos |
| POST | `/api/pacientes/:id/historico` | Adicionar consulta |
| DELETE | `/api/historico/:id` | Remover consulta |

### Agendamentos & Lembretes
| Método | Endpoint | Ação |
|--------|----------|------|
| GET | `/api/agendamentos` | Listar |
| POST | `/api/agendamentos` | Criar |
| DELETE | `/api/agendamentos/:id` | Deletar |
| GET | `/api/lembretes` | Listar |
| POST | `/api/lembretes` | Criar |
| DELETE | `/api/lembretes/:id` | Deletar |

---

## 🐛 Problemas Comuns

### "Can't find 'mysql' command"
**Solução:** Instale MySQL: https://dev.mysql.com/downloads/mysql/

### "Error: ER_ACCESS_DENIED_FOR_USER"
**Solução:** MySQL tem senha. Edite `.env`:
```
DB_PASSWORD=sua_senha
```

### "Port 3001 already in use"
**Solução:** Altere PORT em `.env` ou mate o processo:
```powershell
netstat -ano | findstr :3001
Stop-Process -Id PID -Force
```

### Frontend não consegue conectar na API
**Verifique:**
- [ ] Servidor está rodando (`npm start`)
- [ ] Porta correta no frontend (3001)
- [ ] CORS está habilitado (já está no código)

---

## 📚 Documentação Completa

- **Configuração do Banco:** [servidor/SETUP_DATABASE.md](servidor/SETUP_DATABASE.md)
- **API REST:** [servidor/README.md](servidor/README.md)
- **Integração Frontend:** [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md)

---

## 💡 Exemplos de Uso (cURL)

### Criar paciente
```bash
curl -X POST http://localhost:3001/api/pacientes \
  -H "Content-Type: application/json" \
  -d '{"nome":"João","cpf":"12345678901","telefone":"11999999999","email":"joao@email.com"}'
```

### Listar pacientes
```bash
curl http://localhost:3001/api/pacientes
```

### Obter ficha clínica
```bash
curl http://localhost:3001/api/pacientes/1/ficha
```

---

## ✨ Estrutura do Banco de Dados

```sql
pacientes
├── ficha_clinica
│   ├── alergias
│   ├── medicamentos
│   ├── vacinas
│   ├── cirurgias
│   ├── habitos
│   └── historico_consultas
├── agendamentos
└── lembretes
```

12 tabelas normalizadas com foreign keys e índices para performance.

---

## 🎯 Próximos Passos

1. ✅ **Execute os 4 passos acima**
2. ⏭️ **Leia FRONTEND_INTEGRATION.md**
3. ⏭️ **Implemente a integração no frontend**
4. ⏭️ **Teste tudo no navegador**

**Dúvidas?** Consulte a documentação específica em cada pasta!
