# 🏥 Sistema de Gestão de Pacientes

Um **site completo** para gerenciar pacientes, agendar consultas e enviar lembretes automáticos via SMS e Email.

## ✨ Funcionalidades

### 1. **Gestão de Pacientes**
- ✅ Adicionar novos pacientes com informações completas
- ✅ Buscar pacientes por nome ou CPF
- ✅ Visualizar detalhes do paciente
- ✅ Editar e deletar pacientes
- ✅ Registrar notas e alergias

### 2. **Agendamento de Consultas**
- ✅ Agendar consultas mensalmente
- ✅ Definir data, horário e tipo de consulta
- ✅ Adicionar descrição/motivo da consulta
- ✅ Visualizar próximos agendamentos
- ✅ Filtrar por período (próxima semana, próximo mês)
- ✅ Cancelar consultas

### 3. **Lembretes Automáticos**
- ✅ Enviar SMS via WhatsApp (24h e 1h antes)
- ✅ Enviar Email (24h antes)
- ✅ Configurar tipo de lembrete
- ✅ Enviar lembrete manualmente
- ✅ Histórico de lembretes enviados
- ✅ Teste de sistema

## 🚀 Como Usar

### Requisitos
- Um navegador web moderno (Chrome, Firefox, Edge, Safari)
- Nenhuma instalação necessária!

### Instalação

1. **Abra o arquivo `index.html` em seu navegador**
   - Clique duplo no arquivo, ou
   - Arraste para o navegador, ou
   - Clique direito → Abrir com → Navegador

2. **Pronto!** O sistema está funcionando localmente

### Uso Básico

#### Adicionar um Paciente
1. Clique na aba **"Pacientes"**
2. Preencha o formulário com dados do paciente
3. Clique em **"+ Adicionar Paciente"**
4. O paciente aparecerá na lista abaixo

#### Agendar uma Consulta
1. Clique na aba **"Agendamentos"**
2. Selecione o paciente
3. Escolha data, horário e tipo
4. Ative "Enviar lembretes automáticos" (recomendado)
5. Clique em **"+ Agendar Consulta"**

#### Configurar Lembretes
1. Clique na aba **"Lembretes"**
2. Configure SMS e Email conforme desejado
3. Use **"🧪 Enviar Teste"** para validar

## 💾 Dados

Todos os dados são **armazenados localmente** no seu navegador (localStorage):
- ✅ Funciona offline
- ✅ Dados persistem após recarregar a página
- ✅ Sem necessidade de servidor
- ✅ Privacidade garantida (dados não saem do seu navegador)

## 🔧 Integração com APIs (Próximos Passos)

Para enviar SMS e Email reais, você pode integrar:

### SMS - Twilio
```bash
npm install twilio
```

### Email - Nodemailer
```bash
npm install nodemailer
```

### Backend - Express.js
```bash
npm install express
```

## 📱 Visualização Responsiva

O sistema funciona perfeitamente em:
- 💻 Desktop
- 📱 Tablets
- 📲 Smartphones

## 🎨 Personalização

Você pode editar `estilo.css` para:
- Alterar cores (valores em `:root`)
- Ajustar tamanhos de fontes
- Modificar layouts
- Adicionar novas seções

## 🐛 Solução de Problemas

### "Os dados desapareceram"
- Os dados ficam no navegador. Limpar histórico/cache apaga tudo
- **Dica**: Faça backups exportando os dados regularmente

### "Os lembretes não funcionam"
- Lembretes de teste aparecem imediatamente
- Lembretes agendados funcionam em tempo real enquanto a página estiver aberta
- Para produção, você precisa de um backend com fila de tarefas

### "Preciso fazer backup?"
```javascript
// Cole no console do navegador:
console.log(JSON.stringify(localStorage))
```

## 📧 Suporte

Para dúvidas ou sugestões, entre em contato com o desenvolvedor.

## 📄 Licença

Este projeto é livre para uso pessoal e comercial.

---

**Desenvolvido com ❤️ para melhor atendimento ao paciente**
