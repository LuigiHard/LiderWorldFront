module.exports = ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      host: env('DATABASE_HOST', 'my-managed-pool-do-user-xxxxxx-0.b.db.ondigitalocean.com'),
      port: env.int('DATABASE_PORT', 25061),
      database: env('DATABASE_NAME', 'defaultdb'),
      user: env('DATABASE_USERNAME', 'doadmin'),
      password: env('DATABASE_PASSWORD', '<your-password>'),
      ssl: {
        rejectUnauthorized: false,
      },
    },
    pool: {
      min: 0,
      max: 5,
     
    },
    debug: false,
  },
});
