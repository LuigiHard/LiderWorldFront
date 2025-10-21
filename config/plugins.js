module.exports = ({ env }) => ({
    'users-permissions': {
      config: {
        jwtSecret: env('JWT_SECRET', 'KoPzIpsLDsAcizFoWR+32w=='),
      },
    },
    email: {
      config: {
        provider: 'nodemailer',
        providerOptions: {
          host: 'smtp.zoho.com',
          port: 465,
          secure: true,
          auth: {
            user: env('SMTP_USERNAME'),
            pass: env('SMTP_PASSWORD'),
          },
        },
        settings: {
          defaultFrom: 'contato@fantasyparkoficial.com.br',
          defaultReplyTo: 'contato@fantasyparkoficial.com.br',
        },
      },
    },
  });