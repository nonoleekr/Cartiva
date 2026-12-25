# How an online shop works, in plain language

This guide uses Cartiva to explain what happens between "Add to cart" and "Order placed", and how a shop makes money. You don't need any coding experience.

Cartiva is a demo. Its orders are simulated and nobody pays anything.

## The three parts

| Part | Like a real shop | In Cartiva |
| --- | --- | --- |
| **Frontend** | The shop floor customers see | The pages in your browser, built with React |
| **Backend** | The staff who check and approve things | The server, built with Express |
| **Database** | The stockroom records | PostgreSQL |

The most important rule is that **the server never trusts the browser**. Anyone can change what their own browser sends. So the browser says "I want two of product 25", and the server looks up the price itself.

## What happens when you place an order

1. **You add products to the cart.** The server saves the cart to your account.
2. **You press Review order.** The server checks stock and prices, then writes a **quote**: these items, at these prices, for the next 10 minutes.
3. **You press Place simulated order.** The server checks that nothing changed since the quote.
4. **Stock goes down, the order is saved and the cart is emptied.** These happen together or not at all.

The steps are in [`checkout.routes.ts`](../../apps/api/src/modules/checkout/checkout.routes.ts).

## Four problems every shop has to solve

**Two people want the last item.** The server locks the product while it handles one order. The second person waits, then hears that it is out of stock. Without the lock, both could buy it.

**The connection drops halfway.** Suppose taking stock worked but saving the order failed. The stock would vanish. A **transaction** prevents this: if one step fails, all of them are undone.

**Someone clicks twice.** Each order carries a unique code. If the same code arrives again, the server returns the first order instead of making another. This is called **idempotency**.

**The price changes later.** The order keeps its own copy of the names and prices. Your receipt should show what you agreed to pay, not today's price.

Prices are stored in sen, so RM 35.00 is saved as `3500`. Computers can make tiny rounding errors with decimals, and shops can't lose track of sen.

## Why the shop looks the way it does

Design decides how easily people can buy:

- **One strong button per page.** Solid green marks the main step, such as "Review order". The product cards use outlined buttons so the products stand out.
- **The order summary stays visible.** Surprise costs are a common reason people leave a checkout.
- **Steps are numbered.** "Shipping, then Review" tells people how much is left.
- **"Only 3 left" appears only when it is true.** Honest scarcity helps people decide. Fake scarcity loses their trust.
- **Small images.** The new sample images are 6 to 55 KB. The old ones were over 1 MB, which is slow on a phone.

## How a shop makes money

The numbers here are made up. Suppose you sell a mug for RM 33:

| | RM |
| --- | --- |
| Selling price | 33.00 |
| Cost of the mug | −14.00 |
| Packaging and delivery | −8.00 |
| Payment fee | −1.00 |
| **Left over per mug** | **10.00** |

That RM 10 is the **contribution** of each sale. It has to cover fixed costs, such as hosting and advertising. If those are RM 500 a month, you need 50 mugs to **break even**.

Three numbers explain most of a shop's sales:

> visitors × conversion rate × average order value = sales

With 1,000 visitors, 2% of them buying and RM 50 per order, sales are RM 1,000. Raising conversion from 2% to 3% adds RM 500 without a single extra visitor. That is why shops care so much about checkout pages.

## How this project was managed

- **Milestones.** The work was split into small stages, and each one ended with something that ran.
- **Decisions were written down** in [`DECISIONS.md`](../DECISIONS.md), so nobody has to guess the reasons later.
- **The project was closed on purpose.** [`PROJECT_CLOSURE.md`](../PROJECT_CLOSURE.md) says what is finished and what is not.
- **The next phase starts with the business, not the code.** The [2027 plan](../DEVELOPMENT_ROADMAP.md#2027--commercial-store-resumption) begins with delivery, returns and refunds, because those answers decide what to build.

## A bug worth learning from

On My Orders, every use of the filters added another copy of the filter form. All the automatic tests passed, because none of them looked at that page.

React uses a **key** to tell items apart, like name tags. The form and the results had the same tag, so React lost track of which was which. Giving them different tags fixed it. The lesson: passing tests only cover what they check, so also use the product the way a customer would.

## Try it yourself

1. Follow [Run locally](../../README.md#run-locally).
2. Put a product in your cart and open Checkout.
3. Press **Review order**, but don't place the order yet.
4. In a second browser, sign in as an administrator and change that product's price.
5. Go back and place the order. The server refuses and asks you to review again. That is step 3 above, protecting you.

## Words to know

| Word | Meaning |
| --- | --- |
| API | The list of requests a server accepts |
| Conversion rate | The share of visitors who buy |
| Fulfilment | Packing and delivering an order |
| Quote | A price offer that lasts for a limited time |
| Transaction | Several changes that succeed or fail together |
