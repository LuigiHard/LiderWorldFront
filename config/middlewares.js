module.exports = [
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: false,
    },
  },
  {
    name: 'strapi::cors',
    config: {
      enabled: true,
      headers: '*',
      origin: [
        'http://localhost:5175',
        'https://fantasy-park-front.vercel.app/',
        'https://fantasy-park-front.vercel.app', // Corrected format for V
        'https://www.fantasyparkoficial.com.br/',
        'https://www.fantasyparkoficial.com.br', // Corrected format for
        'https://fantasyparkoficial.com.br/',
        'https://fantasyparkoficial.com.br', // Corrected format for Fantasy Park
        //  // Corrected format for localhost
      ], // Allowed frontend URLs
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
      exposeHeaders: ['WWW-Authenticate', 'Server-Authorization'],
      credentials: true,
      maxAge: 31536000,
      keepHeadersOnError: true,
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'Origin',
        'Accept',
        'ngrok-skip-browser-warning', // Custom header
        'Stripe-Signature', // Ensure Stripe webhook headers are allowed
      ],
    },
  },
  'strapi::poweredBy',
  'strapi::logger',
  'strapi::query',
  {
    name: 'strapi::body',
    config: {
      includeUnparsed: true,
// Ensure raw body is available for Stripe webhook verification
    },
  },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
