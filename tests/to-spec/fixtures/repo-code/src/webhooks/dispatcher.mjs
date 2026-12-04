// Outbound Webhook Delivery dispatcher.

export function createWebhookDispatcher({ send }) {
  return {
    async deliver({ tenantId, eventType, payload }) {
      return send({
        tenantId,
        eventType,
        payload,
        sentAt: Date.now(),
      });
    },
  };
}
