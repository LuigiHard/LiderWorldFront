'use strict';

const axios = require('axios');

// Assegure-se de ter essas variáveis de ambiente configuradas
const PAGARME_API_KEY = process.env.PAGARME_API_KEY || ''; // Chave de API do Pagar.me
const PAGARME_RECIPIENT_ID = 're_cmcfb3ovt14wv0k9tgw3q6076'; // ID do recebedor no Pagar.me
const BASE_URL = 'https://api.pagar.me/core/v5';

const ALLOWED_EMAILS = ['financeiro@fantasyparkoficial.com.br']; // Add more emails as needed

module.exports = {
  /**
   * Retrieves the balance of the recipient.
   */
  async getBalance(ctx) {
    try {
      const url = `${BASE_URL}/recipients/${PAGARME_RECIPIENT_ID}/balance`;
      const response = await axios.get(url, {
        headers: {
          accept: 'application/json',
          Authorization: `Basic ${Buffer.from(PAGARME_API_KEY + ':').toString('base64')}`
        }
      });
      ctx.send(response.data);
    } catch (error) {
      console.error('Erro ao buscar extrato no Pagar.me:', error.response ? error.response.data : error);
      ctx.throw(500, 'Erro ao buscar extrato.');
    }
  },

  /**
   * Creates a withdrawal (saque) if the provided email matches the allowed one.
   * Expected request body: { amount: <int>, email: <string> }
   */
  async makeWithdrawal(ctx) {
    try {
      const { amount, email } = ctx.request.body;

      if (!amount) {
        ctx.throw(400, 'O valor do saque (amount) é obrigatório.');
      }
      if (!email) {
        ctx.throw(400, 'O email é obrigatório.');
      }
      if (!ALLOWED_EMAILS.includes(email)) {
        ctx.throw(401, 'Você não tem permissão para realizar o saque.');
      }

      const url = `${BASE_URL}/recipients/${PAGARME_RECIPIENT_ID}/withdrawals`;
      const response = await axios.post(
        url,
        { amount },
        {
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            Authorization: `Basic ${Buffer.from(PAGARME_API_KEY + ':').toString('base64')}`
          }
        }
      );
      ctx.send(response.data);
    } catch (error) {
      console.error('Erro ao realizar saque:', error.response ? error.response.data : error);
      ctx.throw(500, 'Erro ao realizar saque.');
    }
  },
  async getWithdrawals(ctx) {
    // Since the frontend is sending email in the header, we read it from headers:
    const email = ctx.request.headers['email'];

    if (!email) {
      ctx.throw(400, 'O email é obrigatório.');
    }
    if (!ALLOWED_EMAILS.includes(email)) {
      ctx.throw(401, 'Você não tem permissão para visualizar os saques.');
    }

    try {
      const url = `${BASE_URL}/recipients/${PAGARME_RECIPIENT_ID}/withdrawals`;
      const response = await axios.get(url, {
        headers: {
          accept: 'application/json',
          Authorization: `Basic ${Buffer.from(PAGARME_API_KEY + ':').toString('base64')}`,
        },
      });
      // Return the withdrawals data back to client
      ctx.send(response.data);
    } catch (error) {
      console.error('Erro ao buscar saques no Pagar.me:', error.response ? error.response.data : error);
      ctx.throw(500, 'Erro ao buscar saques.');
    }
  },
};
