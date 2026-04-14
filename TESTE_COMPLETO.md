# 🧪 Teste da Integração Frontend + API

Siga estes passos para testar a integração completa do frontend com o backend MySQL.

## ✅ Checklist de Requisitos

- [ ] MySQL instalado e rodando
- [ ] Node.js 14+ instalado
- [ ] Banco de dados `clinica_db` criado
- [ ] Servidor Node.js pronto para iniciar

## 🚀 Passo 1: Criar/Reatualizar o Banco de Dados

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
mysql -u root -p < schema.sql
```

**Esperado:** Múltiplas linhas de `Query OK` sem erros

## 🚀 Passo 2: Instalar Dependências Node.js

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
npm install
```

Se der erro "npm not found", instale Node.js: https://nodejs.org/

## 🚀 Passo 3: Iniciar o Servidor em Uma Aba PowerShell

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO\servidor"
npm start
```

**Esperado:**
```
✅ Servidor rodando em http://localhost:3001
📊 Banco de dados: clinica_db
🔌 API pronta para uso!
```

**⚠️ Se der erro:**
- "Can't connect to MySQL" → MySQL não está rodando
- "EADDRINUSE" → Porta 3001 ocupada (altere em .env)
- "ENOENT: no such file" → npm install não foi executado

## 🚀 Passo 4: Iniciar o Frontend em Outra Aba PowerShell

```powershell
cd "c:\Users\erick\OneDrive\Documentos\MEUPROJETO"
python -m http.server 8000
```

**Esperado:**
```
Serving HTTP on 0.0.0.0 port 8000 (http://0.0.0.0:8000/) ...
```

## 🚀 Passo 5: Testar no Navegador

1. Abra: `http://localhost:8000`
2. Abra DevTools: F12 → Aba "Network"
3. Atualize a página: F5

**Esperado na aba Network:**
- Requisição GET `/api/pacientes` → Status 200
- Requisição GET `/api/agendamentos` → Status 200
- Requisição GET `/api/lembretes` → Status 200

Se vir erro CORS, o servidor Node.js não está rodando.

## 🧪 Teste 1: Criar um Paciente

1. Na página, vá para aba "Pacientes"
2. Preencha o formulário "Registrar Novo Paciente":
   - Nome: João Silva
   - CPF: 12345678901
   - Telefone: 11999999999
   - Email: joao@test.com
3. Clique em "Registrar Paciente"

**Esperado:**
- ✅ Notificação "Paciente adicionado com sucesso!"
- ✅ Paciente aparece na lista
- ✅ No DevTools → Network: POST `/api/pacientes` → 201

**Verifique no MySQL:**
```powershell
mysql -u root -p -D clinica_db -e "SELECT * FROM pacientes;"
```

Deve mostrar o novo paciente.

## 🧪 Teste 2: Abrir Ficha Clínica

1. Clique no card do paciente criado
2. Clique em "📋 Ficha Clínica"
3. Preencha "Informações Clínicas":
   - Altura: 180
   - Peso: 75
   - Tipo Sanguíneo: O+
4. Clique em "💾 Salvar Informações"

**Esperado:**
- ✅ Notificação de sucesso
- ✅ Os dados aparecem no resumo (altura em metros, peso, IMC calculado)
- ✅ No DevTools: PUT `/api/pacientes/:id/ficha` → 200

## 🧪 Teste 3: Adicionar Alergia

1. Ainda na Ficha Clínica, vá para aba "Alergias"
2. Preencha:
   - Nome: Penicilina
   - Nível: Grave
3. Clique "+ Adicionar Alergia"

**Esperado:**
- ✅ Alergia aparece na lista
- ✅ No DevTools: POST `/api/pacientes/:id/alergias` → 201
- ✅ Um alerta aparece no resumo

## 🧪 Teste 4: Criar Agendamento

1. Vá para aba "Agendamentos"
2. Preencha:
   - Paciente: João Silva
   - Data: Hoje
   - Hora: 14:00
   - Tipo: Consulta Geral
3. Clique "Agendar"

**Esperado:**
- ✅ Agendamento aparece na lista
- ✅ No DevTools: POST `/api/agendamentos` → 201

## 🔍 Verificação no Banco de Dados

Abra PowerShell e execute:

```powershell
# Ver todos os pacientes
mysql -u root -p -D clinica_db -e "SELECT id, nome, email FROM pacientes;"

# Ver ficha clínica
mysql -u root -p -D clinica_db -e "SELECT * FROM ficha_clinica;"

# Ver alergias
mysql -u root -p -D clinica_db -e "SELECT * FROM alergias;"

# Ver agendamentos
mysql -u root -p -D clinica_db -e "SELECT * FROM agendamentos;"
```

## 🐛 Troubleshooting

### Página fica branca / não carrega dados
**Solução:**
1. Verifique se o servidor Node.js está rodando (porta 3001)
2. Abra DevTools (F12) → Console
3. Procure por erros vermelhos
4. Se ver "Failed to fetch", o servidor está offline

### "CORS error" no console
**Solução:**
- Array-config.js não foi carregado
- Ou servidor Node.js caiu
- Reinicie ambos

### Dados desaparecem ao atualizar
**Solução:**
- ✅ Normal! Agora os dados estão no MySQL, não em localStorage
- Atualize a página → dados continuam lá
- Os dados só desaparecem se deletar do MySQL

### Erro "Cannot read property 'map' of undefined"
**Solução:**
- A API retornou undefined
-Verifique se o servidor está respondendo corretamente
- Verifique o banco de dados

## ✨ Sucesso!

Se todos os testes passarem:
- ✅ Frontend funcionando
- ✅ API conectada
- ✅ Banco de dados persistindo
- ✅ Sistema integrado

## 📊 Próximas Fases (Opcional)

1. **Adicionar Autenticação** - Login de usuários
2. **MultiTenancy** - Múltiplas clínicas
3. **Relatórios** - Gerar PDFs com dados
4. **Mobile** - App React Native ou Flutter
5. **Deploy** - Colocar em um servidor real

## 📞 Dúvidas?

Se algo não funcionar:
1. Verifique os erros no Console (F12)
2. Verifique os logs do servidor Node.js
3. Verifique o arquivo `.env` no servidor
4. Consulte o README.md em `servidor/`
