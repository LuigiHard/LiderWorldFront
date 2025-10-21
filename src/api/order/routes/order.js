'use strict';

const { createCoreRouter } = require('@strapi/strapi').factories;
const customOrderRoutes = require('./custom-order');

module.exports = createCoreRouter('api::order.order', {
  config: {
    find: {},
    findOne: {},
    create: {},
    update: {},
    delete: {},
  },
  routes: [
    // Add default routes
    {
      method: 'GET',
      path: '/',
      handler: 'order.find',
      config: {
        policies: [],
      },
    },
    {
      method: 'GET',
      path: '/:id',
      handler: 'order.findOne',
      config: {
        policies: [],
      },
    },
    {
      method: 'GET',
      path: '/orders/order/:orderId/session/:sessionId',
      handler: 'order.findByOrderIdAndSessionId',
      config: {
        auth: true,
      },
    },
    {
      method: 'POST',
      path: '/',
      handler: 'order.create',
      config: {
        policies: [],
      },
    },
    {
      method: 'POST',
      path: '/create-checkout-session',
      handler: 'order.createCheckoutSession',
      config: {
        policies: [],
      },
    },
    {
      method: 'PUT',
      path: '/:id',
      handler: 'order.update',
      config: {
        policies: [],
      },
    },
    {
      method: 'DELETE',
      path: '/:id',
      handler: 'order.delete',
      config: {
        policies: [],
      },
    },
    // Add custom routes
    ...customOrderRoutes.routes,
  ],
});
