## 🗄️ Guia de Configuração do Banco de Dados MySQL

Siga os passos abaixo para configurar seu banco de dados MySQL e conectar o servidor Node.js.

### ✅ Passo 1: Verificar se MySQL está instalado

Abra PowerShell e tente conectar:
```powershell
mysql -u root
```

Se receber `Welcome to the MySQL monitor`:
- ✅ MySQL já está instalado e rodando
- Saia digitando: `exit`

Se receber erro "comando não encontrado":
- ❌ Você precisa instalar MySQL
- Visite: https://dev.mysql.com/downloads/mysql/
- Ou instale via Chocolatey: `choco install mysql`

### ✅ Passo 2: Criar o banco de dados

Abra PowerShell e execute:

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
mysql -u root -p < schema.sql
```

Se solicitado por senha, pressione Enter (sem senha padrão) ou digite sua senha

Sucesso: Você verá `Query OK` múltiplas vezes sem erros

### ✅ Passo 3: Verificar banco de dados criado

```powershell
mysql -u root -p -e "SHOW DATABASES;"
```

Procure por `clinica_db` na lista

### ✅ Passo 4: Verificar tabelas

```powershell
mysql -u root -p -D clinica_db -e "SHOW TABLES;"
```

Você deve ver 12 tabelas:
- pacientes
- ficha_clinica
- alergias
- medicamentos
- vacinas
- cirurgias
- habitos
- historico_consultas
- agendamentos
- lembretes

### ✅ Passo 5: Instalar dependências do Node.js

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
npm install
```

Espere a instalação (pode levar alguns minutos)

### ✅ Passo 6: Iniciar o servidor

```powershell
npm start
```

Você deve ver a mensagem:
```
✅ Servidor rodando em http://localhost:3001
📊 Banco de dados: clinica_db
🔌 API pronta para uso!
```

### ✅ Passo 7: Testar a API

Abra PowerShell em outro terminal (ou aba) e execute:

```powershell
Invoke-WebRequest -Uri "http://localhost:3001/api/health"
```

Resposta esperada:
```json
{
  "status": "ok",
  "message": "Servidor e banco de dados conectados"
}
```

---

## ⚙️ Configuração Alternativa com Senha no MySQL

Se você tem uma senha no MySQL, edite o arquivo `.env`:

```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=SUA_SENHA_AQUI
DB_NAME=clinica_db
PORT=3001
```

---

## 🔧 Troubleshooting Comum

### "Access denied for user 'root'@'localhost'"
**Solução:** Adicione sua senha no .env

### "Can't connect to MySQL server"
**Solução:** Certifique-se que MySQL está rodando
```powershell
# Verificar se MySQL está rodando
Get-Service MySQL80

# Iniciar MySQL (se parado)
Start-Service MySQL80
```

### "Database clinica_db doesn't exist"
**Solução:** Execute o schema.sql novamente
```powershell
mysql -u root -p < schema.sql
```

### Porta 3001 já em uso
**Solução:** Altere PORT no .env ou finalize o processo:
```powershell
# Encontrar processo na porta 3001
netstat -ano | findstr :3001

# Matar processo (substitua PID)
Stop-Process -Id PID -Force
```

---

## 💾 Backup e Restauração

### Fazer backup do banco
```powershell
mysqldump -u root -p clinica_db > backup.sql
```

### Restaurar backup
```powershell
mysql -u root -p clinica_db < backup.sql
```

---

## 🚀 Próximos passos

1. ✅ Banco de dados configurado
2. ⏭️ Próximo: Atualizar o frontend (index.html/app.js) para usar a API

Consulte a documentação em [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md)

