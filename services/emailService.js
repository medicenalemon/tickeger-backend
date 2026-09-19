const nodemailer = require('nodemailer');

// Create reusable transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

/**
 * Send an email notification when a ticket is assigned to a user.
 * This is fire-and-forget: errors are logged but don't interrupt the main flow.
 */
const sendAssignmentEmail = async (toEmail, toName, ticketTitle, ticketNumber, ticketId, assignedByName) => {
  // Don't attempt to send if email credentials aren't configured
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('⚠️ Email credentials not configured. Skipping email notification.');
    return;
  }

  const frontendUrl = process.env.FRONTEND_URL || 'https://tickegerdemo.vercel.app';
  const ticketUrl = `${frontendUrl}/tickets/${ticketId}`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f0f2f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f0f2f5; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 40px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: 1px;">🎫 Tickeger</h1>
              <p style="margin: 8px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">Sistema de Gestión de Tickets</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="margin: 0 0 10px; color: #1a1a2e; font-size: 22px; font-weight: 600;">
                ¡Hola, ${toName}! 👋
              </h2>
              <p style="margin: 0 0 25px; color: #4a4a68; font-size: 16px; line-height: 1.6;">
                Se te ha asignado un nuevo ticket${assignedByName ? ` por <strong>${assignedByName}</strong>` : ''}. A continuación los detalles:
              </p>

              <!-- Ticket Card -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8f9fc; border-radius: 10px; border-left: 4px solid #667eea; margin-bottom: 30px;">
                <tr>
                  <td style="padding: 24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-bottom: 12px;">
                          <span style="display: inline-block; background-color: #667eea; color: #ffffff; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 0.5px;">${ticketNumber}</span>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <h3 style="margin: 0; color: #1a1a2e; font-size: 18px; font-weight: 600; line-height: 1.4;">${ticketTitle}</h3>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="${ticketUrl}" 
                       style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; padding: 14px 40px; border-radius: 8px; font-size: 16px; font-weight: 600; letter-spacing: 0.5px; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);">
                      Abrir Ticket →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 30px 0 0; color: #8888a0; font-size: 13px; text-align: center; line-height: 1.5;">
                También puedes copiar y pegar este enlace en tu navegador:<br>
                <a href="${ticketUrl}" style="color: #667eea; word-break: break-all;">${ticketUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fc; padding: 24px 40px; border-top: 1px solid #e8e8ef;">
              <p style="margin: 0; color: #8888a0; font-size: 12px; text-align: center; line-height: 1.5;">
                Este es un mensaje automático enviado por <strong>Tickeger</strong>.<br>
                Por favor no respondas a este correo.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  try {
    const transporter = createTransporter();

    await transporter.sendMail({
      from: `"Tickeger 🎫" <${process.env.EMAIL_USER}>`,
      to: toEmail,
      subject: `📋 Ticket asignado: ${ticketNumber} - ${ticketTitle}`,
      html: htmlContent
    });

    console.log(`✅ Email de asignación enviado a ${toEmail} para ticket ${ticketNumber}`);
  } catch (error) {
    console.error(`❌ Error enviando email a ${toEmail}:`, error.message);
    // Don't throw - email is best-effort
  }
};

module.exports = {
  sendAssignmentEmail
};
