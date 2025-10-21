"use strict";
const axios = require("axios");
const { createCoreController } = require("@strapi/strapi").factories;
const Jimp = require("jimp").default;
const QrCode = require("qrcode-reader");

module.exports = createCoreController("api::order.order", ({ strapi }) => ({
  async updateCartItemStatus(ctx) {
    // Destructure the required fields, including scannedBy
    const { orderId, uniqueTicketId, status, scannedBy } = ctx.request.body;

    if (!orderId || !uniqueTicketId || !status || !scannedBy) {
      return ctx.badRequest(
        "Campos obrigatórios ausentes: orderId, uniqueTicketId, status ou scannedBy."
      );
    }

    try {
      // Buscar o pedido pelo ID e apenas selecionar os cartItems
      const order = await strapi.db.query("api::order.order").findOne({
        where: { id: orderId },
        select: ["cartItems"],
      });

      if (!order) {
        return ctx.notFound("Pedido não encontrado.");
      }

      // Get current date and time
      const scannedAt = new Date().toISOString();

      // Atualizar o status e adicionar scannedBy e scannedAt no cartItem correspondente
      const updatedCartItems = order.cartItems.map((item) =>
        item.uniqueTicketId === uniqueTicketId
          ? { ...item, status, scannedBy, scannedAt }
          : item
      );

      // Salvar a atualização usando o entityService do Strapi
      const updatedOrder = await strapi.entityService.update("api::order.order", orderId, {
        data: { cartItems: updatedCartItems },
      });

      return ctx.send({
        success: true,
        message: `Status do item atualizado para ${status}.`,
        scannedBy,
        scannedAt,
        updatedOrder,
      });
    } catch (error) {
      console.error("Erro ao atualizar status do item:", error);
      return ctx.badRequest("Erro ao atualizar status do item.");
    }
  },

  async create(ctx) {
    try {
      console.log("[LOG] => Iniciando create() em order.controller");
      console.log("[LOG] => Campos recebidos:", ctx.request.body);

      const {
        user_id,
        cartItems,
        chargeTotal, // e.g. 13750 for R$137.50 (in centavos)
        cartTotal,   // e.g. 12500 for R$125.00 (in centavos)
        name,
        cpf,
        telephone,
        paymentMethod,
        cardDetails,
        billing_address,
        birthdate,
      } = ctx.request.body;

      if (
        !user_id ||
        !cartItems ||
        !chargeTotal ||
        !name ||
        !cpf ||
        !telephone ||
        !paymentMethod ||
        !cartTotal
      ) {
        return ctx.badRequest("Missing required fields");
      }

      // -- Convert amounts to integers (to avoid float issues) --
      const finalAmount = parseInt(chargeTotal, 10); // e.g. 13750
      const baseAmount  = parseInt(cartTotal, 10);     // e.g. 12500

      console.log("[LOG] => Buscando usuário com user_id:", user_id);
      const user = await strapi.db.query("plugin::users-permissions.user").findOne({
        where: { id: user_id }
      });
      if (!user) {
        return ctx.badRequest("User not found");
      }

      // Billing address fallback
      const billingAddress = billing_address || {};
      const {
        line_1 = "",
        line_2 = "",
        zip_code = "",
        city = "",
        state = "",
        country = "BR",
      } = billingAddress;

      console.log("[LOG] => Billing Address recebido:", billingAddress);

      if (paymentMethod === "credit_card" && (!line_1 || !zip_code)) {
        return ctx.badRequest("Billing address is required for credit card payments.");
      }

      // Expandir cada item do carrinho conforme a quantidade e definir uniqueTicketId e status
      const expandedCartItems = cartItems.flatMap((item) =>
        Array.from({ length: item.amount }).map((_, index) => ({
          ...item,
          uniqueTicketId: `${item.cartID}-${index + 1}`, // Identificador único
          status: 'paid', // Define o status inicial para cada ingresso
        }))
      );

      // 1) Criar o pedido no Strapi (local)
      const newOrder = await strapi.service("api::order.order").create({
        data: {
          user_id,
          cartItems: expandedCartItems,
          chargeTotal: finalAmount,
          cartTotal: String(baseAmount),
          name,
          cpf,
          telephone,
          status: "pending",
        },
      });

      // 2) Calcular convenienceFee (tax)
      const convenienceFee = finalAmount - baseAmount; // e.g. 13750 - 12500 = 1250

      // 3) Montar o array items com valores inteiros
      // Para cada item, dividimos o total pelo número de unidades de forma exata:
      const items = [];
      cartItems.forEach((item) => {
        const totalItemPrice = parseInt(item.price, 10);
        const quantity = parseInt(item.amount, 10);
        const baseUnitPrice = Math.floor(totalItemPrice / quantity);
        const remainder = totalItemPrice - baseUnitPrice * quantity;
        if (remainder > 0) {
          // Distribui 1 centavo extra para cada uma das 'remainder' unidades
          for (let i = 0; i < remainder; i++) {
            items.push({
              code: String(item.cartID),
              description: item.title,
              quantity: 1,
              amount: baseUnitPrice + 1,
            });
          }
          if (quantity - remainder > 0) {
            items.push({
              code: String(item.cartID),
              description: item.title,
              quantity: quantity - remainder,
              amount: baseUnitPrice,
            });
          }
        } else {
          items.push({
            code: String(item.cartID),
            description: item.title,
            quantity,
            amount: baseUnitPrice,
          });
        }
      });

      // Verificar soma dos itens
      const cartItemsSum = items.reduce((acc, item) => acc + (item.amount * item.quantity), 0);
      if (cartItemsSum !== baseAmount) {
        console.warn(
          `[WARNING] Soma dos produtos (${cartItemsSum}) difere de cartTotal (${baseAmount}).`
        );
      }

      // Adicionar o convenience fee se > 0
      if (convenienceFee > 0) {
        items.push({
          code: "tax-10percent",
          description: "Taxa de conveniência (10%)",
          quantity: 1,
          amount: convenienceFee,
        });
      }

      // 4) Definir os valores para a divisão dos repasses
      const initialPersonAmount = Math.floor(baseAmount * 0.1);
      // If credit_card, subtract 76 centavos, otherwise keep the initial amount  
      const personAmount = paymentMethod === "credit_card" 
        ? initialPersonAmount - 76  // credit card: person pays 76 centavos more
        : initialPersonAmount;      // other methods: no extra deduction
      const adminAmount = finalAmount - personAmount;
      // 5) Montar o payload para o Pagar.me
      const orderPayload = {
        items,
        customer: {
          name,
          email: user.email || "exemplo@teste.com",
          document_type: "CPF",
          document: cpf.replace(/\D/g, ""),
          type: "individual",
          code: user_id,
          birthdate,
          phones: {
            mobile_phone: {
              country_code: "55",
              area_code: telephone.slice(0, 2),
              number: telephone.slice(2),
            },
          },
          ...(paymentMethod === "credit_card" && {
            address: { line_1, line_2, zip_code, city, state, country },
          }),
        },
        payments: [
          paymentMethod === "credit_card"
            ? {
                payment_method: "credit_card",
                credit_card: {
                  operation_type: "auth_and_capture",
                  installments: 1,
                  statement_descriptor: "Fantasy",
                  card_token: cardDetails.card_token,
                  card: {
                    billing_address: {
                      line_1,
                      line_2,
                      zip_code,
                      city,
                      state,
                      country,
                    },
                  },
                  split: [
                    {
                      options: {
                        charge_processing_fee: true,
                        charge_remainder_fee: true,
                        liable: false,
                      },
                      amount: personAmount,
                      recipient_id: "re_cmcfds5rs5thn0l9tgl0soj0x",
                      type: "flat",
                    },
                    {
                      options: {
                        charge_processing_fee: false,
                        charge_remainder_fee: false,
                        liable: true,
                      },
                      amount: adminAmount,
                      recipient_id: "re_cmcfb3ovt14wv0k9tgw3q6076",
                      type: "flat",
                    },
                  ],
                },
                split: [
                  {
                    options: {
                      charge_processing_fee: true,
                      charge_remainder_fee: true,
                      liable: false,
                    },
                    amount: personAmount,
                    recipient_id: "re_cmcfds5rs5thn0l9tgl0soj0x",
                    type: "flat",
                  },
                  {
                    options: {
                      charge_processing_fee: false,
                      charge_remainder_fee: false,
                      liable: true,
                    },
                    amount: adminAmount,
                    recipient_id: "re_cmcfb3ovt14wv0k9tgw3q6076",
                    type: "flat",
                  },
                ],
              }
            : {
                payment_method: "pix",
                pix: {
                  amount: finalAmount,
                  expires_in: 7200,
                },
                split: [
                  {
                    options: {
                      charge_processing_fee: true,
                      charge_remainder_fee: true,
                      liable: false,
                    },
                    amount: personAmount,
                    recipient_id: "re_cmcfds5rs5thn0l9tgl0soj0x",
                    type: "flat",
                  },
                  {
                    options: {
                      charge_processing_fee: false,
                      charge_remainder_fee: false,
                      liable: true,
                    },
                    amount: adminAmount,
                    recipient_id: "re_cmcfb3ovt14wv0k9tgw3q6076",
                    type: "flat",
                  },
                ],
              },
        ],
        metadata: {
          strapiOrderId: newOrder.id,
        },
      };

      console.log(
        "[LOG] => Payload enviado para Pagar.me:",
        JSON.stringify(orderPayload, null, 2)
      );

      // 6) Criar pedido na Pagar.me
      const pagarmeApiUrl = "https://api.pagar.me/core/v5/orders";
      const basicAuthToken = Buffer.from(`${process.env.PAGARME_API_KEY}:`).toString("base64");

      const { data: createdOrder } = await axios.post(orderPayload ? pagarmeApiUrl : null, orderPayload, {
        headers: {
          Authorization: `Basic ${basicAuthToken}`,
          "Content-Type": "application/json",
        },
      });

      // 7) Verificar status do retorno
      const transaction = createdOrder.charges?.[0]?.last_transaction;
      if (createdOrder.status === "failed") {
        const failureReason = transaction?.failure_reason || "Motivo desconhecido";
        return ctx.badRequest(`Pagamento falhou: ${failureReason}`);
      }

      // 8) Atualizar pedido local
      const updatedOrder = await strapi.service("api::order.order").update(newOrder.id, {
        data: {
          pagarmeTransactionId: createdOrder.id,
          status: createdOrder.status,
          pixQrCodeUrl: transaction?.qr_code_url || null,
          pixCopyCode: transaction?.qr_code || null,
        },
      });

      return ctx.send({
        order: updatedOrder,
        pagarmeOrder: createdOrder,
        pagarmeTransactionId: createdOrder.id,
        pixCopyCode: transaction?.qr_code || null,
      });
    } catch (error) {
      console.error("[ERROR] => Erro ao criar pedido na Pagar.me:", error.message);
      if (error.response) {
        console.error(
          "[LOG] => Resposta de erro da Pagar.me:",
          JSON.stringify(error.response.data, null, 2)
        );
      }
      return ctx.badRequest("Erro ao processar pedido.");
    }
  },

  async webhook(ctx) {
    try {
      const eventBody = ctx.request.body;
      console.log(
        "[LOG] => Received Pagar.me webhook:",
        JSON.stringify(eventBody, null, 2)
      );

      // Validate payload
      if (!eventBody || !eventBody.type || !eventBody.data) {
        console.error("[ERROR] => Invalid webhook payload structure");
        return ctx.badRequest("Invalid webhook payload structure");
      }

      // Extract relevant data
      const { type, data } = eventBody;
      const strapiOrderId = data.metadata?.strapiOrderId;

      if (!strapiOrderId) {
        console.error("[ERROR] => Missing strapiOrderId in webhook metadata");
        return ctx.badRequest("Missing order reference");
      }

      // Fetch the order (including emailSent flag)
      const order = await strapi.db.query("api::order.order").findOne({
        where: { id: strapiOrderId },
        select: ["user_id", "chargeTotal", "emailSent", "status", "pagarmeTransactionId"],
      });

      if (!order) {
        console.error(`[ERROR] => Order ${strapiOrderId} not found.`);
        return ctx.badRequest("Order not found.");
      }

      console.log(
        `[LOG] => Order found for webhook. User ID: ${order.user_id}`
      );

      // Fetch the associated user
      const user = await strapi.db.query("plugin::users-permissions.user").findOne({
        where: { id: order.user_id },
      });

      if (!user) {
        console.error(`[ERROR] => User with ID ${order.user_id} not found.`);
        return ctx.badRequest("User not found.");
      }

      console.log(`[LOG] => User found: ${user.email}`);

      // Determine the new status based on the webhook payload
      let newStatus = data.status || "pending";
      if (type === "order.paid" || data.status === "paid") {
        newStatus = "paid";
      } else if (type === "order.payment_failed" || data.status === "failed") {
        newStatus = "failed";
      } else if (data.status === "pending") {
        newStatus = "pending";
      }

      // Build the refutedReason string when status is failed or pending.
      let refutedReason = null;
      if (newStatus === "failed" || newStatus === "pending") {
        refutedReason = String(
          data.last_transaction?.gateway_response?.errors?.[0]?.message ||
          data.last_transaction?.gateway_response?.code ||
          data.last_transaction?.gateway_response?.message ||
          (data.errors &&
            Object.values(data.errors)[0] &&
            Object.values(data.errors)[0][0]) ||
          (newStatus === "failed"
            ? "Pagamento falhou sem mensagem específica"
            : "Pagamento pendente sem mensagem específica")
        );
      }

      const updatePayload = {
        data: {
          status: newStatus,
          ...((newStatus === "failed" || newStatus === "pending") && { refutedReason }),
        },
      };

      // Update the order in Strapi
      const updatedOrder = await strapi
        .service("api::order.order")
        .update(strapiOrderId, updatePayload);

      console.log(
        `[LOG] => Order ${strapiOrderId} updated to status: ${newStatus}`
      );

      // If the order is paid, send the confirmation email (if not sent already)
      if (newStatus === "paid") {
        const result = await strapi.db.query("api::order.order").update({
          where: {
            id: strapiOrderId,
            emailSent: false,
          },
          data: {
            emailSent: true,
          },
        });

        if (result) {
          const frontendUrl =
            process.env.FRONTEND_URL || "https://www.fantasyparkoficial.com.br";

          await strapi
            .plugin("email")
            .service("email")
            .send({
              to: user.email,
              from: "contato@fantasyparkoficial.com.br",
              subject: "Seu pedido foi confirmado!",
              html: `
              <div style="font-family: 'Montserrat', sans-serif; max-width: 500px; padding: 20px; background: #ffffff; border-radius: 8px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.1); text-align: center;">
                  <p style="color: #333; font-size: 18px; font-weight: bold;">Olá, ${user.username || user.name}!</p>
                  <p style="color: #555; font-size: 16px;">Seu pagamento foi confirmado e seu pedido está pronto!</p>
  
                  <div style="background: #f4f4f4; padding: 10px; border-radius: 5px; margin: 15px 0;">
                      <p style="color: #333; font-size: 16px; margin: 5px 0;"><strong>ID do Pedido:</strong> ${strapiOrderId}</p>
                      <p style="color: #333; font-size: 16px; margin: 5px 0;"><strong>Total:</strong> R$ ${(order.chargeTotal / 100).toFixed(2)}</p>
                      <p style="color: #28a745; font-size: 16px; font-weight: bold; margin: 5px 0;"><strong>Status:</strong> Pago ✅</p>
                  </div>
  
                  <p style="color: #555; font-size: 16px;">Você pode acessar seus passaportes através do nosso site.</p>
  
                  <div style="margin: 20px 0;">
                      <a href="${frontendUrl}/success?pagarmeTransactionId=${updatedOrder.pagarmeTransactionId}"   
                        style="display:inline-block; padding:12px 24px; font-size:16px; color:#fff; background-color:#007bff; text-decoration:none; border-radius:5px; font-weight:bold;">
                          Acessar meus pedidos
                      </a>
                  </div>
  
                  <p style="color: #555; font-size: 14px;">Obrigado por comprar conosco!</p>
              </div>
              `,
            });
          console.log("[LOG] => Confirmation email sent successfully!");
        } else {
          console.log("[LOG] => Email was already sent previously or another process sent it.");
        }
      }

      return ctx.send({
        success: true,
        message: "Webhook processed successfully",
        orderId: strapiOrderId,
        status: newStatus,
      });
    } catch (error) {
      console.error("[ERROR] => Error processing webhook:", error);
      return ctx.badRequest("Failed to process webhook");
    }
  },

  async findByTransactionId(ctx) {
    const { transactionId } = ctx.params;

    try {
      console.log(
        `[LOG] => Buscando pedido com pagarmeTransactionId: ${transactionId}`
      );

      if (!transactionId) {
        console.error("[ERROR] => Nenhum transactionId fornecido.");
        return ctx.badRequest("Transaction ID is required.");
      }

      const order = await strapi.db.query("api::order.order").findOne({
        where: { pagarmeTransactionId: transactionId },
      });

      if (!order) {
        console.error(
          `[ERROR] => Pedido não encontrado para transactionId: ${transactionId}`
        );
        return ctx.notFound("Order not found with this transactionId");
      }

      console.log("[LOG] => Pedido encontrado:", order);
      return ctx.send(order);
    } catch (err) {
      console.error("[ERROR] => Erro ao buscar pedido pelo transactionId:", err);
      return ctx.badRequest("Failed to retrieve order");
    }
  },
}));
