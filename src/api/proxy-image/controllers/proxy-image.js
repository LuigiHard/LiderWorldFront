'use strict';

const axios = require('axios');

module.exports = {
  async index(ctx) {
    try {
      const imageUrl = ctx.query.url;
      if (!imageUrl) {
        return ctx.throw(400, 'Falta o parâmetro ?url=');
      }
      if (!imageUrl.includes('res.cloudinary.com')) {
        return ctx.throw(400, 'URL não é do Cloudinary');
      }

      // Busca a imagem como stream
      const response = await axios.get(imageUrl, { responseType: 'stream' });

      // Define cabeçalhos
      ctx.set('Content-Type', response.headers['content-type'] || 'image/jpeg');
      ctx.set('Cache-Control', 'public, max-age=86400');

      // Retorna o stream direto
      ctx.body = response.data;
    } catch (error) {
      ctx.throw(500, 'Erro ao obter a imagem');
    }
  },
};
