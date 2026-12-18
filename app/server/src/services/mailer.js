import nodemailer from 'nodemailer';

export function createMailer(config) {
  let transporter = null;
  if (config.isSmtpConfigured) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }

  return {
    isConfigured: config.isSmtpConfigured,
    async sendEmail({ to, subject, text, replyTo }) {
      if (!transporter) {
        return { delivered: false, mode: 'in-app-log' };
      }
      await transporter.sendMail({
        from: config.smtp.from,
        to,
        replyTo: replyTo || undefined,
        subject,
        text,
      });
      return { delivered: true, mode: 'smtp' };
    },
  };
}
