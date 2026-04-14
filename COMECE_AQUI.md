# ⚡ Guia Rápido 3 Minutos - Tudo Funcional

Siga este guia em ordem exata para ter o sistema rodando.

## ✅ Pré-requisitos
- [ ] MySQL instalado
- [ ] Node.js instalado

## 🚀 Passo 1: Criar Banco de Dados (30 segundos)

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
mysql -u root -p < schema.sql
```

Se tiver senha no MySQL, edite `.env`:
```
DB_PASSWORD=sua_senha
```

## 🚀 Passo 2: Instalar Dependências (1 minuto)

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
npm install
```

## 🚀 Passo 3: Abra 2 Terminais PowerShell

### Terminal 1 - Servidor Node.js
```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
npm start
```

Espere até ver:
```
✅ Servidor rodando em http://localhost:3001
```

### Terminal 2 - Frontend
```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO"
python -m http.server 8000
```

## 🚀 Passo 4: Abrir no Navegador

Navigador:
```
http://localhost:8000
```

## 🧪 Teste Funcionar

1. Abra DevTools: **F12**
2. Aba: **Network**
3. Atualize: **F5**

Debe ver requisições:
- `GET /api/pacientes` → 200 ou vazio
- `GET /api/agendamentos` → 200
- `GET /api/lembretes` → 200

Se vê esses requests, **está funcionando! ✅**

## 🔥 Teste Criar Paciente

1. Preencha "Registrar Novo Paciente"
2. Clique "Registrar Paciente"
3. DevTools → Network → veja `POST /api/pacientes` → Status 201

201 = Sucesso! Paciente foi criado no banco.

---

## ❌ Problemas?

### "Cannot find MySQL"
```powershell
# Instale MySQL
choco install mysql
# Ou baixe: https://dev.mysql.com/downloads/mysql/
```

### "npm not found"
```powershell
# Instale Node.js
# https://nodejs.org/ (LTS)
```

### "EADDRINUSE: port 3001"
- Altere PORT em `servidor/.env`
- Ou mate o processo: `netstat -ano | findstr :3001`

### "Cannot find api"
- Verifique se index.html carrega `api-config.js` antes de `app.js`

### Dados não salvam
- Verifique se servidor está rodando (Terminal 1)
- Verifique erros no Console (F12 → Console)

---

## ✨ Tudo Pronto!

Se chegou aqui, seu sistema está **100% funcional**:
- ✅ Frontend rodando (porta 8000)
- ✅ Backend (API) rodando (porta 3001)
- ✅ Banco de dados conectado
- ✅ Criar pacientes
- ✅ Abrir ficha clínica
- ✅ Dados salvos permanentemente

---

## 📖 Próximos Passos

- Leia `TESTE_COMPLETO.md` para testes mais detalhados
- Leia `FRONTEND_PRONTO.md` para entender a arquitetura
- Leia `servidor/README.md` para documentação da API

---

## 💡 Dicas

- Deixe os 2 PowerShell abertos enquanto usa
- DevTools Network ajuda a debugar
- Dados em MySQL são permanentes (Enjoy!)
- Pode testar com múltiplos navegadores

**Bom uso! 🎊**
