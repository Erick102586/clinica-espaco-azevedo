let twilioClient = null;
let mailTransporter = null;

function normalizePhoneBR(phone) {
    if (!phone) return '';
    const digits = String(phone).replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('55')) return `+${digits}`;
    return `+55${digits}`;
}

function getTwilioClient() {
    if (twilioClient) return twilioClient;

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token) {
        throw new Error('Twilio não configurado (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN).');
    }

    // eslint-disable-next-line global-require
    const twilio = require('twilio');
    twilioClient = twilio(sid, token);
    return twilioClient;
}

function getMailer() {
    if (mailTransporter) return mailTransporter;

    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        throw new Error('SMTP não configurado (SMTP_HOST/SMTP_USER/SMTP_PASS).');
    }

    // eslint-disable-next-line global-require
    const nodemailer = require('nodemailer');
    mailTransporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });

    return mailTransporter;
}

async function sendWhatsApp({ to, message }) {
    const client = getTwilioClient();
    const from = process.env.TWILIO_WHATSAPP_FROM;
    if (!from) throw new Error('TWILIO_WHATSAPP_FROM não configurado.');

    const toPhone = normalizePhoneBR(to);
    const result = await client.messages.create({
        from,
        to: `whatsapp:${toPhone}`,
        body: message
    });

    return { providerId: result.sid, status: result.status || 'queued' };
}

async function sendSMS({ to, message }) {
    const client = getTwilioClient();
    const from = process.env.TWILIO_SMS_FROM;
    if (!from) throw new Error('TWILIO_SMS_FROM não configurado.');

    const toPhone = normalizePhoneBR(to);
    const result = await client.messages.create({
        from,
        to: toPhone,
        body: message
    });

    return { providerId: result.sid, status: result.status || 'queued' };
}

async function sendEmail({ to, subject, message }) {
    const transporter = getMailer();
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;

    const result = await transporter.sendMail({
        from,
        to,
        subject,
        text: message
    });

    return { providerId: result.messageId, status: 'sent' };
}

module.exports = {
    sendWhatsApp,
    sendSMS,
    sendEmail
};
