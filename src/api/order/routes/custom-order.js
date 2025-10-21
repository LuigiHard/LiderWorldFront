const middlewares = require("../../../../config/middlewares");

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/orders/webhook',
      handler: 'order.webhook',
      config: {
        auth: false,
        middlewares: [],
       
        
      },
    },
    {
      method: 'GET',
      path: '/orders/transaction/:transactionId',
      handler: 'order.findByTransactionId',
      config: {
        auth: false,
        policies: [],
      },
    }, 
    {
      method: "GET",
      path: "/orders/copy",
      handler: "order-copy.copyOrders",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/orders/update-cart-item-status',
      handler: 'order.updateCartItemStatus',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};