'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/pagarme/balance',
      handler: 'pagarme.getBalance',
      config: { auth: false } // Adjust authentication as needed
    },
    {
      method: 'GET',
      path: '/pagarme/withdrawals',
      handler: 'pagarme.getWithdrawals', // New endpoint to get withdrawals
      config: { auth: false } // Adjust authentication as needed
    },
    {
      method: 'POST',
      path: '/pagarme/withdrawals',  // Updated path for withdrawal
      handler: 'pagarme.makeWithdrawal',
      config: { auth: false }
    },
  ],
};
