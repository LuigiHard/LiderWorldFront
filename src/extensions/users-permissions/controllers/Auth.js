const { sanitizeEntity } = require('strapi-utils');

module.exports = {
  async callback(ctx) {
    const provider = ctx.params.provider || 'local';
    const params = ctx.request.body;

    if (!params.identifier) {
      return ctx.badRequest(
        null,
        formatError({
          id: 'Auth.form.error.email.provide',
          message: 'Please provide your username or your e-mail.',
        })
      );
    }

    if (!params.password) {
      return ctx.badRequest(
        null,
        formatError({
          id: 'Auth.form.error.password.provide',
          message: 'Please provide your password.',
        })
      );
    }

    const query = { provider };
    const isEmail = emailRegExp.test(params.identifier);

    if (isEmail) {
      query.email = params.identifier.toLowerCase();
    } else {
      query.username = params.identifier;
    }

    const user = await strapi.query('plugin::users-permissions.user').findOne(query, ['role']);

    if (!user) {
      return ctx.badRequest(
        null,
        formatError({
          id: 'Auth.form.error.invalid',
          message: 'Identifier or password invalid.',
        })
      );
    }

    if (!user.password) {
      return ctx.badRequest(
        null,
        formatError({
          id: 'Auth.form.error.password.local',
          message: 'This user never set a local password, please login with the provider used during account creation.',
        })
      );
    }

    const validPassword = await strapi.plugins['users-permissions'].services.user.validatePassword(
      params.password,
      user.password
    );

    if (!validPassword) {
      return ctx.badRequest(
        null,
        formatError({
          id: 'Auth.form.error.invalid',
          message: 'Identifier or password invalid.',
        })
      );
    } else {
      const jwt = strapi.plugins['users-permissions'].services.jwt.issue({
        id: user.id,
      });

      ctx.send({
        jwt,
        user: sanitizeEntity(user, { model: strapi.plugins['users-permissions'].models.user }),
      });
    }
  },
};