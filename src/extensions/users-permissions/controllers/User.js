const { sanitizeEntity } = require('strapi-utils');

   module.exports = {
     async me(ctx) {
       const user = ctx.state.user;

       if (!user) {
         return ctx.badRequest(null, [{ messages: [{ id: 'No authorization header was found' }] }]);
       }

       const data = await strapi.query('plugin::users-permissions.user').findOne({ id: user.id }, ['role']);
       ctx.body = sanitizeEntity(data, { model: strapi.plugins['users-permissions'].models.user });
     },
   };