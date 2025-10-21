'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/proxy-image',
      handler: 'proxy-image.index',
      config: {
        auth: false,
      },
    },
  ],
};
