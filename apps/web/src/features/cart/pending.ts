import { z } from 'zod';

// What a signed-out shopper tried to add. It travels in the browser's page state, not in the
// link, so a link from somewhere else cannot put items in a shopper's cart.
const pendingSchema = z.object({ pendingItem: z.object({ productId: z.uuid(), name: z.string(), quantity: z.number().int().min(1).max(99) }) });
const resultSchema = z.object({ cartResult: z.object({ quantity: z.number(), error: z.string() }) });

export type PendingItem = z.infer<typeof pendingSchema>['pendingItem'];
export type CartResult = z.infer<typeof resultSchema>['cartResult'];

export const readPendingItem = (state: unknown) => pendingSchema.safeParse(state).data?.pendingItem;
export const readCartResult = (state: unknown) => resultSchema.safeParse(state).data?.cartResult;
