# API de Gerenciamento de Pacientes

Backend Node.js + Express com MySQL para o sistema de gerenciamento de pacientes da clínica.

## 📋 Pré-requisitos

- Node.js 14+ instalado
- MySQL/MariaDB 5.7+ instalado e rodando
- npm ou yarn

## 🚀 Instalação

### 1. Instalar dependências
```bash
cd servidor
npm install
```

### 2. Configurar banco de dados

#### Opção A: Usando MySQL diretamente
```bash
mysql -u root -p < schema.sql
```

#### Opção B: Usando herramienta gráfica (MySQL Workbench, phpMyAdmin, etc.)
1. Abra a ferramenta de gerenciamento MySQL
2. Copie e execute o conteúdo do arquivo `schema.sql`

### 3. Configurar variáveis de ambiente

Edite o arquivo `.env`:
```
DB_HOST=localhost
DB_USER=seu_usuario
DB_PASSWORD=sua_senha
DB_NAME=clinica_db
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:8000

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_SMS_FROM=
TWILIO_WHATSAPP_FROM=

SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

### Variáveis para envio real de lembretes

Para fazer funcionar de verdade, você precisa configurar no backend:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_SMS_FROM`
- `TWILIO_WHATSAPP_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

## 🏃 Executar servidor

### Modo desenvolvimento (com auto-reload)
```bash
npm run dev
```

### Modo produção
```bash
npm start
```

O servidor estará disponível em: `http://localhost:3001`

## 📡 Endpoints da API

### Pacientes

- `GET /api/pacientes` - Listar todos os pacientes
- `GET /api/pacientes/:id` - Buscar paciente por ID
- `POST /api/pacientes` - Criar novo paciente
- `PUT /api/pacientes/:id` - Atualizar paciente
- `DELETE /api/pacientes/:id` - Deletar paciente

### Ficha Clínica

- `GET /api/pacientes/:id/ficha` - Obter ficha clínica completa
- `PUT /api/pacientes/:id/ficha` - Atualizar informações clínicas

### Alergias

- `POST /api/pacientes/:id/alergias` - Adicionar alergia
- `DELETE /api/alergias/:alergia_id` - Removar alergia

### Medicamentos

- `POST /api/pacientes/:id/medicamentos` - Adicionar medicamento
- `DELETE /api/medicamentos/:med_id` - Remover medicamento

### Vacinas

- `POST /api/pacientes/:id/vacinas` - Adicionar vacina
- `DELETE /api/vacinas/:vacina_id` - Remover vacina

### Cirurgias

- `POST /api/pacientes/:id/cirurgias` - Adicionar cirurgia
- `DELETE /api/cirurgias/:cirurgia_id` - Remover cirurgia

### Hábitos

- `PUT /api/pacientes/:id/habitos` - Atualizar hábitos

### Histórico de Consultas

- `POST /api/pacientes/:id/historico` - Adicionar consulta
- `DELETE /api/historico/:consulta_id` - Remover consulta

### Agendamentos

- `GET /api/agendamentos` - Listar agendamentos
- `POST /api/agendamentos` - Criar agendamento
- `DELETE /api/agendamentos/:id` - Cancelar agendamento

### Lembretes

- `GET /api/lembretes` - Listar lembretes
- `POST /api/lembretes` - Criar lembrete
- `DELETE /api/lembretes/:id` - Deletar lembrete

## 🧪 Teste de Conexão

```bash
curl http://localhost:3001/api/health
```

Resposta esperada:
```json
{
  "status": "ok",
  "message": "Servidor e banco de dados conectados"
}
```

## 📝 Exemplo de Requisição

```bash
# Criar novo paciente
curl -X POST http://localhost:3001/api/pacientes \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "João Silva",
    "cpf": "12345678901",
    "telefone": "1199999999",
    "email": "joao@email.com",
    "data_nascimento": "1990-01-15",
    "telefone_emergencia": "1188888888",
    "notas": "Paciente ativo"
  }'
```

## 🔒 Segurança

- Valide tous les inputs no frontend e backend
- Use prepared statements (já implementado com mysql2)
- Implemente autenticação quando necessário
- Use HTTPS em produção

## 📂 Estrutura

```
servidor/
├── server.js          # Arquivo principal com todas as rotas
├── database.js        # Configuração de pool de conexão
├── schema.sql         # Script de criação do banco de dados
├── package.json       # Dependências do projeto
├── .env              # Variáveis de ambiente
└── README.md         # Este arquivo
```

## 🛠️ Troubleshooting

### Erro: "Can't connect to MySQL"
- Verifique se MySQL está rodando
- Confirme as credenciais no arquivo `.env`
- Verifique o host e porta do banco de dados

### Erro: "Database clinica_db doesn't exist"
- Execute o script `schema.sql` para criar o banco

### Porta 3001 já em uso
- Altere a variável `PORT` no arquivo `.env`

## 📄 Licença

ISC
