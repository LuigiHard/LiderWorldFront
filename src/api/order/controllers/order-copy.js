"use strict";

/**
 * order-copy controller
 */

module.exports = {
  /**
   * Cria cópias dos pedidos com cartItems expandidos (novo formato),
   * sem alterar o pedido original.
   *
   * Exemplo: GET /api/orders/copy
   */
  async copyOrders(ctx) {
    try {
      // 1) Buscar todos os pedidos que deseja copiar.
      // Se quiser copiar somente os 'paid', use:
      // const oldOrders = await strapi.db.query("api::order.order").findMany({ where: { status: 'paid' } });
      // Caso queira copiar TODOS, basta remover o where.
      const oldOrders = await strapi.db.query("api::order.order").findMany({
        where: { status: "paid" },
      });

      let countCopied = 0;

      // 2) Percorrer cada pedido encontrado
      for (const oldOrder of oldOrders) {
        if (!oldOrder.cartItems || !Array.isArray(oldOrder.cartItems)) {
          // Se não tiver cartItems, segue para o próximo
          continue;
        }

        // 3) Expandir os cartItems, gerando um "item" para cada 'amount'
        const expandedCartItems = [];
        for (const item of oldOrder.cartItems) {
          const amount = item.amount || 0;
          for (let i = 0; i < amount; i++) {
            expandedCartItems.push({
              ...item,
              uniqueTicketId: `${item.cartID}-${i + 1}`, // Por ex: "4-1", "4-2", etc.
              status: oldOrder.status || "paid",         // Ajuste conforme sua lógica (paid, pending etc.)
            });
          }
        }

        // 4) Montar o objeto do NOVO pedido
        // Copiamos os campos que forem importantes para manter
        const newOrderData = {
          user_id: oldOrder.user_id,
          name: oldOrder.name,
          telephone: oldOrder.telephone,
          cpf: oldOrder.cpf,
          chargeTotal: oldOrder.chargeTotal,
          orderTotal: oldOrder.orderTotal, // se usar esse campo
          cartTotal: oldOrder.cartTotal,
          status: oldOrder.status,
          pagarmeTransactionId: oldOrder.pagarmeTransactionId,
          pixQrCodeUrl: oldOrder.pixQrCodeUrl,
          refutedReason: oldOrder.refutedReason,
          pixCopyCode: oldOrder.pixCopyCode,
          // ... e assim por diante, copie o que for necessário

          // O principal: cartItems no formato expandido
          cartItems: expandedCartItems,

          publishedAt: new Date(),
        };

        // 5) Criar o NOVO pedido
        await strapi.db.query("api::order.order").create({
          data: newOrderData,
        });

        countCopied++;
      }

      return ctx.send({
        success: true,
        message: `Cópia concluída. Novos pedidos criados: ${countCopied}.`,
      });
    } catch (error) {
      console.error("Erro ao copiar pedidos:", error);
      return ctx.badRequest("Erro ao executar a cópia de pedidos.");
    }
  },
};
